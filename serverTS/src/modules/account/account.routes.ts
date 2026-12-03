import * as account from "./account.controller.js"
import { Router } from "express"
import auth from "../../middleware/auth.js"

const router: Router = Router();

router.post('/register', account.createUser);
router.post('/login', account.loginUser);
router.post('logout', account.logoutUser);
router.post('/auth/google', account.googleLogin);

router.post('/verify', account.verifyUser);
router.post('/forgotPass', account.forgotPassLink);
router.post('/newPass', account.forgotPass);

router.get('/me', auth, account.getMe);

export default router;