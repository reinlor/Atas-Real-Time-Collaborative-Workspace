import { jest, describe, expect, it, beforeEach } from '@jest/globals';
import jwt from 'jsonwebtoken';

const mockEnv = {
    NODE_ENV: 'test',
    ORIGIN_URI: 'http://localhost:5173',
    JWT_SECRET: 'test-jwt-secret-key-at-least-32-chars',
    JWT_VERIFICATION_SECRET: 'test-verify-secret-key-at-least-32-chars',
    JWT_FORGOT_PASS_SECRET: 'test-forgot-secret-key-at-least-32-chars',
    EMAIL_USER: 'sender@example.com',
    EMAIL_PASS: 'supersecretpass',
    GOOGLE_CLIENT_ID: '123456-abc.apps.googleusercontent.com',
    GOOGLE_CLIENT_SECRET: 'google-client-secret',
};

const mockSendMail = jest.fn<(...args: unknown[]) => Promise<unknown>>().mockResolvedValue({ messageId: 'msg-1' });
const mockCreateTransport = jest.fn((_opts: unknown) => ({
    sendMail: mockSendMail,
}));

const mockGetToken = jest.fn<(...args: unknown[]) => Promise<{ tokens: Record<string, unknown> }>>();
const mockVerifyIdToken = jest.fn<(...args: unknown[]) => Promise<{ getPayload: () => unknown }>>();

jest.unstable_mockModule('../../../src/config/env.js', () => ({
    env: mockEnv,
}));

jest.unstable_mockModule('nodemailer', () => ({
    default: {
        createTransport: mockCreateTransport,
    },
}));

jest.unstable_mockModule('google-auth-library', () => ({
    OAuth2Client: jest.fn(() => ({
        getToken: mockGetToken,
        verifyIdToken: mockVerifyIdToken,
    })),
}));

const mockArgon2Verify = jest.fn<(...args: unknown[]) => Promise<boolean>>();
const mockArgon2Hash = jest.fn<(...args: unknown[]) => Promise<string>>();
jest.unstable_mockModule('argon2', () => ({
    default: {
        verify: mockArgon2Verify,
        hash: mockArgon2Hash,
        argon2id: 2,
    },
}));

const utils = await import('../../../src/modules/account/account.utils.js');

beforeEach(() => {
    jest.clearAllMocks();
});

