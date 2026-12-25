import type { Request, Response } from "express";

import { AdvancedError } from "kage-library";

import { discordMessage, log, wc } from "../../../instances.js";
import { i18n } from "../../../../_common/instances.js";
import { assertApiSecret } from "../../../../_common/asserts/apiSecret.assert.js";
import { config } from "../../../../../../app.config.js";
import { WhatIsType } from "../../../../../_common/types/whatIs.type.js";
import getEnv from "../../../../../_common/helpers/getEnv.js";

type ReportReason =
    | "ui"
    | "error"
    | "functionality"
    | "localization"
    | "performance"
    | "crash"
    | "accessibility"
    | "automod"
    | "other"
;

const REPORT_REASON_LABELS: Record<ReportReason, string> = {
    ui: "Visual Bug",
    error: "Error Response",
    functionality: "Broken Functionality",
    localization: "Incorrect Translation & Typo",
    performance: "Performance & Lag",
    crash: "Client Crash",
    accessibility: "Accessibility",
    automod: "AutoMod",
    other: "Other",
};

function getReportReasonName(reason: string): string {
    const key = reason.trim().toLowerCase() as ReportReason;
    return REPORT_REASON_LABELS[key] ?? "Other";
}

export const newBugReportController = async (req: Request, res: Response) => {
    try {
        const {
            reportId,
            sourceId,
            type,
            errorId,
            description,
            reproductionSteps,
            expectedResults,
            actualResults,
            affectsStable,
            affectsNightly,
            userAgent
        } = req.body;

        assertApiSecret(req);

        if (!config.useDiscord) {
            return res.status(200).json({
                ok: true
            });
        };

        if (!reportId || !sourceId) return;

        const whatIs = await wc.callAPI<WhatIsType>(
            `${config.useCustomDomain ? "https://" : "http://"}${config.domains.api}/v3/whatis/${sourceId}`,
            { auth: `ApiSecret ${getEnv("API_SECRET")}` }
        );

        if (!whatIs) return;

        const reasonName = getReportReasonName(type);
        const affectedChannels = [
            affectsStable ? "Stable" : null,
            affectsNightly ? "Nightly" : null,
        ].filter(Boolean).join(" and ");

        const channels = config.integrations.discord.channels;

        await discordMessage.send(
            config.isProduction ? channels.bugReports : channels.commandsDev,
            {
                embeds: [
                    {
                        author: {
                            name: `${reasonName} report by ${whatIs.displayName || whatIs.primaryUsername || whatIs.id} affects ${affectedChannels}`,
                            icon_url: `${config.useCustomDomain ? "https://" : "http://"}${config.domains.cdn}${whatIs.avatar ?? config.metadata.assets.noImage}`,
                            url: `${config.useCustomDomain ? "https://" : "http://"}${config.domains.main}/${whatIs.type.toLowerCase()}/${whatIs.id}`
                        },
                        description: [
                            errorId?.trim() ? `**Error Id:** ${errorId.trim()}` : null,
                            description?.trim() ? `**Description:** ${description.trim()}` : null,
                            reproductionSteps?.trim() ? `**Reproduction Steps:** ${reproductionSteps.trim()}` : null,
                            expectedResults?.trim() ? `**Expected Results:** ${expectedResults.trim()}` : null,
                            actualResults?.trim() ? `**Actual Results:** ${actualResults.trim()}` : null,
                            userAgent?.trim() ? `-# ${userAgent.trim()}` : null,
                        ].filter(Boolean).join("\n\n")
                    }
                ]
            }
        );

        return res.status(200).json({
            ok: true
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
