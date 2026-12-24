import { DateTime } from "luxon";
import crypto from "crypto";

import { AdvancedError } from "kage-library";

import { ValidSessionType } from "../../../_common/types/validSession.type.js";
import { assertNotNull } from "../../../_common/asserts/notNull.assert.js";
import { i18n, id, wc } from "../../_common/instances.js";
import getUserAccountService from "./getUserAccount.service.js";
import { ConnectionNameType } from "../types/connection.type.js";
import { db } from "../databases/db.js";
import { assertDbSuccess } from "../../../_common/asserts/dbSuccess.assert.js";
import updateToken from "../helpers/updateToken.js";
import { SessionType } from "../../../_common/types/session.type.js";
import PlatformPermissionsService from "../../_common/services/platformPermissions.service.js";
import { ReservedAccountType } from "../types/reservedAccount.type.js";
import { BadgeNameType } from "../../../_common/types/badge.type.js";
import { NotificationNameType } from "../../../_common/types/notification.type.js";
import uploadFile from "../../_common/helpers/uploadFile.js";
import { snowflake } from "../instances.js";
import { config } from "../../../../app.config.js";
import getEnv from "../../../_common/helpers/getEnv.js";
import { AwardType } from "../../../_common/types/award.type.js";
import { EmailType } from "../types/email.type.js";

type Props = {
    session: ValidSessionType;
    ip: string;
    delegationToken: string;
    email?: string;
    isEmailVerified?: boolean;
    phoneNumber?: string;
    isPhoneNumberConfirmed?: boolean;
    password?: string;
    birthDate?: string;
    hasReadTerms?: boolean;
    username?: string;
    displayName?: string;
    avatar?: string;
    banner?: string;
    about?: string;
    theme?: string;
    auraColor?: string;
    externalConnectionName?: ConnectionNameType;
    externalConnectionId?: string;
    externalConnectionText?: string;
};

type ReturnTokensType = {
    sessionId?: string;
    accessToken?: string;
    mfaToken?: string;
    sessionToken?: string;
    delegationToken?: string;
};

type RegisterAccountProps = {
    session: ValidSessionType;
    ip: string;
    email: string;
    isEmailVerified?: boolean;
    birthDate?: string;
    username?: string;
    displayName?: string;
    avatar?: string;
    banner?: string;
    about?: string;
    theme?: string;
    auraColor?: string;
    externalConnectionName?: ConnectionNameType;
    externalConnectionId?: string;
    externalConnectionText?: string;
};

