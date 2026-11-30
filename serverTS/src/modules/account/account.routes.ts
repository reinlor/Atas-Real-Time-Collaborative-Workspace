import * as account from "./account.controller.js"
import { Router } from "express"

const router: Router = Router();

router.post('/register', account.createUser);
router.post('/login', account.loginUser);

export default router;