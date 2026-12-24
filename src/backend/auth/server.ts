import express, { Router } from "express";
import cron from "node-cron";

import sessionRoute from "./routes/session.routes.js";
import loginRoutes from "./routes/login.routes.js";
import captchaRoute from "./routes/captcha.route.js";
import tokenRoute from "./routes/token.route.js";
// import mfaRoutes from "./routes/mfa.routes.js";
import { validateSessionMiddleware } from "./middlewares/validateSession.middleware.js";
import rateLimitMiddleware from "../_common/middlewares/rateLimit.middleware.js";
import healthRoute from "../_common/routes/health.route.js";
import switchRoutes from "./routes/switch.route.js";
import logoutRoute from "./routes/logout.route.js";
import connectRoute from "./routes/connection/connect.route.js";
import disconnectRoute from "./routes/connection/disconnect.route.js";
import checkRoute from "./routes/check.route.js";
import integrationRoutes from "./routes/integration.route.js";
import billingRoutes from "./routes/billing.routes.js";
import permissionsRoute from "./routes/permissions.route.js";
import suspendRoutes from "./routes/suspend.routes.js";
import settingsRoute from "./routes/settings.route.js";
import { db } from "./databases/db.js";
import { assertDbSuccess } from "../../_common/asserts/dbSuccess.assert.js";
import { log } from "./instances.js";
import getEnv from "../../_common/helpers/getEnv.js";
import connectionRoutes from "./routes/connection.routes.js";
import { SubscriptionType } from "../../_common/types/subscription.type.js";
import { wc } from "../_common/instances.js";
import { config } from "../../../app.config.js";
import accountRoutes from "./routes/account.routes.js";

/* 
————————————————————————————————————————————————————————————————
Create server 
———————————————————————————————————————————————————————————————— 
*/

export const authApp = express();
authApp.set("trust proxy", 1);
authApp.set("json spaces", 2);
const router = Router();

/* 
————————————————————————————————————————————————————————————————
Routes
———————————————————————————————————————————————————————————————— 
*/
router.use("/health", healthRoute);

authApp.use("/", router); // Do not attach middlewares on this

router.use("/captcha", validateSessionMiddleware, rateLimitMiddleware(60), captchaRoute);
router.use("/token", validateSessionMiddleware, rateLimitMiddleware(120), tokenRoute);
router.use("/session", rateLimitMiddleware(240), sessionRoute); // No validateSessionMiddleware here
router.use("/switch", validateSessionMiddleware, rateLimitMiddleware(10), switchRoutes);
router.use("/login", validateSessionMiddleware, rateLimitMiddleware(10), loginRoutes);
router.use("/logout", validateSessionMiddleware, rateLimitMiddleware(10), logoutRoute);
router.use("/connect", rateLimitMiddleware(120), connectRoute);
router.use("/disconnect", rateLimitMiddleware(120), disconnectRoute);
// router.use("/mfa", validateSessionMiddleware, rateLimitMiddleware(20), mfaRoutes);

router.use(
    "/check", 
    rateLimitMiddleware(240), 
    checkRoute
);

router.use(
    "/integration", 
    validateSessionMiddleware,
    rateLimitMiddleware(240), 
    integrationRoutes
);

router.use(
    "/billing", 
    validateSessionMiddleware,
    rateLimitMiddleware(240), 
    billingRoutes
);

router.use(
    "/permissions", 
    rateLimitMiddleware(240), 
    permissionsRoute
);

router.use(
    "/moderation", 
    rateLimitMiddleware(240), 
    suspendRoutes
);

router.use(
    "/settings",
    validateSessionMiddleware,
    rateLimitMiddleware(240), 
    settingsRoute
);

router.use(
    "/connection",
    validateSessionMiddleware,
    rateLimitMiddleware(240), 
    connectionRoutes
);

router.use(
    "/account",
    validateSessionMiddleware,
    rateLimitMiddleware(240), 
    accountRoutes
);

/* 
————————————————————————————————————————————————————————————————
Scheduled events
———————————————————————————————————————————————————————————————— 
*/

