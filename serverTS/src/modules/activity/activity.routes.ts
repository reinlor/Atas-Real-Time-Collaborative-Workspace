import { Router } from "express";
import * as activity from "./activity.controller.js";

const router: Router = Router();

router.get("/", activity.getActivities);

export default router;
