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
import path from "path";

/* 
————————————————————————————————————————————————————————————————
Create server 
———————————————————————————————————————————————————————————————— 
*/

export const studioApp = express();
studioApp.set("trust proxy", 1);
studioApp.set("json spaces", 2);
const router = Router();

const vitePort = config.ports.ws.studio
export const vite = await createViteServer({
    isProduction: config.isProduction,
    host: config.domains.studio,
    port: vitePort,
    ssl: getEnv("SSL") as object,
    root: "src/frontend",
});

/* 
————————————————————————————————————————————————————————————————
Middlewares
———————————————————————————————————————————————————————————————— 
*/

studioApp.use(
    express.json({ limit: "5mb" }),
    cookieParser(),
    corsMiddleware,
    maintenanceMiddleware,
    rateLimitMiddleware(240)
);

if (vite) studioApp.use(vite.middlewares);

/* 
————————————————————————————————————————————————————————————————
Routes
———————————————————————————————————————————————————————————————— 
*/

if (!vite) studioApp.use(express.static(path.join(config.folders.root, "src", "frontend")));

studioApp.use("/", router);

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
