import type { Request, Response } from "express";

import { AdvancedError } from "kage-library";

import { assertBearer } from "../../_common/asserts/bearer.assert.js";
import { log } from "../instances.js";
import { i18n } from "../../_common/instances.js";
import { assertAccount } from "../../_common/asserts/account.assert.js";
import ModerationService from "../services/moderation.service.js";
import PlatformPermissionsService from "../../_common/services/platformPermissions.service.js";
import { assertApiSecret } from "../../_common/asserts/apiSecret.assert.js";

export const moderateHistoryController = async (req: Request, res: Response) => {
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

        const cases = ModerationService.getCases(
            userId as string
        );

        const casesWithDecodedPermissions = cases.map((moderation) => ({
            ...moderation,
            revokedPermissionsArray: PlatformPermissionsService.decode(
                moderation.revokedPermissions as string
            )
        }));

        return res.status(200).json(casesWithDecodedPermissions);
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
