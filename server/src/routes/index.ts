import { Router } from "express";
import auth from "@/middleware/auth.js"

// routes
import healthRoute from "./health.routes.js"
import accountRoute from "../modules/account/account.routes.js";
import taskRoute from "../modules/task/task.routes.js";
import teamRoute from "../modules/team/team.routes.js";
import geminiRoute from "../modules/gemini/gemini.routes.js";
import activityRoute from "../modules/activity/activity.routes.js";
import notificationRoute from "../modules/notification/notification.routes.js";
import dashboardRoute from "../modules/dashboard/dashboard.routes.js";
import { boardRouter, cardRouter } from "../modules/kanban/kanban.routes.js";

import { getMe, logoutUser, loginUser, createUser, searchUsers } from "@/modules/account/account.controller.js";

// Middlewares
import { authRateLimiter, apiRateLimiter, loginRateLimiter, registerRateLimiter } from "@/middleware/rateLimit.js";

const router: Router = Router();

router.use('/health', healthRoute);

// Auth
router.get('/account/me', apiRateLimiter, auth, getMe);
router.post('/account/logout', apiRateLimiter, logoutUser);
router.post('/account/login', loginRateLimiter, loginUser);
router.post('/account/register', registerRateLimiter, createUser);
router.get('/account/search', apiRateLimiter, auth, searchUsers);
router.use('/account', authRateLimiter, accountRoute);

// Tasks
router.use('/task', apiRateLimiter, auth, taskRoute);

// Teams
router.use('/team', apiRateLimiter, auth, teamRoute);

// Gemini task Markdown generation
router.use('/ai', apiRateLimiter, auth, geminiRoute);

// Notifications
router.use('/notification', apiRateLimiter, auth, notificationRoute);

// Activity feed
router.use('/activity', apiRateLimiter, auth, activityRoute);

// Dashboard
router.use('/dashboard', apiRateLimiter, auth, dashboardRoute);

// Kanban boards and cards
router.use('/board', apiRateLimiter, auth, boardRouter);
router.use('/card', apiRateLimiter, auth, cardRouter);

export default router;