function addDelegation(
    userId: string,
    sessionId: string,
    delegationToken?: string
): ReturnTokensType {
    const sessionResult = db.accounts.query<SessionType>(
        `SELECT * FROM sessions WHERE sessionId = ? LIMIT 1`,
        [sessionId]
    );

    assertDbSuccess(sessionResult);

    const sessionRow = sessionResult?.rows[0];

    assertNotNull(sessionRow);

    if (sessionRow.userId === userId) return {};

    if (!delegationToken) {
        delegationToken = updateToken(sessionRow.sessionId, "DELEGATION");

        const hashedDelegationToken = crypto
            .createHash("sha256")
            .update(delegationToken)
            .digest("hex");

        const updateDelegationTokenResult = db.accounts.query(
            `UPDATE sessions SET delegationToken = ? WHERE sessionId = ? LIMIT 1`,
            [hashedDelegationToken, sessionId]
        );

        assertDbSuccess(updateDelegationTokenResult);
    }

    const hashedDelegationToken = crypto
        .createHash("sha256")
        .update(delegationToken)
        .digest("hex");

    const existingDelegationResult = db.accounts.query<SessionType>(
        `SELECT * FROM sessions
        WHERE userId = ? AND delegationToken = ?
        LIMIT 1`,
        [userId, hashedDelegationToken]
    );

    assertDbSuccess(existingDelegationResult);

    const existingDelegation = existingDelegationResult.rows[0];

    if (existingDelegation) {
        return {
            sessionId: existingDelegation.sessionId,
            accessToken: updateToken(existingDelegation.sessionId, "ACCESS"),
            sessionToken: updateToken(existingDelegation.sessionId, "SESSION"),
            delegationToken
        };
    }

    const existingDelegationsResult = db.accounts.query(
        `SELECT 1 FROM sessions WHERE delegationToken = ?`,
        [hashedDelegationToken]
    );

    assertDbSuccess(existingDelegationsResult);

    if (existingDelegationsResult.rowCount >= 8) {
        throw new AdvancedError({
            code: 400,
            message: i18n.t("responses.delegationLimit")
        });
    }

    const newSessionId = id.gen("HASH");
    const now = DateTime.now().toUTC().toISO();

    const updateResult = db.accounts.query(
        `INSERT INTO sessions (
            sessionId,
            userId,
            geoIpFirstFetch,
            geoIpLatestFetch,
            geoIpLatestFetchExpireDate,
            userAgent,
            inviteCode,
            delegationToken,
            isConnected,
            firstConnectedDate,
            lastConnectedDate
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
            newSessionId,
            userId,
            sessionRow.geoIpLatestFetch,
            sessionRow.geoIpLatestFetch,
            sessionRow.geoIpLatestFetchExpireDate,
            sessionRow.userAgent,
            sessionRow.inviteCode,
            hashedDelegationToken,
            1,
            now,
            now
        ]
    );

    assertDbSuccess(updateResult);

    const accessToken = updateToken(newSessionId, "ACCESS");
    const sessionToken = updateToken(newSessionId, "SESSION");

    return {
        sessionId: newSessionId,
        accessToken,
        sessionToken,
        delegationToken
    };
}

function finalizeLogin(
    targetUserId: string,
    session: ValidSessionType,
    delegationToken?: string
): ReturnTokensType {
    const activeDelegationToken = delegationToken || undefined;

    const result: ReturnTokensType = session.userId
        ? addDelegation(targetUserId, session.sessionId, activeDelegationToken)
        : {
              sessionToken: updateToken(session.sessionId, "SESSION", {
                  userId: targetUserId
              })
          };

    const supportAccountId: string = config.supportAccountId;
    const adminAccountId: string = config.adminAccountId;

    if (
        targetUserId === supportAccountId &&
        adminAccountId &&
        adminAccountId !== targetUserId
    ) {
        const adminDelegation = addDelegation(
            adminAccountId,
            session.sessionId,
            result.delegationToken ?? activeDelegationToken
        );

        if (!result.delegationToken && adminDelegation.delegationToken) {
            result.delegationToken = adminDelegation.delegationToken;
        }
    }

    return result;
}

export async function registerAccount({
    session,
    ip,
    email,
    isEmailVerified,
    birthDate,
    username,
    displayName,
    avatar,
    banner,
    about,
    theme,
    auraColor,
    externalConnectionName,
    externalConnectionId,
    externalConnectionText
}: RegisterAccountProps): Promise<string> {
    const reservedResult = db.accounts.query<ReservedAccountType>(
        "SELECT * FROM reserved WHERE email = ? LIMIT 1",
        [email]
    );

    assertDbSuccess(reservedResult);

    let formattedUsername = username;
    let permissions = PlatformPermissionsService.getRole("member");
    const badges: BadgeNameType[] = [];
    const awards: Partial<AwardType>[] = [];
    const notifications: NotificationNameType[] = [];
    let isAuraEnabled = 0;

    if (reservedResult.rowCount !== 0) {
        const row = reservedResult.rows[0];

        formattedUsername = row.username;
        email = row.email;

        if (row.isPartner) {
            permissions = PlatformPermissionsService.getRole("partner");
            badges.push("PARTNER");
            notifications.push("PARTNER_PROGRAM");
        }

        if (row.isVerified) {
            permissions = PlatformPermissionsService.getRole("verified");
            badges.push("VERIFIED");
            notifications.push("ACCOUNT_VERIFIED");
        }

        if (row.isPartner && row.isVerified) {
            permissions = PlatformPermissionsService.getRole("verifiedPartner");
            notifications.push("PARTNER_PROGRAM");
            notifications.push("ACCOUNT_VERIFIED");
        }

        if (row.isLifetimePremium) {
            permissions = PlatformPermissionsService.getRole("premium");
            badges.push("PREMIUM");
            notifications.push("GIFTED_PREMIUM");
            isAuraEnabled = 1;
        }
    }

    const emailRegex = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;

    if (!emailRegex.test(email)) {
        throw new AdvancedError({
            code: 400,
            message: i18n.t("responses.invalidEmail")
        });
    }

    const emailResult = db.accounts.query<EmailType>(
        "SELECT 1 FROM emails WHERE email = ? LIMIT 1",
        [email]
    );

    assertDbSuccess(emailResult);

    if (emailResult.rowCount !== 0) {
        if (emailResult.rows[0].isSuspended) {
            throw new AdvancedError({
                code: 403,
                message: "This email belongs to a suspended account."
            });
        }

        if (emailResult.rows[0].userId !== "deleted_user") {
            throw new AdvancedError({
                code: 409,
                message: i18n.t("responses.takenEmail")
            });
        }
    }

    if (formattedUsername) {
        formattedUsername = formattedUsername
            .toLowerCase()
            .replace(/[^a-z0-9_.-]/g, "")
            .slice(0, 24);

        if (formattedUsername.length < 3) {
            formattedUsername = formattedUsername.padEnd(3, "0");
        }

        const formattedUsernameNoSuffix = formattedUsername;

        while (true) {
            const usernameResult: { isAvailable: boolean } = await wc.callAPI(
                `${config.useCustomDomain ? "https://" : "http://"}${config.domains.api}/v3/usernames`,
                {
                    method: "POST",
                    auth: `ApiSecret ${getEnv("API_SECRET")}`,
                    body: { username: formattedUsername }
                }
            );

            if (!usernameResult.isAvailable) {
                const suffix = `_${Math.floor(10000 + Math.random() * 90000)}`;

                if (formattedUsername.length <= 18) {
                    formattedUsername = formattedUsernameNoSuffix + suffix;
                } else {
                    formattedUsername =
                        formattedUsernameNoSuffix.slice(0, 18) + suffix;
                }
            } else {
                break;
            }
        }
    }

    let formattedDisplayName = displayName;

    if (formattedDisplayName) {
        if (formattedDisplayName.length > 32) {
            formattedDisplayName = formattedDisplayName.slice(0, 32);
        }
    }

    let isPrecursor = false;
    let isPartnerInvited = false;

    const registrationsCountResult = db.accounts.query("SELECT 1 FROM users");

    assertDbSuccess(registrationsCountResult);

    if (registrationsCountResult.rowCount <= 500) {
        isPrecursor = true;

        permissions = PlatformPermissionsService.getRole("premium");

        badges.push("PREMIUM");

        awards.push({
            type: "PRECURSOR",
            comment: String(registrationsCountResult.rowCount + 1)
        });

        notifications.push("GIFTED_PREMIUM");

        isAuraEnabled = 1;
    } else if (session.inviteCode) {
        isPartnerInvited = true;

        permissions = PlatformPermissionsService.getRole("premium");

        badges.push("PREMIUM");

        notifications.push("GIFTED_PREMIUM");

        isAuraEnabled = 1;
    }

    const userId = snowflake.gen();

    let uploadedAvatar;
    let uploadedBanner;

    if (avatar) {
        uploadedAvatar = await uploadFile({
            folder: `users/avatars/${userId}`,
            fileInput: avatar
        });
    }

    if (banner) {
        uploadedBanner = await uploadFile({
            folder: `users/banners/${userId}`,
            fileInput: banner
        });
    }

    db.accounts.transaction((q) => {
        const userResult = q(
            `INSERT INTO users (
                id, 
                hasEmail,
                birthDate,
                permissions,
                locale,
                timezone,
                initialIp
            ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [
                userId,
                1,
                birthDate,
                permissions.value,
                session.locale,
                session.timezone,
                ip
            ]
        );

        assertDbSuccess(userResult);

        const emailInsertResult = q(
            `INSERT INTO emails (
                userId, 
                email,
                isPrimary,
                isVerified
            ) VALUES (?, ?, ?, ?)`,
            [userId, email, 1, isEmailVerified ? 1 : 0]
        );

        assertDbSuccess(emailInsertResult);

        const connectionResult = q(
            `INSERT INTO connections (
                userId, 
                connectionId,
                connectionName,
                connectionText
            ) VALUES (?, ?, ?, ?)`,
            [
                userId,
                externalConnectionId,
                externalConnectionName,
                externalConnectionText
            ]
        );

        assertDbSuccess(connectionResult);
    });

    if (isPrecursor || isPartnerInvited) {
        const now = new Date().toISOString();

        const subscriptionResult = db.billing.query(
            `INSERT INTO subscriptions (
                id,
                userId,
                plan,
                method,
                status,
                dateCreated,
                dateStarted
            ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [
                snowflake.gen(),
                userId,
                isPrecursor ? "PREMIUM_LIFETIME" : "PREMIUM_MONTHLY",
                isPrecursor ? "PRECURSOR_GIFT" : "PARTNER_GIFT",
                "ACTIVE",
                now,
                now
            ]
        );

        assertDbSuccess(subscriptionResult);
    }

    const postRegisterResult: { ok: boolean } = await wc.callAPI(
        `${config.useCustomDomain ? "https://" : "http://"}${config.domains.api}/v3/post/register`,
        {
            method: "POST",
            auth: `ApiSecret ${getEnv("API_SECRET")}`,
            body: {
                id: userId,
                username: formattedUsername,
                displayName: formattedDisplayName,
                avatar: uploadedAvatar?.path,
                banner: uploadedBanner?.path,
                isAuraEnabled,
                auraColor,
                about,
                theme,
                badges,
                awards,
                notifications,
                inviteCode: session.inviteCode
            }
        }
    );

    if (!postRegisterResult.ok) {
        throw new AdvancedError({
            code: 500,
            message: i18n.t("responses.failedAccountRegistration")
        });
    }

    return userId;
}

export default async function loginOrRegisterAccountService({
    session,
    ip,
    delegationToken,
    email,
    isEmailVerified,
    // phoneNumber,
    // isPhoneNumberConfirmed,
    // password,
    birthDate,
    // hasReadTerms, // Never set manually unless a platform operated account
    username,
    displayName,
    avatar,
    banner,
    about,
    theme,
    auraColor,
    externalConnectionName,
    externalConnectionId,
    externalConnectionText
}: Props): Promise<ReturnTokensType | undefined> {
    let account;

    assertNotNull([session.sessionId, session.permissions]);

    if (!email) {
        throw new AdvancedError({
            code: 400,
            message: i18n.t("responses.missingEmail")
        });
    }

    if (!isEmailVerified) {
        throw new AdvancedError({
            code: 400,
            message: i18n.t("responses.unverifiedEmail")
        });
    }

    if (externalConnectionName && externalConnectionId) {
        account = getUserAccountService({
            email,
            externalConnectionName,
            externalConnectionId
        });
    }

    if (account && account.id) {
        if (!account.initialIp) {
            const result = db.accounts.query(
                "UPDATE users SET initialIp = ? WHERE id = ?",
                [ip, account.id]
            );

            assertDbSuccess(result);
        }

        const result = db.accounts.query(
            `INSERT INTO connections (userId, connectionId, connectionName, connectionText, connectionEmail)
            VALUES (?, ?, ?, ?, ?)
            ON CONFLICT(userId, connectionName)
            DO UPDATE SET connectionText = excluded.connectionText, connectionEmail = excluded.connectionEmail`,
            [
                account.id,
                externalConnectionId,
                externalConnectionName,
                externalConnectionText,
                email
            ]
        );

        assertDbSuccess(result);

        if (account.isMfaEnabled) {
            /* return {
                mfaToken: createMfaChallenge(
                    account.totpSecret, 
                    account.id,
                    session.sessionId
                )
            };*/
        }

        return finalizeLogin(account.id, session, delegationToken);
    }

    const newUserId = await registerAccount({
        session,
        ip,
        email,
        isEmailVerified,
        birthDate,
        username,
        displayName,
        avatar,
        banner,
        about,
        theme,
        auraColor,
        externalConnectionName,
        externalConnectionId,
        externalConnectionText
    });

    return finalizeLogin(newUserId, session, delegationToken);
}
