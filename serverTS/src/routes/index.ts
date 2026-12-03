import { Router } from "express";

// routes
import healthRoute from "./health.routes.js"
import accountRoute from "../modules/account/account.routes.js";

// Middlewares
import { authRateLimiter } from  "../middleware/rateLimit.js";

const router: Router = Router();

router.use('/health', healthRoute);
router.use('/account', authRateLimiter, accountRoute);

export default router;