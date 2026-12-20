CREATE TABLE IF NOT EXISTS published_rows (
    assetId TEXT NOT NULL,
    blockId TEXT NOT NULL,
    rowId TEXT NOT NULL,
    position INTEGER NOT NULL DEFAULT 0,

    UNIQUE (assetId, blockId, rowId)
);
