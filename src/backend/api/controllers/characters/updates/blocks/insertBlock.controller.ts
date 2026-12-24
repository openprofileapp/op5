import type { Request, Response } from "express";
import { AdvancedError } from "kage-library";

import { log, snowflake } from "../../../../instances.js";
import { assertBearer } from "../../../../../_common/asserts/bearer.assert.js";
import { assertAccount } from "../../../../../_common/asserts/account.assert.js";
import { assertPlatformPermissions } from "../../../../../_common/asserts/platformPermissions.assert.js";
import { i18n } from "../../../../../_common/instances.js";
import { db } from "../../../../databases/db.js";
import { assertDbSuccess } from "../../../../../../_common/asserts/dbSuccess.assert.js";
import uploadFile from "../../../../../_common/helpers/uploadFile.js";
import { BlockItemType } from "../../../../../../_common/types/blocks/block.type.js";
import { RowItemType } from "../../../../../../_common/types/blocks/row.type.js";
import { FieldItemType } from "../../../../../../_common/types/blocks/field.type.js";
import { ValueType } from "../../../../../../_common/types/blocks/value.type.js";
import { MediaType } from "../../../../../../_common/types/media.type.js";
import { config } from "../../../../../../../app.config.js";
import { updateBlockUses } from "../../../../helpers/manageUses.js";
import updateCharacterLastEditedDate from "../../../../helpers/updateCharacterLastUpdatedDate.js";

