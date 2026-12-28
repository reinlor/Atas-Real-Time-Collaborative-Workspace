import { jest } from '@jest/globals';

const MOCK_MONGODB_URI = 'mongodb://127.0.0.1:27017/mock-db';
const eventHandlers = new Map<string, (...args: unknown[]) => void>();

const mockEnv = {
    MONGODB_URI: MOCK_MONGODB_URI,
    NODE_ENV: 'test'
};

const mockConnection = {
    host: 'localhost',
    readyState: 0,
    removeAllListeners: jest.fn(() => {
        eventHandlers.clear();
        return mockConnection;
    }),
    on: jest.fn((event: string, listener: (...args: unknown[]) => void) => {
        eventHandlers.set(event, listener);
        return mockConnection;
    }),
};

const mockMongoose = {
    connection: mockConnection,
    connect: jest.fn(async (..._args: unknown[]): Promise<unknown> => {
        mockConnection.readyState = 1;
        return mockMongoose;
    }),
    disconnect: jest.fn(async (): Promise<void> => {
        mockConnection.readyState = 0;
    }),
};

const mockLogger = {
    child: jest.fn(() => mockLogger),
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
};

const mockSanitizedError = jest.fn((error: unknown) => ({
    name: error instanceof Error ? error.name : 'UnknownError',
    message: '[sanitized]',
}));

jest.unstable_mockModule('mongoose', () => ({
    default: mockMongoose,
}));

jest.unstable_mockModule('../../src/config/env.js', () => ({
    env: mockEnv,
}));

jest.unstable_mockModule('../../src/shared/utils/index.js', () => ({
    logger: mockLogger,
    sanitizedError: mockSanitizedError,
}));

const { mongoConnect, mongoDisconnect, isMongoConnected } = await import(
    '../../src/config/db.js'
);

interface GlobalMongooseCache {
    conn: unknown | null;
    promise: Promise<unknown> | null;
    disconnectPromise?: Promise<void> | null;
}

function getGlobalDbCache(): GlobalMongooseCache | undefined {
    return (globalThis as { mongooseCache?: GlobalMongooseCache }).mongooseCache;
}

function resetGlobalDbCache(): void {
    const cache = getGlobalDbCache();
    if (cache) {
        cache.conn = null;
        cache.promise = null;
        cache.disconnectPromise = null;
    }
}

beforeEach(() => {
    resetGlobalDbCache();

    mockEnv.MONGODB_URI = MOCK_MONGODB_URI;
    mockEnv.NODE_ENV = 'test';

    mockConnection.readyState = 0;
    mockMongoose.connect.mockReset();
    mockMongoose.disconnect.mockReset();
    mockConnection.on.mockClear();
    mockConnection.removeAllListeners.mockClear();

    mockLogger.child.mockClear();
    mockLogger.info.mockClear();
    mockLogger.warn.mockClear();
    mockLogger.error.mockClear();
    mockSanitizedError.mockClear();

    mockMongoose.connect.mockImplementation(async () => {
        mockConnection.readyState = 1;
        return mockMongoose;
    });

    mockMongoose.disconnect.mockImplementation(async () => {
        mockConnection.readyState = 0;
    });
});

