import type { Request, Response, NextFunction } from "express";

import { AdvancedError } from "kage-library";

import { log } from "../instances.js";
import validateSession from "../services/validateSession.service.js";
import { i18n } from "../../_common/instances.js";

export const validateSessionMiddleware = async (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    try {
        const authHeader = req.headers.authorization;

        if (authHeader?.startsWith("ApiSecret ")) {
            return next();
        }

        const allowMaintenance =
            req.baseUrl === "/login" || req.baseUrl === "/logout";

        const response = await validateSession(req, res, { allowMaintenance });

        if ("action" in response) {
            if (response.action === "REFRESH_PAGE") {
                if (req.method === "GET" && req.accepts("html")) {
                    return res.redirect(req.originalUrl);
                }

                return res.status(401).json({
                    action: response.action,
                    message: i18n.t("responses.sessionExpired") || "Session expired",
                });
            }

            if (
                response.action === "DISPLAY_503" ||
                response.action === "DISPLAY_MAINTENANCE"
            ) {
                return res.status(503).json({
                    sessionId: response.sessionId,
                    action: response.action,
                    message: i18n.t("maintenance.reason"),
                });
            }
        }

        // eslint-disable-next-line @typescript-eslint/ban-ts-comment
        // @ts-ignore
        req.session = response;

        return next();
    } catch (error) {
        if (error instanceof AdvancedError) {
            log.db.error(error).save();
            const statusCode =
                typeof error.code === "number" && error.code >= 400 && error.code < 600
                    ? error.code
                    : 500;

            return res.status(statusCode).json({
                id: error.id,
                message: error.message,
            });
        }

        log.unknown.error(error).save();
        return res.status(500).json({
            message: i18n.t("responses.unknown"),
        });
    }
};
