import type { Request, Response } from "express";
import { AdvancedError } from "kage-library";

import { log } from "../../../../instances.js";
import { assertBearer } from "../../../../../_common/asserts/bearer.assert.js";
import { assertAccount } from "../../../../../_common/asserts/account.assert.js";
import { assertPlatformPermissions } from "../../../../../_common/asserts/platformPermissions.assert.js";
import { i18n } from "../../../../../_common/instances.js";
import { db } from "../../../../databases/db.js";
import { assertDbSuccess } from "../../../../../../_common/asserts/dbSuccess.assert.js";
import updateCharacterLastEditedDate from "../../../../helpers/updateCharacterLastUpdatedDate.js";

export const insertFields = async (req: Request, res: Response) => {
    try {
        const { assetId } = req.params;
        const { fieldId, rowId, type, label, placeholder, options, guide, position } = req.body;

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

        if (!fieldId || !rowId || typeof fieldId !== "string" || typeof rowId !== "string") {
            throw new AdvancedError({
                code: 400,
                message: i18n.t("responses.malformedRequest")
            });
        }

        if (fieldId === "display-name") {
            throw new AdvancedError({
                code: 400,
                message: `The ID "${fieldId}" is reserved`
            });
        }

        const getFieldIdResult = db.characters.query(
            "SELECT * FROM draft_fields WHERE fieldId = ? AND assetId = ?",
            [fieldId, assetId]
        );

        assertDbSuccess(getFieldIdResult);

        if (typeof fieldId !== "string" || !/^[a-z-0-9]+$/.test(fieldId)) {
            throw new AdvancedError({
                code: 400,
                message: i18n.t("responses.invalidFieldId")
            });
        }

        if (getFieldIdResult.rowCount !== 0) {
            throw new AdvancedError({
                code: 404,
                message: `A field with ID "${fieldId}" already exists`
            });
        }

        const countResult = db.characters.query(
            "SELECT 1 FROM draft_fields WHERE rowId = ? AND assetId = ?",
            [rowId, assetId]
        );

        assertDbSuccess(countResult);

        if (countResult.rowCount >= 5) {
            throw new AdvancedError({
                code: 400,
                message: i18n.t("responses.fieldLimit")
            });
        }

        const targetPosition = typeof position === "number" ? position : countResult.rowCount;

        const insertResult = db.characters.query(
            `INSERT INTO draft_fields (
                assetId,
                fieldId, 
                rowId, 
                type, 
                label, 
                placeholder, 
                options, 
                guide, 
                position, 
                createdBy
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                assetId,
                fieldId,
                rowId,
                type ?? "text",
                label ?? "",
                placeholder ?? "",
                JSON.stringify(options ?? []),
                guide ?? "",
                targetPosition,
                req.session.userId
            ]
        );

        assertDbSuccess(insertResult);

        if (options?.dataset) {
            const updateResult = db.characters.query(
                `UPDATE draft_datasets
                SET uses = uses + 1
                WHERE id = ?`,
                [options?.dataset]
            );

            assertDbSuccess(updateResult);
        }

        updateCharacterLastEditedDate(assetId as string);

        return res.status(201).json({ ok: true });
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
