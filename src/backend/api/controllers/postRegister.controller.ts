import type { Request, Response } from "express";
import { assertNotNull } from "../../../_common/asserts/notNull.assert.js";
import { AdvancedError } from "kage-library";
import { log, snowflake, wc } from "../instances.js";
import { i18n } from "../../_common/instances.js";
import { db } from "../databases/db.js";
import { assertDbSuccess } from "../../../_common/asserts/dbSuccess.assert.js";
import postInteractionService from "../services/postInteraction.service.js";
import sendNotificationService, { notificationMilestones } from "../services/sendNotification.service.js";
import { NotificationNameType } from "../../../_common/types/notification.type.js";
import { assertApiSecret } from "../../_common/asserts/apiSecret.assert.js";
import { config } from "../../../../app.config.js";
import getEnv from "../../../_common/helpers/getEnv.js";
import { InviteType } from "../../../_common/types/invite.type.js";

export const postRegisterController = async (req: Request, res: Response) => {
    try {
        const { 
            id,
            username,
            displayName,
            avatar,
            banner,
            isAuraEnabled,
            auraColor,
            about,
            theme,
            badges,
            awards,
            notifications,
            inviteCode
        } = req.body;

        assertApiSecret(req);
        assertNotNull(id);

        const userResult = db.users.query(
            `INSERT INTO users (
                id, 
                displayName,
                avatar,
                banner,
                about,
                theme,
                isAuraEnabled,
                auraPrimary
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                id,
                displayName,
                avatar,
                banner,
                about,
                theme,
                isAuraEnabled,
                auraColor || "#ce1616"
            ]
        );

        assertDbSuccess(userResult);

        const usernameResult = db.users.query(
            `INSERT INTO usernames (
                userId, 
                username,
                isPrimary
            ) VALUES (?, ?, ?)`,
            [
                id,
                username,
                1
            ]
        );

        assertDbSuccess(usernameResult);

        const collectionResult = db.collections.query(
            `INSERT INTO collections (
                id,
                ownerId,
                displayName,
                isFavorites
            ) VALUES (?, ?, ?, ?)`,
            [
                snowflake.gen(),
                id,
                "My Favorites",
                1
            ]
        );

        assertDbSuccess(collectionResult);

        const uniqueBadges = Array.from(new Set(Array.isArray(badges) ? badges : []));

        if (uniqueBadges.length > 0) {
            const placeholders = uniqueBadges.map(() => "(?, ?)").join(", ");
            const values = uniqueBadges.flatMap((badge) => [id, badge]);

            const badgesResult = db.badges.query(
                `INSERT INTO badges (
                    id, 
                    type
                ) VALUES ${placeholders}`,
                values
            );

            assertDbSuccess(badgesResult);
        }

        const uniqueAwards = Array.from(
            new Map((Array.isArray(awards) ? awards : []).map(award => [award.type, award])).values()
        );

        if (uniqueAwards.length > 0) {
            const placeholders = uniqueAwards.map(() => "(?, ?, ?)").join(", ");
            // eslint-disable-next-line @typescript-eslint/ban-ts-comment
            // @ts-ignore
            const values = uniqueAwards.flatMap(award => [id, award.type, award.comment]);

            const awardsResult = db.awards.query(
                `INSERT INTO awards (
                    id,
                    type,
                    comment
                ) VALUES ${placeholders}`,
                values
            );

            assertDbSuccess(awardsResult);
        }

        let partnerId;

        if (inviteCode) {
            const useResult = db.invites.query(
                `INSERT INTO uses (
                    userId,
                    code
                ) VALUES (?, ?)`,
                [
                    id,
                    inviteCode
                ]
            );

            assertDbSuccess(useResult);

            const codeResult = db.invites.query(
                `UPDATE codes
                SET usesLeft = CASE
                    WHEN isUnlimited = 0 THEN usesLeft - 1
                    ELSE usesLeft
                END
                WHERE code = ?
                AND (isUnlimited = 1 OR usesLeft > 0)`,
                [
                    inviteCode
                ]
            );

            assertDbSuccess(codeResult);

            const getPartnerIdResult = db.invites.query<InviteType>(
                `SELECT * FROM codes WHERE code = ?`,
                [inviteCode]
            );

            assertDbSuccess(getPartnerIdResult);

            const row = getPartnerIdResult.rows[0];

            if (row) {
                partnerId = row.ownerId;

                const usesResult = db.invites.query<InviteType>(
                    `SELECT * FROM codes WHERE ownerId = ?`,
                    [
                        partnerId
                    ]
                );

                assertDbSuccess(usesResult);

                const count = usesResult.rows.reduce(
                    (sum, row) => sum + (row.uses ?? 0),
                    0
                );

                const isMilestone = count ? notificationMilestones.includes(count) : false;

                if (isMilestone) {
                    await sendNotificationService(
                        partnerId,
                        "PARTNER_MILESTONE",
                        { sourceId: id, count }
                    );
                }
            }
        }

        res.status(200).json({
            ok: true
        });

        const uniqueNotifications = Array.from(new Set(Array.isArray(notifications) ? notifications : []));

        for (const notification of uniqueNotifications) {
            if (notification === "GIFTED_PREMIUM" && partnerId) {
                await sendNotificationService(
                    id,
                    notification as NotificationNameType,
                    { sourceId: partnerId, count: 1 }
                );
            } else if (notification === "GIFTED_PREMIUM") {
                await sendNotificationService(
                    id,
                    notification as NotificationNameType,
                    { sourceId: config.supportAccountId, count: -1 }
                );
            } else {
                await sendNotificationService(
                    id,
                    notification as NotificationNameType
                );
            }
        }

        await wc.callAPI(
            `${config.useCustomDomain ? "https://" : "http://"}${config.domains.discord_api}/v1/notifications/accounts/new`,
            {
                method: "POST",
                auth: `ApiSecret ${getEnv("API_SECRET")}`,
                body: { userId: id, inviteCode }
            }
        );

        await postInteractionService(
            id,
            config.supportAccountId, 
            "follows"
        );

        return;
    } catch(error) {
        if (res.headersSent) {
            return;
        }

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
