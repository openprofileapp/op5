import { Router } from "express";

import { settingsController } from "../controllers/settings.controller.js";
import { pushController } from "../controllers/settings/push.controller.js";
import { allowAdditionalDataController } from "../controllers/settings/data/allowAdditionalData.controller.js";
import { allowPersonalizedAdsController } from "../controllers/settings/data/allowPersonalizedAds.controller.js";
import { allowPersonalizedFeedController } from "../controllers/settings/data/allowPersonalizedFeed.controller.js";
import { deleteAccountController } from "../controllers/settings/deleteAccount.controller.js";

const settingsRoute = Router();

settingsRoute.get("/:userId", settingsController);
settingsRoute.post("/toggle/push", pushController);

settingsRoute.post("/data/ads", allowPersonalizedAdsController);
settingsRoute.post("/data/feed", allowPersonalizedFeedController);
settingsRoute.post("/data/additional", allowAdditionalDataController);

settingsRoute.post("/delete", deleteAccountController);

export default settingsRoute;
