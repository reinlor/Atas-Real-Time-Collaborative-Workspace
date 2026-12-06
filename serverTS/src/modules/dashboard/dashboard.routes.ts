import * as dashboard from "./dashboard.controller.js"
import { Router } from "express"

const router: Router = Router();

router.get('/get', dashboard.getDashboardByID)

export default router;