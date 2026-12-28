import { Router } from "express";
import * as team from "./team.controller.js";

const router: Router = Router();

router.post("/create", team.createTeam);
router.patch("/update/:teamId", team.updateTeam);
router.get("/get/:teamId", team.findTeamById);
router.get("/get", team.getUserTeams);
router.delete("/:teamId", team.deleteTeam);

export default router;
