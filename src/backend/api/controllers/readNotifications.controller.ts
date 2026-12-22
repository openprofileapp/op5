import type { Request, Response } from "express";

import { AdvancedError } from "kage-library";

import { log } from "../instances.js";
import { assertBearer } from "../../_common/asserts/bearer.assert.js";
import { assertPlatformPermissions } from "../../_common/asserts/platformPermissions.assert.js";
import { i18n } from "../../_common/instances.js";
import { assertAccount } from "../../_common/asserts/account.assert.js";
import { assertDbSuccess } from "../../../_common/asserts/dbSuccess.assert.js";
import { db } from "../databases/db.js";

export const readNotificationsController = async (req: Request, res: Response) => {
    try {
        await assertBearer(req);
        assertAccount(req.session);
        assertPlatformPermissions(req.session, "VIEW");

        const result = db.users.query(
            `
                UPDATE inbox
                SET isRead = 1,
                    readDate = COALESCE(readDate, ?)
                WHERE userId = ?
                    AND isRead = 0
            `,
            [new Date().toISOString(), req.session.userId]
        );

        assertDbSuccess(result);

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
        }
        log.unknown.error(error).save();
        return res.status(500).json({
            message: i18n.t("responses.unknown")
        });
    }
};
