import { Router } from "express";
import auth from "@/middleware/auth.js"

// routes
import healthRoute from "./health.routes.js"
import accountRoute from "../modules/account/account.routes.js";

import { getMe, logoutUser } from "@/modules/account/account.controller.js";

// Middlewares
import { authRateLimiter, apiRateLimiter } from "@/middleware/rateLimit.js";

const router: Router = Router();

router.use('/health', healthRoute);

// Auth
router.get('/account/me', apiRateLimiter, auth, getMe)
router.post('/account/logout', apiRateLimiter, logoutUser)
router.use('/account', authRateLimiter, accountRoute);

export default router;