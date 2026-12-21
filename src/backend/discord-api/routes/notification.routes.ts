import { Router } from "express";

import { newAccountController } from "../controllers/notifications/accounts/newAccount.controller.js";
import { newSubscriptionController } from "../controllers/notifications/subscriptions/newSubscription.controller.js";
import { canceledSubscriptionController } from "../controllers/notifications/subscriptions/canceledSubscription.controller.js";
import { refundedSubscriptionController } from "../controllers/notifications/subscriptions/refundedSubscription.controller.js";
import { suspendedSubscriptionController } from "../controllers/notifications/subscriptions/suspendedSubscription.controller.js";
import { reactivatedSubscriptionController } from "../controllers/notifications/subscriptions/reactivatedSubscription.controller.js";
import { createdDisputeController } from "../controllers/notifications/dispute/createdDispute.controller.js";
import { updatedDisputeController } from "../controllers/notifications/dispute/updatedDispute.controller.js";
import { resolvedDisputeController } from "../controllers/notifications/dispute/resolvedDispute.controller.js";
import { withdrawlController } from "../controllers/notifications/partner/withdrawl.controller.js";
import { moderatedAccountController } from "../controllers/notifications/accounts/moderatedAccount.controller.js";
import { deletedAccountController } from "../controllers/notifications/accounts/deletedAccount.controller.js";
import { newCharacterController } from "../controllers/notifications/characters/newCharacter.controller.js";
import { deletedCharacterController } from "../controllers/notifications/characters/deletedCharacter.controller.js";
import { publishedCharacterController } from "../controllers/notifications/characters/publishedCharacter.controller.js";
import { updatedCharacterController } from "../controllers/notifications/characters/updatedCharacter.controller.js";
import { unpublishedCharacterController } from "../controllers/notifications/characters/unpublishedCharacter.controller.js";
import { newContentReportController } from "../controllers/notifications/reports/newContentReport.controller.js";
import { newBugReportController } from "../controllers/notifications/reports/newBugReport.controller.js";

const notificationRoutes = Router();

notificationRoutes.post("/accounts/new", newAccountController);
notificationRoutes.post("/accounts/moderated", moderatedAccountController);
notificationRoutes.post("/accounts/deleted", deletedAccountController);

notificationRoutes.post("/subscriptions/new", newSubscriptionController);
notificationRoutes.post("/subscriptions/canceled", canceledSubscriptionController);
notificationRoutes.post("/subscriptions/refunded", refundedSubscriptionController);
notificationRoutes.post("/subscriptions/suspended", suspendedSubscriptionController);
notificationRoutes.post("/subscriptions/reactivated", reactivatedSubscriptionController);

notificationRoutes.post("/dispute/created", createdDisputeController);
notificationRoutes.post("/dispute/updated", updatedDisputeController);
notificationRoutes.post("/dispute/resolved", resolvedDisputeController);

notificationRoutes.post("/partner/withdrawl", withdrawlController);

notificationRoutes.post("/reports/content/create", newContentReportController);
notificationRoutes.post("/reports/bugs/create", newBugReportController);

notificationRoutes.post("/characters/new", newCharacterController);
notificationRoutes.post("/characters/deleted", deletedCharacterController);
notificationRoutes.post("/characters/published", publishedCharacterController);
notificationRoutes.post("/characters/updated", updatedCharacterController);
notificationRoutes.post("/characters/unpublished", unpublishedCharacterController);

export default notificationRoutes;
