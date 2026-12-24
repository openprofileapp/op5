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
    token_type: string;
    expires_in: number;
    access_token: string;
    scope: string;
};

type ExternalAccountResponse = {
    data: {
        confirmed_email: string;
        description: string;
        id: string;
        name: string;
        profile_image_url: string;
        profile_banner_url: string;
        username: string;
    };
};

export const xConnectController = async (req: Request, res: Response) => {
    try {
        const { code, disconnect } = req.query;
        const isDisconnect = disconnect === "true";
        const codeVerifier = req.cookies?.x_oauth_verifier;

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

            if (typeof codeVerifier !== "string" || codeVerifier.length === 0) {
                throw new AdvancedError({
                    code: 400,
                    message: i18n.t("responses.invalidAuthorizationCode")
                });
            }

            const externalToken: ExternalTokenResponse = await wc.callAPI(
                "https://api.x.com/2/oauth2/token",
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/x-www-form-urlencoded",
                        "Authorization": `Basic ${Buffer.from(
                            `${getEnv("INTEGRATION_X_AUTH_CLIENT")}:${getEnv("INTEGRATION_X_AUTH_SECRET")}`
                        ).toString("base64")}`
                    },
                    body: new URLSearchParams({
                        client_id: getEnv("INTEGRATION_X_AUTH_CLIENT") as string,
                        grant_type: "authorization_code",
                        code,
                        redirect_uri: `${config.useCustomDomain ? "https://" : "http://"}${config.domains.auth}/connection/x`,
                        code_verifier: codeVerifier
                    }).toString()
                }
            );

            externalResponse = await wc.callAPI<ExternalAccountResponse>(
                "https://api.x.com/2/users/me?user.fields=confirmed_email,description,profile_image_url,profile_banner_url,verified",
                { auth: `Bearer ${externalToken.access_token}` }
            );
        }

        const existing = db.accounts.query<ConnectionType>(
            `SELECT * FROM connections
            WHERE userId = ? AND connectionName = ?`,
            [req.session.userId, "X"]
        );

        assertDbSuccess(existing);

        if (existing.rowCount > 0) {
            const deleteConnection = db.accounts.query(
                `DELETE FROM connections
                WHERE userId = ? AND connectionName = ?`,
                [req.session.userId, "X"]
            );

            assertDbSuccess(deleteConnection);

            const remainingConnections = allConnections.rows.filter(
                (row) => row.connectionName !== "X"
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

            if (!emailRegex.test(externalResponse.data.confirmed_email)) {
                throw new AdvancedError({
                    code: 400,
                    message: i18n.t("responses.invalidEmail")
                })
            }

            const emailResult = db.accounts.query<EmailType>(
                "SELECT * FROM emails WHERE email = ? LIMIT 1", 
                [externalResponse.data.confirmed_email]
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
                        externalResponse.data.confirmed_email,
                        0,
                        1
                    ]
                );

                assertDbSuccess(emailResult);
            }

            const insertResult = db.accounts.query(
                `INSERT INTO connections (userId, connectionId, connectionName, connectionText, connectionEmail)
                VALUES (?, ?, ?, ?, ?)`,
                [
                    req.session.userId,
                    externalResponse.data.id,
                    "X",
                    externalResponse.data.username,
                    externalResponse.data.confirmed_email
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
