CREATE TABLE IF NOT EXISTS published_blocks (
    assetId TEXT NOT NULL,
    blockId TEXT NOT NULL,
    categoryId TEXT NOT NULL,
    icon TEXT,
    label TEXT,
    description TEXT,
    position INTEGER NOT NULL DEFAULT 0,

    UNIQUE (assetId, blockId, categoryId)
);