describe('Account Utils (account.utils.ts)', () => {
    describe('isProduction', () => {
        it('is false when NODE_ENV is not production', () => {
            expect(utils.isProduction).toBe(false);
        });
    });

    describe('generateToken & verifyToken', () => {
        it('generates a valid auth token and verifies it with tokenType 0', () => {
            const token = utils.generateToken('user-123');
            const decodedId = utils.verifyToken(token, 0);

            expect(decodedId).toBe('user-123');
        });

        it('generates a confirmation token and verifies it with matching secret', () => {
            const verifyTokenStr = utils.generateConfirmationToken('user-456', mockEnv.JWT_VERIFICATION_SECRET);
            expect(utils.verifyToken(verifyTokenStr, 1)).toBe('user-456');

            const forgotTokenStr = utils.generateConfirmationToken('user-789', mockEnv.JWT_FORGOT_PASS_SECRET);
            expect(utils.verifyToken(forgotTokenStr, 2)).toBe('user-789');
        });

        it('throws when verifying a token with the wrong secret type', () => {
            const token = utils.generateToken('user-123');
            expect(() => utils.verifyToken(token, 1)).toThrow();
        });

        it('throws when verifying an expired or malformed token', () => {
            const expired = jwt.sign({ id: 'user-123' }, mockEnv.JWT_SECRET, { expiresIn: -10 });
            expect(() => utils.verifyToken(expired, 0)).toThrow();
            expect(() => utils.verifyToken('invalid.jwt.token', 0)).toThrow();
        });
    });

    describe('generateConfirmationLink', () => {
        const user = {
            _id: 'user-1',
            email: 'user@example.com',
            username: 'alice',
        };

        it('sends verification email with verify-email link by default', async () => {
            await utils.generateConfirmationLink(user);

            expect(mockCreateTransport).toHaveBeenCalledWith({
                service: 'gmail',
                pool: true,
                auth: {
                    user: mockEnv.EMAIL_USER,
                    pass: mockEnv.EMAIL_PASS,
                },
            });

            expect(mockSendMail).toHaveBeenCalledTimes(1);
            const mailOpts = (mockSendMail.mock.calls as unknown[][])[0][0] as {
                from: string;
                to: string;
                subject: string;
                html: string;
            };
            expect(mailOpts.from).toContain(mockEnv.EMAIL_USER);
            expect(mailOpts.to).toBe(user.email);
            expect(mailOpts.subject).toBe('Verify your email address');
            expect(mailOpts.html).toContain(`${mockEnv.ORIGIN_URI}/verify-email?token=`);
            expect(mailOpts.html).toContain('Welcome to Atas App, alice!');
        });

        it('sends password reset email with reset-password link when isChangePass is true', async () => {
            await utils.generateConfirmationLink(user, true);

            expect(mockSendMail).toHaveBeenCalledTimes(1);
            const mailOpts = (mockSendMail.mock.calls as unknown[][])[0][0] as {
                subject: string;
                html: string;
            };
            expect(mailOpts.subject).toBe('Password Change Request');
            expect(mailOpts.html).toContain(`${mockEnv.ORIGIN_URI}/reset-password?token=`);
            expect(mailOpts.html).toContain('Password Reset Request');
        });
    });

    describe('verifyPassword', () => {
        it('returns false immediately when password or hash is empty', async () => {
            await expect(utils.verifyPassword('', 'hash')).resolves.toBe(false);
            await expect(utils.verifyPassword('pass', '')).resolves.toBe(false);
            expect(mockArgon2Verify).not.toHaveBeenCalled();
        });

        it('delegates to argon2 verify when both arguments are provided', async () => {
            mockArgon2Verify.mockResolvedValueOnce(true);
            await expect(utils.verifyPassword('secret', 'hashed')).resolves.toBe(true);
            expect(mockArgon2Verify).toHaveBeenCalledWith('hashed', 'secret');
        });

        it('returns false when argon2 verify throws on a malformed hash', async () => {
            mockArgon2Verify.mockRejectedValueOnce(new Error('pchstr must contain a $ as first char'));
            await expect(utils.verifyPassword('secret', 'invalid-hash')).resolves.toBe(false);
        });
    });

    describe('getGoogleToken & verifyGoogleToken', () => {
        it('exchanges auth code for Google tokens with postmessage redirect_uri', async () => {
            const fakeTokens = { id_token: 'id-tok', access_token: 'acc-tok' };
            mockGetToken.mockResolvedValueOnce({ tokens: fakeTokens });

            const result = await utils.getGoogleToken('auth-code-123');
            expect(mockGetToken).toHaveBeenCalledWith({
                code: 'auth-code-123',
                redirect_uri: 'postmessage',
            });
            expect(result).toEqual(fakeTokens);
        });

        it('throws if id_token is missing from credentials', async () => {
            await expect(utils.verifyGoogleToken({})).rejects.toThrow('Missing ID token');
        });

        it('throws if verified ticket has no payload', async () => {
            mockVerifyIdToken.mockResolvedValueOnce({
                getPayload: () => undefined,
            });

            await expect(
                utils.verifyGoogleToken({ id_token: 'id-tok' }),
            ).rejects.toThrow('Invalid Google token payload');
        });

        it('returns token payload when verification succeeds', async () => {
            const payload = { email: 'g@example.com', name: 'G User', sub: 'sub-1' };
            mockVerifyIdToken.mockResolvedValueOnce({
                getPayload: () => payload,
            });

            const result = await utils.verifyGoogleToken({ id_token: 'id-tok' });
            expect(mockVerifyIdToken).toHaveBeenCalledWith({
                idToken: 'id-tok',
                audience: mockEnv.GOOGLE_CLIENT_ID,
            });
            expect(result).toEqual(payload);
        });
    });
});
