import { env } from "./config/env.js";
import { createServer } from "node:http";
import app from "./app.js";
import { initSocket } from "./config/socket.js";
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
    const server = createServer(app);
    initSocket(server);
    server.listen(port, () => {
        svLogger.info(`Server listening on port ${port}`);
    });
    return server;
});