export const insertBlock = async (req: Request, res: Response) => {
    try {
        const { assetId } = req.params;

        const {
            blockId,
            categoryId,
            sourceBlockId,
            icon,
            label,
            description,
            position
        } = req.body;

        await assertBearer(req);
        assertAccount(req.session);
        assertPlatformPermissions(req.session, "WRITE");

        const getResult = db.characters.query(
            "SELECT * FROM drafts WHERE id = ?",
            [assetId]
        );

        assertDbSuccess(getResult);

        if (getResult.rowCount === 0) {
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

        if (
            !blockId ||
            typeof blockId !== "string" ||
            !categoryId ||
            typeof categoryId !== "string"
        ) {
            throw new AdvancedError({
                code: 400,
                message: i18n.t("responses.malformedRequest")
            });
        }

        const countResult = db.characters.query<{ count: number }>(
            "SELECT 1 FROM draft_blocks WHERE assetId = ?",
            [assetId]
        );

        assertDbSuccess(countResult);

        if (countResult.rowCount >= 32) {
            throw new AdvancedError({
                code: 400,
                message: i18n.t("responses.blockLimit")
            });
        }

        const targetPosition =
            typeof position === "number"
                ? position
                : countResult.rowCount;

        let finalIcon = icon;

        if (icon) {
            if (
                typeof icon === "string" &&
                icon.startsWith("data:")
            ) {
                const uploadedIcon = await uploadFile({
                    folder: `media/${blockId}`,
                    fileInput: icon
                });

                if (!uploadedIcon?.path) {
                    throw new AdvancedError({
                        code: 500,
                        message: i18n.t("responses.unknown")
                    });
                }

                finalIcon = uploadedIcon.path;
            }

            finalIcon = finalIcon?.replace(
                `${config.useCustomDomain ? "https://" : "http://"}${config.domains.cdn}`,
                ""
            );
        }

        const insertResult = db.characters.query(
            `INSERT INTO draft_blocks (
                assetId,
                blockId,
                categoryId,
                sourceBlockId,
                icon,
                label,
                description,
                position,
                createdBy
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                assetId,
                blockId,
                categoryId,
                sourceBlockId ?? null,
                finalIcon || null,
                label ?? null,
                description ?? null,
                targetPosition,
                req.session.userId
            ]
        );

        assertDbSuccess(insertResult);

        if (sourceBlockId) {
            const fieldIdMap = new Map<string, string>();

            let isDraftBlock = true;

            const getBlock = db.blocks.query<BlockItemType>(
                `SELECT 1
                FROM drafts
                WHERE blockId = ?
                AND ownerId = ?`,
                [sourceBlockId, req.session.userId]
            );

            assertDbSuccess(getBlock);

            if (getBlock.rowCount === 0) {
                isDraftBlock = false;
            }

            const sourceRows = db.blocks.query<RowItemType>(
                `SELECT *
                FROM ${isDraftBlock ? "draft" : "published"}_rows
                WHERE blockId = ?
                ORDER BY position ASC`,
                [sourceBlockId]
            );

            assertDbSuccess(sourceRows);

            sourceRows.rows.forEach((row) => {
                const newRowId = snowflake.gen();

                const insertRow = db.characters.query(
                    `INSERT INTO draft_rows (
                        assetId,
                        rowId,
                        blockId,
                        position,
                        createdBy
                    ) VALUES (?, ?, ?, ?, ?)`,
                    [
                        assetId,
                        newRowId,
                        blockId,
                        row.position,
                        req.session.userId
                    ]
                );

                assertDbSuccess(insertRow);

                const sourceFields = db.blocks.query<FieldItemType>(
                    `SELECT *
                    FROM ${isDraftBlock ? "draft" : "published"}_fields
                    WHERE blockId = ?
                    AND rowId = ?
                    ORDER BY position ASC`,
                    [sourceBlockId, row.rowId]
                );

                assertDbSuccess(sourceFields);

                sourceFields.rows.forEach((field) => {
                    const originalFieldId = field.fieldId;

                    const getFieldIdResult = db.characters.query(
                        `SELECT 1
                        FROM draft_fields
                        WHERE fieldId = ?
                        AND assetId = ?`,
                        [originalFieldId, assetId]
                    );

                    assertDbSuccess(getFieldIdResult);

                    let newFieldId = originalFieldId;

                    if (getFieldIdResult.rowCount !== 0) {
                        newFieldId = `${originalFieldId}-${snowflake.gen()}`;
                    }

                    fieldIdMap.set(originalFieldId, newFieldId);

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
                            position,
                            createdBy
                        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                        [
                            assetId,
                            newRowId,
                            newFieldId,
                            field.flex,
                            field.type ?? "text",
                            field.label ?? "",
                            field.placeholder ?? "",
                            field.options ?? "[]",
                            field.guide ?? "",
                            field.position,
                            req.session.userId
                        ]
                    );

                    assertDbSuccess(insertField);

                    if (field.options?.dataset) {
                        const updateResult = db.characters.query(
                            `UPDATE draft_datasets
                            SET uses = uses + 1
                            WHERE id = ?`,
                            [field.options.dataset]
                        );

                        assertDbSuccess(updateResult);
                    }
                });
            });

            const sourceValues = db.blocks.query<ValueType>(
                `SELECT *
                FROM ${isDraftBlock ? "draft" : "published"}_values
                WHERE blockId = ?`,
                [sourceBlockId]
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
                        content = excluded.content`,
                    [
                        assetId,
                        targetFieldId,
                        req.session.userId,
                        value.content
                    ]
                );

                assertDbSuccess(insertValue);
            });

            const sourceMedia = db.media.query<MediaType>(
                `SELECT *
                FROM ${isDraftBlock ? "draft" : "published"}_content
                WHERE assetId = ?`,
                [sourceBlockId]
            );

            assertDbSuccess(sourceMedia);

            sourceMedia.rows.forEach((media) => {
                // eslint-disable-next-line @typescript-eslint/ban-ts-comment
                // @ts-ignore
                const targetFieldId = fieldIdMap.get(media.fieldId);

                if (!targetFieldId) return;

                const insertMedia = db.characters.query(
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
                        addedBy = excluded.addedBy`,
                    [
                        assetId,
                        targetFieldId,
                        media.url,
                        media.description,
                        media.credit,
                        req.session.userId
                    ]
                );

                assertDbSuccess(insertMedia);
            });

            updateBlockUses(sourceBlockId, "add");
        }

        updateCharacterLastEditedDate(assetId as string);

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
        }

        log.unknown.error(error).save();

        return res.status(500).json({
            message: i18n.t("responses.unknown")
        });
    }
};
