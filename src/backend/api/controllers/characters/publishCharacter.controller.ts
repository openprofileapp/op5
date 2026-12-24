import type { Request, Response } from "express";

import { AdvancedError } from "kage-library";

import { assertBearer } from "../../../_common/asserts/bearer.assert.js";
import { assertAccount } from "../../../_common/asserts/account.assert.js";
import { assertPlatformPermissions } from "../../../_common/asserts/platformPermissions.assert.js";
import { i18n } from "../../../_common/instances.js";
import { log, wc } from "../../instances.js";
import { assertDbSuccess } from "../../../../_common/asserts/dbSuccess.assert.js";
import { db } from "../../databases/db.js";

import { MediaType } from "../../../../_common/types/media.type.js";
import { DraftCharacterType, PublishedCharacterType } from "../../../../_common/types/characters/character.type.js";
import { DraftCharacterCategoryItemType } from "../../../../_common/types/characters/category.type.js";
import { DraftCharacterBlockItemType } from "../../../../_common/types/characters/block.type.js";
import { DraftCharacterRowItemType } from "../../../../_common/types/characters/row.type.js";
import { DraftCharacterFieldItemType } from "../../../../_common/types/characters/field.type.js";
import { DraftCharacterValueType } from "../../../../_common/types/characters/value.type.js";
import updateCharacterLastEditedDate from "../../helpers/updateCharacterLastUpdatedDate.js";
import { ChangelogType } from "../../../../_common/types/changelogs.type.js";
import { config } from "../../../../../app.config.js";
import getEnv from "../../../../_common/helpers/getEnv.js";
import sendNotificationService from "../../services/sendNotification.service.js";
import { NotificationSubscriptionType } from "../../../../_common/types/notification.type.js";

type CharacterContentMediaType = MediaType & {
    fieldId: string;
};

