import type { Request, Response } from "express";

import { AdvancedError } from "kage-library";

import { db } from "../../databases/db.js";
import { log } from "../../instances.js";
import { SessionType } from "../../../../_common/types/session.type.js";
import { i18n } from "../../../_common/instances.js";
import { assertDbSuccess } from "../../../../_common/asserts/dbSuccess.assert.js";
import { assertBearer } from "../../../_common/asserts/bearer.assert.js";
import { assertNotNull } from "../../../../_common/asserts/notNull.assert.js";

export const terminateSessionController = async (req: Request, res: Response) => {
    try {
        const { sessionId } = req.params;

        assertBearer(req);
        assertNotNull(sessionId);

        const idResult = db.accounts.query<SessionType>(
            `SELECT * FROM sessions WHERE sessionId = ? LIMIT 1`,
            [sessionId]
        );

        assertDbSuccess(idResult);

        if (idResult.rows[0].userId === req.session.userId) {
            const deleteResult = db.accounts.query(
                `DELETE FROM sessions
                WHERE sessionId = ? AND userId = ?`,
                [req.params.sessionId, idResult.rows[0].userId]
            );

            assertDbSuccess(deleteResult);

            if (deleteResult.changes === 0) {
                throw new AdvancedError({
                    code: 404,
                    message: "Session not found",
                })
            }

            return res.status(200).json({ ok: true });
        }

        return res.status(200).json({ ok: false });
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
