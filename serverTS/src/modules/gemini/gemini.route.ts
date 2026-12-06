import * as gemini from './gemini.controller.js';
import { Router } from "express";

const router: Router = Router();

router.post('/generate', gemini.handlePrompt);

export default router;