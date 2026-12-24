
import type { Request, Response } from "express";

import { AdvancedError } from "kage-library";

import { assertBearer } from "../../../../../_common/asserts/bearer.assert.js";
import { assertAccount } from "../../../../../_common/asserts/account.assert.js";
import { assertPlatformPermissions } from "../../../../../_common/asserts/platformPermissions.assert.js";
import { db } from "../../../../databases/db.js";
import { assertDbSuccess } from "../../../../../../_common/asserts/dbSuccess.assert.js";
import { i18n } from "../../../../../_common/instances.js";
import { log } from "../../../../instances.js";
import uploadFile from "../../../../../_common/helpers/uploadFile.js";
import { config } from "../../../../../../../app.config.js";
import updateCharacterLastEditedDate from "../../../../helpers/updateCharacterLastUpdatedDate.js";

export const updateBlocks = async (req: Request, res: Response) => {
    try {
        const { assetId } = req.params;
        const { blockId, categoryId, data } = req.body;

        await assertBearer(req);
        assertAccount(req.session);
        assertPlatformPermissions(req.session, "WRITE");

        if (!blockId || !categoryId) {
            throw new AdvancedError({
                code: 400,
                message: i18n.t("responses.malformedRequest"),
            });
        }

        const getResult = db.characters.query(
            "SELECT * FROM drafts WHERE id = ?",
            [assetId]
        );

        assertDbSuccess(getResult);

        if (getResult.rowCount === 0) {
            throw new AdvancedError({
                code: 404,
                message: i18n.t("responses.characterNotFound"),
            });
        }

        if (getResult.rows[0].ownerId !== req.session.userId) {
            throw new AdvancedError({
                code: 401,
                message: i18n.t("responses.unauthorized"),
            });
        }

        if (
            !data ||
            typeof data !== "object" ||
            Array.isArray(data) ||
            Object.keys(data).length === 0
        ) {
            throw new AdvancedError({
                code: 400,
                message: i18n.t("responses.malformedRequest"),
            });
        }

        const allowedFields = new Set([
            "label",
            "description",
            "icon",
        ]);

        const updates: string[] = [];
        const values: unknown[] = [];

        for (const [key, originalValue] of Object.entries(data)) {
            if (!allowedFields.has(key) || originalValue === undefined) {
                continue;
            }

            let value: unknown = originalValue;

            if (key === "icon") {
                if (typeof value === "string" && value.startsWith("data:")) {
                    const uploadedIcon = await uploadFile({
                        folder: `media/${blockId}`,
                        fileInput: value,
                    });

                    if (!uploadedIcon?.path) {
                        throw new AdvancedError({
                            code: 500,
                            message: i18n.t("responses.unknown"),
                        });
                    }

                    value = uploadedIcon.path;
                } else if (value === "") {
                    value = null;
                }

                // eslint-disable-next-line @typescript-eslint/ban-ts-comment
                // @ts-ignore
                value = value?.replace(`${config.useCustomDomain ? "https://" : "http://"}${config.domains.cdn}`, "")
            }

            updates.push(`${key} = ?`);
            values.push(
                typeof value === "boolean"
                    ? (value ? 1 : 0)
                    : value
            );
        }

        if (updates.length === 0) {
            throw new AdvancedError({
                code: 400,
                message: i18n.t("responses.malformedRequest"),
            });
        }

        updates.push("updatedDate = ?");
        values.push(new Date().toISOString());

        values.push(assetId, blockId, categoryId);

        const result = db.characters.query(
            `UPDATE draft_blocks
            SET ${updates.join(", ")}
            WHERE assetId = ?
            AND blockId = ?
            AND categoryId = ?
            LIMIT 1`,
            values
        );

        assertDbSuccess(result);

        updateCharacterLastEditedDate(assetId as string);

        return res.status(200).json({
            ok: true,
        });
    } catch (error) {
        if (error instanceof AdvancedError) {
            log.db.error(error).save();

            return res.status(error.code).json({
                id: error.id,
                message: error.message,
            });
        }

        log.unknown.error(error).save();

        return res.status(500).json({
            message: i18n.t("responses.unknown"),
        });
    }
};
