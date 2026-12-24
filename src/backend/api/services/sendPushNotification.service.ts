import webPush from "web-push";

import { NotificationNameType } from "../../../_common/types/notification.type.js";
import { GeoIpType } from "../../../_common/types/geoIp.type.js";
import { assertNotNull } from "../../../_common/asserts/notNull.assert.js";
import { assertDbSuccess } from "../../../_common/asserts/dbSuccess.assert.js";
import { db } from "../databases/db.js";
import { config } from "../../../../app.config.js";
import { WebPushType } from "../types/webpush.type.js";
import { i18n } from "../../_common/instances.js";
import { log, wc } from "../instances.js";
import getEnv from "../../../_common/helpers/getEnv.js";
import createNotificationBody from "../../../_common/helpers/createNotificationBody.js";
import whatIs from "./whatIs.service.js";
import { UserType } from "../../../_common/types/user.type.js";
import { UserAccountType } from "../../../_common/types/userAccount.type.js";

const vapidPublic = config.integrations.webPush;
const vapidPrivate = getEnv("VAPID_PRIVATE");
const isWebPushEnabled = Boolean(vapidPublic && vapidPrivate && config.useCustomDomain);

if (isWebPushEnabled) {
    webPush.setVapidDetails(
        `${config.useCustomDomain ? "https://" : "http://"}${config.domains.main}`,
        vapidPublic as string,
        vapidPrivate as string,
    );
} else {
    console.warn("This warning can be safely ignored. Push notifications are disabled due to missing vapid keys");
}

type Props = {
    sourceId?: string;
    targetId?: string;
    count?: number;
    geoIp?: GeoIpType;
    collectionId?: string
};

/**
 * Sends a predefined push notification an account
 * @param {string} userId - the recipient (required)
 * @param {string} type - the type of notification (required)
 * @param {string} {} - additional data (optional)
 */
export default async function sendPushNotificationService(
    userId: string,
    type: NotificationNameType,
{
    sourceId,
    targetId,
    count,
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    geoIp,
    collectionId
}: Props = {}): Promise<void> {
    if (!isWebPushEnabled) return;
    if (!config.isProduction && !userId) return; 

    assertNotNull([userId, type]);

    // DEVELOPER NEEDED: Log push notifications to an audit log and clear it every hour.
    // If the payload matches the one in the audit, do not send it.

    const userResult = db.users.query<UserType>(
        "SELECT * FROM users WHERE id = ?",
        [userId]
    );

    assertDbSuccess(userResult);

    const data = await wc.callAPI<UserAccountType>(
        `${config.useCustomDomain ? "https://" : "http://"}${config.domains.auth}/settings/${userId}`,
        {
            auth: `ApiSecret ${getEnv("API_SECRET")}`,
        }
    );

    if (
        userResult.rowCount > 0 
        && (
            userResult.rows[0].presence === "dnd"
            || !data?.arePushNotificationsEnabled
        )
    ) {
        return;
    }

    const result = db.users.query<WebPushType>(
        "SELECT * FROM webpush WHERE userId = ?",
        [userId]
    );

    assertDbSuccess(result);

    if (result.rowCount === 0) return;

    const body = createNotificationBody(type);

    assertNotNull(body);

    let source;
    let target;
    let collection;
    let formattedBody = body;

    if (body.includes("{") || body.includes("}")) {
        if (sourceId) {
            source = await whatIs(sourceId);
            assertNotNull(source);
            formattedBody = formattedBody.replace(
                "{SOURCE}", 
                source.displayName || source.primaryUsername || source.id
            );
        }

        if (targetId) {
            target = await whatIs(targetId);
            assertNotNull(target);
            formattedBody = formattedBody.replace(
                "{TARGET}", 
                target.id === userId ? "you" : (target.displayName || target.primaryUsername || target.id)
            );
        }

        if (collectionId) {
            collection = await whatIs(collectionId);
            assertNotNull(collection);
            formattedBody = formattedBody.replace(
                "{COLLECTION}", 
                collection.id === userId ? "you" : (collection.displayName || collection.id)
            );
        }

        if (count) {
            formattedBody = formattedBody.replace(
                "{COUNT}", 
                count.toString()
            );
        }
    }

    let icon;

    if (type.includes("MILESTONE")) {
        icon = `${config.useCustomDomain ? "https://" : "http://"}${config.domains.cdn}/crop/circle?url=https://${config.domains.cdn}${target?.avatar}`
    } else {
        icon = 
            targetId !== userId 
                ? `${config.useCustomDomain ? "https://" : "http://"}${config.domains.cdn}/crop/duo?sourceUrl=https://${config.domains.cdn}${source?.avatar}&targetUrl=https://${config.domains.cdn}${target?.avatar}` 
                : source?.avatar 
                    ? `${config.useCustomDomain ? "https://" : "http://"}${config.domains.cdn}/crop/circle?url=https://${config.domains.cdn}${source?.avatar}`
                    : `${config.useCustomDomain ? "https://" : "http://"}${config.domains.cdn}/crop/circle?url=https://${config.domains.cdn}${config.metadata.assets.icon}`
    }

    const payload = JSON.stringify({
        title: config.metadata.name,
        body: formattedBody,
        icon,
        url: `${config.useCustomDomain ? "https://" : "http://"}${config.domains.main}/account/notifications`,
    });

    const sendPromises = result.rows.map(async row => {
        const subscription = {
            endpoint: row.endpoint,
            keys: JSON.parse(row.keys)
        };

        try {
            return await webPush.sendNotification(subscription, payload);
        } catch (error: unknown) {
            const statusCode = (error as { statusCode?: number })?.statusCode;

            if (statusCode === 404 || statusCode === 410) {
                db.users.query(
                    "DELETE FROM webpush WHERE userId = ? AND endpoint = ?", 
                    [row.userId, row.endpoint]
                );
                return;
            } else {
                const errorMessage = error instanceof Error ? error.message : String(error);

                log.client.error(
                    i18n.t("responses.webpush"),
                    { userId: row.userId, message: errorMessage }
                ).save()
            }
        }
    });

    await Promise.all(sendPromises);
}
