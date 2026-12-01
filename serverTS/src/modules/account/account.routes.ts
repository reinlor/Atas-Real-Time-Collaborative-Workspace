import * as account from "./account.controller.js"
import { Router } from "express"

const router: Router = Router();

router.post('/register', account.createUser);
router.post('/login', account.loginUser);
router.post('logout', account.logoutUser);
router.post('/auth/google', account.googleLogin);
router.post('/verify', account.verifyUser);
router.post('/forgotPass', account.forgotPassLink);
router.post('/newPass', account.forgotPass);

export default router;