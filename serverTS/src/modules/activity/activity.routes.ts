import * as activity from "./activity.controller.js"
import { Router } from "express"

const router: Router = Router();

router.get('/', activity.getActivities);

export default router;