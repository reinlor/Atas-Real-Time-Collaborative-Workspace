import { Router } from "express";
import * as gemini from "./gemini.controller.js";

const router: Router = Router();

router.post("/generate", gemini.handlePrompt);

export default router;
