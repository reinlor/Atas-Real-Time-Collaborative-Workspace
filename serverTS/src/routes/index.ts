import { Router } from "express";
import accountRoute from "../modules/account/account.routes.js";
import { authRateLimiter } from  "../middleware/rateLimit.js";

const router: Router = Router();

router.use('/account', authRateLimiter, accountRoute);

export default router;