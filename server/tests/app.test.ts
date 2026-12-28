import { jest, describe, expect, it, beforeEach } from '@jest/globals';
import express from 'express';
import request from 'supertest';

const mockEnv = {
    NODE_ENV: 'test',
    ORIGIN_URI: 'http://localhost:5173',
};

const mockLogger = {
    child: jest.fn(() => mockLogger),
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
};

const mockSanitizedError = jest.fn((err: unknown) =>
    err instanceof Error ? err.message : String(err),
);

const mockApiRouter = express.Router();
mockApiRouter.get('/health', (_req, res) => {
    res.status(200).json({ ok: true });
});
mockApiRouter.post('/echo', (req, res) => {
    res.status(200).json({ received: req.body });
});
mockApiRouter.get('/crash', () => {
    throw new Error('Unexpected failure');
});

jest.unstable_mockModule('../src/config/env.js', () => ({
    env: mockEnv,
}));

jest.unstable_mockModule('../src/shared/utils/index.js', () => ({
    logger: mockLogger,
    sanitizedError: mockSanitizedError,
}));

jest.unstable_mockModule('../src/routes/index.js', () => ({
    default: mockApiRouter,
}));

const { default: app } = await import('../src/app.js');

beforeEach(() => {
    mockLogger.error.mockClear();
    mockSanitizedError.mockClear();
});

describe('Express App Security & Middleware (app.ts)', () => {
    describe('Helmet security headers', () => {
        it('sets strict CSP and security headers while hiding X-Powered-By', async () => {
            const res = await request(app).get('/api/health');

            expect(res.status).toBe(200);
            expect(res.headers['x-powered-by']).toBeUndefined();
            expect(res.headers['x-content-type-options']).toBe('nosniff');
            expect(res.headers['referrer-policy']).toBe('no-referrer');
            expect(res.headers['cross-origin-resource-policy']).toBe('same-origin');
            expect(res.headers['content-security-policy']).toContain("default-src 'none'");
            expect(res.headers['content-security-policy']).toContain("base-uri 'none'");
            expect(res.headers['content-security-policy']).toContain("form-action 'none'");
            expect(res.headers['content-security-policy']).toContain("frame-ancestors 'none'");
        });

        it('disables HSTS outside of production', async () => {
            const res = await request(app).get('/api/health');

            expect(res.headers['strict-transport-security']).toBeUndefined();
        });
    });

    describe('CORS policy', () => {
        it('allows requests and credentials from the configured ORIGIN_URI', async () => {
            const res = await request(app)
                .get('/api/health')
                .set('Origin', mockEnv.ORIGIN_URI);

            expect(res.status).toBe(200);
            expect(res.headers['access-control-allow-origin']).toBe(mockEnv.ORIGIN_URI);
            expect(res.headers['access-control-allow-credentials']).toBe('true');
        });

        it('never reflects unauthorized origins in Access-Control-Allow-Origin', async () => {
            const res = await request(app)
                .get('/api/health')
                .set('Origin', 'https://unauthorized-attacker.com');

            expect(res.headers['access-control-allow-origin']).not.toBe(
                'https://unauthorized-attacker.com',
            );
        });

        it('responds with 204 to preflight OPTIONS requests', async () => {
            const res = await request(app)
                .options('/api/health')
                .set('Origin', mockEnv.ORIGIN_URI)
                .set('Access-Control-Request-Method', 'POST')
                .set('Access-Control-Request-Headers', 'Content-Type, Authorization');

            expect(res.status).toBe(204);
            expect(res.headers['access-control-allow-origin']).toBe(mockEnv.ORIGIN_URI);
            expect(res.headers['access-control-allow-methods']).toContain('POST');
            expect(res.headers['access-control-allow-headers']).toContain('Authorization');
        });
    });

    describe('Body parsing & Error handling', () => {
        it('parses JSON request bodies', async () => {
            const res = await request(app)
                .post('/api/echo')
                .send({ hello: 'world' });

            expect(res.status).toBe(200);
            expect(res.body).toEqual({ received: { hello: 'world' } });
        });

        it('returns 404 JSON via errorHandler for unknown routes', async () => {
            const res = await request(app).get('/non-existent-route');

            expect(res.status).toBe(404);
            expect(res.body).toEqual({
                success: false,
                error: {
                    code: 'NOT_FOUND',
                    message: 'Cannot find /non-existent-route',
                },
            });
            expect(mockLogger.error).toHaveBeenCalledTimes(1);
        });

        it('returns 500 JSON when an unhandled route error occurs', async () => {
            const res = await request(app).get('/api/crash');

            expect(res.status).toBe(500);
            expect(res.body).toEqual({
                success: false,
                error: {
                    code: 'INTERNAL_ERROR',
                    message: 'Unexpected failure',
                },
            });
            expect(mockLogger.error).toHaveBeenCalledTimes(1);
        });
    });
});