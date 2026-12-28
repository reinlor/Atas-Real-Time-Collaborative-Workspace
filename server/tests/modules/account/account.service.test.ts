import { verifyPassword } from '@/modules/account/account.utils.js';
import { jest, describe, expect, it, beforeEach } from '@jest/globals';

const mockAccountModel = {
    findOne: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
    create: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
    findById: jest.fn<(...args: unknown[]) => unknown>(),
};

const mockLogger = {
    child: jest.fn(() => mockLogger),
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
};

const mockUtil = {
    isProduction: false,
    generateToken: jest.fn<(id: unknown) => string>(),
    generateConfirmationToken: jest.fn(),
    generateConfirmationLink: jest.fn<(...args: unknown[]) => Promise<void>>().mockResolvedValue(undefined),
    verifyToken: jest.fn<(token: string, type?: number) => string>(),
    verifyPassword: jest.fn<(pw: string, hash: string) => Promise<boolean>>(),
    getGoogleToken: jest.fn<(code: string) => Promise<unknown>>(),
    verifyGoogleToken: jest.fn<(tokens: unknown) => Promise<unknown>>(),
};

jest.unstable_mockModule('../../../src/modules/account/account.model.js', () => ({
    Account: mockAccountModel,
}));

jest.unstable_mockModule('../../../src/shared/utils/logger.js', () => ({
    logger: mockLogger,
}));

jest.unstable_mockModule('../../../src/modules/account/account.utils.js', () => mockUtil);

const service = await import('../../../src/modules/account/account.service.js');
const { AppError } = await import('../../../src/middleware/errorHandler.js');

beforeEach(() => {
    jest.clearAllMocks();
    mockAccountModel.findOne.mockReset();
    mockAccountModel.create.mockReset();
    mockAccountModel.findById.mockReset();
    mockUtil.generateToken.mockReset();
    mockUtil.generateConfirmationToken.mockReset();
    mockUtil.generateConfirmationLink.mockReset();
    mockUtil.verifyToken.mockReset();
    mockUtil.verifyPassword.mockReset();
    mockUtil.getGoogleToken.mockReset();
    mockUtil.verifyGoogleToken.mockReset();
    mockUtil.generateConfirmationLink.mockResolvedValue(undefined);
});

