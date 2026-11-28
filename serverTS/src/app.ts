import express, { Express } from "express";
import { helmetMiddleware } from "./middleware/helmet.js";
import { corsMiddleware } from "./middleware/cors.js";
import { errorHandler, AppError } from "./middleware/error-handler.js";
const app: Express = express();

app.use(helmetMiddleware);
app.use(corsMiddleware);
app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: true, limit: "2mb" }));

app.use((req, res, next) => {
    next(new AppError(`Cannot find ${req.originalUrl}`, 404));
});

app.use(errorHandler);

export default app;