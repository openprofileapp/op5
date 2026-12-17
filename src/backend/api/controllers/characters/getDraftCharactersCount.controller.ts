import type { Request, Response } from "express";

import { AdvancedError } from "kage-library";

import { log } from "../../instances.js";
import { assertBearer } from "../../../_common/asserts/bearer.assert.js";
import { i18n } from "../../../_common/instances.js";
import { assertAccount } from "../../../_common/asserts/account.assert.js";
import { assertDbSuccess } from "../../../../_common/asserts/dbSuccess.assert.js";
import { db } from "../../databases/db.js";
import { assertApiSecret } from "../../../_common/asserts/apiSecret.assert.js";

export const getDraftCharactersCount = async (req: Request, res: Response) => {
    try {
        const { userId } = req.params;

        const authHeader = req.headers.authorization;

        if (authHeader?.startsWith("ApiSecret ")) {
            await assertApiSecret(req);
        } else {
            await assertBearer(req);
            assertAccount(req.session);

            if (req.session?.userId !== userId) {
                throw new AdvancedError({
                    code: 401,
                    message: i18n.t("responses.unauthorized")
                });
            }
        }

        const result = db.characters.query<{ total: number }>(
            `
                SELECT COUNT(*) as total
                FROM drafts
                WHERE ownerId = ?  
            `,
            [
                userId
            ]
        );

        assertDbSuccess(result);

        return res.status(200).json({
            count: result.rows[0].total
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
