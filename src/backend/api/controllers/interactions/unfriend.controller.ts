import type { Request, Response } from "express";

import { AdvancedError } from "kage-library";

import { assertBearer } from "../../../_common/asserts/bearer.assert.js";
import { assertAccount } from "../../../_common/asserts/account.assert.js";
import { assertNotNull } from "../../../../_common/asserts/notNull.assert.js";
import { log } from "../../instances.js";
import { i18n } from "../../../_common/instances.js";
import { assertPlatformPermissions } from "../../../_common/asserts/platformPermissions.assert.js";
import { db } from "../../databases/db.js";
import { assertDbSuccess } from "../../../../_common/asserts/dbSuccess.assert.js";

export const unfriendController = async (req: Request, res: Response) => {
    try {
        const { targetId } = req.params;

        await assertBearer(req);
        assertAccount(req.session);
        assertPlatformPermissions(req.session, "USE_INTERACTIONS");
        assertNotNull(targetId);

        const userId = req.session.userId;

        const result = db.interactions.query(
            "DELETE FROM friends WHERE (source = ? AND target = ?) OR (source = ? AND target = ?)",
            [userId, targetId, targetId, userId]
        );

        assertDbSuccess(result);

        const friendNotificationTypes = [
            "FRIEND_REQUEST_SENT",
            "FRIEND_REQUEST_ACCEPTED"
        ];

        const placeholders = friendNotificationTypes.map(() => "?").join(", ");

        const notificationResult = db.notifications.query(
            `DELETE FROM inbox
             WHERE type IN (${placeholders})
               AND (
                   (
                       userId = ?
                       AND (
                           COALESCE(json_extract(data, '$.sourceId'), json_extract(data, '$.source')) IN (?, ?)
                           OR COALESCE(json_extract(data, '$.targetId'), json_extract(data, '$.target')) IN (?, ?)
                       )
                   )
                   OR
                   (
                       userId = ?
                       AND (
                           COALESCE(json_extract(data, '$.sourceId'), json_extract(data, '$.source')) IN (?, ?)
                           OR COALESCE(json_extract(data, '$.targetId'), json_extract(data, '$.target')) IN (?, ?)
                       )
                   )
               )`,
            [
                ...friendNotificationTypes,
                userId, userId, targetId, userId, targetId,
                targetId, userId, targetId, userId, targetId
            ]
        );

        assertDbSuccess(notificationResult);

        return res.status(200).json({
            ok: true
        });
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
                message: i18n.t("responses.unknown"),
            });
        }
    }
};
