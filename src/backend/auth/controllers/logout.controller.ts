import type { Request, Response } from "express";
import crypto from "crypto";

import { AdvancedError, URL } from "kage-library";

import { db } from "../databases/db.js";
import { log } from "../instances.js";
import { SessionType } from "../../../_common/types/session.type.js";
import { config } from "../../../../app.config.js";
import { assertDbSuccess } from "../../../_common/asserts/dbSuccess.assert.js";
import updateToken from "../helpers/updateToken.js";
import { i18n } from "../../_common/instances.js";

export const logoutController = async (req: Request, res: Response) => {
    try {
        const { redirect } = req.query;

        const sessionId = req.cookies?.sessionId;
        const delegationToken = req.cookies?.delegationToken;

        const url = new URL(`${config.useCustomDomain ? "https://" : "http://"}${config.domains.main}`);
        const cookieOptions = {
            httpOnly: true,
            secure: config.useCustomDomain,
            sameSite: config.useCustomDomain ? "none" : "lax" as const,
            ...(config.useCustomDomain ? { domain: `.${url.domain}` } : {}),
            path: "/",
        };

        const clearSessionCookies = () => {
            res.clearCookie("sessionId", cookieOptions);
            res.clearCookie("accessToken", cookieOptions);
            res.clearCookie("sessionToken", cookieOptions);
            res.clearCookie("delegationToken", cookieOptions);
        };

        if (sessionId) {
            const deleteResult = db.accounts.query(
                `DELETE FROM sessions WHERE sessionId = ?`,
                [sessionId]
            );

            assertDbSuccess(deleteResult);
        }

        if (!delegationToken) {
            clearSessionCookies();
            return res.redirect(redirect as string || "/");
        }

        const hashedDelegationToken = crypto
            .createHash("sha256")
            .update(delegationToken)
            .digest("hex");

        const getResult = db.accounts.query<SessionType>(
            `SELECT * FROM sessions
                WHERE delegationToken = ? LIMIT 1`,
            [hashedDelegationToken]
        );

        assertDbSuccess(getResult);

        if (getResult.rowCount === 0) {
            clearSessionCookies();
            return res.redirect(redirect as string || `${config.useCustomDomain ? "https://" : "http://"}${config.domains.main}`);
        }

        const row = getResult.rows[0];

        const accessToken = await updateToken(row.sessionId, "ACCESS");
        const sessionToken = await updateToken(row.sessionId, "SESSION");

        res.cookie("sessionId", row.sessionId, {
            ...cookieOptions,
            maxAge: 1000 * 60 * 60 * 24 * 365, // 1 year
        });

        res.cookie("accessToken", accessToken, {
            ...cookieOptions,
            maxAge: 1000 * 60 * config.limits.accessTokenExpireInMinutes
        });

        res.cookie("sessionToken", sessionToken, {
            ...cookieOptions,
            maxAge: 1000 * 60 * 60 * 24 * 30, // 30 days
        });

        return res.redirect(redirect as string || "/");
    } catch (error) {
        if (error instanceof AdvancedError) {
            log.db.error(error).save();
            return res.status(error.code).json({
                id: error.id,
                message: error.message
            });
        } else {
            log.unknown.error(error).save();
            return res.status(500).json({
                message: i18n.t("responses.unknown"),
            });
        }
    }
};
