import type { Request, Response } from "express";

import { AdvancedError } from "kage-library";

import { assertAccount } from "../../../../_common/asserts/account.assert.js";
import { i18n, wc } from "../../../../_common/instances.js";
import getEnv from "../../../../../_common/helpers/getEnv.js";
import { assertDbSuccess } from "../../../../../_common/asserts/dbSuccess.assert.js";
import { log } from "../../../instances.js";
import { config } from "../../../../../../app.config.js";
import { db } from "../../../databases/db.js";
import { ConnectionType } from "../../../types/connection.type.js";
import { EmailType } from "../../../types/email.type.js";

type ExternalTokenResponse = {
    access_token: string;
    expires_in: number;
    scope: string;
    token_type: string;
    id_token: string;
    refresh_token: string;
};

type ExternalAccountResponse = {
    sub: string;
    name: string;
    given_name: string;
    picture: string;
    email: string;
    email_verified: boolean;
};

export const googleConnectController = async (req: Request, res: Response) => {
    try {
        const { code, disconnect } = req.query;
        const isDisconnect = disconnect === "true";

        const allConnections = db.accounts.query<ConnectionType>(
            `SELECT * FROM connections
            WHERE userId = ?`,
            [req.session.userId]
        );

        assertDbSuccess(allConnections);

        if (allConnections.rowCount <= 1 && isDisconnect) {
            throw new AdvancedError({
                code: 400,
                message: "You need to have at least one active connection to access your account"
            });
        }

        assertAccount(req.session);

        let externalResponse: ExternalAccountResponse | null = null;

        if (!isDisconnect) {
            if (typeof code !== "string" || code.length === 0) {
                throw new AdvancedError({
                    code: 400,
                    message: i18n.t("responses.invalidAuthorizationCode")
                });
            }

            const externalToken: ExternalTokenResponse = await wc.callAPI(
                "https://oauth2.googleapis.com/token",
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/x-www-form-urlencoded"
                    },
                    body: new URLSearchParams({
                        client_id: getEnv("INTEGRATION_GOOGLE_AUTH_CLIENT") as string,
                        client_secret: getEnv("INTEGRATION_GOOGLE_AUTH_SECRET") as string,
                        grant_type: "authorization_code",
                        code,
                        redirect_uri: `${config.useCustomDomain ? "https://" : "http://"}${config.domains.auth}/connection/google`
                    }).toString()
                }
            );

            externalResponse = await wc.callAPI<ExternalAccountResponse>(
                "https://www.googleapis.com/oauth2/v3/userinfo",
                { auth: `Bearer ${externalToken.access_token}` }
            );
        }

        const existing = db.accounts.query<ConnectionType>(
            `SELECT * FROM connections
            WHERE userId = ? AND connectionName = ?`,
            [req.session.userId, "GOOGLE"]
        );

        assertDbSuccess(existing);

        if (existing.rowCount > 0) {
            const deleteConnection = db.accounts.query(
                `DELETE FROM connections
                WHERE userId = ? AND connectionName = ?`,
                [req.session.userId, "GOOGLE"]
            );

            assertDbSuccess(deleteConnection);

            const remainingConnections = allConnections.rows.filter(
                (row) => row.connectionName !== "GOOGLE"
            );
            const emailMatchesExisting = remainingConnections.some(
                (row) => row.connectionEmail === existing.rows[0]?.connectionEmail
            );

            if (!emailMatchesExisting) {
                const deleteEmail = db.accounts.query(
                    "DELETE FROM emails WHERE userId = ? AND email = ?",
                    [req.session.userId, existing.rows[0]?.connectionEmail]
                );

                assertDbSuccess(deleteEmail);
            }
        } else if (!isDisconnect) {
            if (!externalResponse) {
                throw new AdvancedError({
                    code: 400,
                    message: i18n.t("responses.invalidAuthorizationCode")
                });
            }

            const emailRegex = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;

            if (!emailRegex.test(externalResponse.email)) {
                throw new AdvancedError({
                    code: 400,
                    message: i18n.t("responses.invalidEmail")
                })
            }

            const emailResult = db.accounts.query<EmailType>(
                "SELECT * FROM emails WHERE email = ? LIMIT 1", 
                [externalResponse.email]
            );

            assertDbSuccess(emailResult);

            if (emailResult.rowCount > 0) {
                const existingEmail = emailResult.rows[0];

                if (existingEmail.isSuspended) {
                    throw new AdvancedError({
                        code: 403,
                        message: "This email belongs to a suspended account."
                    });
                }

                if (
                    existingEmail.userId !== "deleted_user" &&
                    existingEmail.userId !== req.session.userId
                ) {
                    throw new AdvancedError({
                        code: 409,
                        message: i18n.t("responses.takenEmail")
                    });
                }
            } else {
                const emailResult = db.accounts.query(
                    `INSERT INTO emails (
                        userId, 
                        email,
                        isPrimary,
                        isVerified
                    ) VALUES (?, ?, ?, ?)`,
                    [
                        req.session.userId,
                        externalResponse.email,
                        0,
                        externalResponse.email_verified ? 1 : 0
                    ]
                );

                assertDbSuccess(emailResult);
            }

            const insertResult = db.accounts.query(
                `INSERT INTO connections (userId, connectionId, connectionName, connectionText, connectionEmail)
                VALUES (?, ?, ?, ?, ?)`,
                [
                    req.session.userId,
                    externalResponse.sub,
                    "GOOGLE",
                    externalResponse.email,
                    externalResponse.email
                ]
            );

            assertDbSuccess(insertResult);
        }

        return res.redirect(
            `${config.useCustomDomain ? "https://" : "http://"}${config.domains.main}/account/settings/connections`
        );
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
                message: i18n.t("responses.unknown")
            });
        }
    }
};
