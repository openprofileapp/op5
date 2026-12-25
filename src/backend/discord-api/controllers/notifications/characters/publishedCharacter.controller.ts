import type { Request, Response } from "express";

import { AdvancedError } from "kage-library";

import { discordMessage, log, wc } from "../../../instances.js";
import { i18n } from "../../../../_common/instances.js";
import { assertApiSecret } from "../../../../_common/asserts/apiSecret.assert.js";
import { config } from "../../../../../../app.config.js";
import { WhatIsType } from "../../../../../_common/types/whatIs.type.js";
import getEnv from "../../../../../_common/helpers/getEnv.js";

export const publishedCharacterController = async (req: Request, res: Response) => {
    try {
        const { userId, assetId } = req.body;

        assertApiSecret(req);

        if (!config.useDiscord) {
            return res.status(200).json({
                ok: true
            });
        };

        if (!userId || !assetId) return;

        const userWhatIs = await wc.callAPI<WhatIsType>(
            `${config.useCustomDomain ? "https://" : "http://"}${config.domains.api}/v3/whatis/${userId}`,
            { auth: `ApiSecret ${getEnv("API_SECRET")}` }
        );

        const assetWhatIs = await wc.callAPI<WhatIsType>(
            `${config.useCustomDomain ? "https://" : "http://"}${config.domains.api}/v3/whatis/${assetId}`,
            { auth: `ApiSecret ${getEnv("API_SECRET")}` }
        );

        if (!userWhatIs || !assetWhatIs) return;

        const channels = config.integrations.discord.channels

        await discordMessage.send(
            config.isProduction ? channels.logs : channels.commandsDev,
            {
                embeds: [
                    {
                        author: {
                            name: `${userWhatIs.displayName || userWhatIs.primaryUsername || userWhatIs.id} published ${assetWhatIs.displayName || assetWhatIs.id}.`,
                            icon_url: `${config.useCustomDomain ? "https://" : "http://"}${config.domains.cdn}${userWhatIs.avatar ?? config.metadata.assets.noImage}`,
                            url: `${config.useCustomDomain ? "https://" : "http://"}${config.domains.main}/character/${assetWhatIs.id}`
                        },
                        color: 0x13a10e,
                        description: `-# View the [console](https://${config.domains.console}/character/${assetId}) for more details.`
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
