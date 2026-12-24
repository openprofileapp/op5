import { NextFunction, Request, Response } from "express";
import cors from "cors";
import { Agent, fetch } from "undici";

import { config } from "../../../../app.config.js";
import validateIp from "../helpers/validateIp.js";
import { AdvancedError } from "kage-library";
import { i18n } from "../instances.js";
import getEnv from "../../../_common/helpers/getEnv.js";
import { AuditApiType } from "../../../_common/types/audit.type.js";

const protocol = config.useCustomDomain ? "https" : "http";
const allowedDomains = Object.values(config.domains);

const localIpRegex = /^https?:\/\/(localhost|127(?:\.\d{1,3}){3}|10(?:\.\d{1,3}){3}|172\.(?:1[6-9]|2\d|3[01])(?:\.\d{1,3}){2}|192\.168(?:\.\d{1,3}){2}|169\.254(?:\.\d{1,3}){2}|\[::1\])(:\d+)?$/i;

const allowedOrigins: Array<string | RegExp> = config.useCustomDomain
    ? allowedDomains.map(domain => `${protocol}://${domain}`)
    : [
        localIpRegex,
        ...allowedDomains.map(domain => `${protocol}://${domain}`),
    ];

const auditUrl = config.useCustomDomain
    ? `${protocol}://${config.domains.api}/v3/audit/create`
    : `${protocol}://${config.domains.main}/api/v3/audit/create`;

const insecureAgent = new Agent({
    connect: {
        rejectUnauthorized: config.isProduction && config.useCustomDomain
    }
});

const isOriginAllowed = (origin: string) =>
    allowedOrigins.some(entry =>
        entry instanceof RegExp ? entry.test(origin) : entry === origin
    );

export const corsMiddleware = (req: Request, res: Response, next: NextFunction) => {
    return cors({
        origin: async (origin, callback) => {
            if (!origin) return callback(null, true);

            if (isOriginAllowed(origin)) {
                return callback(null, true);
            }

            if (origin === "null" && !config.isProduction) {
                return callback(null, true);
            }

            try {
                await fetch(auditUrl, {
                    method: "POST",
                    headers: {
                        "Authorization": `ApiSecret ${getEnv("API_SECRET")}`,
                        "Content-Type": "application/json"
                    },
                    dispatcher: insecureAgent,
                    body: JSON.stringify({
                        type: "cors",
                        source: validateIp(req),
                        action: "BLOCKED",
                        origin
                    } as AuditApiType)
                });
            } catch {
                // Guard
            }

            return callback(new Error("BLOCKED"));
        },
        credentials: true,
        methods: ["GET", "POST", "DELETE"],
        allowedHeaders: ["Content-Type", "Authorization"]
    })(req, res, (error) => {
        if (error) {
            const corsError = new AdvancedError({
                code: 403,
                message: i18n.t("responses.cors")
            });

            return res.status(corsError.code).json(corsError);
        }

        next();
    });
};
