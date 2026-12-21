import { AdvancedError } from "kage-library";

import { NotificationMuteType, NotificationNameType } from "../../../_common/types/notification.type.js";
import { GeoIpType } from "../../../_common/types/geoIp.type.js";
import { assertNotNull } from "../../../_common/asserts/notNull.assert.js";
import { assertDbSuccess } from "../../../_common/asserts/dbSuccess.assert.js";
import { db } from "../databases/db.js";
import sendPushNotificationService from "./sendPushNotification.service.js";
import { satisfiesAll } from "../../_common/helpers/satisfiesAll.js";
import whatIs from "./whatIs.service.js";
import { config } from "../../../../app.config.js";
import { SubscriptionsType } from "../../../frontend/_common/components/modals/NotificationsModal.js";
import { AwardNameType } from "../../../_common/types/award.type.js";
import { ModerationReasonNameType } from "../../../_common/types/moderation.type.js";

export const notificationMilestones = [ 
    10, 25, 50, 75,
    100, 250, 500, 750, 
    1000, 2500, 5000, 7500, 
    10000, 25000, 50000, 75000, 
    100000, 250000, 500000, 750000, 
    1000000, 2500000, 5000000, 7500000, 
    10000000, 25000000, 50000000, 75000000, 
    100000000, 250000000, 500000000, 750000000, 
    1000000000, 2500000000, 5000000000, 7500000000, 
    10000000000
];

type Props = {
    sourceId?: string;
    targetId?: string;
    count?: number;
    geoIp?: GeoIpType;
    collectionId?: string;
    award?: AwardNameType;
    reason?: ModerationReasonNameType;
    note?: string;
    reportId?: string;
};

/**
- Sends a predefined notification an account
- @param {string} userId - the recipient (required)
- @param {string} type - the type of notification (required)
- @param {string} {} - additional data (optional)
 */
export default async function sendNotificationService(
    userId: string,
    type: NotificationNameType,
{
    sourceId,
    targetId,
    count,
    geoIp,
    collectionId,
    award,
    reason,
    note,
    reportId
}: Props = {}): Promise<void> {    
    assertNotNull([userId, type]);

    let whatIsData;

    if (targetId) {
        whatIsData = whatIs(targetId);

        if (
            sourceId && 
            (sourceId === whatIsData.ownerId || sourceId === whatIsData.id) &&
            (
                type === "NEW_FOLLOW" || 
                type === "NEW_LIKE" ||
                type === "ADD_TO_COLLECTION"
            )
        ) return;
    }

    const allowedTypes = satisfiesAll<NotificationNameType>()(
        "WEBPUSH_SUBSCRIBE",
        "NEW_LIKE",
        "NEW_FOLLOW",
        "NEW_MESSAGE",
        "FRIEND_REQUEST_SENT",
        "FRIEND_REQUEST_ACCEPTED",
        "CHATS_MILESTONE",
        "READS_MILESTONE",
        "SHARES_MILESTONE",
        "VIEWS_MILESTONE",
        "PARTNER_MILESTONE",
        "ACCOUNT_VERIFIED",
        "PARTNER_PROGRAM",
        "GIFTED_PREMIUM",
        "ADD_TO_COLLECTION",
        "PUBLISHED_CHARACTER",
        "REPORT_CREATED",
        "UPDATED_CHARACTER",
        "LOGIN",
        "ASSIGNED_STAFF",
        "EARNED_AWARD",
        "NEW_MODERATION_CASE"
    );

    if (!allowedTypes.has(type)) {
        throw new AdvancedError({
            code: 400,
            message: `Invalid interaction type: ${type}`
        });
    }

    const mutedResult = db.notifications.query<NotificationMuteType>(
        "SELECT * FROM mutes WHERE source = ? AND target = ?",
        [userId, targetId]
    );

    assertDbSuccess(mutedResult);

    const mute = mutedResult.rows?.[0];

    if (
        mute?.isIndefinite || 
        new Date(mute?.date).getTime() + mute?.duration > Date.now()
    ) {
        return;
    }

    const subscriptionResult = db.notifications.query<SubscriptionsType>(
        "SELECT * FROM subscriptions WHERE source = ? AND target = ?",
        [userId, targetId]
    );

    assertDbSuccess(subscriptionResult);

    if (subscriptionResult.rowCount > 0) {
        const row = subscriptionResult.rows[0];

        if (!row.isSubscribedToNewInteractions && (
            type === "NEW_FOLLOW" ||
            type === "NEW_LIKE" ||
            type === "ADD_TO_COLLECTION"
        )) return;
    }

    const data = JSON.stringify({
        ...(sourceId && { source: sourceId }),
        ...(targetId && { target: targetId }),
        ...(count && { count }),
        ...(geoIp && { geoIp }),
        ...(collectionId && { collectionId }),
        ...(award && { award }),
        ...(reason && { reason }),
        ...(note && { note }),
        ...(reportId && { reportId })
    });

    const isValid = false;

    const milestoneTypes = new Set<NotificationNameType>([
        "CHATS_MILESTONE",
        "READS_MILESTONE",
        "SHARES_MILESTONE",
        "VIEWS_MILESTONE",
        "PARTNER_MILESTONE"
    ]);

    const deletableTypes: NotificationNameType[] = [
        "NEW_LIKE",
        "NEW_FOLLOW",
        "FRIEND_REQUEST_SENT",
        "ADD_TO_COLLECTION"
    ];

    let inserted = false;

    db.notifications.transaction(q => {
        if (milestoneTypes.has(type)) {
            const existing = q(
                `SELECT 1 FROM inbox
                WHERE userId = ? AND type = ? AND data = ?
                LIMIT 1`,
                [userId, type, data]
            );

            assertDbSuccess(existing);

            if (existing.rowCount > 0) {
                return;
            }
        } else if (deletableTypes.includes(type)) {
            const result = q(
                `DELETE FROM inbox
                WHERE userId = ? AND type = ? AND data = ?`,
                [userId, type, data]
            );

            assertDbSuccess(result);

            if (result.changes !== 0) {
                return;
            }
        }

        const result = q(
            `INSERT INTO inbox (userId, type, data)
            VALUES (?, ?, ?)`,
            [userId, type, data]
        );

        assertDbSuccess(result);
        inserted = true;
    });

    if (inserted && isValid && whatIsData) {
        // DEVELOPER NEEDED: Register the remaining of the push notifications
        await sendPushNotificationService(
            config.isProduction ? whatIsData.ownerId || whatIsData.id : sourceId!,
            type,
            {
                sourceId,
                targetId,
                count,
                geoIp,
                collectionId
            }
        );
    }
}
