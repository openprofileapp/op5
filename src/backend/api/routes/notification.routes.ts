import { Router } from "express";

import { getNotificationsController } from "../controllers/getNotifications.controller.js";
import { updateNotficationsController } from "../controllers/notifications/update.controller.js";
import { readNotificationsController } from "../controllers/readNotifications.controller.js";

const notificationRoutes = Router();

notificationRoutes.get("/inbox", getNotificationsController);
notificationRoutes.get("/inbox/read", readNotificationsController);
notificationRoutes.post("/update/:type/:id", updateNotficationsController);

export default notificationRoutes;
