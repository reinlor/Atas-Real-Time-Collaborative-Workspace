import { jest, describe, expect, it, beforeEach } from '@jest/globals';
import express from 'express';
import request from 'supertest';

const mockService = {
    createAccount: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
    loginAccount: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
    googleAccount: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
    verifyAccount: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
    resetPasswordLink: jest.fn<(...args: unknown[]) => Promise<void>>(),
    resetPassword: jest.fn<(...args: unknown[]) => Promise<void>>(),
    findMe: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
    searchUsers: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
};

const mockLogger = {
    child: jest.fn(() => mockLogger),
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
};

const passthrough = (req: express.Request, _res: express.Response, next: express.NextFunction) => {
    req.user = { id: 'current-user' };
    next();
};

jest.unstable_mockModule('../../../src/modules/account/account.service.js', () => mockService);
jest.unstable_mockModule('../../../src/shared/utils/index.js', () => ({
    logger: mockLogger,
    sanitizedError: (err: unknown) => (err instanceof Error ? err.message : String(err)),
}));
jest.unstable_mockModule('../../../src/middleware/auth.js', () => ({
    default: passthrough,
}));
jest.unstable_mockModule('../../../src/middleware/rateLimit.js', () => ({
    apiRateLimiter: passthrough,
    authRateLimiter: passthrough,
    loginRateLimiter: passthrough,
    registerRateLimiter: passthrough,
}));
jest.unstable_mockModule('../../../src/routes/health.routes.js', () => ({
    default: express.Router(),
}));

const { default: apiRouter } = await import('../../../src/routes/index.js');
const { AppError, errorHandler } = await import('../../../src/middleware/errorHandler.js');

const app = express();
app.use(express.json());
app.use('/api', apiRouter);
app.use(errorHandler);

beforeEach(() => {
    jest.clearAllMocks();
});

describe('Account Routes (account.routes.ts)', () => {
    it('GET /api/account/search returns public matching users', async () => {
        const users = [{ _id: 'acc-2', username: 'alice2', email: 'alice2@example.com' }];
        mockService.searchUsers.mockResolvedValueOnce(users);

        const res = await request(app).get('/api/account/search?q=alice');

        expect(res.status).toBe(200);
        expect(mockService.searchUsers).toHaveBeenCalledWith('alice', expect.any(String));
        expect(res.body).toEqual({ success: true, data: { users } });
    });

    it('GET /api/account/search rejects short queries', async () => {
        const res = await request(app).get('/api/account/search?q=a');
        expect(res.status).toBe(400);
        expect(mockService.searchUsers).not.toHaveBeenCalled();
    });

    it('POST /api/account/register creates an account and returns 201', async () => {
        const created = { _id: 'acc-1', username: 'alice', email: 'alice@example.com' };
        mockService.createAccount.mockResolvedValueOnce(created);

        const res = await request(app)
            .post('/api/account/register')
            .send({ username: 'alice', password: 'password123', email: 'alice@example.com' });

        expect(res.status).toBe(201);
        expect(res.body).toEqual({
            success: true,
            data: created,
        });
    });

    it('POST /api/account/login sets token cookie and returns 200', async () => {
        const user = { _id: 'acc-1', username: 'alice', email: 'alice@example.com' };
        mockService.loginAccount.mockResolvedValueOnce({
            token: 'jwt-123',
            isProduction: false,
            user,
            isVerified: true,
        });

        const res = await request(app)
            .post('/api/account/login')
            .send({ email: 'alice@example.com', password: 'password123' });

        expect(res.status).toBe(200);
        expect(res.headers['set-cookie']?.[0]).toContain('token=jwt-123');
        expect(res.body).toEqual({ success: true, data: user });
    });

    it('POST /api/account/auth/google sets token cookie and returns 200', async () => {
        const data = { _id: 'acc-g1', username: 'G User', email: 'g@example.com' };
        mockService.googleAccount.mockResolvedValueOnce({
            token: 'google-jwt',
            isProduction: false,
            data,
        });

        const res = await request(app)
            .post('/api/account/auth/google')
            .send({ code: 'auth-code' });

        expect(res.status).toBe(200);
        expect(res.headers['set-cookie']?.[0]).toContain('token=google-jwt');
        expect(res.body).toEqual({ success: true, data });
    });

    it('POST /api/account/verify returns 200 with verified user', async () => {
        const data = { _id: 'acc-1', username: 'alice', email: 'alice@example.com' };
        mockService.verifyAccount.mockResolvedValueOnce({ data, isVerified: true });

        const res = await request(app)
            .post('/api/account/verify')
            .send({ token: 'verify-tok' });

        expect(res.status).toBe(200);
        expect(res.body).toEqual({ success: true, data });
    });

    it('POST /api/account/forgotPass returns 200 success', async () => {
        mockService.resetPasswordLink.mockResolvedValueOnce(undefined);

        const res = await request(app)
            .post('/api/account/forgotPass')
            .send({ email: 'alice@example.com' });

        expect(res.status).toBe(200);
        expect(res.body).toEqual({
            success: true,
            data: {
                message: 'Password reset link sent',
            },
        });
    });

    it('POST /api/account/newPass returns 200 confirmation message', async () => {
        mockService.resetPassword.mockResolvedValueOnce(undefined);

        const res = await request(app)
            .post('/api/account/newPass')
            .send({
                token: 'reset-tok',
                newPassword: 'newpassword1',
                confirmPassword: 'newpassword1',
            });

        expect(res.status).toBe(200);
        expect(res.body).toEqual({
            success: true,
            data: {
                message: 'password successfully changed',
            },
        });
    });

    it('propagates AppError from service through errorHandler', async () => {
        mockService.loginAccount.mockRejectedValueOnce(
            new AppError('Invalid email or password', 401),
        );

        const res = await request(app)
            .post('/api/account/login')
            .send({ email: 'alice@example.com', password: 'wrong' });

        expect(res.status).toBe(401);
        expect(res.body).toEqual({
            success: false,
            error: {
                code: 'UNAUTHORIZED',
                message: 'Invalid email or password',
            },
        });
    });
});
