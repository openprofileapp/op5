import type { Request, Response } from "express";

import { AdvancedError } from "kage-library";

import { log, snowflake } from "../../instances.js";
import { assertBearer } from "../../../_common/asserts/bearer.assert.js";
import { assertPlatformPermissions } from "../../../_common/asserts/platformPermissions.assert.js";
import { i18n } from "../../../_common/instances.js";
import { assertAccount } from "../../../_common/asserts/account.assert.js";
import { db } from "../../databases/db.js";
import { assertDbSuccess } from "../../../../_common/asserts/dbSuccess.assert.js";
import { TemplateType } from "../../../../_common/types/template/template.type.js";
import importTemplateService from "../../services/importTemplate.service.js";

const TAG_REGEX = /^[a-z-]+$/;

function parseTags(raw: unknown): string[] {
    if (Array.isArray(raw)) {
        return raw
            .map((t) => (typeof t === "string" ? t.trim() : ""))
            .filter((t) => t.length > 0);
    }

    if (typeof raw === "string") {
        return raw
            .split(",")
            .map((t) => t.trim())
            .filter((t) => t.length > 0);
    }

    throw new AdvancedError({
        code: 400,
        message: i18n.t("responses.invalidTagsFormat")
    });
}

export const updateTemplates = async (req: Request, res: Response) => {
    try {
        const requestedId =
            typeof req.params.templateId === "string" ? req.params.templateId.trim() : "";
        const isCreate = !requestedId;
        const { data, isImport , importedData } = req.body;

        await assertBearer(req);
        assertAccount(req.session);
        assertPlatformPermissions(req.session, "CREATE_ASSETS");

        if (!data || typeof data !== "object") {
            throw new AdvancedError({
                code: 400,
                message: i18n.t("responses.malformedRequest")
            });
        }

        const ownerId = req.session.userId;

        if (!isCreate) {
            const currentresult = db.templates.query<TemplateType>(
                "SELECT * FROM drafts WHERE id = ? LIMIT 1",
                [requestedId]
            );

            assertDbSuccess(currentresult);

            if (currentresult.rowCount < 1) {
                throw new AdvancedError({
                    code: 404,
                    message: i18n.t("responses.templateNotFound")
                });
            }

            const currentTemplate = currentresult.rows?.[0];

            if (currentTemplate.ownerId !== ownerId) {
                throw new AdvancedError({
                    code: 401,
                    message: i18n.t("responses.unauthorized")
                });
            }

            if (Object.keys(data).length === 0) {
                return res.status(200).json({
                    ok: true,
                    id: requestedId,
                });
            }
        }

        const id = isCreate ? snowflake.gen() : requestedId;

        const allowedFields = new Set([
            "displayName",
            "about",
            "tags"
        ]);

        const updates: string[] = [];
        const values: unknown[] = [];
        const validatedFields = new Map<string, unknown>();

        // eslint-disable-next-line prefer-const
        for (let [key, value] of Object.entries(data)) {
            if (!allowedFields.has(key) || value === undefined) {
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

            if (key === "about") {
                if (typeof value !== "string" || value.length > 320) {
                    throw new AdvancedError({
                        code: 400,
                        message: i18n.t("responses.invalidAboutLength")
                    });
                }
            }

            if (key === "tags") {
                const parsedTags = parseTags(value);

                const isValid =
                    parsedTags.length > 0 &&
                    parsedTags.every(
                        (t) => t.length >= 3 && t.length <= 24 && TAG_REGEX.test(t)
                    );

                if (!isValid) {
                    throw new AdvancedError({
                        code: 400,
                        message: i18n.t("responses.invalidTagsFormat")
                    });
                }

                const serializedTags = JSON.stringify(parsedTags);
                validatedFields.set(key, serializedTags);
                updates.push(`${key} = ?`);
                values.push(serializedTags);
                continue;
            }

            const dbValue = typeof value === "boolean" ? (value ? 1 : 0) : value;
            validatedFields.set(key, dbValue);
            updates.push(`${key} = ?`);
            values.push(dbValue);
        }

        if (!isCreate && updates.length === 0) {
            throw new AdvancedError({
                code: 400,
                message: i18n.t("responses.malformedRequest")
            });
        }

        if (isCreate) {
            const insertDraft = db.templates.query(
                `INSERT INTO drafts (
                    id,
                    ownerId,
                    displayName,
                    about,
                    tags
                ) VALUES (?, ?, ?, ?, ?)`,
                [
                    id,
                    ownerId,
                    validatedFields.get("displayName") ?? "New Template",
                    validatedFields.get("about") ?? "",
                    validatedFields.get("tags") ?? "[]"
                ]
            );

            assertDbSuccess(insertDraft);

            if (isImport) {
                await importTemplateService(req.session.userId, id, importedData)
            }
        } else if (updates.length > 0) {
            values.push(id);

            const result = db.templates.query(
                `UPDATE drafts SET ${updates.join(", ")} WHERE id = ?`,
                values
            );

            assertDbSuccess(result);
        }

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
