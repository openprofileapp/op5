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
                        redirect_uri: `https://${config.domains.auth}/connection/microsoft`,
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
            const deleteResult = db.accounts.query(
                `DELETE FROM connections
                WHERE userId = ? AND connectionName = ?`,
                [req.session.userId, "MICROSOFT"]
            );

            assertDbSuccess(deleteResult);
        } else if (!isDisconnect) {
            if (!externalResponse) {
                throw new AdvancedError({
                    code: 400,
                    message: i18n.t("responses.invalidAuthorizationCode")
                });
            }

            const insertResult = db.accounts.query(
                `INSERT INTO connections (userId, connectionId, connectionName, connectionText)
                VALUES (?, ?, ?, ?)`,
                [
                    req.session.userId,
                    externalResponse.id,
                    "MICROSOFT",
                    externalResponse.mail
                ]
            );

            assertDbSuccess(insertResult);
        }

        return res.redirect(
            `https://${config.domains.main}/account/settings/connections`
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
