import type { Request, Response } from "express";
import { AdvancedError } from "kage-library";

import { assertBearer } from "../../../_common/asserts/bearer.assert.js";
import { assertAccount } from "../../../_common/asserts/account.assert.js";
import { assertPlatformPermissions } from "../../../_common/asserts/platformPermissions.assert.js";
import { assertDbSuccess } from "../../../../_common/asserts/dbSuccess.assert.js";
import { db } from "../../databases/db.js";
import { DraftCharacterType } from "../../../../_common/types/characters/character.type.js";
import { i18n } from "../../../_common/instances.js";
import { log, wc } from "../../instances.js";
import getEnv from "../../../../_common/helpers/getEnv.js";
import { config } from "../../../../../app.config.js";

const deletedCharacterString = "deleted_character";

export const deleteCharacter = async (req: Request, res: Response) => {
    try {
        const { id } = req.params;

        await assertBearer(req);
        assertAccount(req.session);
        assertPlatformPermissions(req.session, "CREATE_ASSETS");

        const getResult = db.characters.query<DraftCharacterType>(
            "SELECT * FROM drafts WHERE id = ? LIMIT 1",
            [id]
        );

        assertDbSuccess(getResult);

        if (getResult.rowCount < 1) {
            throw new AdvancedError({ 
                code: 404, 
                message: i18n.t("responses.characterNotFound")
            });
        }

        if (getResult.rows[0].ownerId !== req.session.userId) {
            throw new AdvancedError({
                code: 401,
                message: i18n.t("responses.unauthorized")
            });
        }

        const postResult = db.characters.query<DraftCharacterType>(
            "DELETE FROM drafts WHERE id = ? AND isDeleted = 1 LIMIT 1",
            [id]
        );

        assertDbSuccess(postResult);

        db.audits.transaction(q => {
            const authentications = q("DELETE FROM authentications WHERE source = ? OR target = ?", [id, id]);
            assertDbSuccess(authentications);

            const cors = q("DELETE FROM cors WHERE source = ? OR target = ?", [id, id]);
            assertDbSuccess(cors);

            const rateLimits = q("DELETE FROM rateLimits WHERE source = ? OR target = ?", [id, id]);
            assertDbSuccess(rateLimits);

            const blocks = q("DELETE FROM blocks WHERE source = ? OR target = ?", [id, id]);
            assertDbSuccess(blocks);

            const chats = q("DELETE FROM chats WHERE source = ? OR target = ?", [id, id]);
            assertDbSuccess(chats);

            const follows = q("DELETE FROM follows WHERE source = ? OR target = ?", [id, id]);
            assertDbSuccess(follows);

            const friends = q("DELETE FROM friends WHERE source = ? OR target = ?", [id, id]);
            assertDbSuccess(friends);

            const hides = q("DELETE FROM hides WHERE source = ? OR target = ?", [id, id]);
            assertDbSuccess(hides);

            const hiddenCollaborations = q("DELETE FROM hiddenCollaborations WHERE source = ? OR target = ?", [id, id]);
            assertDbSuccess(hiddenCollaborations);

            const likes = q("DELETE FROM likes WHERE source = ? OR target = ?", [id, id]);
            assertDbSuccess(likes);

            const restricts = q("DELETE FROM restricts WHERE source = ? OR target = ?", [id, id]);
            assertDbSuccess(restricts);

            const algorithm = q("DELETE FROM algorithm WHERE source = ? OR target = ?", [id, id]);
            assertDbSuccess(algorithm);

            const sourceViews = q("UPDATE views SET source = ? WHERE source = ?", [deletedCharacterString, id]);
            assertDbSuccess(sourceViews);

            const targetViews = q("UPDATE views SET target = ? WHERE target = ?", [deletedCharacterString, id]);
            assertDbSuccess(targetViews);

            const sourceReads = q("UPDATE reads SET source = ? WHERE source = ?", [deletedCharacterString, id]);
            assertDbSuccess(sourceReads);

            const targetReads = q("UPDATE reads SET target = ? WHERE target = ?", [deletedCharacterString, id]);
            assertDbSuccess(targetReads);

            const sourceShares = q("UPDATE shares SET source = ? WHERE source = ?", [deletedCharacterString, id]);
            assertDbSuccess(sourceShares);

            const targetShares = q("UPDATE shares SET target = ? WHERE target = ?", [deletedCharacterString, id]);
            assertDbSuccess(targetShares);
        });

        db.badges.transaction(q => {
            const badges = q("DELETE FROM badges WHERE id = ?", [id]);
            assertDbSuccess(badges);
        });

        db.awards.transaction(q => {
            const awards = q("DELETE FROM awards WHERE id = ?", [id]);
            assertDbSuccess(awards);
        });

        db.collections.transaction((q) => {
            const items = q(
                "DELETE FROM items WHERE assetId = ?",
                [id]
            );

            assertDbSuccess(items);
        });

        db.links.transaction(q => {
            const links = q("DELETE FROM links WHERE assetId = ?", [id]);
            assertDbSuccess(links);
        });

        db.pins.transaction(q => {
            const pins = q("DELETE FROM pins WHERE assetId = ?", [id]);
            assertDbSuccess(pins);
        });

        db.interactions.transaction(q => {
            const blocks = q("DELETE FROM blocks WHERE source = ? OR target = ?", [id, id]);
            assertDbSuccess(blocks);

            const chats = q("DELETE FROM chats WHERE source = ? OR target = ?", [id, id]);
            assertDbSuccess(chats);

            const follows = q("DELETE FROM follows WHERE source = ? OR target = ?", [id, id]);
            assertDbSuccess(follows);

            const friends = q("DELETE FROM friends WHERE source = ? OR target = ?", [id, id]);
            assertDbSuccess(friends);

            const hides = q("DELETE FROM hides WHERE source = ? OR target = ?", [id, id]);
            assertDbSuccess(hides);

            const hiddenCollaborations = q("DELETE FROM hiddenCollaborations WHERE source = ? OR target = ?", [id, id]);
            assertDbSuccess(hiddenCollaborations);

            const likes = q("DELETE FROM likes WHERE source = ? OR target = ?", [id, id]);
            assertDbSuccess(likes);

            const restricts = q("DELETE FROM restricts WHERE source = ? OR target = ?", [id, id]);
            assertDbSuccess(restricts);

            const targetReads = q("UPDATE reads SET target = ? WHERE target = ?", [deletedCharacterString, id]);
            assertDbSuccess(targetReads);

            const sourceShares = q("UPDATE shares SET source = ? WHERE source = ?", [deletedCharacterString, id]);
            assertDbSuccess(sourceShares);

            const targetShares = q("UPDATE shares SET target = ? WHERE target = ?", [deletedCharacterString, id]);
            assertDbSuccess(targetShares);
        });

        db.notifications.transaction(q => {
            const inbox = q("DELETE FROM inbox WHERE json_extract(data, '$.target') = ?", [id]);
            assertDbSuccess(inbox);

            const subscriptions = q("DELETE FROM subscriptions WHERE target = ?", [id]);
            assertDbSuccess(subscriptions);

            const mutes = q("DELETE FROM mutes WHERE target = ?", [id]);
            assertDbSuccess(mutes);
        });

        await wc.callAPI(
            `${config.useCustomDomain ? "https://" : "http://"}${config.domains.discord_api}/v1/notifications/characters/deleted`,
            {
                method: "POST",
                auth: `ApiSecret ${getEnv("API_SECRET")}`,
                body: { userId: req.session.userId }
            }
        );

        return res.status(200).json({ 
            ok: true 
        });
    } catch (error) {
        if (error instanceof AdvancedError) {
            log.db.error(error).save();
            return res.status(error.code).json({ id: error.id, message: error.message });
        } else {
            log.unknown.error(error).save();
            return res.status(500).json({ message: i18n.t("responses.unknown") });
        }
    }
};
