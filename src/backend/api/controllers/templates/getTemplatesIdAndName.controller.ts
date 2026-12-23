import type { Request, Response } from "express";
import { AdvancedError } from "kage-library";

import { assertBearer } from "../../../_common/asserts/bearer.assert.js";
import { assertAccount } from "../../../_common/asserts/account.assert.js";
import { i18n } from "../../../_common/instances.js";
import { log } from "../../instances.js";
import { assertDbSuccess } from "../../../../_common/asserts/dbSuccess.assert.js";
import { db } from "../../databases/db.js";

type Id = {
    id: string;
    displayName: string;
};

export const getTemplatesIdAndNameController = async (req: Request, res: Response) => {
    try {
        await assertBearer(req);
        assertAccount(req.session);

        const userId = String(req.session.userId);

        const [publishedResult, draftsResult] = [
            db.templates.query<Id>(
                `SELECT id, displayName
                 FROM published
                 WHERE source = ?`,
                ["official"]
            ),
            db.templates.query<Id>(
                `SELECT id, displayName
                 FROM drafts
                 WHERE ownerId = ? AND isDeleted = 0`,
                [userId]
            )
        ];

        assertDbSuccess(publishedResult);
        assertDbSuccess(draftsResult);

        const drafts = draftsResult.rows.map((row) => ({
            id: String(row.id),
            displayName: row.displayName
        }));

        const draftIds = new Set(drafts.map((item) => item.id));

        const published = publishedResult.rows
            .map((row) => ({
                id: String(row.id),
                displayName: row.displayName
            }))
            .filter((item) => !draftIds.has(item.id));

        return res.status(200).json({
            published,
            drafts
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