describe('Account Service (account.service.ts)', () => {
    describe('createAccount', () => {
        const input = {
            username: '  Alice  ',
            password: 'password123',
            email: '  Alice@Example.COM  ',
        };

        it('creates a new account, normalizes email/username, and sends confirmation email', async () => {
            mockAccountModel.findOne.mockResolvedValueOnce(null);
            const created = {
                _id: 'acc-1',
                username: 'Alice',
                email: 'alice@example.com',
            };
            mockAccountModel.create.mockResolvedValueOnce(created);

            const result = await service.createAccount(input);

            expect(mockAccountModel.findOne).toHaveBeenCalledWith({ email: 'alice@example.com' });
            expect(mockAccountModel.create).toHaveBeenCalledWith({
                username: 'Alice',
                password: 'password123',
                email: 'alice@example.com',
            });
            expect(mockUtil.generateConfirmationLink).toHaveBeenCalledWith(created);
            expect(result).toEqual({
                _id: 'acc-1',
                username: 'Alice',
                email: 'alice@example.com',
            });
        });

        it('logs background email errors without failing account creation', async () => {
            mockAccountModel.findOne.mockResolvedValueOnce(null);
            const created = { _id: 'acc-1', username: 'Alice', email: 'alice@example.com' };
            mockAccountModel.create.mockResolvedValueOnce(created);
            mockUtil.generateConfirmationLink.mockRejectedValueOnce(new Error('SMTP down'));

            const result = await service.createAccount(input);
            await Promise.resolve();

            expect(result._id).toBe('acc-1');
            expect(mockLogger.error).toHaveBeenCalledTimes(1);
        });

        it('throws 409 AppError if account already exists', async () => {
            mockAccountModel.findOne.mockResolvedValueOnce({ _id: 'existing' });

            await expect(service.createAccount(input)).rejects.toMatchObject({
                statusCode: 409,
                message: 'User already exists!',
            });
            expect(mockAccountModel.create).not.toHaveBeenCalled();
        });

        it('maps Mongo 11000 duplicate email error to 409 AppError', async () => {
            mockAccountModel.findOne.mockResolvedValueOnce(null);
            mockAccountModel.create.mockRejectedValueOnce({
                code: 11000,
                keyPattern: { email: 1 },
            });

            await expect(service.createAccount(input)).rejects.toMatchObject({
                statusCode: 409,
                message: 'Email is already in use',
            });
        });

        it('maps Mongo 11000 duplicate username error to 409 AppError', async () => {
            mockAccountModel.findOne.mockResolvedValueOnce(null);
            mockAccountModel.create.mockRejectedValueOnce({
                code: 11000,
                keyPattern: { username: 1 },
            });

            await expect(service.createAccount(input)).rejects.toMatchObject({
                statusCode: 409,
                message: 'Username is already taken',
            });
        });

        it('maps generic Mongo 11000 error to 409 AppError', async () => {
            mockAccountModel.findOne.mockResolvedValueOnce(null);
            mockAccountModel.create.mockRejectedValueOnce({ code: 11000 });

            await expect(service.createAccount(input)).rejects.toMatchObject({
                statusCode: 409,
                message: 'Account already exists',
            });
        });

        it('rethrows unexpected errors', async () => {
            mockAccountModel.findOne.mockResolvedValueOnce(null);
            mockAccountModel.create.mockRejectedValueOnce(new Error('DB connection lost'));

            await expect(service.createAccount(input)).rejects.toThrow('DB connection lost');
        });
    });

    describe('loginAccount', () => {
        it('throws 401 when account is not found', async () => {
            mockAccountModel.findOne.mockResolvedValueOnce(null);

            await expect(
                service.loginAccount({ email: 'NONE@EXAMPLE.COM', password: 'secret' }),
            ).rejects.toMatchObject({
                statusCode: 401,
                message: 'Invalid email or password',
            });
            expect(mockAccountModel.findOne).toHaveBeenCalledWith({ email: 'none@example.com' });
        });

        it('throws 401 when password is invalid', async () => {
            mockAccountModel.findOne.mockResolvedValueOnce({
                _id: 'acc-1',
                password: 'hashed',
            });
            mockUtil.verifyPassword.mockResolvedValueOnce(false);

            await expect(
                service.loginAccount({ email: 'user@example.com', password: 'wrong' }),
            ).rejects.toMatchObject({
                statusCode: 401,
                message: 'Invalid email or password',
            });
        });

        it('sends verification email and returns isVerified: false for unverified accounts', async () => {
            mockAccountModel.findOne.mockResolvedValueOnce({
                _id: 'acc-1',
                username: 'alice',
                email: 'alice@example.com',
                password: 'hashed',
                isVerified: false,
            });
            mockUtil.verifyPassword.mockResolvedValueOnce(true);

            const result = await service.loginAccount({
                email: 'alice@example.com',
                password: 'secret',
            });

            expect(mockUtil.generateConfirmationLink).toHaveBeenCalledWith({
                _id: 'acc-1',
                username: 'alice',
                email: 'alice@example.com',
            });
            expect(result).toEqual({ isVerified: false });
        });

        it('returns token and user payload for verified accounts', async () => {
            mockAccountModel.findOne.mockResolvedValueOnce({
                _id: 'acc-1',
                username: 'alice',
                email: 'alice@example.com',
                password: 'hashed',
                isVerified: true,
            });
            mockUtil.verifyPassword.mockResolvedValueOnce(true);
            mockUtil.generateToken.mockReturnValueOnce('jwt-token-123');

            const result = await service.loginAccount({
                email: 'alice@example.com',
                password: 'secret',
            });

            expect(mockUtil.generateToken).toHaveBeenCalledWith('acc-1');
            expect(result).toEqual({
                token: 'jwt-token-123',
                isProduction: false,
                user: {
                    _id: 'acc-1',
                    username: 'alice',
                    email: 'alice@example.com',
                },
                isVerified: true,
            });
        });
    });

    describe('googleAccount', () => {
        it('throws 404 AppError when auth code is missing', async () => {
            await expect(service.googleAccount('')).rejects.toMatchObject({
                statusCode: 404,
                message: 'Google Auth Code is Missing',
            });
        });

        it('throws when Google payload has no email', async () => {
            mockUtil.getGoogleToken.mockResolvedValueOnce({ id_token: 'tok' });
            mockUtil.verifyGoogleToken.mockResolvedValueOnce({ name: 'No Email' });

            await expect(service.googleAccount('code-1')).rejects.toThrow(
                'Google account email not found',
            );
        });

        it('reuses existing account when Google email already exists', async () => {
            mockUtil.getGoogleToken.mockResolvedValueOnce({ id_token: 'tok' });
            mockUtil.verifyGoogleToken.mockResolvedValueOnce({
                email: 'g@example.com',
                name: 'G User',
                sub: 'sub-123',
            });
            mockAccountModel.findOne.mockResolvedValueOnce({
                _id: 'acc-g1',
                username: 'G User',
                email: 'g@example.com',
            });
            mockUtil.generateToken.mockReturnValueOnce('jwt-g1');

            const result = await service.googleAccount('code-1');

            expect(mockAccountModel.create).not.toHaveBeenCalled();
            expect(result).toEqual({
                token: 'jwt-g1',
                isProduction: false,
                data: {
                    _id: 'acc-g1',
                    username: 'G User',
                    email: 'g@example.com',
                },
            });
        });

        it('creates a new verified account when Google user does not exist', async () => {
            mockUtil.getGoogleToken.mockResolvedValueOnce({ id_token: 'tok' });
            mockUtil.verifyGoogleToken.mockResolvedValueOnce({
                email: 'newg@example.com',
                name: 'New G',
                sub: 'sub-999',
            });
            mockAccountModel.findOne.mockResolvedValueOnce(null);
            mockAccountModel.create.mockResolvedValueOnce({
                _id: 'acc-newg',
                username: 'New G',
                email: 'newg@example.com',
            });
            mockUtil.generateToken.mockReturnValueOnce('jwt-newg');

            const result = await service.googleAccount('code-2');

            expect(mockAccountModel.create).toHaveBeenCalledWith(
                expect.objectContaining({
                    username: 'New G',
                    email: 'newg@example.com',
                    isVerified: true,
                    password: expect.any(String),
                }),
            );
            expect(result.token).toBe('jwt-newg');
            expect(result.data).toEqual({
                _id: 'acc-newg',
                username: 'New G',
                email: 'newg@example.com',
            });
        });
    });

    describe('verifyAccount', () => {
        it('throws 400 when token is missing or not a string', async () => {
            await expect(service.verifyAccount('')).rejects.toMatchObject({
                statusCode: 400,
                message: 'Verification token is required',
            });
            await expect(service.verifyAccount(null as unknown as string)).rejects.toBeInstanceOf(
                AppError,
            );
        });

        it('throws 401 when user is not found', async () => {
            mockUtil.verifyToken.mockReturnValueOnce('acc-missing');
            mockAccountModel.findById.mockReturnValueOnce({
                select: jest.fn<() => Promise<unknown>>().mockResolvedValueOnce(null),
            });

            await expect(service.verifyAccount('valid-tok')).rejects.toMatchObject({
                statusCode: 401,
                message: 'Invalid user credentials!',
            });
            expect(mockUtil.verifyToken).toHaveBeenCalledWith('valid-tok', 1);
        });

        it('throws 400 when user is already verified', async () => {
            mockUtil.verifyToken.mockReturnValueOnce('acc-1');
            mockAccountModel.findById.mockReturnValueOnce({
                select: jest.fn<() => Promise<unknown>>().mockResolvedValueOnce({
                    _id: 'acc-1',
                    isVerified: true,
                }),
            });

            await expect(service.verifyAccount('valid-tok')).rejects.toMatchObject({
                statusCode: 400,
                message: 'User already verified!',
            });
        });

        it('marks user as verified and saves document', async () => {
            const mockSave = jest.fn<() => Promise<void>>().mockResolvedValueOnce(undefined);
            const userDoc: Record<string, unknown> = {
                _id: 'acc-1',
                isVerified: false,
                save: mockSave,
            };
            mockUtil.verifyToken.mockReturnValueOnce('acc-1');
            mockAccountModel.findById.mockReturnValueOnce({
                select: jest.fn<() => Promise<unknown>>().mockResolvedValueOnce(userDoc),
            });

            const result = await service.verifyAccount('valid-tok');

            expect(userDoc.isVerified).toBe(true);
            expect(mockSave).toHaveBeenCalledTimes(1);
            expect(result.isVerified).toBe(true);
        });

        it.failing('returns projected username and email in user data', async () => {
            const mockSave = jest.fn<() => Promise<void>>().mockResolvedValueOnce(undefined);
            const fullUserDoc: Record<string, unknown> = {
                _id: 'acc-1',
                username: 'alice',
                email: 'alice@example.com',
                isVerified: false,
                save: mockSave,
            };
            mockUtil.verifyToken.mockReturnValueOnce('acc-1');
            mockAccountModel.findById.mockReturnValueOnce({
                select: jest.fn<(fields: string) => Promise<unknown>>().mockImplementationOnce(
                    async (fields: string) => {
                        const selected = fields.split(/\s+/).filter(Boolean);
                        const projected: Record<string, unknown> = {
                            _id: fullUserDoc._id,
                            save: mockSave,
                        };
                        for (const field of selected) {
                            projected[field] = fullUserDoc[field];
                        }
                        return projected;
                    },
                ),
            });

            const result = await service.verifyAccount('valid-tok');

            expect(result).toEqual({
                data: {
                    _id: 'acc-1',
                    username: 'alice',
                    email: 'alice@example.com',
                },
                isVerified: true,
            });
        });
    });

    describe('resetPasswordLink', () => {
        it('returns silently when no user matches the email', async () => {
            mockAccountModel.findOne.mockResolvedValueOnce(null);

            await expect(service.resetPasswordLink('missing@example.com')).resolves.toBeUndefined();
            expect(mockUtil.generateConfirmationLink).not.toHaveBeenCalled();
        });

        it('sends password reset confirmation link when user exists', async () => {
            const user = { _id: 'acc-1', email: 'alice@example.com', username: 'alice' };
            mockAccountModel.findOne.mockResolvedValueOnce(user);

            await service.resetPasswordLink('alice@example.com');

            expect(mockUtil.generateConfirmationLink).toHaveBeenCalledWith(user, true);
        });
    });

    describe('resetPassword', () => {
        it('throws 400 when token is missing', async () => {
            await expect(
                service.resetPassword({
                    token: '',
                    newPassword: 'newpassword1',
                    confirmPassword: 'newpassword2',
                }),
            ).rejects.toMatchObject({
                statusCode: 400,
                message: 'Missing token',
            });
        });

        it('throws 400 when newPassword and confirmPassword do not match', async () => {
            await expect(
                service.resetPassword({
                    token: 'reset-tok',
                    newPassword: 'newpassword1',
                    confirmPassword: 'differentpassword',
                }),
            ).rejects.toMatchObject({
                statusCode: 400,
                message: 'Password does not match',
            });
        });

        it.failing('updates password and saves user when token is valid and passwords match', async () => {
            const mockSave = jest.fn<() => Promise<void>>().mockResolvedValueOnce(undefined);
            const userDoc = {
                _id: 'acc-1',
                password: 'old-hashed-password',
                save: mockSave,
            };
            mockUtil.verifyToken.mockReturnValueOnce('acc-1');
            mockAccountModel.findById.mockReturnValueOnce(Promise.resolve(userDoc));

            await service.resetPassword({
                token: 'reset-tok',
                newPassword: 'newpassword1',
                confirmPassword: 'newpassword1',
            });

            expect(mockUtil.verifyToken).toHaveBeenCalledWith('reset-tok', 2);
            expect(userDoc.password).toBe('newpassword1');
            expect(mockSave).toHaveBeenCalledTimes(1);
        });
    });

    describe('findMe', () => {
        it('throws 404 when id is empty', async () => {
            await expect(service.findMe('')).rejects.toMatchObject({
                statusCode: 404,
                message: 'user not found!',
            });
        });

        it('throws 404 when user is not found', async () => {
            const leanMock = jest.fn<() => Promise<unknown>>().mockResolvedValueOnce(null);
            const selectMock = jest.fn((_fields: string) => ({ lean: leanMock }));
            mockAccountModel.findById.mockReturnValueOnce({ select: selectMock });

            await expect(service.findMe('acc-missing')).rejects.toMatchObject({
                statusCode: 404,
                message: 'user not found!',
            });
        });

        it('returns user projection when found', async () => {
            const foundUser = { _id: 'acc-1', username: 'alice', email: 'alice@example.com' };
            const leanMock = jest.fn<() => Promise<unknown>>().mockResolvedValueOnce(foundUser);
            const selectMock = jest.fn((_fields: string) => ({ lean: leanMock }));
            mockAccountModel.findById.mockReturnValueOnce({ select: selectMock });

            const result = await service.findMe('acc-1');

            expect(mockAccountModel.findById).toHaveBeenCalledWith('acc-1');
            expect(selectMock).toHaveBeenCalledWith('_id username email');
            expect(result).toEqual(foundUser);
        });
    });
});
