import { AdvancedError } from 'kage-library';

import { wc } from '../../_common/instances.js';
import { assertNotNull } from '../../../_common/asserts/notNull.assert.js';
import getEnv from '../../../_common/helpers/getEnv.js';
import { config } from '../../../../app.config.js';
import { db } from '../databases/db.js';
import { ModerationType } from '../../../_common/types/moderation.type.js';
import { assertDbSuccess } from '../../../_common/asserts/dbSuccess.assert.js';
import { UserAccountType } from '../../../_common/types/userAccount.type.js';

export default async function deleteAccountService(
    userId: string,
    deleteCommentsMessages?: boolean
): Promise<void> {
    assertNotNull(userId);

    const userResult = db.accounts.query<UserAccountType>(
        "SELECT * FROM users WHERE id = ?", 
        [userId]
    );

    assertDbSuccess(userResult);

    if (userResult.rowCount === 0) {
        throw new AdvancedError({
            code: 404,
            message: "Id not found",
        })
    }

    const userAccount = userResult.rows[0];

    const characterResponse = await wc.callAPI<{ count: number }>(
        `${config.useCustomDomain ? "https://" : "http://"}${config.domains.api}/v3/characters/count/${userId}`,
        {
            auth: `ApiSecret ${getEnv("API_SECRET")}`,
        }
    );

    if (characterResponse.count !== 0) {
        throw new AdvancedError({ 
            code: 400,
            message: `You must own 0 characters to delete your account. You currently own ${characterResponse.count}.`
        });
    }

    let retainEmailAndIp = false;
    let retainConnections = false;

    const moderationResponse = await wc.callAPI<ModerationType[]>(
        `${config.useCustomDomain ? "https://" : "http://"}${config.domains.api}/v3/moderate/history/${userId}`,
        {
            auth: `ApiSecret ${getEnv("API_SECRET")}`,
        }
    );

    if (moderationResponse.length !== 0) {
        retainEmailAndIp = true;
        retainConnections = true;
    }

    const paymentResult = db.billing.query(
        "SELECT * FROM payments WHERE userId = ? LIMIT 1",
        [userId]
    )

    assertDbSuccess(paymentResult);

    const payoutResult = db.billing.query(
        "SELECT * FROM payouts WHERE userId = ? LIMIT 1",
        [userId]
    )

    assertDbSuccess(payoutResult);

    if (
        paymentResult.rowCount !== 0
        || payoutResult.rowCount !== 0
    ) {
        retainEmailAndIp = true;
    }

    db.accounts.transaction(q => {
        const sessions = q("DELETE FROM sessions WHERE userId = ?", [userId]);
        assertDbSuccess(sessions);

        const users = q("DELETE FROM users WHERE id = ? LIMIT 1", [userId]);
        assertDbSuccess(users);

        const bots = q("DELETE FROM bots WHERE ownerId = ?", [userId]);
        assertDbSuccess(bots);

        if (retainConnections) {
            const connections = q("UPDATE connections SET userId = ? WHERE userId = ?", [userAccount.initialIp, userId]);
            assertDbSuccess(connections);
        } else {
            const connections = q("DELETE FROM connections WHERE userId = ?", [userId]);
            assertDbSuccess(connections);
        }

        if (retainEmailAndIp) {
            const emails = q("UPDATE emails SET userId = ? WHERE userId = ?", [userAccount.initialIp, userId]);
            assertDbSuccess(emails);
        } else {
            const emails = q("DELETE FROM emails WHERE userId = ?", [userId]);
            assertDbSuccess(emails);
        }
    });

    // eslint-disable-next-line @typescript-eslint/ban-ts-comment
    // @ts-ignore
    db.billing.transaction(q => {
        const subscriptions = q("UPDATE subscriptions SET userId = ? WHERE userId = ?", [userAccount.initialIp, userId]);
        assertDbSuccess(subscriptions);

        const payments = q("UPDATE payments SET userId = ? WHERE userId = ?", [userAccount.initialIp, userId]);
        assertDbSuccess(payments);

        const payouts = q("UPDATE payouts SET userId = ? WHERE userId = ?", [userAccount.initialIp, userId]);
        assertDbSuccess(payouts);
    });

    await wc.callAPI(
        `${config.useCustomDomain ? "https://" : "http://"}${config.domains.api}/v3/post/delete`,
        {
            method: "POST",
            auth: `ApiSecret ${getEnv("API_SECRET")}`,
            body: {
                userId,
                ip: userAccount.initialIp,
                deleteCommentsMessages
            }
        }
    );

    // Add a notification for deleted account to Discord

    return;
}
