import { jest } from '@jest/globals';

const MOCK_REDIS_URL = 'redis://127.0.0.1:6379';
const eventHandlers = new Map<string, (...args: unknown[]) => void>();

const mockEnv = {
    REDIS_URL: MOCK_REDIS_URL,
};

interface MockRedisClient {
    isReady: boolean;
    isOpen: boolean;
    on: jest.Mock<(event: string, listener: (...args: unknown[]) => void) => MockRedisClient>;
    connect: jest.Mock<() => Promise<void>>;
    quit: jest.Mock<() => Promise<void>>;
    destroy: jest.Mock<() => void>;
    ping: jest.Mock<() => Promise<string>>;
}

const mockRedisClient: MockRedisClient = {
    isReady: false,
    isOpen: false,
    on: jest.fn((event: string, listener: (...args: unknown[]) => void) => {
        eventHandlers.set(event, listener);
        return mockRedisClient;
    }),
    connect: jest.fn(async () => {
        mockRedisClient.isOpen = true;
        mockRedisClient.isReady = true;
    }),
    quit: jest.fn(async () => {
        mockRedisClient.isOpen = false;
        mockRedisClient.isReady = false;
    }),
    destroy: jest.fn(() => {
        mockRedisClient.isOpen = false;
        mockRedisClient.isReady = false;
    }),
    ping: jest.fn(async () => 'PONG'),
};

const mockCreateClient = jest.fn(() => mockRedisClient);

const mockLogger = {
    child: jest.fn(() => mockLogger),
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
    debug: jest.fn(),
};

const mockSanitizedError = jest.fn((error: unknown) => ({
    name: error instanceof Error ? error.name : 'UnknownError',
    message: '[sanitized]',
}));

jest.unstable_mockModule('redis', () => ({
    createClient: mockCreateClient,
}));

jest.unstable_mockModule('../../src/config/env.js', () => ({
    env: mockEnv,
}));

jest.unstable_mockModule('../../src/shared/utils/index.js', () => ({
    logger: mockLogger,
    sanitizedError: mockSanitizedError,
}));

const {
    redisClient,
    redisConnect,
    redisDisconnect,
    isRedisConnected,
} = await import('../../src/config/db.js'.replace('db.js', 'redis.js'));

// Capture the initial options passed to createClient at module load
const capturedClientOptions = (mockCreateClient.mock.calls[0] as unknown[] | undefined)?.[0] as {
    url: string;
    socket: {
        connectTimeout: number;
        reconnectStrategy: (retries: number) => number | Error;
    };
};

beforeEach(() => {
    mockRedisClient.isReady = false;
    mockRedisClient.isOpen = false;

    mockRedisClient.connect.mockReset();
    mockRedisClient.quit.mockReset();
    mockRedisClient.destroy.mockReset();
    mockRedisClient.ping.mockReset();
    mockRedisClient.on.mockClear();

    mockLogger.child.mockClear();
    mockLogger.info.mockClear();
    mockLogger.warn.mockClear();
    mockLogger.error.mockClear();
    mockLogger.debug.mockClear();
    mockSanitizedError.mockClear();

    mockRedisClient.connect.mockImplementation(async () => {
        mockRedisClient.isOpen = true;
        mockRedisClient.isReady = true;
    });

    mockRedisClient.quit.mockImplementation(async () => {
        mockRedisClient.isOpen = false;
        mockRedisClient.isReady = false;
    });

    mockRedisClient.destroy.mockImplementation(() => {
        mockRedisClient.isOpen = false;
        mockRedisClient.isReady = false;
    });

    mockRedisClient.ping.mockImplementation(async () => 'PONG');
});

afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
});

