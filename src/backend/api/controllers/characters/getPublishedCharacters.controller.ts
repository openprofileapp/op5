import type { Request, Response } from "express";

import { AdvancedError } from "kage-library";

import { log, wc } from "../../instances.js";
import { assertBearer } from "../../../_common/asserts/bearer.assert.js";
import { assertPlatformPermissions } from "../../../_common/asserts/platformPermissions.assert.js";
import { config } from "../../../../../app.config.js";
import getPublishedCharactersService from "../../services/getPublishedCharacters.service.js";
import { SortByType } from "../../../../_common/types/sortBy.type.js";
import { GetFromType } from "../../../../_common/types/getFrom.type.js";
import { i18n } from "../../../_common/instances.js";
import { UserAccountType } from "../../../../_common/types/userAccount.type.js";
import getEnv from "../../../../_common/helpers/getEnv.js";

export const getPublishedCharacters = async (req: Request, res: Response) => {
    try {
        await assertBearer(req); 
        assertPlatformPermissions(req.session, "VIEW");

        const { 
            id,
            owner, 
            sortBy,
            page, 
            limit = config.limits.assetsPerPage,
            q: query,
            ref,
            includeMedia,
            includeChangelogs
        } = req.query;

        const offset = 
            (Number(page) || 1) * 
            Number(limit) - 
            Number(limit);

        const data = await wc.callAPI<UserAccountType>(
            `${config.useCustomDomain ? "https://" : "http://"}${config.domains.auth}/settings/${req.session?.userId}`,
            {
                auth: `ApiSecret ${getEnv("API_SECRET")}`,
            }
        );

        const characters = getPublishedCharactersService({
            id: id as string, 
            ownerId: owner as string, 
            sortBy: sortBy as SortByType, 
            offset: offset,
            limit: limit as number, 
            query: query as string, 
            getAs: req.session.userId || req.ip,
            getFrom: ref as GetFromType,
            delegatedAccounts: req.session?.delegatedAccounts,
            includeMedia: includeMedia === "true" ? true : false,
            includeChangelogs: includeChangelogs === "true" ? true : false,
            isAdult: req.session.isAdult,
            allowPersonalizedFeed: data.allowPersonalizedFeed
        })

        return res.status(200).json({
            ...characters,
            pages: Math.ceil(characters.count / Number(limit)),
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
