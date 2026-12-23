import { db } from "../../db.js";
import { log } from "../../../instances.js";
import { BlockItemType } from "../../../../../_common/types/blocks/block.type.js";
import { config } from "../../../../../../app.config.js";

// @openprofile
const ownerId = config.supportAccountId;

const index: Partial<BlockItemType>[] = [
    {
        blockId: "93861942229209088",
        ownerId,
        categoryType: "identity",
        icon: "/graphics/openmoji/1F9D1.svg",
        displayName: "General",
        about: "Legal name, living status, citizenship, and identifiers.",
        tags: JSON.stringify([]),
        source: "official",
    }
];

db.blocks.transaction(q => {
    for (const d of index) {
        const result = q(
            `INSERT INTO drafts (
                blockId,
                ownerId,
                categoryType,
                icon,
                displayName,
                about,
                tags,
                source
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                d.blockId,
                d.ownerId,
                d.categoryType,
                d.icon,
                d.displayName,
                d.about,
                d.tags,
                d.source
            ]
        );

        if (!result.success) {
            log.db.error(result.error).save();
            continue;
        }
    }
});
