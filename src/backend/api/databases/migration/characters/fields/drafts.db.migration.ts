import { DateTime } from "luxon";

import { db, mdb } from "../../../db.js";
import { log } from "../../../../instances.js";
import getRowId from "../../../../helpers/getRowId.js";

const BLOCK_META: Record<string, { label: string; position: number }> = {
    name: { label: "Name", position: 1 },
    astral: { label: "Astral", position: 2 },
    physical: { label: "Physical", position: 3 },
    supernatural: { label: "Supernatural", position: 4 },
    personality: { label: "Personality", position: 5 },
    choice: { label: "Choice", position: 6 },
    likeness: { label: "Likeness", position: 7 },
    favorites: { label: "Favorites", position: 8 },
    beliefs: { label: "Beliefs", position: 9 },
    interactions: { label: "Interactions", position: 10 },
    other: { label: "Other", position: 99 }
};

function heal(value: unknown): string | null {
    if (typeof value !== "string") return null;

    return value
        .replaceAll("{{name's}}", "{display-name.possessive}")
        .replaceAll("{{pronouns-first}}", "{pronouns/1}")
        .replaceAll("{{pronouns-second}}", "{pronouns/2}")
        .replaceAll("{{pronouns-third}}", "{pronouns/2}")
        .replaceAll("{{name}}", "{display-name}");
}

const result = mdb.profiles.query("SELECT * FROM fields_draft");

db.characters.transaction(async (q) => {
    if (!result.success) {
        log.db.error(result.error).save();
        return;
    }

    const insertedBlocks = new Set<string>();
    const insertedRows = new Set<string>();

    for (const d of result.rows) {
        const rowData = getRowId(d.id as string);
        const categoryId = rowData.category;
        const blockId = categoryId;
        const blockMeta = BLOCK_META[categoryId] ?? BLOCK_META.other;
        const updatedIso = DateTime.fromSQL(d.updated_date as string, { zone: "utc" }).toISO();

        const blockKey = `${d.profile}:${blockId}:${categoryId}`;
        if (!insertedBlocks.has(blockKey)) {
            const blockResult = q(
                `INSERT OR IGNORE INTO draft_blocks (
                    assetId,
                    blockId,
                    categoryId,
                    label,
                    position,
                    createdBy,
                    updatedDate,
                    createdDate
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
                [
                    d.profile,
                    blockId,
                    categoryId,
                    blockMeta.label,
                    blockMeta.position,
                    d.updated_by,
                    updatedIso,
                    updatedIso,
                ]
            );

            if (!blockResult.success) {
                log.db.error(blockResult.error).save();
            } else {
                insertedBlocks.add(blockKey);
            }
        }

        const rowKey = `${d.profile}:${blockId}:${rowData.rowId}`;
        if (!insertedRows.has(rowKey)) {
            const rowResult = q(
                `INSERT OR IGNORE INTO draft_rows (
                    assetId,
                    blockId,
                    rowId,
                    position,
                    createdBy,
                    createdDate
                ) VALUES (?, ?, ?, ?, ?, ?)`,
                [
                    d.profile,
                    blockId,
                    rowData.rowId,
                    rowData.rowId,
                    d.updated_by,
                    updatedIso,
                ]
            );

            if (!rowResult.success) {
                log.db.error(rowResult.error).save();
            } else {
                insertedRows.add(rowKey);
            }
        }

        const fieldResult = q(
            `INSERT INTO draft_fields (
                assetId,
                rowId,
                fieldId,
                type,
                label,
                placeholder,
                guide,
                position,
                createdBy,
                updatedDate,
                createdDate
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                d.profile,
                rowData.rowId,
                d.id,
                "text",
                d.name,
                heal(d.placeholder),
                heal(d.help as string),
                d.position,
                d.updated_by,
                updatedIso,
                updatedIso,
            ]
        );

        if (!fieldResult.success) {
            log.db.error(fieldResult.error).save();
            continue;
        }
    }
});
