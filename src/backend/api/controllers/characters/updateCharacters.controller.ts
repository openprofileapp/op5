import type { Request, Response } from "express";

import { AdvancedError } from "kage-library";

import { log, snowflake, wc } from "../../instances.js";
import { assertBearer } from "../../../_common/asserts/bearer.assert.js";
import { assertPlatformPermissions } from "../../../_common/asserts/platformPermissions.assert.js";
import { i18n } from "../../../_common/instances.js";
import { assertAccount } from "../../../_common/asserts/account.assert.js";
import { db } from "../../databases/db.js";
import { assertDbSuccess } from "../../../../_common/asserts/dbSuccess.assert.js";
import whatIs from "../../services/whatIs.service.js";
import uploadFile from "../../../_common/helpers/uploadFile.js";
import { DraftCharacterType } from "../../../../_common/types/characters/character.type.js";
import { MediaType } from "../../../../_common/types/media.type.js";
import { InterestsService } from "../../services/interests.service.js";
import updateCharacterLastEditedDate from "../../helpers/updateCharacterLastUpdatedDate.js";
import { ChangelogType } from "../../../../_common/types/changelogs.type.js";
import { assertAutomodFilters } from "../../../_common/asserts/automod.assert.js";
import { config } from "../../../../../app.config.js";
import getEnv from "../../../../_common/helpers/getEnv.js";
import importCharacterService from "../../services/importCharacter.service.js";
import { updateTemplateUses } from "../../helpers/manageUses.js";
import { TemplateFieldItemType } from "../../../../_common/types/template/field.type.js";
import { TemplateCategoryItemType } from "../../../../_common/types/template/category.type.js";
import { TemplateBlockItemType } from "../../../../_common/types/template/block.type.js";
import { TemplateRowItemType } from "../../../../_common/types/template/row.type.js";
import { TemplateValueType } from "../../../../_common/types/template/value.type.js";

const ALLOWED_VISIBILITIES = ["public", "unlisted", "registered", "followers", "friends", "private"];
const VALID_SEND_VISIBILITIES = ["default", "public", "registered", "followers", "friends", "private"] as const;
const TAG_REGEX = /^[a-z-]+$/;

function parseTags(raw: unknown): string[] {
    if (Array.isArray(raw)) {
        return raw.map((t) => (typeof t === "string" ? t.trim() : "")).filter(Boolean);
    }
    if (typeof raw === "string" && raw.trim()) {
        try {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) {
                return parsed.map((t) => (typeof t === "string" ? t.trim() : "")).filter(Boolean);
            }
        } catch {
            return raw.split(",").map((t) => t.trim()).filter(Boolean);
        }
    }
    return [];
}

