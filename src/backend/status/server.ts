import express, { Router } from "express";
import cookieParser from "cookie-parser";
import cron from "node-cron";

import { config } from "../../../app.config.js";
import { log } from "./instances.js";
import getEnv from "../../_common/helpers/getEnv.js";
import createViteServer from "../_common/helpers/createViteServer.js";
import { corsMiddleware } from "../_common/middlewares/cors.middleware.js";
import { maintenanceMiddleware } from "../_common/middlewares/maintenance.middleware.js";
import rateLimitMiddleware from "../_common/middlewares/rateLimit.middleware.js";
import appRoute from "./routes/app.route.js";
import statusRoute from "./routes/status.route.js";
import path from "path";
import commonRoutes from "../_common/routes/common.routes.js";

/* 
————————————————————————————————————————————————————————————————
Create server 
———————————————————————————————————————————————————————————————— 
*/

export const statusApp = express();
statusApp.set("trust proxy", 1);
statusApp.set("json spaces", 2);
const router = Router();

const vitePort = config.ports.ws.status
export const vite = await createViteServer({
    isProduction: config.isProduction,
    host: config.domains.status,
    port: vitePort,
    ssl: getEnv("SSL") as object,
    root: "src/frontend",
});

/* 
————————————————————————————————————————————————————————————————
Middlewares
———————————————————————————————————————————————————————————————— 
*/

statusApp.use(
    express.json({ limit: "5mb" }),
    cookieParser(),
    corsMiddleware,
    maintenanceMiddleware,
    rateLimitMiddleware(240)
);

if (vite) statusApp.use(vite.middlewares);

/* 
————————————————————————————————————————————————————————————————
Routes
———————————————————————————————————————————————————————————————— 
*/

if (!vite) statusApp.use(express.static(path.join(config.folders.root, "src", "frontend")));

statusApp.use("/", commonRoutes);
statusApp.use("/", router);

router.use("/check", statusRoute); // Must remain prioritized to prevent React controlling the path
router.use("/", appRoute);

// DEVELOPER NEEDED: https://status.dev.openprofile.app/
// AUTO-CREATE INCIDENTS BASED ON LATENCY AND LOG THEM TO A DATABASE
// WITH IDS FOR THE INCIDENTS

// AUTO REPORT TO THE DISCORD SERVER

// SEND BANNER REPORTS TO THE WEB APP IS SERVICES ARE SLOW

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
