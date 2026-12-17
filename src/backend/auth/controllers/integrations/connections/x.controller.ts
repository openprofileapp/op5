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
                        redirect_uri: `https://${config.domains.auth}/connection/x`,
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
            const deleteResult = db.accounts.query(
                `DELETE FROM connections
                WHERE userId = ? AND connectionName = ?`,
                [req.session.userId, "X"]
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
                    externalResponse.data.id,
                    "X",
                    externalResponse.data.username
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
