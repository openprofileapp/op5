import express, { Router } from "express";
import { WebSocket, WebSocketServer } from "ws";
import { IncomingMessage, Server } from "http";
import { Socket } from "net";
import cron from "node-cron";
import { DateTime } from "luxon";

import { config } from "../../../app.config.js";
import { log } from "./instances.js";
import getEnv from "../../_common/helpers/getEnv.js";
import { wc } from "../_common/instances.js";
import { checkIdleTimer } from "./helpers/presence.js";
import healthRoute from "../_common/routes/health.route.js";

/*
————————————————————————————————————————————————————————————————
Create Express app
————————————————————————————————————————————————————————————————
*/

export const wsApp = express();
wsApp.set("trust proxy", 1);
wsApp.set("json spaces", 2);

const router = Router();

/*
————————————————————————————————————————————————————————————————
Routes
————————————————————————————————————————————————————————————————
*/

wsApp.use("/health", healthRoute);
wsApp.use("/", router);

/*
————————————————————————————————————————————————————————————————
Websocket state
————————————————————————————————————————————————————————————————
*/

interface ConnectedClient {
    ws: WebSocket;
    sessionId: string;
    userId: string;
}

export const connectedClients = new Map<string, ConnectedClient>();
export const isUserIdle = new Map<string, boolean>();
export const idleTimers = new Map<string, NodeJS.Timeout>();

function clearUserPresenceState(sessionId?: string, userId?: string) {
    if (sessionId) {
        connectedClients.delete(sessionId);
    }

    if (userId) {
        const timer = idleTimers.get(userId);
        if (timer) {
            clearTimeout(timer);
            idleTimers.delete(userId);
        }
        isUserIdle.delete(userId);
    }
}

export const wss = new WebSocketServer({ noServer: true });

wss.on("connection", async (ws: WebSocket, req: IncomingMessage) => {
    const rawCookies = req.headers.cookie || "";

    const cookies = Object.fromEntries(
        rawCookies.split(";").filter(Boolean).map((cookie) => {
            const trimmed = cookie.trim();
            const eqIndex = trimmed.indexOf("=");
            if (eqIndex <= 0) return ["", ""];
            const key = trimmed.slice(0, eqIndex).trim();
            const val = trimmed.slice(eqIndex + 1).trim();
            try {
                return [key, decodeURIComponent(val)];
            } catch {
                return [key, val];
            }
        })
    );

    const sessionId = cookies.sessionId;

    if (!sessionId) {
        ws.close(1008, "Missing sessionId");
        return;
    }

    try {
        const response: { userId: string } = await wc.callAPI(
            `${config.useCustomDomain ? "https://" : "http://"}${config.domains.auth}/connect/${sessionId}`,
            { auth: `ApiSecret ${getEnv("API_SECRET")}` }
        );

        if (!response?.userId) {
            ws.close(1008, "Invalid session");
            return;
        }

        ws.sessionId = sessionId;
        ws.userId = response.userId;

        const presenceResponse: { ok: boolean } = await wc.callAPI(
            `${config.useCustomDomain ? "https://" : "http://"}${config.domains.api}/v3/presence/online/${response.userId}`,
            { auth: `ApiSecret ${getEnv("API_SECRET")}` }
        );

        if (presenceResponse?.ok && ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({
                presence: {
                    id: ws.userId,
                    presence: "online"
                }
            }));
        }

        log.ws.info("Client connected:", ws.sessionId);

        connectedClients.set(sessionId, {
            ws,
            sessionId,
            userId: response.userId
        });
    } catch (err) {
        log.ws.error("WS connection setup failed:", err instanceof Error ? err.message : String(err)).save();
        if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) {
            ws.close(1011, "Connection setup failed");
        }
        return;
    }

    ws.on("message", (message: WebSocket.RawData) => {
        let data;

        try {
            data = JSON.parse(message.toString());
        } catch {
            log.ws.error("Invalid JSON").save();
            return;
        }

        log.ws.info(`Received from ${ws.sessionId}:`, data);

        if (!ws.userId) return;

        if (data.status === "ready" && ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ message: "connected" }));
            checkIdleTimer(sessionId, ws.userId);
        }

        if (data.active) {
            checkIdleTimer(sessionId, ws.userId);
        }
    });

    ws.on("close", async () => {
        const activeSessionId = ws.sessionId || sessionId;
        const activeUserId = ws.userId;

        clearUserPresenceState(activeSessionId, activeUserId);

        try {
            if (activeSessionId) {
                await wc.callAPI(
                    `${config.useCustomDomain ? "https://" : "http://"}${config.domains.auth}/disconnect/${activeSessionId}`,
                    { auth: `ApiSecret ${getEnv("API_SECRET")}` }
                );
            }

            if (activeUserId) {
                await wc.callAPI(
                    `${config.useCustomDomain ? "https://" : "http://"}${config.domains.api}/v3/presence/offline/${activeUserId}`,
                    { auth: `ApiSecret ${getEnv("API_SECRET")}` }
                );
            }
        } catch (err) {
            log.ws.error("WS disconnect cleanup error:", err instanceof Error ? err.message : String(err)).save();
        }

        if (activeUserId && ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({
                presence: {
                    id: activeUserId,
                    presence: "offline",
                    lastActive: DateTime.now().toUTC().toISO()
                }
            }));
        }

        log.ws.info("Client disconnected:", activeSessionId);
    });

    ws.on("error", (err) => {
        log.ws.error("Client crashed:", ws.sessionId || sessionId, err.message).save();
        clearUserPresenceState(ws.sessionId || sessionId, ws.userId);
    });
});

export interface AttachWebsocketOptions {
    wss: WebSocketServer;
    allowedHosts?: string[];
    allowedPaths?: string[];
    onReject?: (reason: "host" | "path", req: IncomingMessage, socket: Socket) => void;
}

function normalizeHost(req: IncomingMessage): string {
    const forwardedHost = req.headers["x-forwarded-host"];
    const rawHost = Array.isArray(forwardedHost)
        ? forwardedHost[0]
        : forwardedHost || req.headers.host || "";

    return rawHost.split(",")[0].trim().split(":")[0].toLowerCase();
}

export function attachWebsocket(server: Server, options: AttachWebsocketOptions) {
    const { wss, allowedHosts, allowedPaths, onReject } = options;

    const hostSet = allowedHosts?.length
        ? new Set(allowedHosts.map((h) => h.toLowerCase()))
        : null;

    const pathSet = allowedPaths?.length
        ? new Set(allowedPaths)
        : null;

    const handleUpgrade = (req: IncomingMessage, socket: Socket, head: Buffer) => {
        if (socket.destroyed) return;

        const host = normalizeHost(req);
        const pathname = (req.url || "/").split("?")[0];

        if (hostSet && !hostSet.has(host)) {
            onReject?.("host", req, socket);
            socket.destroy();
            return;
        }

        if (pathSet && !pathSet.has(pathname)) {
            onReject?.("path", req, socket);
            socket.destroy();
            return;
        }

        wss.handleUpgrade(req, socket, head, (ws) => {
            if (socket.destroyed) {
                ws.terminate();
                return;
            }
            wss.emit("connection", ws, req);
        });
    };

    server.on("upgrade", handleUpgrade);

    return () => {
        server.off("upgrade", handleUpgrade);
    };
}

/*
————————————————————————————————————————————————————————————————
Scheduled events
————————————————————————————————————————————————————————————————
*/

cron.schedule("0 0 * * *", () => {
    log.cron.info("Running daily tasks...");
    log.cleanLogs();
});
