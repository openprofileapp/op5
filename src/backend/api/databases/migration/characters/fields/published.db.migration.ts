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

const result = mdb.profiles.query("SELECT * FROM fields_published");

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

        const blockKey = `${d.profile}:${blockId}:${categoryId}`;
        if (!insertedBlocks.has(blockKey)) {
            const blockResult = q(
                `INSERT OR IGNORE INTO published_blocks (
                    assetId,
                    blockId,
                    categoryId,
                    label,
                    position
                ) VALUES (?, ?, ?, ?, ?)`,
                [
                    d.profile,
                    blockId,
                    categoryId,
                    blockMeta.label,
                    blockMeta.position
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
                `INSERT OR IGNORE INTO published_rows (
                    assetId,
                    blockId,
                    rowId,
                    position
                ) VALUES (?, ?, ?, ?)`,
                [
                    d.profile,
                    blockId,
                    rowData.rowId,
                    rowData.rowId
                ]
            );

            if (!rowResult.success) {
                log.db.error(rowResult.error).save();
            } else {
                insertedRows.add(rowKey);
            }
        }

        const fieldResult = q(
            `INSERT INTO published_fields (
                assetId,
                rowId,
                fieldId,
                type,
                label,
                position
            ) VALUES (?, ?, ?, ?, ?, ?)`,
            [
                d.profile,
                rowData.rowId,
                d.id,
                "text",
                d.name,
                d.position
            ]
        );

        if (!fieldResult.success) {
            log.db.error(fieldResult.error).save();
            continue;
        }
    }
});
