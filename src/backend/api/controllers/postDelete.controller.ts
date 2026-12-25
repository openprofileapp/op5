import type { Request, Response } from "express";
import { AdvancedError } from "kage-library";

import { log } from "../instances.js";
import { i18n } from "../../_common/instances.js";
import { db } from "../databases/db.js";
import { assertApiSecret } from "../../_common/asserts/apiSecret.assert.js";
import { assertNotNull } from "../../../_common/asserts/notNull.assert.js";
import { assertDbSuccess } from "../../../_common/asserts/dbSuccess.assert.js";

export const postDeleteController = async (req: Request, res: Response) => {
    try {
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const { userId, ip, deleteCommentsMessages } = req.body;

        assertApiSecret(req);
        assertNotNull(userId);

        const deletedUserString = "deleted_user";

        db.audits.transaction(q => {
            const authentications = q("DELETE FROM authentications WHERE source = ? OR target = ?", [userId, userId]);
            assertDbSuccess(authentications);

            const cors = q("DELETE FROM cors WHERE source = ? OR target = ?", [userId, userId]);
            assertDbSuccess(cors);

            const rateLimits = q("DELETE FROM rateLimits WHERE source = ? OR target = ?", [userId, userId]);
            assertDbSuccess(rateLimits);

            const blocks = q("DELETE FROM blocks WHERE source = ? OR target = ?", [userId, userId]);
            assertDbSuccess(blocks);

            const chats = q("DELETE FROM chats WHERE source = ? OR target = ?", [userId, userId]);
            assertDbSuccess(chats);

            const follows = q("DELETE FROM follows WHERE source = ? OR target = ?", [userId, userId]);
            assertDbSuccess(follows);

            const friends = q("DELETE FROM friends WHERE source = ? OR target = ?", [userId, userId]);
            assertDbSuccess(friends);

            const hides = q("DELETE FROM hides WHERE source = ? OR target = ?", [userId, userId]);
            assertDbSuccess(hides);

            const hiddenCollaborations = q("DELETE FROM hiddenCollaborations WHERE source = ? OR target = ?", [userId, userId]);
            assertDbSuccess(hiddenCollaborations);

            const likes = q("DELETE FROM likes WHERE source = ? OR target = ?", [userId, userId]);
            assertDbSuccess(likes);

            const restricts = q("DELETE FROM restricts WHERE source = ? OR target = ?", [userId, userId]);
            assertDbSuccess(restricts);

            const algorithm = q("DELETE FROM algorithm WHERE source = ? OR target = ?", [userId, userId]);
            assertDbSuccess(algorithm);

            const sourceViews = q("UPDATE views SET source = ? WHERE source = ?", [deletedUserString, userId]);
            assertDbSuccess(sourceViews);

            const targetViews = q("UPDATE views SET target = ? WHERE target = ?", [deletedUserString, userId]);
            assertDbSuccess(targetViews);

            const sourceReads = q("UPDATE reads SET source = ? WHERE source = ?", [deletedUserString, userId]);
            assertDbSuccess(sourceReads);

            const targetReads = q("UPDATE reads SET target = ? WHERE target = ?", [deletedUserString, userId]);
            assertDbSuccess(targetReads);

            const sourceShares = q("UPDATE shares SET source = ? WHERE source = ?", [deletedUserString, userId]);
            assertDbSuccess(sourceShares);

            const targetShares = q("UPDATE shares SET target = ? WHERE target = ?", [deletedUserString, userId]);
            assertDbSuccess(targetShares);
        });

        // DO NOT DELETE CHARACTERS OR MEDIA HERE AS DELETING ACCOUNT REQUIRES USER TO MANUALLY DELETE THEM

        db.users.transaction(q => {
            const users = q("DELETE FROM users WHERE id = ? LIMIT 1", [userId]);
            assertDbSuccess(users);

            const permissions = q("DELETE FROM permissions WHERE userId = ?", [userId]);
            assertDbSuccess(permissions);

            const interests = q("DELETE FROM interests WHERE userId = ?", [userId]);
            assertDbSuccess(interests);

            const usernames = q("DELETE FROM usernames WHERE userId = ?", [userId]);
            assertDbSuccess(usernames);

            const webpush = q("DELETE FROM webpush WHERE userId = ?", [userId]);
            assertDbSuccess(webpush);
        });

        db.badges.transaction(q => {
            const badges = q("DELETE FROM badges WHERE id = ?", [userId]);
            assertDbSuccess(badges);
        });

        db.awards.transaction(q => {
            const awards = q("DELETE FROM awards WHERE id = ?", [userId]);
            assertDbSuccess(awards);
        });

        db.invites.transaction(q => {
            const uses = q("UPDATE uses SET userId = ? WHERE userId = ?", [deletedUserString, userId]);
            assertDbSuccess(uses);
        });

        db.collections.transaction((q) => {
            const items = q(
                "DELETE FROM items WHERE collectionId IN (SELECT id FROM collections WHERE ownerId = ?)",
                [userId]
            );

            assertDbSuccess(items);

            const collections = q(
                "DELETE FROM collections WHERE ownerId = ?",
                [userId]
            );

            assertDbSuccess(collections);
        });

        db.links.transaction(q => {
            const links = q("DELETE FROM links WHERE assetId = ?", [userId]);
            assertDbSuccess(links);
        });

        db.pins.transaction(q => {
            const pins = q("DELETE FROM pins WHERE ownerId = ?", [userId]);
            assertDbSuccess(pins);
        });

        db.interactions.transaction(q => {
            const blocks = q("DELETE FROM blocks WHERE source = ? OR target = ?", [userId, userId]);
            assertDbSuccess(blocks);

            const chats = q("DELETE FROM chats WHERE source = ? OR target = ?", [userId, userId]);
            assertDbSuccess(chats);

            const follows = q("DELETE FROM follows WHERE source = ? OR target = ?", [userId, userId]);
            assertDbSuccess(follows);

            const friends = q("DELETE FROM friends WHERE source = ? OR target = ?", [userId, userId]);
            assertDbSuccess(friends);

            const hides = q("DELETE FROM hides WHERE source = ? OR target = ?", [userId, userId]);
            assertDbSuccess(hides);

            const hiddenCollaborations = q("DELETE FROM hiddenCollaborations WHERE source = ? OR target = ?", [userId, userId]);
            assertDbSuccess(hiddenCollaborations);

            const likes = q("DELETE FROM likes WHERE source = ? OR target = ?", [userId, userId]);
            assertDbSuccess(likes);

            const restricts = q("DELETE FROM restricts WHERE source = ? OR target = ?", [userId, userId]);
            assertDbSuccess(restricts);

            const sourceViews = q("UPDATE views SET source = ? WHERE source = ?", [deletedUserString, userId]);
            assertDbSuccess(sourceViews);

            const targetViews = q("UPDATE views SET target = ? WHERE target = ?", [deletedUserString, userId]);
            assertDbSuccess(targetViews);

            const sourceReads = q("UPDATE reads SET source = ? WHERE source = ?", [deletedUserString, userId]);
            assertDbSuccess(sourceReads);

            const targetReads = q("UPDATE reads SET target = ? WHERE target = ?", [deletedUserString, userId]);
            assertDbSuccess(targetReads);

            const sourceShares = q("UPDATE shares SET source = ? WHERE source = ?", [deletedUserString, userId]);
            assertDbSuccess(sourceShares);

            const targetShares = q("UPDATE shares SET target = ? WHERE target = ?", [deletedUserString, userId]);
            assertDbSuccess(targetShares);
        });

        db.notifications.transaction(q => {
            const inbox = q("DELETE FROM inbox WHERE userId = ?", [userId]);
            assertDbSuccess(inbox);

            const inboxData = q("DELETE FROM inbox WHERE json_extract(data, '$.target') = ?", [userId]);
            assertDbSuccess(inboxData);

            const subscriptions = q("DELETE FROM subscriptions WHERE source = ?", [userId]);
            assertDbSuccess(subscriptions);

            const mutes = q("DELETE FROM mutes WHERE source = ?", [userId]);
            assertDbSuccess(mutes);
        });

        db.advertisements.transaction(q => {
            const views = q("UPDATE views SET source = ? WHERE source = ?", [deletedUserString, userId]);
            assertDbSuccess(views);

            const clicks = q("UPDATE clicks SET source = ? WHERE source = ?", [deletedUserString, userId]);
            assertDbSuccess(clicks);
        });

        db.articles.transaction(q => {
            const views = q("UPDATE views SET userId = ? WHERE userId = ?", [deletedUserString, userId]);
            assertDbSuccess(views);

            const votes = q("UPDATE votes SET userId = ? WHERE userId = ?", [deletedUserString, userId]);
            assertDbSuccess(votes);

            const feedback = q("UPDATE feedback SET userId = ? WHERE userId = ?", [deletedUserString, userId]);
            assertDbSuccess(feedback);
        });

        db.reports.transaction(q => {
            const source = q("UPDATE content SET source = ? WHERE source = ?", [ip, userId]);
            assertDbSuccess(source);

            const target = q("UPDATE content SET target = ? WHERE target = ?", [ip, userId]);
            assertDbSuccess(target);

            const bugs = q("UPDATE bugs SET source = ? WHERE source = ?", [ip, userId]);
            assertDbSuccess(bugs);
        });

        db.moderation.transaction(q => {
            const source = q("UPDATE cases SET accountId = ? WHERE accountId = ?", [ip, userId]);
            assertDbSuccess(source);

            const target = q("UPDATE cases SET assetId = ? WHERE assetId = ?", [ip, userId]);
            assertDbSuccess(target);
        });

        db.blocks.transaction((q) => {
            const draft_rows = q(
                "DELETE FROM draft_rows WHERE blockId IN (SELECT blockId FROM drafts WHERE ownerId = ?)",
                [userId]
            );

            assertDbSuccess(draft_rows);

            const draft_fields = q(
                "DELETE FROM draft_fields WHERE blockId IN (SELECT blockId FROM drafts WHERE ownerId = ?)",
                [userId]
            );

            assertDbSuccess(draft_fields);

            const draft_values = q(
                "DELETE FROM draft_values WHERE blockId IN (SELECT blockId FROM drafts WHERE ownerId = ?)",
                [userId]
            );

            assertDbSuccess(draft_values);

            const drafts = q(
                "DELETE FROM drafts WHERE ownerId = ?",
                [userId]
            );

            assertDbSuccess(drafts);

            const published_rows = q(
                "DELETE FROM published_rows WHERE blockId IN (SELECT blockId FROM published WHERE ownerId = ?)",
                [userId]
            );

            assertDbSuccess(published_rows);

            const published_fields = q(
                "DELETE FROM published_fields WHERE blockId IN (SELECT blockId FROM published WHERE ownerId = ?)",
                [userId]
            );

            assertDbSuccess(published_fields);

            const published_values = q(
                "DELETE FROM published_values WHERE blockId IN (SELECT blockId FROM published WHERE ownerId = ?)",
                [userId]
            );

            assertDbSuccess(published_values);

            const published = q(
                "DELETE FROM published WHERE ownerId = ?",
                [userId]
            );

            assertDbSuccess(published);
        });

        db.templates.transaction((q) => {
            const draft_categories = q(
                "DELETE FROM draft_categories WHERE templateId IN (SELECT id FROM drafts WHERE ownerId = ?)",
                [userId]
            );

            assertDbSuccess(draft_categories);

            const draft_blocks = q(
                "DELETE FROM draft_blocks WHERE templateId IN (SELECT id FROM drafts WHERE ownerId = ?)",
                [userId]
            );

            assertDbSuccess(draft_blocks);

            const draft_rows = q(
                "DELETE FROM draft_rows WHERE templateId IN (SELECT id FROM drafts WHERE ownerId = ?)",
                [userId]
            );

            assertDbSuccess(draft_rows);

            const draft_fields = q(
                "DELETE FROM draft_fields WHERE templateId IN (SELECT id FROM drafts WHERE ownerId = ?)",
                [userId]
            );

            assertDbSuccess(draft_fields);

            const draft_values = q(
                "DELETE FROM draft_values WHERE templateId IN (SELECT id FROM drafts WHERE ownerId = ?)",
                [userId]
            );

            assertDbSuccess(draft_values);

            const history = q(
                "DELETE FROM history WHERE templateId IN (SELECT id FROM drafts WHERE ownerId = ?)",
                [userId]
            );

            assertDbSuccess(history);

            const drafts = q(
                "DELETE FROM drafts WHERE ownerId = ?",
                [userId]
            );

            assertDbSuccess(drafts);

            const published_categories = q(
                "DELETE FROM published_categories WHERE templateId IN (SELECT id FROM published WHERE ownerId = ?)",
                [userId]
            );

            assertDbSuccess(published_categories);

            const published_blocks = q(
                "DELETE FROM published_blocks WHERE templateId IN (SELECT id FROM published WHERE ownerId = ?)",
                [userId]
            );

            assertDbSuccess(published_blocks);

            const published_rows = q(
                "DELETE FROM published_rows WHERE templateId IN (SELECT id FROM published WHERE ownerId = ?)",
                [userId]
            );

            assertDbSuccess(published_rows);

            const published_fields = q(
                "DELETE FROM published_fields WHERE templateId IN (SELECT id FROM published WHERE ownerId = ?)",
                [userId]
            );

            assertDbSuccess(published_fields);

            const published_values = q(
                "DELETE FROM published_values WHERE templateId IN (SELECT id FROM published WHERE ownerId = ?)",
                [userId]
            );

            assertDbSuccess(published_values);

            const published = q(
                "DELETE FROM published WHERE ownerId = ?",
                [userId]
            );

            assertDbSuccess(published);

            const draft_datasets = q("DELETE FROM draft_datasets WHERE ownerId = ?", [userId]);
            assertDbSuccess(draft_datasets);

            const published_datasets = q("DELETE FROM published_datasets WHERE ownerId = ?", [userId]);
            assertDbSuccess(published_datasets);
        });

        return res.status(200).json({
            ok: true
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
