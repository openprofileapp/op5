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
    access_token: string;
    expires_in: number;
    refresh_token: string;
    scope: string;
};

type ExternalAccountResponse = {
    id: string;
    username: string;
    avatar: string;
    banner: string;
    global_name: string;
    banner_color: string;
    email: string;
    verified: boolean;
};

export const discordConnectController = async (req: Request, res: Response) => {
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
                "https://discord.com/api/oauth2/token",
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/x-www-form-urlencoded"
                    },
                    body: new URLSearchParams({
                        client_id: getEnv("INTEGRATION_DISCORD_CLIENT_ID") as string,
                        client_secret: getEnv("INTEGRATION_DISCORD_CLIENT_SECRET") as string,
                        grant_type: "authorization_code",
                        code,
                        redirect_uri: `https://${config.domains.auth}/connection/discord`
                    }).toString()
                }
            );

            console.log(externalToken)

            externalResponse = await wc.callAPI<ExternalAccountResponse>(
                "https://discord.com/api/users/@me",
                { auth: `Bearer ${externalToken.access_token}` }
            );

            console.log(externalResponse)
        }

        const existing = db.accounts.query<ConnectionType>(
            `SELECT * FROM connections
            WHERE userId = ? AND connectionName = ?`,
            [req.session.userId, "DISCORD"]
        );

        assertDbSuccess(existing);

        if (existing.rowCount > 0) {
            const deleteResult = db.accounts.query(
                `DELETE FROM connections
                WHERE userId = ? AND connectionName = ?`,
                [req.session.userId, "DISCORD"]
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
                    "DISCORD",
                    externalResponse.username
                ]
            );

            assertDbSuccess(insertResult);

            await wc.callAPI(
                `https://${config.domains.discord_api}/v1/roles/${externalResponse.id}/add/${config.integrations.discord.roles.premium}`,
                { auth: `ApiSecret ${getEnv("API_SECRET")}` }
            );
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
