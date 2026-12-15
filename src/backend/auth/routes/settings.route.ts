import { Router } from "express";

import { settingsController } from "../controllers/settings.controller.js";

const settingsRoute = Router();

settingsRoute.get("/:userId", settingsController);

export default settingsRoute;
