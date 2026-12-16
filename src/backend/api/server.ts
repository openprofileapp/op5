import express, { Router } from "express";
import cron from "node-cron";

import { fetchSessionMiddleware } from "./middlewares/fetchSession.middleware.js";
import rateLimitMiddleware from "../_common/middlewares/rateLimit.middleware.js";
import healthRoute from "../_common/routes/health.route.js";
import userRoutes from "./routes/user.routes.js";
import characterRoutes from "./routes/character.routes.js";
import pinRoutes from "./routes/pin.routes.js";
import inviteRoutes from "./routes/invite.routes.js";
import interactionRoutes from "./routes/interaction.routes.js";
import webPushRoute from "./routes/webPush.route.js";
import auditRoute from "./routes/audit.route.js";
import usernamesRoute from "./routes/usernames.route.js";
import postRoutes from "./routes/post.routes.js";
import collectionRoutes from "./routes/collection.routes.js";
import notificationRoutes from "./routes/notification.routes.js";
import advertisementRoute from "./routes/advertisement.route.js";
import whatIsRoute from "./routes/whatIs.route.js";
import metadataRoute from "./routes/metadata.route.js";
import presenceRoute from "./routes/presence.route.js";
import templateRoutes from "./routes/template.routes.js";
import blockRoutes from "./routes/block.routes.js";
import articleRoutes from "./routes/article.routes.js";
import checkRoute from "./routes/check.route.js";
import integrationRoute from "./routes/integration.route.js";
import reportRoutes from "./routes/report.routes.js";
import privateInviteRoutes from "./routes/privateInvite.routes.js";
import moderateRoute from "./routes/moderate.route.js";
import permissionsRoute from "./routes/permissions.route.js";
import { db } from "./databases/db.js";
import { assertDbSuccess } from "../../_common/asserts/dbSuccess.assert.js";
import { log } from "./instances.js";
import settingRoutes from "./routes/setting.routes.js";

/* 
————————————————————————————————————————————————————————————————
Create server 
———————————————————————————————————————————————————————————————— 
*/

export const apiApp = express();
apiApp.set("trust proxy", 1);
apiApp.set("json spaces", 2);
const v3 = Router();

/* 
————————————————————————————————————————————————————————————————
Routes
———————————————————————————————————————————————————————————————— 
*/

apiApp.use("/health", healthRoute);
apiApp.use("/v3", v3);

v3.use(
    "/users", 
    fetchSessionMiddleware, 
    rateLimitMiddleware(240), 
    userRoutes
);

v3.use(
    "/characters", 
    fetchSessionMiddleware, 
    rateLimitMiddleware(240), 
    characterRoutes
);

v3.use(
    "/collections", 
    fetchSessionMiddleware, 
    rateLimitMiddleware(240), 
    collectionRoutes
);

v3.use(
    "/pins", 
    fetchSessionMiddleware, 
    rateLimitMiddleware(240), 
    pinRoutes
);

// WARNING: Do NOT validate session here. It will cause a recursion with auth subdomain
v3.use(
    "/invites/private", 
    rateLimitMiddleware(240), 
    privateInviteRoutes
);

v3.use(
    "/invites", 
    fetchSessionMiddleware,
    rateLimitMiddleware(240), 
    inviteRoutes
);

v3.use(
    "/interactions", 
    fetchSessionMiddleware, 
    rateLimitMiddleware(30), 
    interactionRoutes
);

v3.use(
    "/notifications", 
    fetchSessionMiddleware,
    rateLimitMiddleware(30), 
    notificationRoutes
);

v3.use(
    "/webpush", 
    fetchSessionMiddleware, 
    rateLimitMiddleware(8), 
    webPushRoute
);

v3.use(
    "/audit", 
    rateLimitMiddleware(240), 
    auditRoute
);

v3.use(
    "/advertisements", 
    fetchSessionMiddleware, 
    rateLimitMiddleware(240), 
    advertisementRoute
);

v3.use(
    "/whatis", 
    fetchSessionMiddleware, 
    rateLimitMiddleware(240), 
    whatIsRoute
);

v3.use(
    "/templates", 
    fetchSessionMiddleware, 
    rateLimitMiddleware(240), 
    templateRoutes
);

v3.use(
    "/blocks", 
    fetchSessionMiddleware, 
    rateLimitMiddleware(240), 
    blockRoutes
);

v3.use(
    "/metadata",
    rateLimitMiddleware(480), 
    metadataRoute
);

v3.use(
    "/usernames", 
    rateLimitMiddleware(240), 
    usernamesRoute
);

v3.use(
    "/presence",
    presenceRoute
);

v3.use(
    "/post", 
    postRoutes
);

v3.use(
    "/articles", 
    fetchSessionMiddleware, 
    rateLimitMiddleware(240), 
    articleRoutes
);

v3.use(
    "/report", 
    fetchSessionMiddleware, 
    rateLimitMiddleware(8), 
    reportRoutes
);

v3.use(
    "/moderate", 
    fetchSessionMiddleware, 
    rateLimitMiddleware(240), 
    moderateRoute
);

v3.use(
    "/check", 
    rateLimitMiddleware(240), 
    checkRoute
);

v3.use(
    "/integrations", 
    rateLimitMiddleware(240), 
    integrationRoute
);

v3.use(
    "/permissions", 
    rateLimitMiddleware(240), 
    permissionsRoute
);

v3.use(
    "/settings", 
    fetchSessionMiddleware,
    rateLimitMiddleware(240), 
    settingRoutes
);

/*
————————————————————————————————————————————————————————————————
Scheduled events
———————————————————————————————————————————————————————————————— 
*/

// Run once on server start
const result = db.users.query(
    "UPDATE users SET isOnline = 0, lastActive = ? WHERE isOnline = 1",
    [new Date().toISOString()]
);

assertDbSuccess(result);

// Run everyday at midnight
cron.schedule("0 0 * * *", () => {
    log.cron.info("Running daily tasks...");
    
    log.cleanLogs();
});
