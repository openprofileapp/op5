import { db } from "../databases/db.js";
import { assertDbSuccess } from "../../../_common/asserts/dbSuccess.assert.js";
import { InteractionNameType } from "../../../_common/types/interaction.type.js";

export type BlockCheckResult = {
    isBlocked: boolean;
    blockedByTarget: boolean;
    blockedBySource: boolean;
};

function hasBlockRow(result: unknown): boolean {
    if (Array.isArray(result)) {
        return result.length > 0;
    }

    // eslint-disable-next-line @typescript-eslint/ban-ts-comment
    // @ts-ignore
    return Boolean(result?.rows?.[0]);
}

export default function checkBlockStatus(
    sourceId: string,
    targetId: string,
    type: InteractionNameType
): BlockCheckResult {
    if (!sourceId || !targetId) {
        return {
            isBlocked: false,
            blockedByTarget: false,
            blockedBySource: false
        };
    }

    let blockedByTarget = false;
    let blockedBySource = false;

    db.interactions.transaction(q => {
        const targetBlocksSource = q(
            "SELECT 1 FROM blocks WHERE source = ? AND target = ? LIMIT 1",
            [targetId, sourceId]
        );

        assertDbSuccess(targetBlocksSource);

        blockedByTarget = hasBlockRow(targetBlocksSource);

        if (blockedByTarget || type === "blocks") {
            return;
        }

        const sourceBlocksTarget = q(
            "SELECT 1 FROM blocks WHERE source = ? AND target = ? LIMIT 1",
            [sourceId, targetId]
        );

        assertDbSuccess(sourceBlocksTarget);
        
        blockedBySource = hasBlockRow(sourceBlocksTarget);
    });

    return {
        isBlocked: blockedByTarget || blockedBySource,
        blockedByTarget,
        blockedBySource
    };
}