// Run once on server start
const result = db.accounts.query(
    "UPDATE sessions SET isConnected = 0, lastConnectedDate = ? WHERE isConnected = 1",
    [new Date().toISOString()]
);

assertDbSuccess(result);

const body = [
    {
        key: "accountage",
        name: "Account Age",
        description: "Account must be minimum days old",
        type: 2,
    },
    {
        key: "followercount",
        name: "Followers",
        description: "Must have enough followers",
        type: 2,
    },
    {
        key: "likecount",
        name: "Likes",
        description: "Must have enough likes",
        type: 2,
    },
    {
        key: "readcount",
        name: "Reads",
        description: "Must have enough reads",
        type: 2,
    },
    {
        key: "isverified",
        name: "Verified",
        description: "Must be verified",
        type: 7,
    }
];

async function registerDiscordMetadata() {
    try {
        const response = await fetch(
            `${config.useCustomDomain ? "https://" : "http://"}discord.com/api/v10/applications/${getEnv("INTEGRATION_DISCORD_CLIENT_ID")}/role-connections/metadata`,
            {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bot ${getEnv("INTEGRATION_DISCORD_BOT_TOKEN")}`,
                },
                body: JSON.stringify(body),
            }
        );

        if (!response.ok) {
            log.discord.error(response).save();
            return;
        }

        log.discord.info("Linked roles metadata registered");
    } catch (error) {
        log.discord.error(error).save();
    }
}

registerDiscordMetadata();

// Run everyday at midnight
cron.schedule("0 0 * * *", async () => {
    try {
        log.cron.info("Running daily tasks...");
        log.cleanLogs();

        const sessionsResult = db.accounts.query(
            `DELETE FROM sessions WHERE isTerminated = 1`,
        );

        if (!sessionsResult.success) {
            log.db.error(sessionsResult.error).save();
        }
    } catch (err) {
        log.cron.error("Daily cron failed", err);
    }
});

// Run every hour
cron.schedule("0 * * * *", async () => {
    try {
        log.cron.info("Running hourly tasks...");

        const subscriptions = db.billing.query<SubscriptionType>(
            `
                SELECT *
                FROM subscriptions
                WHERE dateEnded IS NOT NULL
                    AND status = 'ACTIVE'
                    AND plan = 'PREMIUM_MONTHLY'
                    AND datetime(dateEnded) < datetime('now')
            `
        );

        assertDbSuccess(subscriptions);

        const nowMs = Date.now();

        const rowsToExpire = subscriptions.rows.filter((row) => {
            const endedMs = Date.parse(row.dateEnded);
            if (Number.isNaN(endedMs)) {
                return false;
            }

            const effectiveEndMs =
                row.method === "PAYPAL" ? endedMs + config.limits.paypalGraceTime : endedMs;

            return effectiveEndMs < nowMs;
        });

        if (rowsToExpire.length !== 0) {
            const ids = rowsToExpire.map((row) => row.id);
            const placeholders = ids.map(() => "?").join(", ");

            const updateResult = db.billing.query(
                `
                    UPDATE subscriptions
                    SET status = 'EXPIRED'
                    WHERE id IN (${placeholders})
                        AND status = 'ACTIVE'
                `,
                ids
            );

            assertDbSuccess(updateResult);

            const uniqueUserIds = [...new Set(rowsToExpire.map((row) => row.userId))];
            const apiSecret = getEnv("API_SECRET");

            for (const userId of uniqueUserIds) {
                try {
                    await wc.callAPI(
                        `${config.useCustomDomain ? "https://" : "http://"}${config.domains.api}/v3/post/unsubscribe`,
                        {
                            method: "POST",
                            auth: `ApiSecret ${apiSecret}`,
                            body: { id: userId },
                        }
                    );
                } catch (err) {
                    log.cron.error(`Failed to unsubscribe user ${userId}`, err);
                }
            }
        }
    } catch (err) {
        log.cron.error("Hourly cron failed", err);
    }
});
