import { Router } from "express";

import { pushController } from "../../auth/controllers/settings/push.controller.js";
import { devController } from "../controllers/settings/dev.controller.js";
import { nightlyController } from "../controllers/settings/nightly.controller.js";
import { matureController } from "../controllers/settings/mature.controller.js";
import { quickActionsBarController } from "../controllers/experiments/quickActionsBar.controller.js";
import { useBrandfetchIconsController } from "../controllers/experiments/useBrandfetchIcons.controller.js";

const settingRoutes = Router();

settingRoutes.post("/push", pushController);
settingRoutes.post("/dev", devController);
settingRoutes.post("/nightly", nightlyController);
settingRoutes.post("/mature", matureController);
settingRoutes.post("/experiments/quickactionsbar", quickActionsBarController);
settingRoutes.post("/experiments/usebrandfetchicons", useBrandfetchIconsController);

export default settingRoutes;
