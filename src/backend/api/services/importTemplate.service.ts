import { db } from '../databases/db.js';
import { assertDbSuccess } from '../../../_common/asserts/dbSuccess.assert.js';
import { GetDraftCharacterCategoryItemType } from '../../../_common/types/characters/category.type.js';
import uploadFile from '../../_common/helpers/uploadFile.js';
import updateCharacterLastEditedDate from '../helpers/updateCharacterLastUpdatedDate.js';

export type MediaValuePayload = {
    authorId?: string | number | null;
    content?: string | null;
    options?: {
        description?: string | null;
        credit?: string | null;
    } | null;
};

export type StandardValuePayload = {
    authorId?: string | number | null;
    content?: unknown;
};

export type ImportedField = {
    fieldId: string;
    rowId?: string;
    flex?: number | null;
    type: string;
    label?: string | null;
    placeholder?: string | null;
    options?: unknown;
    guide?: string | null;
    isLocked?: boolean | number | null;
    position?: number;
    createdBy?: string | null;
    value?: MediaValuePayload | StandardValuePayload | null;
};

export type ImportedRow = {
    rowId: string;
    blockId?: string;
    position?: number;
    createdBy?: string | null;
    fields?: { items?: ImportedField[] } | ImportedField[];
};

export type ImportedBlock = {
    blockId: string;
    categoryId?: string;
    sourceBlockId?: string | null;
    isSourceBlockConnected?: boolean | number | null;
    icon?: string | null;
    label?: string | null;
    description?: string | null;
    position?: number;
    createdBy?: string | null;
    rows?: { items?: ImportedRow[] } | ImportedRow[];
};

export type ImportedCategory = GetDraftCharacterCategoryItemType & {
    blocks?: { items?: ImportedBlock[] } | ImportedBlock[];
};

export type ImportCharacterPayload =
    | { categories?: ImportedCategory[] }
    | ImportedCategory[];

type PreparedMediaInsert = {
    fieldId: string;
    templateId: string;
    addedBy: string;
    url: string;
    description: string;
    credit: string;
};

type PreparedStandardInsert = {
    fieldId: string;
    templateId: string;
    authorId: string;
    content: string;
};

const toJsonColumn = (value: unknown): string | null => {
    if (value === undefined || value === null) return null;
    if (typeof value === 'string') return value;
    return JSON.stringify(value);
};

const toSqliteBool = (value: unknown): number => (value ? 1 : 0);

const unwrapItems = <T>(container: { items?: T[] } | T[] | undefined): T[] => {
    if (!container) return [];
    if (Array.isArray(container)) return container;
    return Array.isArray(container.items) ? container.items : [];
};

const normalizeStandardContent = (content: unknown): string | null => {
    if (content === undefined || content === null) return null;
    if (typeof content === 'string') {
        return content.trim().length > 0 ? content : null;
    }
    if (typeof content === 'number' || typeof content === 'boolean') {
        return String(content);
    }
    return JSON.stringify(content);
};

