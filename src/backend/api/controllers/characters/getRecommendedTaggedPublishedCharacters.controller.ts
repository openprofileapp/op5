import type { Request, Response } from "express";

import { AdvancedError } from "kage-library";

import { log } from "../../instances.js";
import { assertBearer } from "../../../_common/asserts/bearer.assert.js";
import { assertPlatformPermissions } from "../../../_common/asserts/platformPermissions.assert.js";
import { config } from "../../../../../app.config.js";
import getPublishedCharactersService from "../../services/getPublishedCharacters.service.js";
import { i18n } from "../../../_common/instances.js";
import { assertAccount } from "../../../_common/asserts/account.assert.js";

export const getRecommendedTaggedPublishedCharacters = async (req: Request, res: Response) => {
    try {
        await assertBearer(req);
        assertAccount(req.session);
        assertPlatformPermissions(req.session, "VIEW");

        const { 
            id,
            owner, 
            page, 
            limit = config.limits.assetsPerPage,
            includeMedia,
            includeChangelogs
        } = req.query;

        const { tag } = req.params;

        const offset = 
            (Number(page) || 1) * 
            Number(limit) - 
            Number(limit);

        const characters = getPublishedCharactersService({
            id: id as string, 
            ownerId: owner as string, 
            sortBy: "popularDesc", 
            offset: offset,
            limit: limit as number, 
            tag: tag as string, 
            getAs: req.session.userId || req.ip,
            getFrom: "home",
            includeMedia: includeMedia === "true" ? true : false,
            includeChangelogs: includeChangelogs === "true" ? true : false,
            isAdult: req.session.isAdult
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
