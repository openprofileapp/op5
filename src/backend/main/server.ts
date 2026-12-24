import http from "http";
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
const listenHost = config.useCustomDomain ? config.domains.main : "localhost";
const protocol = config.useCustomDomain ? "https" : "http";
const wsProtocol = config.useCustomDomain ? "wss" : "ws";

export const vite = await createViteServer({
    isProduction: config.isProduction,
    host: listenHost,
    port: vitePort,
    ssl: config.useCustomDomain ? (getEnv("SSL") as object) : undefined,
    root: "src/frontend",
});

/*
————————————————————————————————————————————————————————————————
Subdomains
————————————————————————————————————————————————————————————————
*/

function getRequestHost(req: IncomingMessage): string {
    if (!config.useCustomDomain) return "localhost";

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

type SubAppEntry = {
    mountPath: string;
    domain?: string;
    subApp: express.Express;
};

const subAppEntries: SubAppEntry[] = [
    { mountPath: "/api", domain: config.domains.api, subApp: apiApp },
    { mountPath: "/auth", domain: config.domains.auth, subApp: authApp },
    { mountPath: "/cdn", domain: config.domains.cdn, subApp: cdnApp },
    { mountPath: "/discord-api", domain: config.domains.discord_api, subApp: discordApiApp },
    { mountPath: "/status", domain: config.domains.status, subApp: statusApp },
    { mountPath: "/studio", domain: config.domains.studio, subApp: studioApp },
    { mountPath: "/support", domain: config.domains.support, subApp: supportApp },
    { mountPath: "/websocket", domain: config.domains.websocket, subApp: wsApp },
    { mountPath: "/shortlink", domain: config.domains.shortlink, subApp: shortlinkApp },
];

const subdomainApps = new Map<string, express.Express>();
for (const { domain, subApp } of subAppEntries) {
    if (domain) {
        subdomainApps.set(domain.toLowerCase(), subApp);
    }
}

function matchesMountedPath(req: Request): boolean {
    const reqPath = req.path || req.url || "/";
    return subAppEntries.some(
        ({ mountPath }) => reqPath === mountPath || reqPath.startsWith(`${mountPath}/`)
    );
}

function vhostMiddleware(req: Request, res: Response, next: NextFunction) {
    if (!config.useCustomDomain) return next();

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

app.use(vhostMiddleware);
if (!config.useCustomDomain) {
    for (const { mountPath, subApp } of subAppEntries) {
        app.use(mountPath, subApp);
    }
}

app.use(maintenanceMiddleware);
app.use((req: Request, res: Response, next: NextFunction) => {
    const isSubService = config.useCustomDomain
        ? subdomainApps.has(getRequestHost(req))
        : matchesMountedPath(req);

    if (isSubService || isLoopbackRequest(req)) {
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
        config.useCustomDomain ? `${config.useCustomDomain ? "https://" : "http://"}${config.domains.studio}` : "/studio"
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

app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    log.server.error(err instanceof Error ? err.stack || err.message : String(err));
    if (res.headersSent) return next(err);
    res.status(500).json({ error: "Internal server error" });
});

/*
————————————————————————————————————————————————————————————————
Start server
————————————————————————————————————————————————————————————————
*/

const server = config.useCustomDomain
    ? https.createServer(getEnv("SSL") as object, app)
    : http.createServer(app);
const port = config.useCustomDomain ? 443 : Number(getEnv("PORT") || 80);

const wsHosts = config.useCustomDomain
    ? [config.domains.websocket, config.domains.main].filter((d): d is string => Boolean(d))
    : ["localhost", "127.0.0.1", "[::1]"];

attachWebsocket(server, {
    wss,
    allowedHosts: wsHosts,
    allowedPaths: ["/websocket", "/"],
    onReject: (reason, req) => {
        log.ws.warn(`WS upgrade rejected (${reason}) for ${req.headers.host || "unknown"} ${req.url || ""}`).save();
    },
});

server.listen(port, "0.0.0.0", () => {
    log.server.info(`Server online at ${protocol}://${listenHost}:${port}`);
    if (vite) log.server.info(`Vite online at ${wsProtocol}://${listenHost}:${vitePort}`);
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
