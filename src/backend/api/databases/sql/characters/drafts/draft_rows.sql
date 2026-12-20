CREATE TABLE IF NOT EXISTS draft_rows (
    assetId TEXT NOT NULL,
    blockId TEXT NOT NULL,
    rowId TEXT NOT NULL,
    position INTEGER NOT NULL DEFAULT 0,
    createdBy TEXT NOT NULL,
    createdDate TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),

    UNIQUE (assetId, blockId, rowId)
);
