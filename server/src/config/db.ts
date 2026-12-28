import mongoose from "mongoose";
import { env } from "./env.js";
import { logger, sanitizedError } from "@/shared/utils/index.js";

const dbLogger = logger.child({ module: "Database" });

interface CachedConnection {
    conn: typeof mongoose | null;
    promise: Promise<typeof mongoose> | null;
    disconnectPromise: Promise<void> | null;
}

declare global {
    var mongooseCache: CachedConnection | undefined;
    var mongooseListenersRegistered: boolean | undefined;
}

const cached: CachedConnection = globalThis.mongooseCache ?? {
    conn: null,
    promise: null,
    disconnectPromise: null,
};

cached.disconnectPromise ??= null;
globalThis.mongooseCache = cached;

// Event Listeners
mongoose.connection.removeAllListeners();
mongoose.connection.on("connected", () => { dbLogger.info("MongoDB connected"); });
mongoose.connection.on("disconnected", () => { dbLogger.warn("MongoDB disconnected"); });
mongoose.connection.on("reconnected", () => { dbLogger.info("MongoDB reconnected"); });
mongoose.connection.on("error", (err) => { dbLogger.error({ err }, "MongoDB connection error"); });

export const mongoConnect = async (): Promise<typeof mongoose> => {
    const mongoUri = env.MONGODB_URI?.trim();

    if (cached.disconnectPromise) {
        await cached.disconnectPromise;
    }

    if (cached.conn && mongoose.connection.readyState === 1) {
        return cached.conn;
    }

    if (cached.promise) {
        return cached.promise;
    }

    if (mongoose.connection.readyState === 1) {
        cached.conn = mongoose;
        return mongoose;
    }

    if (mongoose.connection.readyState === 2) {
        throw new Error(
            'MongoDB is already connecting outside the database connection manager.',
        );
    }

    if (mongoose.connection.readyState === 3) {
        throw new Error(
            'MongoDB is still disconnecting; retry the connection after it completes.',
        );
    }

    const connectionOptions = {
        bufferCommands: false,
        maxPoolSize: 10,
        serverSelectionTimeoutMS: 30_000,
        socketTimeoutMS: 0,
        autoIndex: env.NODE_ENV !== 'production',
        retryWrites: false,
    };

    let connectionPromise: Promise<typeof mongoose>;

    connectionPromise = mongoose
        .connect(mongoUri, connectionOptions)
        .then((mongooseInstance) => {
            cached.conn = mongooseInstance;
            return mongooseInstance;
        })
        .catch((error: unknown) => {
            if (cached.promise === connectionPromise) {
                cached.conn = null;
                cached.promise = null;
            }

            dbLogger.error(
                { error: sanitizedError(error) },
                'Database connection error',
            );

            throw error;
        })
        .finally(() => {
            if (cached.promise === connectionPromise) {
                cached.promise = null;
            }
        });

    cached.promise = connectionPromise;

    return connectionPromise;
};

export const mongoDisconnect = async (): Promise<void> => {
    if (cached.disconnectPromise) {
        return cached.disconnectPromise;
    }

    let disconnectPromise: Promise<void>;

    disconnectPromise = (async () => {
        const pendingConnection = cached.promise;

        if (pendingConnection) {
            try {
                await pendingConnection;
            } catch {
            }
        }

        if (mongoose.connection.readyState === 0) {
            cached.conn = null;
            cached.promise = null;
            return;
        }

        try {
            await mongoose.disconnect();

            cached.conn = null;
            cached.promise = null;

            dbLogger.info('Database disconnected successfully');
        } catch (error) {
            if ((mongoose.connection.readyState as number) === 0) {
                cached.conn = null;
                cached.promise = null;
            }

            dbLogger.error(
                { error: sanitizedError(error) },
                'Database disconnection error',
            );

            throw error;
        }
    })().finally(() => {
        if (cached.disconnectPromise === disconnectPromise) {
            cached.disconnectPromise = null;
        }
    });

    cached.disconnectPromise = disconnectPromise;

    return disconnectPromise;
};

export const isMongoConnected = (): boolean => {
    return mongoose.connection.readyState === 1;
};