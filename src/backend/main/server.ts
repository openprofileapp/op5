import https from "https";
import express, { NextFunction, Request, Response, Router } from "express";
import cookieParser from "cookie-parser";
import { IncomingMessage } from "http";
import cron from "node-cron";
import path from "path";

import { config } from "../../../app.config.js";
import createViteServer from "../_common/helpers/createViteServer.js";
import getEnv from "../../_common/helpers/getEnv.js";
import { corsMiddleware } from "../_common/middlewares/cors.middleware.js";
import { maintenanceMiddleware } from "../_common/middlewares/maintenance.middleware.js";
import rateLimitMiddleware from "../_common/middlewares/rateLimit.middleware.js";
import createRedirect from "./helpers/createRedirect.js";
import healthRoute from "../_common/routes/health.route.js";
import redirectRoute from "./routes/redirect.route.js";
import commonRoutes from "../_common/routes/common.routes.js";
import appRoute from "./routes/app.route.js";
import terminateApp from "../_common/helpers/terminateApp.js";
import { log } from "./instances.js";
import { apiApp } from "../api/server.js";
import { authApp } from "../auth/server.js";
import { cdnApp } from "../cdn/server.js";
import { discordApiApp } from "../discord-api/server.js";
import { statusApp } from "../status/server.js";
import { studioApp } from "../studio/server.js";
import { supportApp } from "../support/server.js";
import websocketRoute from "../websocket/routes/websocket.route.js";
import { attachWebsocket, wsApp, wss } from "../websocket/server.js";
import backupService from "../_common/services/backup.service.js";
import { shortlinkApp } from "../shortlink/server.js";

/* 
————————————————————————————————————————————————————————————————
Create servers
———————————————————————————————————————————————————————————————— 
*/

export const app = express();
app.set("trust proxy", 1);
app.set("json spaces", 2);
const router = Router();

const vitePort = config.ports.ws.main;

export const vite = await createViteServer({
    isProduction: config.isProduction,
    host: config.domains.main,
    port: vitePort,
    ssl: getEnv("SSL") as object,
    root: "src/frontend",
});

/*
————————————————————————————————————————————————————————————————
Subdomains & Self-Call Helpers
————————————————————————————————————————————————————————————————
*/

function getRequestHost(req: IncomingMessage): string {
    const forwardedHost = req.headers["x-forwarded-host"];
    const rawHost = Array.isArray(forwardedHost)
        ? forwardedHost[0]
        : forwardedHost || req.headers.host || "";

    return rawHost.split(",")[0].trim().split(":")[0].toLowerCase();
}

function isLoopbackRequest(req: Request): boolean {
    const remoteIp = req.socket?.remoteAddress || "";
    const ip = req.ip || "";
    const loopbackAddresses = new Set([
        "127.0.0.1",
        "::1",
        "::ffff:127.0.0.1",
    ]);

    return loopbackAddresses.has(remoteIp) || loopbackAddresses.has(ip);
}

const subdomainApps = new Map<string, express.Express>();

const domainAppEntries: Array<[string | undefined, express.Express]> = [
    [config.domains.api, apiApp],
    [config.domains.auth, authApp],
    [config.domains.cdn, cdnApp],
    [config.domains.discord_api, discordApiApp],
    [config.domains.status, statusApp],
    [config.domains.studio, studioApp],
    [config.domains.support, supportApp],
    [config.domains.websocket, wsApp],
    [config.domains.shortlink, shortlinkApp]
];

for (const [domain, subApp] of domainAppEntries) {
    if (domain) {
        subdomainApps.set(domain.toLowerCase(), subApp);
    }
}

function vhostMiddleware(req: Request, res: Response, next: NextFunction) {
    const host = getRequestHost(req);
    const subApp = subdomainApps.get(host);

    if (subApp) {
        return subApp(req, res, (err?: unknown) => {
            if (err) return next(err);
            if (!res.headersSent) {
                res.status(404).json({ error: "Not found" });
            }
        });
    }

    return next();
}

const mainRateLimiter = rateLimitMiddleware(240);

/* 
————————————————————————————————————————————————————————————————
Middlewares
———————————————————————————————————————————————————————————————— 
*/

app.use(
    express.json({ limit: "5mb" }),
    cookieParser(),
    corsMiddleware,
);

if (vite) app.use(vite.middlewares);

// Route subdomain traffic first; apply main-domain rate limiting only to non-subdomain, non-loopback traffic
app.use(vhostMiddleware);
app.use(maintenanceMiddleware);
app.use((req: Request, res: Response, next: NextFunction) => {
    if (subdomainApps.has(getRequestHost(req)) || isLoopbackRequest(req)) {
        return next();
    }
    return mainRateLimiter(req, res, next);
});

/* 
————————————————————————————————————————————————————————————————
Routes
———————————————————————————————————————————————————————————————— 
*/

if (!vite) app.use(express.static(path.join(config.folders.root, "src", "frontend")));

app.use(
    "/dashboard",
    createRedirect(
        `https://${config.domains.studio}`
    )
);

app.use("/health", healthRoute);

app.use("/profile", redirectRoute);
app.use("/character", redirectRoute);

app.use("/", router);

router.use("/", commonRoutes);
router.use("/", appRoute);
router.use("/websocket", websocketRoute);

/* 
————————————————————————————————————————————————————————————————
Error handling
———————————————————————————————————————————————————————————————— 
*/

app.use((err: unknown, _req: Request, res: Response) => {
    log.server.error(err instanceof Error ? err.stack || err.message : String(err));
    if (!res.headersSent) {
        res.status(500).json({ error: "Internal server error" });
    }
});

/* 
————————————————————————————————————————————————————————————————
Start server
———————————————————————————————————————————————————————————————— 
*/

const server = https.createServer(getEnv("SSL") as object, app);
const port = 443;

const wsHosts = [config.domains.websocket, config.domains.main]
    .filter((d): d is string => Boolean(d));

attachWebsocket(server, {
    wss,
    allowedHosts: wsHosts,
    allowedPaths: ["/websocket", "/"],
    onReject: (reason, req) => {
        log.ws.warn(`WS upgrade rejected (${reason}) for ${req.headers.host || "unknown"} ${req.url || ""}`).save();
    },
});

server.listen(port, "0.0.0.0", () => {
    log.server.info(`Server online at https://localhost:${port}`);
    if (vite) log.server.info(`Vite online at wss://localhost:${vitePort}`);
});

process.once("SIGTERM", () => terminateApp(log));
process.once("SIGINT", () => terminateApp(log));

/* 
————————————————————————————————————————————————————————————————
Scheduled events
———————————————————————————————————————————————————————————————— 
*/

// Run everyday at midnight
cron.schedule("0 0 * * *", () => {
    log.cron.info("Running daily tasks...");

    log.cleanLogs();

    backupService(config.folders.data, config.folders.backups);
});
