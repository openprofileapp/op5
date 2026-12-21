import type { Request, Response } from "express";

import { AdvancedError } from "kage-library";

import { assertBearer } from "../../../../_common/asserts/bearer.assert.js";
import { assertAccount } from "../../../../_common/asserts/account.assert.js";
import { assertDbSuccess } from "../../../../../_common/asserts/dbSuccess.assert.js";
import { db } from "../../../databases/db.js";
import { log } from "../../../instances.js";
import { i18n } from "../../../../_common/instances.js";

export const allowPersonalizedFeedController = async (req: Request, res: Response) => {
    try {
        const { checked } = req.body;

        await assertBearer(req);
        assertAccount(req.session);

        const result = db.accounts.query(
            `UPDATE users
            SET allowPersonalizedFeed = ?
            WHERE id = ?`,
            [
                checked ? 1 : 0,
                req.session.userId,
            ]
        );

        assertDbSuccess(result);

        return res.status(200).json({ ok: true });
    } catch(error) {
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
