import { jest, describe, expect, it, beforeEach } from '@jest/globals';
import type { Request, Response, NextFunction } from 'express';
import { AUTH_COOKIE_NAME } from '../../../src/shared/utils/cookie.js';

const mockService = {
    createAccount: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
    loginAccount: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
    googleAccount: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
    verifyAccount: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
    resetPasswordLink: jest.fn<(...args: unknown[]) => Promise<void>>(),
    resetPassword: jest.fn<(...args: unknown[]) => Promise<void>>(),
    findMe: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
};

jest.unstable_mockModule('../../../src/modules/account/account.service.js', () => mockService);

const controller = await import('../../../src/modules/account/account.controller.js');

function createMockRes() {
    const res = {
        status: jest.fn(),
        json: jest.fn(),
        cookie: jest.fn(),
        clearCookie: jest.fn(),
    } as unknown as Response;
    (res.status as jest.Mock).mockReturnValue(res);
    (res.json as jest.Mock).mockReturnValue(res);
    (res.cookie as jest.Mock).mockReturnValue(res);
    return res;
}

beforeEach(() => {
    jest.clearAllMocks();
});

describe('Account Controller (account.controller.ts)', () => {
    describe('createUser', () => {
        it('returns 201 with created user payload', async () => {
            const req = {
                body: { username: 'alice', password: 'password123', email: 'alice@example.com' },
            } as Request;
            const res = createMockRes();
            const next = jest.fn() as NextFunction;
            const created = { _id: 'acc-1', username: 'alice', email: 'alice@example.com' };
            mockService.createAccount.mockResolvedValueOnce(created);

            await controller.createUser(req, res, next);

            expect(mockService.createAccount).toHaveBeenCalledWith({
                username: 'alice',
                password: 'password123',
                email: 'alice@example.com',
            });
            expect(res.status).toHaveBeenCalledWith(201);
            expect(res.json).toHaveBeenCalledWith({
                success: true,
                data: created,
            });
            expect(next).not.toHaveBeenCalled();
        });

        it('forwards service errors to next', async () => {
            const req = { body: {} } as Request;
            const res = createMockRes();
            const next = jest.fn() as NextFunction;
            const err = new Error('Conflict');
            mockService.createAccount.mockRejectedValueOnce(err);

            await controller.createUser(req, res, next);

            expect(next).toHaveBeenCalledWith(err);
        });
    });

    describe('loginUser', () => {
        it('returns 200 emailSent: true when account is not verified', async () => {
            const req = { body: { email: 'alice@example.com', password: 'secret' } } as Request;
            const res = createMockRes();
            const next = jest.fn() as NextFunction;
            mockService.loginAccount.mockResolvedValueOnce({ isVerified: false });

            await controller.loginUser(req, res, next);

            expect(res.cookie).not.toHaveBeenCalled();
            expect(res.status).toHaveBeenCalledWith(200);
            expect(res.json).toHaveBeenCalledWith({
                success: true,
                data: {
                    emailSent: true,
                },
            });
        });

        it('sets auth cookie and returns 200 user payload when verified (non-production)', async () => {
            const req = { body: { email: 'alice@example.com', password: 'secret' } } as Request;
            const res = createMockRes();
            const next = jest.fn() as NextFunction;
            const user = { _id: 'acc-1', username: 'alice', email: 'alice@example.com' };
            mockService.loginAccount.mockResolvedValueOnce({
                token: 'jwt-123',
                isProduction: false,
                user,
                isVerified: true,
            });

            await controller.loginUser(req, res, next);

            expect(res.cookie).toHaveBeenCalledWith('token', 'jwt-123', {
                httpOnly: true,
                secure: false,
                sameSite: 'lax',
                path: '/',
                maxAge: 7 * 24 * 60 * 60 * 1000,
            });
            expect(res.status).toHaveBeenCalledWith(200);
            expect(res.json).toHaveBeenCalledWith({
                success: true,
                data: user,
            });
        });

        it('sets secure sameSite=none cookie in production', async () => {
            const previousNodeEnv = process.env.NODE_ENV;
            process.env.NODE_ENV = 'production';
            const req = { body: { email: 'alice@example.com', password: 'secret' } } as Request;
            const res = createMockRes();
            const next = jest.fn() as NextFunction;
            const user = { _id: 'acc-1', username: 'alice', email: 'alice@example.com' };
            mockService.loginAccount.mockResolvedValueOnce({
                token: 'jwt-123',
                isProduction: true,
                user,
                isVerified: true,
            });

            await controller.loginUser(req, res, next);

            expect(res.cookie).toHaveBeenCalledWith(
                AUTH_COOKIE_NAME,
                'jwt-123',
                expect.objectContaining({
                    secure: true,
                    sameSite: 'none',
                }),
            );
            if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
            else process.env.NODE_ENV = previousNodeEnv;
        });

        it('forwards errors to next', async () => {
            const req = { body: {} } as Request;
            const res = createMockRes();
            const next = jest.fn() as NextFunction;
            const err = new Error('Invalid');
            mockService.loginAccount.mockRejectedValueOnce(err);

            await controller.loginUser(req, res, next);

            expect(next).toHaveBeenCalledWith(err);
        });
    });

    describe('logoutUser', () => {
        it('clears token cookie and returns 200 success', async () => {
            const req = {} as Request;
            const res = createMockRes();
            const next = jest.fn() as NextFunction;

            await controller.logoutUser(req, res, next);

            expect(res.clearCookie).toHaveBeenCalledWith(AUTH_COOKIE_NAME, {
                httpOnly: true,
                secure: false,
                sameSite: 'lax',
                path: '/',
            });
            expect(res.status).toHaveBeenCalledWith(200);
            expect(res.json).toHaveBeenCalledWith({
                success: true,
                data: {
                    message: 'Logged out successfully',
                },
            });
        });
    });

    describe('googleLogin', () => {
        it('sets 30-day token cookie and returns 200 user data', async () => {
            const req = { body: { code: 'google-code' } } as Request;
            const res = createMockRes();
            const next = jest.fn() as NextFunction;
            const data = { _id: 'acc-g1', username: 'G User', email: 'g@example.com' };
            mockService.googleAccount.mockResolvedValueOnce({
                token: 'google-jwt',
                isProduction: false,
                data,
            });

            await controller.googleLogin(req, res, next);

            expect(mockService.googleAccount).toHaveBeenCalledWith('google-code');
            expect(res.cookie).toHaveBeenCalledWith(AUTH_COOKIE_NAME, 'google-jwt', {
                httpOnly: true,
                secure: false,
                sameSite: 'lax',
                path: '/',
                maxAge: 30 * 24 * 60 * 60 * 1000,
            });
            expect(res.status).toHaveBeenCalledWith(200);
            expect(res.json).toHaveBeenCalledWith({
                success: true,
                data,
            });
        });

        it('forwards errors to next', async () => {
            const req = { body: {} } as Request;
            const res = createMockRes();
            const next = jest.fn() as NextFunction;
            const err = new Error('Missing code');
            mockService.googleAccount.mockRejectedValueOnce(err);

            await controller.googleLogin(req, res, next);

            expect(next).toHaveBeenCalledWith(err);
        });
    });

    describe('verifyUser', () => {
        it('verifies token and returns 200 user data', async () => {
            const req = { body: { token: 'verify-tok' } } as Request;
            const res = createMockRes();
            const next = jest.fn() as NextFunction;
            const userData = { _id: 'acc-1', username: 'alice', email: 'alice@example.com' };
            mockService.verifyAccount.mockResolvedValueOnce({ data: userData, isVerified: true });

            await controller.verifyUser(req, res, next);

            expect(mockService.verifyAccount).toHaveBeenCalledWith('verify-tok');
            expect(res.status).toHaveBeenCalledWith(200);
            expect(res.json).toHaveBeenCalledWith({
                success: true,
                data: userData,
            });
        });

        it('forwards errors to next', async () => {
            const req = { body: {} } as Request;
            const res = createMockRes();
            const next = jest.fn() as NextFunction;
            const err = new Error('Bad token');
            mockService.verifyAccount.mockRejectedValueOnce(err);

            await controller.verifyUser(req, res, next);

            expect(next).toHaveBeenCalledWith(err);
        });
    });

    describe('forgotPassLink', () => {
        it('calls resetPasswordLink and returns 200 success', async () => {
            const req = { body: { email: 'alice@example.com' } } as Request;
            const res = createMockRes();
            const next = jest.fn() as NextFunction;
            mockService.resetPasswordLink.mockResolvedValueOnce(undefined);

            await controller.forgotPassLink(req, res, next);

            expect(mockService.resetPasswordLink).toHaveBeenCalledWith('alice@example.com');
            expect(res.status).toHaveBeenCalledWith(200);
            expect(res.json).toHaveBeenCalledWith({
                success: true,
                data: {
                    message: 'Password reset link sent',
                },
            });
        });

        it('forwards errors to next', async () => {
            const req = { body: { email: 'alice@example.com' } } as Request;
            const res = createMockRes();
            const next = jest.fn() as NextFunction;
            const err = new Error('Mail failure');
            mockService.resetPasswordLink.mockRejectedValueOnce(err);

            await controller.forgotPassLink(req, res, next);

            expect(next).toHaveBeenCalledWith(err);
        });
    });

    describe('forgotPass', () => {
        it('calls resetPassword and returns 200 confirmation message', async () => {
            const req = {
                body: {
                    token: 'reset-tok',
                    newPassword: 'newpassword1',
                    confirmPassword: 'newpassword1',
                },
            } as Request;
            const res = createMockRes();
            const next = jest.fn() as NextFunction;
            mockService.resetPassword.mockResolvedValueOnce(undefined);

            await controller.forgotPass(req, res, next);

            expect(mockService.resetPassword).toHaveBeenCalledWith({
                token: 'reset-tok',
                newPassword: 'newpassword1',
                confirmPassword: 'newpassword1',
            });
            expect(res.status).toHaveBeenCalledWith(200);
            expect(res.json).toHaveBeenCalledWith({
                success: true,
                data: {
                    message: 'password successfully changed',
                },
            });
        });

        it('forwards errors to next', async () => {
            const req = { body: {} } as Request;
            const res = createMockRes();
            const next = jest.fn() as NextFunction;
            const err = new Error('Reset failed');
            mockService.resetPassword.mockRejectedValueOnce(err);

            await controller.forgotPass(req, res, next);

            expect(next).toHaveBeenCalledWith(err);
        });
    });

    describe('getMe', () => {
        it('returns 404 when req.user is missing', async () => {
            const req = {} as Request;
            const res = createMockRes();
            const next = jest.fn() as NextFunction;

            await controller.getMe(req, res, next);

            expect(mockService.findMe).not.toHaveBeenCalled();
            expect(res.status).toHaveBeenCalledWith(404);
            expect(res.json).toHaveBeenCalledWith({
                success: false,
                error: {
                    code: 'NOT_FOUND',
                    message: 'user not found',
                },
            });
        });

        it('returns 200 with current user when req.user is set', async () => {
            const req = { user: { id: 'acc-1' } } as Request;
            const res = createMockRes();
            const next = jest.fn() as NextFunction;
            mockService.findMe.mockResolvedValueOnce({
                _id: 'acc-1',
                username: 'alice',
                email: 'alice@example.com',
            });

            await controller.getMe(req, res, next);

            expect(mockService.findMe).toHaveBeenCalledWith('acc-1');
            expect(res.status).toHaveBeenCalledWith(200);
            expect(res.json).toHaveBeenCalledWith({
                success: true,
                data: {
                    _id: 'acc-1',
                    username: 'alice',
                    email: 'alice@example.com',
                },
            });
        });

        it('forwards errors to next', async () => {
            const req = { user: { id: 'acc-1' } } as Request;
            const res = createMockRes();
            const next = jest.fn() as NextFunction;
            const err = new Error('Not found');
            mockService.findMe.mockRejectedValueOnce(err);

            await controller.getMe(req, res, next);

            expect(next).toHaveBeenCalledWith(err);
        });
    });
});