describe('Database Connection Module', () => {
    describe('Connection Event Listeners', () => {
        it('registers lifecycle listeners and logs events appropriately', () => {
            expect(eventHandlers.has('connected')).toBe(true);
            expect(eventHandlers.has('disconnected')).toBe(true);
            expect(eventHandlers.has('reconnected')).toBe(true);
            expect(eventHandlers.has('error')).toBe(true);

            eventHandlers.get('connected')?.();
            expect(mockLogger.info).toHaveBeenCalledWith('MongoDB connected');

            eventHandlers.get('disconnected')?.();
            expect(mockLogger.warn).toHaveBeenCalledWith('MongoDB disconnected');

            eventHandlers.get('reconnected')?.();
            expect(mockLogger.info).toHaveBeenCalledWith('MongoDB reconnected');

            const sampleError = new Error('Socket closed');
            eventHandlers.get('error')?.(sampleError);
            expect(mockLogger.error).toHaveBeenCalledWith(
                { err: sampleError },
                'MongoDB connection error',
            );
        });
    });

    describe('mongoConnect', () => {
        it('connects successfully with trimmed URI and non-production options', async () => {
            mockEnv.MONGODB_URI = `  ${MOCK_MONGODB_URI}  `;
            mockEnv.NODE_ENV = 'test';

            const db = await mongoConnect();

            expect(mockMongoose.connect).toHaveBeenCalledTimes(1);
            expect(mockMongoose.connect).toHaveBeenCalledWith(
                MOCK_MONGODB_URI,
                {
                    bufferCommands: false,
                    maxPoolSize: 10,
                    serverSelectionTimeoutMS: 30_000,
                    socketTimeoutMS: 0,
                    autoIndex: true,
                    retryWrites: false,
                },
            );
            expect(db).toBe(mockMongoose);
        });

        it('disables autoIndex when NODE_ENV is production', async () => {
            mockEnv.NODE_ENV = 'production';

            await mongoConnect();

            expect(mockMongoose.connect).toHaveBeenCalledWith(
                MOCK_MONGODB_URI,
                expect.objectContaining({
                    autoIndex: false,
                }),
            );
        });

        it('returns cached connection when already connected without reconnecting', async () => {
            const first = await mongoConnect();
            const second = await mongoConnect();

            expect(first).toBe(mockMongoose);
            expect(second).toBe(mockMongoose);
            expect(mockMongoose.connect).toHaveBeenCalledTimes(1);
        });

        it('deduplicates concurrent connection attempts', async () => {
            let resolveConnect!: (value: unknown) => void;
            mockMongoose.connect.mockImplementationOnce(
                () =>
                    new Promise((resolve) => {
                        resolveConnect = resolve;
                    }),
            );

            const p1 = mongoConnect();
            const p2 = mongoConnect();

            expect(mockMongoose.connect).toHaveBeenCalledTimes(1);

            mockConnection.readyState = 1;
            resolveConnect(mockMongoose);

            const [res1, res2] = await Promise.all([p1, p2]);
            expect(res1).toBe(mockMongoose);
            expect(res2).toBe(mockMongoose);
        });

        it('adopts an existing active connection when cache is empty', async () => {
            mockConnection.readyState = 1;

            const db = await mongoConnect();

            expect(db).toBe(mockMongoose);
            expect(mockMongoose.connect).not.toHaveBeenCalled();
            expect(getGlobalDbCache()?.conn).toBe(mockMongoose);
        });

        it('throws if mongoose is already connecting externally (readyState === 2)', async () => {
            mockConnection.readyState = 2;

            await expect(mongoConnect()).rejects.toThrow(
                'MongoDB is already connecting outside the database connection manager.',
            );
            expect(mockMongoose.connect).not.toHaveBeenCalled();
        });

        it('throws if mongoose is currently disconnecting (readyState === 3)', async () => {
            mockConnection.readyState = 3;

            await expect(mongoConnect()).rejects.toThrow(
                'MongoDB is still disconnecting; retry the connection after it completes.',
            );
            expect(mockMongoose.connect).not.toHaveBeenCalled();
        });

        it('waits for an in-flight disconnect before connecting', async () => {
            await mongoConnect();
            mockMongoose.connect.mockClear();

            let resolveDisconnect!: () => void;
            mockMongoose.disconnect.mockImplementationOnce(
                () =>
                    new Promise<void>((resolve) => {
                        resolveDisconnect = () => {
                            mockConnection.readyState = 0;
                            resolve();
                        };
                    }),
            );

            const disconnectPromise = mongoDisconnect();
            const reconnectPromise = mongoConnect();

            // Connect should not fire until disconnect finishes
            expect(mockMongoose.connect).not.toHaveBeenCalled();

            resolveDisconnect();
            await disconnectPromise;
            const db = await reconnectPromise;

            expect(mockMongoose.connect).toHaveBeenCalledTimes(1);
            expect(db).toBe(mockMongoose);
        });

        it('logs sanitized error, clears cache, and rethrows on connection failure', async () => {
            const connectionError = new Error('Authentication failed');
            mockMongoose.connect.mockRejectedValueOnce(connectionError);

            await expect(mongoConnect()).rejects.toThrow('Authentication failed');

            expect(mockSanitizedError).toHaveBeenCalledWith(connectionError);
            expect(mockLogger.error).toHaveBeenCalledWith(
                { error: { name: 'Error', message: '[sanitized]' } },
                'Database connection error',
            );
            expect(getGlobalDbCache()?.conn).toBeNull();
            expect(getGlobalDbCache()?.promise).toBeNull();
        });
    });

    describe('mongoDisconnect', () => {
        it('disconnects an active connection, clears cache, and logs info', async () => {
            await mongoConnect();
            await mongoDisconnect();

            expect(mockMongoose.disconnect).toHaveBeenCalledTimes(1);
            expect(getGlobalDbCache()?.conn).toBeNull();
            expect(getGlobalDbCache()?.promise).toBeNull();
            expect(mockLogger.info).toHaveBeenCalledWith(
                'Database disconnected successfully',
            );
        });

        it('no-ops cleanly when already disconnected (readyState === 0)', async () => {
            mockConnection.readyState = 0;

            await mongoDisconnect();

            expect(mockMongoose.disconnect).not.toHaveBeenCalled();
            expect(mockLogger.info).not.toHaveBeenCalled();
        });

        it('waits for a pending connection before disconnecting', async () => {
            let resolveConnect!: (value: unknown) => void;
            mockMongoose.connect.mockImplementationOnce(
                () =>
                    new Promise((resolve) => {
                        resolveConnect = (val) => {
                            mockConnection.readyState = 1;
                            resolve(val);
                        };
                    }),
            );

            const connectPromise = mongoConnect();
            const disconnectPromise = mongoDisconnect();

            expect(mockMongoose.disconnect).not.toHaveBeenCalled();

            resolveConnect(mockMongoose);
            await Promise.all([connectPromise, disconnectPromise]);

            expect(mockMongoose.disconnect).toHaveBeenCalledTimes(1);
            expect(mockConnection.readyState).toBe(0);
        });

        it('handles disconnect after a pending connection fails', async () => {
            let rejectConnect!: (reason?: unknown) => void;
            mockMongoose.connect.mockImplementationOnce(
                () =>
                    new Promise((_resolve, reject) => {
                        rejectConnect = reject;
                    }),
            );

            const connectPromise = mongoConnect().catch(() => undefined);
            const disconnectPromise = mongoDisconnect();

            rejectConnect(new Error('Network unreachable'));
            await Promise.all([connectPromise, disconnectPromise]);

            expect(mockMongoose.disconnect).not.toHaveBeenCalled();
        });

        it('deduplicates concurrent disconnect calls', async () => {
            await mongoConnect();

            let resolveDisconnect!: () => void;
            mockMongoose.disconnect.mockImplementationOnce(
                () =>
                    new Promise<void>((resolve) => {
                        resolveDisconnect = () => {
                            mockConnection.readyState = 0;
                            resolve();
                        };
                    }),
            );

            const d1 = mongoDisconnect();
            const d2 = mongoDisconnect();

            expect(mockMongoose.disconnect).toHaveBeenCalledTimes(1);

            resolveDisconnect();
            await Promise.all([d1, d2]);
        });

        it('logs sanitized error, resets cache if readyState is 0, and rethrows on failure', async () => {
            await mongoConnect();
            const disconnectError = new Error('Close timeout');

            mockMongoose.disconnect.mockImplementationOnce(async () => {
                mockConnection.readyState = 0;
                throw disconnectError;
            });

            await expect(mongoDisconnect()).rejects.toThrow('Close timeout');

            expect(mockSanitizedError).toHaveBeenCalledWith(disconnectError);
            expect(mockLogger.error).toHaveBeenCalledWith(
                { error: { name: 'Error', message: '[sanitized]' } },
                'Database disconnection error',
            );
            expect(getGlobalDbCache()?.conn).toBeNull();
        });
    });

    describe('isMongoConnected', () => {
        it('returns true only when readyState is 1', () => {
            mockConnection.readyState = 0;
            expect(isMongoConnected()).toBe(false);

            mockConnection.readyState = 1;
            expect(isMongoConnected()).toBe(true);

            mockConnection.readyState = 2;
            expect(isMongoConnected()).toBe(false);

            mockConnection.readyState = 3;
            expect(isMongoConnected()).toBe(false);
        });
    });
});