describe('Redis Connection Module', () => {
    describe('Client Initialization & Reconnect Strategy', () => {
        it('initializes the Redis client with expected URL and socket timeout', () => {
            expect(redisClient).toBe(mockRedisClient);
            expect(capturedClientOptions).toBeDefined();
            expect(capturedClientOptions.url).toBe(MOCK_REDIS_URL);
            expect(capturedClientOptions.socket.connectTimeout).toBe(5_000);
        });

        it('calculates exponential backoff with jitter before max startup retries', () => {
            jest.spyOn(Math, 'random').mockReturnValue(0.5);
            const { reconnectStrategy } = capturedClientOptions.socket;

            // retries = 0 -> min(1 * 50, 3000) + 50 = 100
            expect(reconnectStrategy(0)).toBe(100);

            // retries = 3 -> min(8 * 50, 3000) + 50 = 450
            expect(reconnectStrategy(3)).toBe(450);

            // retries = 9 -> min(512 * 50, 3000) + 50 = 3050
            expect(reconnectStrategy(9)).toBe(3_050);
        });

        it('returns an Error once MAX_STARTUP_RETRIES (10) is reached before initial ready', () => {
            const { reconnectStrategy } = capturedClientOptions.socket;
            const result = reconnectStrategy(10);

            expect(result).toBeInstanceOf(Error);
            expect((result as Error).message).toBe(
                'Unable to establish initial Redis connection',
            );
        });
    });

    describe('Event Listeners', () => {
        it('registers lifecycle listeners and logs events appropriately', () => {
            expect(eventHandlers.has('ready')).toBe(true);
            expect(eventHandlers.has('end')).toBe(true);
            expect(eventHandlers.has('reconnecting')).toBe(true);
            expect(eventHandlers.has('error')).toBe(true);

            eventHandlers.get('ready')?.();
            expect(mockLogger.info).toHaveBeenCalledWith('Redis ready');

            eventHandlers.get('end')?.();
            expect(mockLogger.warn).toHaveBeenCalledWith('Redis disconnected');

            eventHandlers.get('reconnecting')?.();
            expect(mockLogger.warn).toHaveBeenCalledWith('Redis reconnecting...');

            const sampleError = new Error('ECONNRESET');
            eventHandlers.get('error')?.(sampleError);
            expect(mockLogger.error).toHaveBeenCalledWith(
                { err: sampleError },
                'Redis client error',
            );
        });
    });

    describe('redisConnect', () => {
        it('connects when client is neither ready nor open', async () => {
            await redisConnect();

            expect(mockRedisClient.connect).toHaveBeenCalledTimes(1);
            expect(mockRedisClient.isReady).toBe(true);
        });

        it('returns immediately if client is already ready', async () => {
            mockRedisClient.isReady = true;

            await redisConnect();

            expect(mockRedisClient.connect).not.toHaveBeenCalled();
        });

        it('returns immediately if socket is already open', async () => {
            mockRedisClient.isOpen = true;

            await redisConnect();

            expect(mockRedisClient.connect).not.toHaveBeenCalled();
        });

        it('deduplicates concurrent connection calls', async () => {
            let resolveConnect!: () => void;
            mockRedisClient.connect.mockImplementationOnce(
                () =>
                    new Promise<void>((resolve) => {
                        resolveConnect = () => {
                            mockRedisClient.isOpen = true;
                            mockRedisClient.isReady = true;
                            resolve();
                        };
                    }),
            );

            const p1 = redisConnect();
            const p2 = redisConnect();

            expect(mockRedisClient.connect).toHaveBeenCalledTimes(1);

            resolveConnect();
            await Promise.all([p1, p2]);
        });

        it('logs sanitized error, resets connectPromise, and rethrows on failure', async () => {
            const connectError = new Error('Connection refused');
            mockRedisClient.connect.mockRejectedValueOnce(connectError);

            await expect(redisConnect()).rejects.toThrow('Connection refused');

            expect(mockSanitizedError).toHaveBeenCalledWith(connectError);
            expect(mockLogger.error).toHaveBeenCalledWith(
                { err: { name: 'Error', message: '[sanitized]' } },
                'Failed to initialize Redis connection',
            );

            // Subsequent call should retry cleanly since connectPromise was reset
            await redisConnect();
            expect(mockRedisClient.connect).toHaveBeenCalledTimes(2);
        });
    });

    describe('redisDisconnect', () => {
        it('no-ops if client is not open', async () => {
            mockRedisClient.isOpen = false;

            await redisDisconnect();

            expect(mockRedisClient.quit).not.toHaveBeenCalled();
            expect(mockRedisClient.destroy).not.toHaveBeenCalled();
        });

        it('gracefully quits an open connection', async () => {
            mockRedisClient.isOpen = true;
            mockRedisClient.isReady = true;

            await redisDisconnect();

            expect(mockRedisClient.quit).toHaveBeenCalledTimes(1);
            expect(mockRedisClient.destroy).not.toHaveBeenCalled();
        });

        it('forces destroy if quit throws an error', async () => {
            mockRedisClient.isOpen = true;
            const quitError = new Error('Quit failed');
            mockRedisClient.quit.mockRejectedValueOnce(quitError);

            await redisDisconnect();

            expect(mockSanitizedError).toHaveBeenCalledWith(quitError);
            expect(mockLogger.error).toHaveBeenCalledWith(
                { err: { name: 'Error', message: '[sanitized]' } },
                'Redis shutdown failed, forcing disconnect',
            );
            expect(mockRedisClient.destroy).toHaveBeenCalledTimes(1);
        });

        it('forces destroy if quit times out after 5 seconds', async () => {
            jest.useFakeTimers();
            mockRedisClient.isOpen = true;
            mockRedisClient.quit.mockImplementationOnce(
                () => new Promise<void>(() => undefined), // Never resolves
            );

            const disconnectPromise = redisDisconnect();
            await jest.advanceTimersByTimeAsync(5_000);
            await disconnectPromise;

            expect(mockLogger.error).toHaveBeenCalledWith(
                { err: { name: 'Error', message: '[sanitized]' } },
                'Redis shutdown failed, forcing disconnect',
            );
            expect(mockRedisClient.destroy).toHaveBeenCalledTimes(1);
        });

        it('catches and debug-logs if forced destroy also throws', async () => {
            mockRedisClient.isOpen = true;
            const quitError = new Error('Quit failed');
            const destroyError = new Error('Destroy failed');

            mockRedisClient.quit.mockRejectedValueOnce(quitError);
            mockRedisClient.destroy.mockImplementationOnce(() => {
                throw destroyError;
            });

            await expect(redisDisconnect()).resolves.toBeUndefined();

            expect(mockLogger.debug).toHaveBeenCalledWith(
                { err: { name: 'Error', message: '[sanitized]' } },
                'Failed to destroy Redis client during forced disconnect',
            );
        });
    });

    describe('isRedisConnected', () => {
        it('returns false immediately when client is not ready', async () => {
            mockRedisClient.isReady = false;

            const result = await isRedisConnected();

            expect(result).toBe(false);
            expect(mockRedisClient.ping).not.toHaveBeenCalled();
        });

        it('returns true when client is ready and ping responds with PONG', async () => {
            mockRedisClient.isReady = true;
            mockRedisClient.ping.mockResolvedValueOnce('PONG');

            const result = await isRedisConnected();

            expect(result).toBe(true);
            expect(mockRedisClient.ping).toHaveBeenCalledTimes(1);
        });

        it('returns false when ping responds with an unexpected value', async () => {
            mockRedisClient.isReady = true;
            mockRedisClient.ping.mockResolvedValueOnce('UNEXPECTED');

            const result = await isRedisConnected();

            expect(result).toBe(false);
        });

        it('logs warning and returns false when ping throws an error', async () => {
            mockRedisClient.isReady = true;
            const pingError = new Error('Broken pipe');
            mockRedisClient.ping.mockRejectedValueOnce(pingError);

            const result = await isRedisConnected();

            expect(result).toBe(false);
            expect(mockSanitizedError).toHaveBeenCalledWith(pingError);
            expect(mockLogger.warn).toHaveBeenCalledWith(
                { err: { name: 'Error', message: '[sanitized]' } },
                'Redis health check failed',
            );
        });

        it('logs warning and returns false when ping times out after 2 seconds', async () => {
            jest.useFakeTimers();
            mockRedisClient.isReady = true;
            mockRedisClient.ping.mockImplementationOnce(
                () => new Promise<string>(() => undefined), // Never resolves
            );

            const healthCheckPromise = isRedisConnected();
            await jest.advanceTimersByTimeAsync(2_000);
            const result = await healthCheckPromise;

            expect(result).toBe(false);
            expect(mockLogger.warn).toHaveBeenCalledWith(
                { err: { name: 'Error', message: '[sanitized]' } },
                'Redis health check failed',
            );
        });
    });
});