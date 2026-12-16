import { Router } from "express";

import { pushController } from "../controllers/settings/push.controller.js";
import { devController } from "../controllers/settings/dev.controller.js";
import { nightlyController } from "../controllers/settings/nightly.controller.js";
import { matureController } from "../controllers/settings/mature.controller.js";

const settingRoutes = Router();

settingRoutes.post("/push", pushController);
settingRoutes.post("/dev", devController);
settingRoutes.post("/nightly", nightlyController);
settingRoutes.post("/mature", matureController);

export default settingRoutes;
