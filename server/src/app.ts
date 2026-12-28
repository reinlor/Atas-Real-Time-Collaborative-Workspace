import express, { Express, Request, Response, NextFunction } from "express";
import cookieParser from "cookie-parser";
import { helmetMiddleware } from "./middleware/helmet.js";
import { corsMiddleware } from "./middleware/cors.js";
import { errorHandler, AppError } from "./middleware/errorHandler.js";
import apiRoutes from "./routes/index.js";
const app: Express = express();

app.use(helmetMiddleware);
app.use(corsMiddleware);
app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: true, limit: "2mb" }));
app.use(cookieParser());

app.use('/api', apiRoutes);

app.use((req: Request, _res: Response, next: NextFunction) => {
    next(new AppError(`Cannot find ${req.originalUrl}`, 404));
});

app.use(errorHandler);

export default app;