export default async function importTemplateService(
    userId: string,
    templateId: string,
    payload: ImportCharacterPayload
): Promise<void> {
    try {
        const normalizedUserId = String(userId);

        const categories = Array.isArray(payload)
            ? payload
            : Array.isArray((payload as { data?: ImportedCategory[] })?.data)
                ? (payload as { data: ImportedCategory[] }).data
                : Array.isArray(payload?.categories)
                    ? payload.categories
                    : [];

        const mediaInserts: PreparedMediaInsert[] = [];
        const standardInserts: PreparedStandardInsert[] = [];

        for (const category of categories) {
            const blocks = unwrapItems<ImportedBlock>(category.blocks);
            for (const block of blocks) {
                const rows = unwrapItems<ImportedRow>(block.rows);
                for (const row of rows) {
                    const fields = unwrapItems<ImportedField>(row.fields);
                    for (const field of fields) {
                        if (!field.value) continue;

                        const fieldId = String(field.fieldId);

                        if (field.type === 'media') {
                            const mediaVal = field.value as MediaValuePayload;
                            let mediaUrl = typeof mediaVal.content === 'string' ? mediaVal.content.trim() : '';
                            if (!mediaUrl) continue;

                            if (mediaUrl.startsWith('data:')) {
                                const uploadedMedia = await uploadFile({
                                    folder: `media/${templateId}`,
                                    fileInput: mediaUrl
                                });
                                mediaUrl = String(uploadedMedia?.path ?? '');
                                if (!mediaUrl) continue;
                            }

                            mediaInserts.push({
                                fieldId,
                                templateId,
                                addedBy: String(mediaVal.authorId ?? normalizedUserId),
                                url: mediaUrl,
                                description: mediaVal.options?.description ?? '',
                                credit: mediaVal.options?.credit ?? ''
                            });
                        } else {
                            const val = field.value as StandardValuePayload;
                            const normalized = normalizeStandardContent(val.content);
                            if (normalized === null) continue;

                            standardInserts.push({
                                fieldId,
                                templateId,
                                authorId: String(val.authorId ?? normalizedUserId),
                                content: normalized
                            });
                        }
                    }
                }
            }
        }

        const runCharacterImport = () => {
            categories.forEach((category, catIdx) => {
                const categoryId = String(category.categoryId);
                const catCreatedBy = String(category.createdBy ?? normalizedUserId);

                assertDbSuccess(
                    db.templates.query(
                        `INSERT INTO draft_categories (
                            categoryId, templateId, types, label, position, createdBy
                        ) VALUES (?, ?, ?, ?, ?, ?)`,
                        [
                            categoryId,
                            templateId,
                            toJsonColumn(category.types),
                            category.label ?? null,
                            category.position ?? catIdx,
                            catCreatedBy
                        ]
                    )
                );

                const blocks = unwrapItems<ImportedBlock>(category.blocks);
                blocks.forEach((block, blockIdx) => {
                    const blockId = String(block.blockId);
                    const blockCreatedBy = String(block.createdBy ?? normalizedUserId);

                    assertDbSuccess(
                        db.templates.query(
                            `INSERT INTO draft_blocks (
                                blockId, categoryId, templateId, sourceBlockId, isSourceBlockConnected,
                                icon, label, description, position, createdBy
                            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                            [
                                blockId,
                                categoryId,
                                templateId,
                                block.sourceBlockId != null ? String(block.sourceBlockId) : null,
                                toSqliteBool(block.isSourceBlockConnected),
                                block.icon ?? null,
                                block.label ?? null,
                                block.description ?? null,
                                block.position ?? blockIdx,
                                blockCreatedBy
                            ]
                        )
                    );

                    const rows = unwrapItems<ImportedRow>(block.rows);
                    rows.forEach((row, rowIdx) => {
                        const rowId = String(row.rowId);
                        const rowCreatedBy = String(row.createdBy ?? normalizedUserId);

                        assertDbSuccess(
                            db.templates.query(
                                `INSERT INTO draft_rows (
                                    rowId, blockId, templateId, position, createdBy
                                ) VALUES (?, ?, ?, ?, ?)`,
                                [
                                    rowId,
                                    blockId,
                                    templateId,
                                    row.position ?? rowIdx,
                                    rowCreatedBy
                                ]
                            )
                        );

                        const fields = unwrapItems<ImportedField>(row.fields);
                        fields.forEach((field, fieldIdx) => {
                            const fieldId = String(field.fieldId);
                            const fieldCreatedBy = String(field.createdBy ?? normalizedUserId);

                            assertDbSuccess(
                                db.templates.query(
                                    `INSERT INTO draft_fields (
                                        fieldId, rowId, templateId, flex, type, label, placeholder,
                                        options, guide, isLocked, position, createdBy
                                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                                    [
                                        fieldId,
                                        rowId,
                                        templateId,
                                        field.flex ?? null,
                                        field.type,
                                        field.label ?? null,
                                        field.placeholder ?? null,
                                        toJsonColumn(field.options),
                                        field.guide ?? null,
                                        toSqliteBool(field.isLocked),
                                        field.position ?? fieldIdx,
                                        fieldCreatedBy
                                    ]
                                )
                            );
                        });
                    });
                });
            });

            for (const item of standardInserts) {
                assertDbSuccess(
                    db.templates.query(
                        `INSERT INTO draft_values (
                            templateId, fieldId, authorId, content
                        ) VALUES (?, ?, ?, ?)`,
                        [item.templateId, item.fieldId, item.authorId, item.content]
                    )
                );
            }
        };

        if (typeof (db.templates as { transaction?: (fn: () => void) => void }).transaction === 'function') {
            (db.templates as { transaction: (fn: () => void) => void }).transaction(runCharacterImport);
        } else {
            runCharacterImport();
        }

        if (mediaInserts.length > 0) {
            const runMediaImport = (q?: (sql: string, params?: unknown[]) => unknown) => {
                const exec = q ?? ((sql: string, params?: unknown[]) => db.media.query(sql, params));
                for (const item of mediaInserts) {
                    assertDbSuccess(
                        exec(
                            `INSERT INTO draft_content (
                                assetId, fieldId, url, description, credit, addedBy
                            ) VALUES (?, ?, ?, ?, ?, ?)`,
                            [
                                item.templateId,
                                item.fieldId,
                                item.url,
                                item.description,
                                item.credit,
                                item.addedBy
                            ]
                        ) as ReturnType<typeof db.media.query>
                    );
                }
            };

            if (typeof (db.media as { transaction?: (fn: (q: (sql: string, params?: unknown[]) => unknown) => void) => void }).transaction === 'function') {
                (db.media as { transaction: (fn: (q: (sql: string, params?: unknown[]) => unknown) => void) => void }).transaction(runMediaImport);
            } else {
                runMediaImport();
            }
        }

        updateCharacterLastEditedDate(templateId);
    } catch (error) {
        if (error instanceof Error) {
            throw error;
        }
        throw new Error(String(error));
    }
}
