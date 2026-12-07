import { describe, expect, it } from '@jest/globals';
import { accountZodSchema } from '../../../src/modules/account/account.schema.js';

describe('Account Zod Schema (account.schema.ts)', () => {
    const validInput = {
        username: 'johndoe',
        password: 'password123',
        email: 'John.Doe@Example.COM',
    };

    it('accepts valid input, trims username, lowercases email, and defaults isVerified to false', () => {
        const result = accountZodSchema.safeParse({
            username: '  johndoe  ',
            password: 'password123',
            email: 'John.Doe@Example.COM',
        });

        expect(result.success).toBe(true);
        if (result.success) {
            expect(result.data).toEqual({
                username: 'johndoe',
                password: 'password123',
                email: 'john.doe@example.com',
                isVerified: false,
            });
        }
    });

    it('preserves explicit isVerified value', () => {
        const result = accountZodSchema.safeParse({
            ...validInput,
            isVerified: true,
        });

        expect(result.success).toBe(true);
        if (result.success) {
            expect(result.data.isVerified).toBe(true);
        }
    });

    describe('username validation', () => {
        it('rejects username shorter than 3 characters after trimming', () => {
            const result = accountZodSchema.safeParse({
                ...validInput,
                username: '  ab  ',
            });

            expect(result.success).toBe(false);
        });

        it('rejects username longer than 20 characters', () => {
            const result = accountZodSchema.safeParse({
                ...validInput,
                username: 'a'.repeat(21),
            });

            expect(result.success).toBe(false);
        });
    });

    describe('password validation', () => {
        it('rejects password shorter than 8 characters', () => {
            const result = accountZodSchema.safeParse({
                ...validInput,
                password: 'short',
            });

            expect(result.success).toBe(false);
        });
    });

    describe('email validation', () => {
        it('rejects invalid email format', () => {
            const result = accountZodSchema.safeParse({
                ...validInput,
                email: 'not-an-email',
            });

            expect(result.success).toBe(false);
        });
    });
});
