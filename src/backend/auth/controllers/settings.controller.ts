import type { Request, Response } from "express";

import { AdvancedError } from "kage-library";

import { assertBearer } from "../../_common/asserts/bearer.assert.js";
import { assertNotNull } from "../../../_common/asserts/notNull.assert.js";
import { i18n } from "../../_common/instances.js";
import { assertDbSuccess } from "../../../_common/asserts/dbSuccess.assert.js";
import { assertAccount } from "../../_common/asserts/account.assert.js";
import { UserAccountType } from "../../../_common/types/userAccount.type.js";
import { ConnectionType } from "../types/connection.type.js";
import { db } from "../databases/db.js";
import { log } from "../instances.js";

export const settingsController = async (req: Request, res: Response) => {
    try {
        const { userId } = req.params;

        await assertBearer(req);
        assertAccount(req.session);
        assertNotNull(userId);

        const userResult = db.accounts.query<UserAccountType>(
            `SELECT * FROM users 
            WHERE userId = ? LIMIT 1`, 
            [userId]
        );

        assertDbSuccess(userResult);

        const connectionsResult = db.accounts.query<ConnectionType>(
            `SELECT * FROM connections 
            WHERE userId = ?`, 
            [userId]
        );

        assertDbSuccess(connectionsResult);

        res.status(200).json({
            allowPersonalizedFeed: userResult.rows?.[0]?.allowPersonalizedFeed,
            allowPersonalizedAds: userResult.rows?.[0]?.allowPersonalizedAds,
            allowAdditionalData: userResult.rows?.[0]?.allowAdditionalData,
            arePushNotificationsEnabled: userResult.rows?.[0]?.arePushNotificationsEnabled,
            connections: connectionsResult.rows
        });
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
