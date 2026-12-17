import type { Request, Response } from "express";

import { AdvancedError } from "kage-library";

import { assertBearer } from "../../../_common/asserts/bearer.assert.js";
import { assertAccount } from "../../../_common/asserts/account.assert.js";
import { assertDbSuccess } from "../../../../_common/asserts/dbSuccess.assert.js";
import { db } from "../../databases/db.js";
import { log } from "../../instances.js";
import { i18n } from "../../../_common/instances.js";
import { UserType } from "../../../../_common/types/user.type.js";
import ExperimentsService from "../../../_common/services/experiments.service.js";
import { ExperimentsNameType } from "../../../../_common/types/experiment.type.js";

export const useBrandfetchIconsController = async (req: Request, res: Response) => {
    try {
        const { checked } = req.body;

        await assertBearer(req);
        assertAccount(req.session);

        const select = db.users.query<UserType>(
            `SELECT flags FROM users
            WHERE id = ?`,
            [
                req.session.userId,
            ]
        );

        assertDbSuccess(select);

        const key = "USE_BRANDFETCH_ICONS";
        const flags = ExperimentsService.decode(select.rows[0].flags ?? "0");

        const newFlags = checked
            ? flags.includes(key)
                ? flags
                : [...flags, key]
            : flags.filter((flag) => flag !== key);

        const result = db.users.query(
            `UPDATE users
            SET flags = ?
            WHERE id = ?`,
            [
                ExperimentsService.encode(newFlags as ExperimentsNameType[]) ?? "0",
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
