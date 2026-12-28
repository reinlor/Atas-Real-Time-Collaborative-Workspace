import { Router } from "express";
import * as task from "./task.controller.js";

const router: Router = Router();

router.post("/create", task.createTask);
router.patch("/update/:id", task.updateTask);
router.get("/get", task.getTask);
router.get("/get/:id", task.getTaskById);
router.delete("/delete/:id", task.deleteTask);

export default router;
