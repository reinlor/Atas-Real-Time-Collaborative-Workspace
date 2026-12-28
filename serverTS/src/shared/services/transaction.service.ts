import mongoose, { type ClientSession } from "mongoose";
import { logger, sanitizedError } from "@/shared/utils/index.js";

const txLogger = logger.child({ module: "Transaction" });

export async function transactionRunService<T>(
    operations: (session: ClientSession) => Promise<T>,
): Promise<T> {
    const session = await mongoose.startSession();

    try {
        let result!: T;
        await session.withTransaction(async () => {
            result = await operations(session);
        });
        return result;
    } catch (error) {
        txLogger.error({ err: sanitizedError(error) }, "Transaction failed and was rolled back");
        throw error;
    } finally {
        await session.endSession();
    }
}
