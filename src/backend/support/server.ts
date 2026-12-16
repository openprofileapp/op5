import express, { Router } from "express";
import cookieParser from "cookie-parser";
import cron from "node-cron";
import path from "path";

import { config } from "../../../app.config.js";
import { log } from "./instances.js";
import getEnv from "../../_common/helpers/getEnv.js";
import createViteServer from "../_common/helpers/createViteServer.js";
import { corsMiddleware } from "../_common/middlewares/cors.middleware.js";
import { maintenanceMiddleware } from "../_common/middlewares/maintenance.middleware.js";
import appRoute from "./routes/app.route.js";
import commonRoutes from "../_common/routes/common.routes.js";
import rateLimitMiddleware from "../_common/middlewares/rateLimit.middleware.js";
import articleRoutes from "./routes/article.routes.js";
import healthRoute from "../_common/routes/health.route.js";

/* 
————————————————————————————————————————————————————————————————
Create servers
———————————————————————————————————————————————————————————————— 
*/

export const supportApp = express();
supportApp.set("trust proxy", 1);
supportApp.set("json spaces", 2);
const router = Router();

const vitePort = config.ports.ws.support
export const vite = await createViteServer({
    isProduction: config.isProduction,
    host: config.domains.support,
    port: vitePort,
    ssl: getEnv("SSL") as object,
    root: "src/frontend",
});

/* 
————————————————————————————————————————————————————————————————
Middlewares
———————————————————————————————————————————————————————————————— 
*/

supportApp.use(
    express.json({ limit: "5mb" }),
    cookieParser(),
    corsMiddleware,
    maintenanceMiddleware,
    rateLimitMiddleware(240)
);

if (vite) supportApp.use(vite.middlewares);

/* 
————————————————————————————————————————————————————————————————
Routes
———————————————————————————————————————————————————————————————— 
*/

if (!vite) supportApp.use(express.static(path.join(config.folders.root, "src", "frontend")));

supportApp.use("/health", healthRoute);

supportApp.use("/", router);

router.use("/", commonRoutes);
router.use("/articles", articleRoutes);
router.use("/", appRoute);

/* 
————————————————————————————————————————————————————————————————
Scheduled events
———————————————————————————————————————————————————————————————— 
*/

// Run everyday at midnight
cron.schedule("0 0 * * *", () => {
    log.cron.info("Running daily tasks...");
    
    log.cleanLogs();
});
