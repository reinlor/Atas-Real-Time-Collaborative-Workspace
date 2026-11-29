import { Router } from "express";

import accountRoute from "../modules/account/account.routes.js";

const router: Router = Router();

router.use('/account', accountRoute);

export default router;