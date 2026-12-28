import { Router } from "express";
import * as notification from "./notification.controller.js";

const router: Router = Router();

router.get("/", notification.getNotification);
router.patch("/:id/read", notification.markAsRead);
router.patch("/read-all", notification.markAllAsRead);

export default router;
