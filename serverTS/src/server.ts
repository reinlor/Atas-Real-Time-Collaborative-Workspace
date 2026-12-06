import { env } from "./config/env.js";
import app from "./app.js";
import { logger, ApplicationLifecycle } from "./shared/utils/index.js"
import { mongoConnect, mongoDisconnect } from "./config/db.js";
import { redisConnect, redisDisconnect } from "./config/redis.js";
import { verifyGeminiReady } from "./config/gemini.js";

const svLogger = logger.child({ module: "Server" })

const lifecycle = new ApplicationLifecycle({
    onInitialize: async () => {
        verifyGeminiReady()
    },
    onStartup: async () => {
        mongoConnect();
        redisConnect();
    },
    onShutdown: async () => {
        mongoDisconnect();
        redisDisconnect();
    }
});

lifecycle.init();


lifecycle.boot(async () => {
    const port = env.PORT;
    return app.listen(port, () => {
        svLogger.info(`Server listening on port ${port}`);
    });
});