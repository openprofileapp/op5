import type { Request, Response } from "express";

import { AdvancedError } from "kage-library";

import { discordMessage, log, wc } from "../../../instances.js";
import { i18n } from "../../../../_common/instances.js";
import { assertApiSecret } from "../../../../_common/asserts/apiSecret.assert.js";
import { config } from "../../../../../../app.config.js";
import { WhatIsType } from "../../../../../_common/types/whatIs.type.js";
import getEnv from "../../../../../_common/helpers/getEnv.js";

type ReportReason =
    | "abuse"
    | "spam"
    | "inappropriate"
    | "dmca"
    | "misuse"
    | "safety"
    | "flags"
    | "impersonation"
    | "ai"
    | "other"
;

const REPORT_REASON_LABELS: Record<ReportReason, string> = {
    abuse: "Abuse & Harassment",
    spam: "Spam & Deceptive Behavior",
    inappropriate: "Inappropriate Content",
    dmca: "Intellectual Property Violations",
    misuse: "Platform Misuse",
    safety: "Privacy & Safety",
    flags: "Missing Sensitive or Mature Warnings",
    impersonation: "Impersonation",
    ai: "AI-Generated Content",
    other: "Other",
};

function getReportReasonName(reason: string): string {
    const key = reason.trim().toLowerCase() as ReportReason;
    return REPORT_REASON_LABELS[key] ?? "Other";
}

export const newContentReportController = async (req: Request, res: Response) => {
    try {
        const { 
            reportId, 
            sourceId,
            contentId,
            type,
            description
        } = req.body;

        assertApiSecret(req);

        if (!config.useDiscord) {
            return res.status(200).json({
                ok: true
            });
        };

        if (!reportId || !sourceId || !contentId) return;

        const sourceWhatIs = await wc.callAPI<WhatIsType>(
            `${config.useCustomDomain ? "https://" : "http://"}${config.domains.api}/v3/whatis/${sourceId}`,
            { auth: `ApiSecret ${getEnv("API_SECRET")}` }
        );

        const contentWhatIs = await wc.callAPI<WhatIsType>(
            `${config.useCustomDomain ? "https://" : "http://"}${config.domains.api}/v3/whatis/${contentId}`,
            { auth: `ApiSecret ${getEnv("API_SECRET")}` }
        );

        if (!sourceWhatIs || !contentWhatIs) return;

        const channels = config.integrations.discord.channels

        await discordMessage.send(
            config.isProduction ? channels.contentReports : channels.commandsDev,
            {
                content: config.isProduction ? `<@&${config.integrations.discord.roles.moderator}>` : "-# Moderator ping is only enabled in production mode",
                embeds: [
                    {
                        author: {
                            name: `${contentWhatIs.displayName || contentWhatIs.primaryUsername || contentWhatIs.id} was reported for ${getReportReasonName(type)}.`,
                            icon_url: `${config.useCustomDomain ? "https://" : "http://"}${config.domains.cdn}${contentWhatIs.avatar ?? config.metadata.assets.noImage}`,
                            url: `${config.useCustomDomain ? "https://" : "http://"}${config.domains.main}/${contentWhatIs.type.toLowerCase()}/${contentWhatIs.id}`
                        },
                        description: `${description}\n\n-# Reported by ${sourceWhatIs.displayName || sourceWhatIs.primaryUsername || sourceWhatIs.id} (${sourceWhatIs.id})`
                    }
                ]
            }
        );

        return res.status(200).json({
            ok: true
        });
    } catch(error) {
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
