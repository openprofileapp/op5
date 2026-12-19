import type { Request, Response } from "express";

import { AdvancedError } from "kage-library";

import { log } from "../instances.js";
import { i18n } from "../../_common/instances.js";
import { db } from "../databases/db.js";
import { assertDbSuccess } from "../../../_common/asserts/dbSuccess.assert.js";
import { assertBearer } from "../../_common/asserts/bearer.assert.js";
import { assertAccount } from "../../_common/asserts/account.assert.js";

export const birthdateController = async (req: Request, res: Response) => {
    try {
        const { birthDate } = req.body;

        console.log(birthDate)

        await assertBearer(req);
        assertAccount(req.session);

        const userResult = db.accounts.query(
            `
                UPDATE users
                SET birthDate = ?
                WHERE id = ?
            `,
            [
                birthDate,
                req.session.userId,
            ]
        );

        assertDbSuccess(userResult);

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
