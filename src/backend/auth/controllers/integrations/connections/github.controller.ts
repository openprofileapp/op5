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

type ExternalAccountResponse = {
    login: string;
    id: number;
    avatar_url: string;
    name: string;
    blog: string;
    location: string;
    bio: string;
};

type ExternalEmailResponse = {
    email: string;
    primary: boolean;
    verified: boolean;
    visibility: string;
}

export const githubConnectController = async (req: Request, res: Response) => {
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

        let externalUserResponse: ExternalAccountResponse | null = null;
        let externalEmailResponse: ExternalEmailResponse[] | null = null;

        if (!isDisconnect) {
            if (typeof code !== "string" || code.length === 0) {
                throw new AdvancedError({
                    code: 400,
                    message: i18n.t("responses.invalidAuthorizationCode")
                });
            }

            const externalToken: string = await wc.callAPI(
                "https://github.com/login/oauth/access_token",
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/x-www-form-urlencoded"
                    },
                    body: new URLSearchParams({
                        client_id: getEnv("INTEGRATION_GITHUB_AUTH_CLIENT") as string,
                        client_secret: getEnv("INTEGRATION_GITHUB_AUTH_SECRET") as string,
                        grant_type: "authorization_code",
                        code,
                        redirect_uri: `${config.useCustomDomain ? "https://" : "http://"}${config.domains.auth}/connection/github`
                    }).toString()
                }
            );

            const params = new URLSearchParams(externalToken);
            const externalAccessToken = params.get("access_token");

            if (!externalAccessToken) {
                throw new AdvancedError({
                    code: 400,
                    message: i18n.t("responses.invalidAuthorizationCode")
                });
            }

            externalUserResponse = await wc.callAPI<ExternalAccountResponse>(
                "https://api.github.com/user",
                { auth: `Bearer ${externalAccessToken}` }
            );

            externalEmailResponse = await wc.callAPI(
                "https://api.github.com/user/emails",
                { auth: `Bearer ${externalAccessToken}` }
            )
        }

        const existing = db.accounts.query<ConnectionType>(
            `SELECT * FROM connections
            WHERE userId = ? AND connectionName = ?`,
            [req.session.userId, "GITHUB"]
        );

        assertDbSuccess(existing);

        if (existing.rowCount > 0) {
            const deleteConnection = db.accounts.query(
                `DELETE FROM connections
                WHERE userId = ? AND connectionName = ?`,
                [req.session.userId, "GITHUB"]
            );

            assertDbSuccess(deleteConnection);

            const remainingConnections = allConnections.rows.filter(
                (row) => row.connectionName !== "GITHUB"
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
            if (!externalUserResponse) {
                throw new AdvancedError({
                    code: 400,
                    message: i18n.t("responses.invalidAuthorizationCode")
                });
            }

            const emailRegex = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;

            if (!emailRegex.test(externalEmailResponse?.[0].email as string)) {
                throw new AdvancedError({
                    code: 400,
                    message: i18n.t("responses.invalidEmail")
                })
            }

            const emailResult = db.accounts.query<EmailType>(
                "SELECT * FROM emails WHERE email = ? LIMIT 1", 
                [externalEmailResponse?.[0].email]
            );

            assertDbSuccess(emailResult);

            if (emailResult.rowCount !== 0) {
                if (emailResult.rows[0].isSuspended) {
                    throw new AdvancedError({
                        code: 403,
                        message: "This email belongs to a suspended account."
                    })
                }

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
                            externalEmailResponse?.[0].email,
                            0,
                            externalEmailResponse?.[0].verified ? 1 : 0
                        ]
                    );

                    assertDbSuccess(emailResult);
                }
            }

            const insertResult = db.accounts.query(
                `INSERT INTO connections (userId, connectionId, connectionName, connectionText, connectionEmail)
                VALUES (?, ?, ?, ?, ?)`,
                [
                    req.session.userId,
                    externalUserResponse.id.toString(),
                    "GITHUB",
                    externalUserResponse.login,
                    externalEmailResponse?.[0].email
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