export const publishCharacterController = async (req: Request, res: Response) => {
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

        if (getResult.rowCount === 0) {
            throw new AdvancedError({
                code: 404,
                message: i18n.t("responses.characterNotFound")
            });
        }

        const data = getResult.rows[0];

        const existingPublished = db.characters.query<PublishedCharacterType>(
            "SELECT id FROM published WHERE id = ? LIMIT 1",
            [data.id]
        );

        assertDbSuccess(existingPublished);

        const isFirstPublish = existingPublished.rowCount === 0;

        if (data.ownerId !== req.session.userId) {
            throw new AdvancedError({
                code: 401,
                message: i18n.t("responses.unauthorized")
            });
        }

        if (data.isConfidential) {
            throw new AdvancedError({
                code: 401,
                message: "You cannot publish a confidential character."
            });
        }

        const sourceCategories = db.characters.query<DraftCharacterCategoryItemType>(
            `SELECT *
             FROM draft_categories
             WHERE assetId = ?
             ORDER BY position ASC`,
            [data.id]
        );

        assertDbSuccess(sourceCategories);

        const sourceBlocks = db.characters.query<DraftCharacterBlockItemType>(
            `SELECT *
             FROM draft_blocks
             WHERE assetId = ?
             ORDER BY position ASC`,
            [data.id]
        );

        assertDbSuccess(sourceBlocks);

        const sourceRows = db.characters.query<DraftCharacterRowItemType>(
            `SELECT *
             FROM draft_rows
             WHERE assetId = ?
             ORDER BY position ASC`,
            [data.id]
        );

        assertDbSuccess(sourceRows);

        const sourceFields = db.characters.query<DraftCharacterFieldItemType>(
            `SELECT *
             FROM draft_fields
             WHERE assetId = ?
             ORDER BY position ASC`,
            [data.id]
        );

        assertDbSuccess(sourceFields);

        const sourceValues = db.characters.query<DraftCharacterValueType>(
            `SELECT *
             FROM draft_values
             WHERE assetId = ?`,
            [data.id]
        );

        assertDbSuccess(sourceValues);

        const sourceMediaOverview = db.media.query<MediaType>(
            `SELECT *
             FROM draft_overview
             WHERE assetId = ?`,
            [data.id]
        );

        assertDbSuccess(sourceMediaOverview);

        const sourceMediaContent = db.media.query<CharacterContentMediaType>(
            `SELECT *
             FROM draft_content
             WHERE assetId = ?`,
            [data.id]
        );

        assertDbSuccess(sourceMediaContent);

        const sourceChangelogs = db.changelogs.query<ChangelogType>(
            `SELECT *
             FROM drafts
             WHERE assetId = ?`,
            [data.id]
        );

        assertDbSuccess(sourceChangelogs);

        const updatedDate = updateCharacterLastEditedDate(id as string);

        const insertCharacterResult = db.characters.query(
            `INSERT INTO published (
                algorithmScore,
                id,
                ownerId,
                slug,
                displayName,
                avatar,
                animatedAvatar,
                banner,
                about,
                tags,
                license,
                licenseId,
                isAuraEnabled,
                auraType,
                auraPrimary,
                auraSecondary,
                isSensitive,
                isMature,
                visibility,
                readVisibility,
                sendComments,
                isScheduled,
                updatedDate,
                createdDate
            ) VALUES (
                ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
                ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
            )
            ON CONFLICT(id) DO UPDATE SET
                algorithmScore = excluded.algorithmScore,
                ownerId = excluded.ownerId,
                slug = excluded.slug,
                displayName = excluded.displayName,
                avatar = excluded.avatar,
                animatedAvatar = excluded.animatedAvatar,
                banner = excluded.banner,
                about = excluded.about,
                tags = excluded.tags,
                license = excluded.license,
                licenseId = excluded.licenseId,
                isAuraEnabled = excluded.isAuraEnabled,
                auraType = excluded.auraType,
                auraPrimary = excluded.auraPrimary,
                auraSecondary = excluded.auraSecondary,
                isSensitive = excluded.isSensitive,
                isMature = excluded.isMature,
                visibility = excluded.visibility,
                readVisibility = excluded.readVisibility,
                sendComments = excluded.sendComments,
                isScheduled = excluded.isScheduled,
                updatedDate = excluded.updatedDate,
                createdDate = excluded.createdDate`,
            [
                data.algorithmScore,
                data.id,
                data.ownerId,
                data.slug ?? null,
                data.displayName ?? null,
                data.avatar ?? null,
                data.animatedAvatar ?? null,
                data.banner ?? null,
                data.about ?? null,
                data.tags ?? "[]",
                data.license ?? null,
                data.licenseId ?? null,
                data.isAuraEnabled ?? 0,
                data.auraType ?? "flow",
                data.auraPrimary ?? null,
                data.auraSecondary ?? null,
                data.isSensitive ?? 0,
                data.isMature ?? 0,
                data.visibility ?? "public",
                data.readVisibility ?? "default",
                data.sendComments ?? "default",
                data.isScheduled ?? 0,
                updatedDate,
                data.createdDate
            ]
        );

        assertDbSuccess(insertCharacterResult);

        const publishedTables = [
            "published_values",
            "published_fields",
            "published_rows",
            "published_blocks",
            "published_categories"
        ] as const;

        for (const table of publishedTables) {
            const result = db.characters.query(
                `DELETE FROM ${table} WHERE assetId = ?`,
                [data.id]
            );

            assertDbSuccess(result);
        }

        sourceCategories.rows.forEach(category => {
            const result = db.characters.query(
                `INSERT INTO published_categories (
                    assetId,
                    categoryId,
                    types,
                    label,
                    position
                ) VALUES (?, ?, ?, ?, ?)
                ON CONFLICT(assetId, categoryId) DO UPDATE SET
                    assetId = excluded.assetId,
                    types = excluded.types,
                    label = excluded.label,
                    position = excluded.position`,
                [
                    category.assetId,
                    category.categoryId,
                    category.types,
                    category.label ?? null,
                    category.position ?? 0
                ]
            );

            assertDbSuccess(result);
        });

        sourceBlocks.rows.forEach(block => {
            const result = db.characters.query(
                `INSERT INTO published_blocks (
                    assetId,
                    blockId,
                    categoryId,
                    icon,
                    label,
                    description,
                    position
                ) VALUES (?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(assetId, blockId, categoryId) DO UPDATE SET
                    assetId = excluded.assetId,
                    categoryId = excluded.categoryId,
                    icon = excluded.icon,
                    label = excluded.label,
                    description = excluded.description,
                    position = excluded.position`,
                [
                    block.assetId,
                    block.blockId,
                    block.categoryId,
                    block.icon ?? null,
                    block.label ?? null,
                    block.description ?? null,
                    block.position ?? 0
                ]
            );

            assertDbSuccess(result);
        });

        sourceRows.rows.forEach(row => {
            const result = db.characters.query(
                `INSERT INTO published_rows (
                    assetId,
                    blockId,
                    rowId,
                    position
                ) VALUES (?, ?, ?, ?)
                ON CONFLICT(assetId, blockId, rowId) DO UPDATE SET
                    assetId = excluded.assetId,
                    blockId = excluded.blockId,
                    position = excluded.position`,
                [
                    row.assetId,
                    row.blockId,
                    row.rowId,
                    row.position ?? 0
                ]
            );

            assertDbSuccess(result);
        });

        sourceFields.rows.forEach(field => {
            const result = db.characters.query(
                `INSERT INTO published_fields (
                    assetId,
                    rowId,
                    fieldId,
                    flex,
                    type,
                    label,
                    position
                ) VALUES (?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(assetId, rowId, fieldId) DO UPDATE SET
                    flex = excluded.flex,
                    type = excluded.type,
                    label = excluded.label,
                    position = excluded.position`,
                [
                    field.assetId,
                    field.rowId,
                    field.fieldId,
                    field.flex ?? 1,
                    field.type ?? "text",
                    field.label ?? null,
                    field.position ?? 0
                ]
            );

            assertDbSuccess(result);
        });

        sourceValues.rows.forEach(value => {
            const result = db.characters.query(
                `INSERT INTO published_values (
                    assetId,
                    fieldId,
                    content
                ) VALUES (?, ?, ?)
                ON CONFLICT(assetId, fieldId) DO UPDATE SET
                    content = excluded.content`,
                [
                    value.assetId,
                    value.fieldId,
                    value.content ?? null
                ]
            );

            assertDbSuccess(result);
        });

        const deleteMediaOverview = db.media.query(
            `DELETE FROM published_overview
             WHERE assetId = ?`,
            [data.id]
        );

        assertDbSuccess(deleteMediaOverview);

        const deleteMediaContent = db.media.query(
            `DELETE FROM published_content
             WHERE assetId = ?`,
            [data.id]
        );

        assertDbSuccess(deleteMediaContent);

        sourceMediaOverview.rows.forEach(media => {
            const result = db.media.query(
                `INSERT INTO published_overview (
                    assetId,
                    url,
                    description,
                    credit,
                    position,
                    visibility,
                    addedBy,
                    date
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(assetId, url) DO UPDATE SET
                    description = excluded.description,
                    credit = excluded.credit,
                    position = excluded.position,
                    visibility = excluded.visibility,
                    addedBy = excluded.addedBy,
                    date = excluded.date`,
                [
                    data.id,
                    media.url,
                    media.description ?? null,
                    media.credit ?? null,
                    media.position ?? 0,
                    media.visibility,
                    media.addedBy,
                    media.date
                ]
            );

            assertDbSuccess(result);
        });

        sourceMediaContent.rows.forEach(media => {
            const result = db.media.query(
                `INSERT INTO published_content (
                    assetId,
                    fieldId,
                    url,
                    description,
                    credit,
                    addedBy,
                    date
                ) VALUES (?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(assetId, fieldId) DO UPDATE SET
                    url = excluded.url,
                    description = excluded.description,
                    credit = excluded.credit,
                    addedBy = excluded.addedBy,
                    date = excluded.date`,
                [
                    data.id,
                    media.fieldId,
                    media.url,
                    media.description ?? null,
                    media.credit ?? null,
                    media.addedBy,
                    media.date
                ]
            );

            assertDbSuccess(result);
        });

        sourceChangelogs.rows.forEach(changelog => {
            const result = db.changelogs.query(
                `INSERT INTO published (
                    assetId,
                    text,
                    addedBy,
                    date
                ) VALUES (?, ?, ?, ?)
                ON CONFLICT(assetId, addedBy, date) DO UPDATE SET
                    text = excluded.text`,
                [
                    data.id,
                    changelog.text,
                    changelog.addedBy,
                    changelog.date
                ]
            );

            assertDbSuccess(result);
        });

        if (isFirstPublish) {
            const subscriptionsResult = db.notifications.query<NotificationSubscriptionType>(
                `SELECT DISTINCT source
                FROM subscriptions
                WHERE target IN (?, ?)
                AND isSubscribedToContent = 1`,
                [data.id, data.ownerId]
            );

            assertDbSuccess(subscriptionsResult);

            const rows = subscriptionsResult.rows ?? [];

            for (const row of rows) {
                if (row.source === req.session.userId) {
                    continue;
                }
                
                await sendNotificationService(
                    row.source,
                    "PUBLISHED_CHARACTER",
                    { 
                        sourceId: req.session.userId,
                        targetId: data.id
                    }
                )
            }
  
            await wc.callAPI(
                `${config.useCustomDomain ? "https://" : "http://"}${config.domains.discord_api}/v1/notifications/characters/published`,
                {
                    method: "POST",
                    auth: `ApiSecret ${getEnv("API_SECRET")}`,
                    body: { userId: req.session.userId, assetId: id }
                }
            );
        } else {
            const subscriptionsResult = db.notifications.query<NotificationSubscriptionType>(
                `SELECT source FROM subscriptions WHERE target = ? AND isSubscribedToContent = 1`,
                [data.id]
            );

            assertDbSuccess(subscriptionsResult);

            const rows = subscriptionsResult.rows ?? [];

            for (const row of rows) {
                if (row.source === req.session.userId) {
                    continue;
                }

                await sendNotificationService(
                    row.source,
                    "UPDATED_CHARACTER",
                    { 
                        sourceId: req.session.userId,
                        targetId: data.id
                    }
                )
            }

            await wc.callAPI(
                `${config.useCustomDomain ? "https://" : "http://"}${config.domains.discord_api}/v1/notifications/characters/updated`,
                {
                    method: "POST",
                    auth: `ApiSecret ${getEnv("API_SECRET")}`,
                    body: { userId: req.session.userId, assetId: id }
                }
            );
        }

        return res.status(201).json({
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
                message: i18n.t("responses.unknown")
            });
        }
    }
};