export const updateCharacters = async (req: Request, res: Response) => {
    try {
        const requestedId = typeof req.params.id === "string" ? req.params.id.trim() : "";
        const isCreate = !requestedId;
        const { data, isImport , importedData } = req.body;

        await assertBearer(req);
        assertAccount(req.session);
        assertPlatformPermissions(req.session, "WRITE");

        if (!data || typeof data !== "object") {
            throw new AdvancedError({
                code: 400,
                message: i18n.t("responses.malformedRequest")
            });
        }

        const ownerId = req.session.userId;
        const whatIsData = whatIs(ownerId);
        let currentCharacter: DraftCharacterType | undefined;

        if (!isCreate) {
            const currentresult = db.characters.query<DraftCharacterType>(
                "SELECT * FROM drafts WHERE id = ? LIMIT 1",
                [requestedId]
            );

            assertDbSuccess(currentresult);

            if (currentresult.rowCount < 1) {
                throw new AdvancedError({
                    code: 404,
                    message: i18n.t("responses.characterNotFound")
                });
            }

            currentCharacter = currentresult.rows?.[0];

            if (currentCharacter.ownerId !== ownerId) {
                throw new AdvancedError({
                    code: 401,
                    message: i18n.t("responses.unauthorized")
                });
            }

            if (Object.keys(data).length === 0) {
                return res.status(200).json({ ok: true, id: requestedId });
            }
        }

        const id = isCreate ? snowflake.gen() : requestedId;

        const allowedFields = new Set([
            "displayName",
            "avatar",
            "animatedAvatar",
            "banner",
            "about",
            "tags",
            "isAuraEnabled",
            "license",
            "auraType",
            "auraPrimary",
            "auraSecondary",
            "isConfidential",
            "isSensitive",
            "isMature",
            "visibility",
            "readVisibility",
            "sendComments",
            "media",
            "changelogs"
        ]);

        let uploadedAvatar;
        let uploadedAnimatedAvatar;
        let uploadedBanner;

        if (data.avatar) {
            uploadedAvatar = await uploadFile({
                folder: `characters/avatars/${id}`,
                fileInput: data.avatar
            });
        }

        if (data.animatedAvatar) {
            uploadedAnimatedAvatar = await uploadFile({
                folder: `characters/avatars/${id}`,
                fileInput: data.animatedAvatar
            });
        }

        if (data.banner) {
            uploadedBanner = await uploadFile({
                folder: `users/banners/${id}`,
                fileInput: data.banner
            });
        }

        const updates: string[] = [];
        const values: unknown[] = [];
        const validatedFields = new Map<string, unknown>();
        let media: MediaType[] | undefined;
        let changelogs: ChangelogType[] | undefined;
        let normalizedTags: string[] | undefined;

        // eslint-disable-next-line prefer-const
        for (let [key, value] of Object.entries(data)) {
            if (!allowedFields.has(key) || value === undefined) {
                continue;
            }

            if (key !== "avatar" && key !== "animatedAvatar" && key !== "banner") {
                assertAutomodFilters(
                    String(value),
                    ownerId,
                    "EDIT_CHARACTER_MODAL"
                );
            }

            if (key === "media") {
                if (!Array.isArray(value)) {
                    throw new AdvancedError({
                        code: 400,
                        message: i18n.t("responses.malformedRequest")
                    });
                }

                const validMedia = value.filter(
                    (m): m is NonNullable<typeof m> =>
                        Boolean(m && typeof m.url === "string")
                );

                if (validMedia.length > 9) {
                    throw new AdvancedError({
                        code: 400,
                        message: i18n.t("responses.mediaLimit")
                    });
                }

                media = validMedia;
                continue;
            }

            if (key === "changelogs") {
                if (!Array.isArray(value)) {
                    throw new AdvancedError({
                        code: 400,
                        message: i18n.t("responses.malformedRequest")
                    });
                }

                changelogs = value;
                continue;
            }

            if (key === "displayName") {
                if (typeof value !== "string" || value.length > 32) {
                    throw new AdvancedError({
                        code: 400,
                        message: i18n.t("responses.invalidDisplayNameLength")
                    });
                }
            }

            if (key === "avatar") {
                value = uploadedAvatar?.path;
            } else if (key === "animatedAvatar") {
                value = uploadedAnimatedAvatar?.path;
            } else if (key === "banner") {
                value = uploadedBanner?.path;
            }

            if (
                [
                    "animatedAvatar",
                    "isAuraEnabled",
                    "auraType",
                    "auraPrimary",
                    "auraSecondary"
                ].includes(key)
            ) {
                if (!whatIsData.isPremium) {
                    throw new AdvancedError({
                        code: 403,
                        message: i18n.t("responses.premiumRequired")
                    });
                }
            }

            if (key === "about") {
                if (typeof value !== "string" || value.length > 320) {
                    throw new AdvancedError({
                        code: 400,
                        message: i18n.t("responses.invalidAboutLength")
                    });
                }
            }

            if (key === "tags") {
                let parsedTags: string[] = [];

                if (typeof value === "string") {
                    parsedTags = value
                        .split(",")
                        .map((t) => t.trim())
                        .filter((t) => t.length > 0);
                } else if (Array.isArray(value)) {
                    parsedTags = value
                        .map((t) => (typeof t === "string" ? t.trim() : ""))
                        .filter((t) => t.length > 0);
                } else {
                    throw new AdvancedError({
                        code: 400,
                        message: i18n.t("responses.invalidTagsFormat")
                    });
                }

                const isValid = parsedTags.every(
                    (t) => t.length >= 3 && t.length <= 24 && TAG_REGEX.test(t)
                );

                if (!isValid) {
                    throw new AdvancedError({
                        code: 400,
                        message: i18n.t("responses.invalidTagsFormat")
                    });
                }

                normalizedTags = parsedTags;
                const serializedTags = JSON.stringify(parsedTags);
                validatedFields.set(key, serializedTags);
                updates.push(`${key} = ?`);
                values.push(serializedTags);
                continue;
            }

            if (key === "visibility" || key === "readVisibility") {
                if (currentCharacter?.visibility === "hidden") {
                    throw new AdvancedError({
                        code: 401,
                        message: i18n.t("responses.cannotChangeHiddenState")
                    });
                }

                if (!ALLOWED_VISIBILITIES.includes(value as string)) {
                    throw new AdvancedError({
                        code: 400,
                        message: i18n.t("responses.invalidVisibility")
                    });
                }
            }

            if (key === "sendComments") {
                if (currentCharacter?.[key] === "hidden") {
                    throw new AdvancedError({
                        code: 400,
                        message: i18n.t("responses.cannotChangeHiddenState")
                    });
                }

                if (!VALID_SEND_VISIBILITIES.includes(value as typeof VALID_SEND_VISIBILITIES[number])) {
                    throw new AdvancedError({
                        code: 400,
                        message: i18n.t("responses.invalidVisibility")
                    });
                }
            }

            if (key === "isMature" && !req.session.isAdult) {
                throw new AdvancedError({
                    code: 400,
                    message: i18n.t("responses.notAdult")
                });
            }

            if (
                [
                    "isConfidential",
                    "isSensitive",
                    "isMature",
                    "isAuraEnabled"
                ].includes(key)
            ) {
                if (typeof value !== "boolean" && typeof value !== "number") {
                    throw new AdvancedError({
                        code: 400,
                        message: i18n.t("responses.malformedRequest")
                    });
                }

                if (typeof value === "number") {
                    if (value !== 0 && value !== 1) {
                        throw new AdvancedError({
                            code: 400,
                            message: i18n.t("responses.malformedRequest")
                        });
                    }
                    value = Boolean(value);
                }
            }

            const dbValue = typeof value === "boolean" ? (value ? 1 : 0) : value;
            validatedFields.set(key, dbValue);
            updates.push(`${key} = ?`);
            values.push(dbValue);
        }

        if (!isCreate && updates.length === 0 && !media && !changelogs) {
            throw new AdvancedError({
                code: 400,
                message: i18n.t("responses.malformedRequest")
            });
        }

        if (isCreate) {
            const insertDraft = db.characters.query(
                `INSERT INTO drafts (
                    id,
                    ownerId,
                    displayName,
                    about,
                    license,
                    tags,
                    visibility,
                    readVisibility,
                    sendComments,
                    isAuraEnabled,
                    isConfidential,
                    isSensitive,
                    isMature
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                [
                    id,
                    ownerId,
                    validatedFields.get("displayName") ?? "New Character",
                    validatedFields.get("about") ?? "",
                    validatedFields.get("license") ?? "All Rights Reserved",
                    validatedFields.get("tags") ?? "[]",
                    validatedFields.get("visibility") ?? "public",
                    validatedFields.get("readVisibility") ?? "public",
                    validatedFields.get("sendComments") ?? "default",
                    validatedFields.get("isAuraEnabled") ?? 0,
                    validatedFields.get("isConfidential") ?? 0,
                    validatedFields.get("isSensitive") ?? 0,
                    validatedFields.get("isMature") ?? 0
                ]
            );

            assertDbSuccess(insertDraft);

            const extraEntries = [...validatedFields.entries()].filter(([k]) =>
                ![
                    "displayName",
                    "about",
                    "license",
                    "tags",
                    "visibility",
                    "readVisibility",
                    "sendComments",
                    "isAuraEnabled",
                    "isConfidential",
                    "isSensitive",
                    "isMature",
                ].includes(k)
            );

            if (extraEntries.length > 0) {
                const extraResult = db.characters.query(
                    `UPDATE drafts SET ${extraEntries.map(([k]) => `${k} = ?`).join(", ")} WHERE id = ?`,
                    [...extraEntries.map(([, v]) => v), id]
                );
                assertDbSuccess(extraResult);
            };

            if (data.template) {
                const templateId = String(data.template);
                const userId = String(req.session.userId);

                const categoryIdMap = new Map<string, string>();
                const blockIdMap = new Map<string, string>();
                const rowIdMap = new Map<string, string>();
                const fieldIdMap = new Map<string, string>();

                let isDraftTemplate = true;

                const getTemplate = db.templates.query<{ id: string }>(
                    `SELECT 1
                    FROM drafts
                    WHERE id = ?
                    AND ownerId = ?`,
                    [templateId, userId]
                );

                assertDbSuccess(getTemplate);

                if (getTemplate.rowCount === 0) {
                    isDraftTemplate = false;
                }

                const prefix = isDraftTemplate ? "draft" : "published";

                const sourceCategories = db.templates.query<TemplateCategoryItemType>(
                    `SELECT *
                    FROM ${prefix}_categories
                    WHERE templateId = ?
                    ORDER BY position ASC`,
                    [templateId]
                );

                assertDbSuccess(sourceCategories);

                sourceCategories.rows.forEach((category) => {
                    const newCategoryId = snowflake.gen();
                    categoryIdMap.set(category.categoryId, newCategoryId);

                    const typesValue =
                        typeof category.types === "string"
                            ? category.types
                            : JSON.stringify(category.types ?? []);

                    const insertCategory = db.characters.query(
                        `INSERT INTO draft_categories (
                            assetId,
                            categoryId,
                            types,
                            label,
                            position,
                            createdBy
                        ) VALUES (?, ?, ?, ?, ?, ?)`,
                        [
                            id,
                            newCategoryId,
                            typesValue,
                            category.label ?? null,
                            category.position,
                            userId
                        ]
                    );

                    assertDbSuccess(insertCategory);
                });

                const sourceBlocks = db.templates.query<TemplateBlockItemType>(
                    `SELECT *
                    FROM ${prefix}_blocks
                    WHERE templateId = ?
                    ORDER BY position ASC`,
                    [templateId]
                );

                assertDbSuccess(sourceBlocks);

                sourceBlocks.rows.forEach((block) => {
                    const newCategoryId = categoryIdMap.get(block.categoryId);
                    if (!newCategoryId) return;

                    const newBlockId = snowflake.gen();
                    blockIdMap.set(block.blockId, newBlockId);

                    const insertBlock = db.characters.query(
                        `INSERT INTO draft_blocks (
                            assetId,
                            categoryId,
                            blockId,
                            sourceBlockId,
                            isSourceBlockConnected,
                            icon,
                            label,
                            description,
                            position,
                            createdBy
                        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                        [
                            id,
                            newCategoryId,
                            newBlockId,
                            block.sourceBlockId ?? block.blockId,
                            block.isSourceBlockConnected ? 1 : 0,
                            block.icon ?? null,
                            block.label ?? null,
                            block.description ?? null,
                            block.position,
                            userId
                        ]
                    );

                    assertDbSuccess(insertBlock);
                });

                const sourceRows = db.templates.query<TemplateRowItemType>(
                    `SELECT *
                    FROM ${prefix}_rows
                    WHERE templateId = ?
                    ORDER BY position ASC`,
                    [templateId]
                );

                assertDbSuccess(sourceRows);

                sourceRows.rows.forEach((row) => {
                    const newBlockId = blockIdMap.get(row.blockId);
                    if (!newBlockId) return;

                    const newRowId = snowflake.gen();
                    rowIdMap.set(row.rowId, newRowId);

                    const insertRow = db.characters.query(
                        `INSERT INTO draft_rows (
                            assetId,
                            rowId,
                            blockId,
                            position,
                            createdBy
                        ) VALUES (?, ?, ?, ?, ?)`,
                        [
                            id,
                            newRowId,
                            newBlockId,
                            row.position,
                            userId
                        ]
                    );

                    assertDbSuccess(insertRow);
                });

                const sourceFields = db.templates.query<TemplateFieldItemType>(
                    `SELECT *
                    FROM ${prefix}_fields
                    WHERE templateId = ?
                    ORDER BY position ASC`,
                    [templateId]
                );

                assertDbSuccess(sourceFields);

                sourceFields.rows.forEach((field) => {
                    const newRowId = rowIdMap.get(field.rowId);
                    if (!newRowId) return;

                    const originalFieldId = field.fieldId;

                    const getFieldIdResult = db.characters.query(
                        `SELECT 1
                        FROM draft_fields
                        WHERE fieldId = ?
                        AND assetId = ?`,
                        [originalFieldId, id]
                    );

                    assertDbSuccess(getFieldIdResult);

                    let newFieldId = originalFieldId;

                    if (getFieldIdResult.rowCount !== 0) {
                        newFieldId = `${originalFieldId}-${snowflake.gen()}`;
                    }

                    fieldIdMap.set(originalFieldId, newFieldId);

                    const parsedOptions =
                        typeof field.options === "string"
                            ? (() => {
                                try {
                                    return JSON.parse(field.options);
                                } catch {
                                    return null;
                                }
                            })()
                            : field.options;

                    const serializedOptions =
                        typeof field.options === "string"
                            ? field.options
                            : JSON.stringify(field.options ?? {});

                    const insertField = db.characters.query(
                        `INSERT INTO draft_fields (
                            assetId,
                            rowId,
                            fieldId,
                            flex,
                            type,
                            label,
                            placeholder,
                            options,
                            guide,
                            isLocked,
                            position,
                            createdBy
                        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                        [
                            id,
                            newRowId,
                            newFieldId,
                            field.flex,
                            field.type ?? "text",
                            field.label ?? "",
                            field.placeholder ?? "",
                            serializedOptions,
                            field.guide ?? "",
                            field.isLocked ? 1 : 0,
                            field.position,
                            userId
                        ]
                    );

                    assertDbSuccess(insertField);

                    if (parsedOptions?.dataset) {
                        const updateResult = db.characters.query(
                            `UPDATE draft_datasets
                            SET uses = uses + 1
                            WHERE id = ?`,
                            [parsedOptions.dataset]
                        );

                        assertDbSuccess(updateResult);
                    }
                });

                const sourceValues = db.templates.query<TemplateValueType>(
                    `SELECT *
                    FROM ${prefix}_values
                    WHERE templateId = ?`,
                    [templateId]
                );

                assertDbSuccess(sourceValues);

                sourceValues.rows.forEach((value) => {
                    const targetFieldId = fieldIdMap.get(value.fieldId);
                    if (!targetFieldId) return;

                    const insertValue = db.characters.query(
                        `INSERT INTO draft_values (
                            assetId,
                            fieldId,
                            authorId,
                            content
                        ) VALUES (?, ?, ?, ?)
                        ON CONFLICT (assetId, fieldId) DO UPDATE SET
                            authorId = excluded.authorId,
                            content = excluded.content,
                            date = excluded.date`,
                        [
                            id,
                            targetFieldId,
                            userId,
                            value.content
                        ]
                    );

                    assertDbSuccess(insertValue);
                });

                const sourceMedia = db.media.query<MediaType>(
                    `SELECT *
                    FROM ${prefix}_content
                    WHERE assetId = ?`,
                    [templateId]
                );

                assertDbSuccess(sourceMedia);

                sourceMedia.rows.forEach((media) => {
                    // eslint-disable-next-line @typescript-eslint/ban-ts-comment
                    // @ts-ignore
                    const targetFieldId = fieldIdMap.get(media.fieldId);
                    if (!targetFieldId) return;

                    const insertMedia = db.media.query(
                        `INSERT INTO draft_content (
                            assetId,
                            fieldId,
                            url,
                            description,
                            credit,
                            addedBy
                        ) VALUES (?, ?, ?, ?, ?, ?)
                        ON CONFLICT (assetId, fieldId) DO UPDATE SET
                            url = excluded.url,
                            description = excluded.description,
                            credit = excluded.credit,
                            addedBy = excluded.addedBy,
                            date = excluded.date`,
                        [
                            id,
                            targetFieldId,
                            media.url,
                            media.description,
                            media.credit,
                            userId
                        ]
                    );

                    assertDbSuccess(insertMedia);
                });

                updateTemplateUses(templateId, "add");
            }

            if (isImport) {
                await importCharacterService(req.session.userId, id, importedData)
            }

            await wc.callAPI(
                `${config.useCustomDomain ? "https://" : "http://"}${config.domains.discord_api}/v1/notifications/characters/new`,
                {
                    method: "POST",
                    auth: `ApiSecret ${getEnv("API_SECRET")}`,
                    body: { userId: req.session.userId, assetId: id, isImport }
                }
            );
        } else if (updates.length > 0) {
            values.push(id);

            const result = db.characters.query(
                `UPDATE drafts SET ${updates.join(", ")} WHERE id = ?`,
                values
            );

            assertDbSuccess(result);
        }

        if (media) {
            const result = db.media.query<MediaType>(
                "SELECT * FROM draft_overview WHERE assetId = ?",
                [id]
            );

            assertDbSuccess(result);

            const existingMedia = result.rows ?? [];
            const existingUrls = new Set(existingMedia.map((item) => item.url));

            const finalMedia = await Promise.all(
                media.map(async (item) => {
                    if (existingUrls.has(item.url)) {
                        return item;
                    }

                    const uploadedMedia = await uploadFile({
                        folder: `media/${id}`,
                        fileInput: item.url
                    });

                    return {
                        ...item,
                        url: uploadedMedia?.path
                    };
                })
            );

            const deleteResult = db.media.query(
                "DELETE FROM draft_overview WHERE assetId = ?",
                [id]
            );

            assertDbSuccess(deleteResult);

            if (finalMedia.length > 0) {
                const valuePlaceholders = finalMedia
                    .map(() => "(?, ?, ?, ?, ?, ?, ?)")
                    .join(", ");

                const queryParams = finalMedia.flatMap((item, position) => [
                    id,
                    item.url,
                    item.description ?? null,
                    item.credit ?? null,
                    position,
                    item.visibility ?? "default",
                    ownerId
                ]);

                const insertResult = db.media.query(
                    `INSERT INTO draft_overview (
                        assetId,
                        url,
                        description,
                        credit,
                        position,
                        visibility,
                        addedBy
                    ) VALUES ${valuePlaceholders}`,
                    queryParams
                );

                assertDbSuccess(insertResult);
            }
        }

        if (changelogs) {
            const validChangelogs = changelogs.filter(
                (m): m is ChangelogType =>
                    Boolean(m && typeof m.text === "string" && typeof m.date === "string")
            );

            const result = db.changelogs.query<ChangelogType>(
                "SELECT * FROM drafts WHERE assetId = ?",
                [id]
            );

            assertDbSuccess(result);

            const existingChangelogs = result.rows ?? [];

            const existingMap = new Map(
                existingChangelogs.map(item => [item.date, item])
            );

            const incomingMap = new Map(
                validChangelogs.map(item => [item.date, item])
            );

            for (const existing of existingChangelogs) {
                if (!incomingMap.has(existing.date)) {
                    const deleteResult = db.changelogs.query(
                        `DELETE FROM drafts
                        WHERE assetId = ? AND addedBy = ? AND date = ? LIMIT 1`,
                        [id, existing.addedBy, existing.date]
                    );

                    assertDbSuccess(deleteResult);
                }
            }

            for (const incoming of incomingMap.values()) {
                const existing = existingMap.get(incoming.date);

                if (!existing) {
                    // eslint-disable-next-line @typescript-eslint/ban-ts-comment
                    // @ts-ignore
                    const insertResult = db.changelogs.query(
                        `INSERT INTO drafts (assetId, text, addedBy, date)
                        VALUES (?, ?, ?, ?)`,
                        [
                            id,
                            incoming.text,
                            ownerId,
                            incoming.date
                        ]
                    );

                    assertDbSuccess(insertResult);
                } else if (existing.text !== incoming.text) {
                    const updateResult = db.changelogs.query(
                        `UPDATE drafts
                        SET text = ?
                        WHERE assetId = ? AND addedBy = ? AND date = ?`,
                        [
                            incoming.text,
                            id,
                            existing.addedBy,
                            existing.date
                        ]
                    );

                    assertDbSuccess(updateResult);
                }
            }
        }

        if (normalizedTags) {
            const interests = new InterestsService(ownerId);
            const oldTags = new Set(parseTags(currentCharacter?.tags));
            const newTags = new Set(normalizedTags);

            for (const tag of newTags) {
                if (!oldTags.has(tag)) {
                    interests.update(tag, 10);
                }
            }

            for (const tag of oldTags) {
                if (!newTags.has(tag)) {
                    interests.update(tag, -10);
                }
            }
        }

        updateCharacterLastEditedDate(id);

        return res.status(isCreate ? 201 : 200).json({
            ok: true,
            id,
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
