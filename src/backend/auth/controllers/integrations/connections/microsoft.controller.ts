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
    scope: string;
    expires_in: number;
    ext_expires_in: number;
    access_token: string;
    id_token: string;
};

type ExternalAccountResponse = {
    userPrincipalName: string;
    id: string;
    displayName: string;
    surname: string;
    givenName: string;
    preferredLanguage: string;
    mail: string;
    mobilePhone: string;
    jobTitle: string;
    officeLocation?: string;
    businessPhones?: string;
    ageGroup?: string | null;
    avatar?: string;
};

export const microsoftConnectController = async (req: Request, res: Response) => {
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
                "https://login.microsoftonline.com/common/oauth2/v2.0/token",
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/x-www-form-urlencoded"
                    },
                    body: new URLSearchParams({
                        client_id: config.integrations.oauth2.microsoft as string,
                        client_secret: getEnv("INTEGRATION_MICROSOFT_AUTH_SECRET_VALUE") as string,
                        grant_type: "authorization_code",
                        code,
                        redirect_uri: `${config.useCustomDomain ? "https://" : "http://"}${config.domains.auth}/connection/microsoft`,
                        scope: "openid profile email User.Read"
                    }).toString()
                }
            );

            externalResponse = await wc.callAPI<ExternalAccountResponse>(
                "https://graph.microsoft.com/v1.0/me?$select=id,displayName,givenName,surname,mail,userPrincipalName",
                { auth: `Bearer ${externalToken.access_token}` }
            );

            try {
                const photoResponse = await fetch(
                    "https://graph.microsoft.com/v1.0/me/photo/$value",
                    {
                        headers: {
                            Authorization: `Bearer ${externalToken.access_token}`
                        }
                    }
                );

                if (photoResponse.ok) {
                    const contentType = photoResponse.headers.get("content-type");

                    if (contentType?.startsWith("image/")) {
                        const imageBuffer = Buffer.from(
                            await photoResponse.arrayBuffer()
                        );

                        externalResponse.avatar = `data:${contentType};base64,${imageBuffer.toString("base64")}`;
                    }
                }
            } catch (error) {
                log.auth.error(error).save();
            }
        }

        const existing = db.accounts.query<ConnectionType>(
            `SELECT * FROM connections
            WHERE userId = ? AND connectionName = ?`,
            [req.session.userId, "MICROSOFT"]
        );

        assertDbSuccess(existing);

        if (existing.rowCount > 0) {
            const deleteConnection = db.accounts.query(
                `DELETE FROM connections
                WHERE userId = ? AND connectionName = ?`,
                [req.session.userId, "MICROSOFT"]
            );

            assertDbSuccess(deleteConnection);

            const remainingConnections = allConnections.rows.filter(
                (row) => row.connectionName !== "MICROSOFT"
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

            if (!emailRegex.test(externalResponse.mail)) {
                throw new AdvancedError({
                    code: 400,
                    message: i18n.t("responses.invalidEmail")
                })
            }

            const emailResult = db.accounts.query<EmailType>(
                "SELECT * FROM emails WHERE email = ? LIMIT 1", 
                [externalResponse.mail]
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
                        externalResponse.mail,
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
                    externalResponse.id,
                    "MICROSOFT",
                    externalResponse.mail,
                    externalResponse.mail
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
