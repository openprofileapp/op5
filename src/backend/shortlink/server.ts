import express from "express";

import { AdvancedError } from "kage-library";

import { config } from "../../../app.config.js";
import healthRoute from "../_common/routes/health.route.js";
import { i18n, wc } from "../_common/instances.js";
import { WhatIsType } from "../../_common/types/whatIs.type.js";
import getEnv from "../../_common/helpers/getEnv.js";
import { log } from "./instances.js";

/* 
————————————————————————————————————————————————————————————————
Create instances 
———————————————————————————————————————————————————————————————— 
*/

export const shortlinkApp = express();

/* 
————————————————————————————————————————————————————————————————
Routes
———————————————————————————————————————————————————————————————— 
*/

shortlinkApp.use("/health", healthRoute);

shortlinkApp.use("/:id", async (req, res) => {
    try {
        const id = req.params.id;
        const root = `${config.useCustomDomain ? "https://" : "http://"}${config.domains.main}`;
        
        if (!id) {
            return res.redirect(302, root);
        }

        const whatIs = await wc.callAPI<WhatIsType>(
            `${config.useCustomDomain ? "https://" : "http://"}${config.domains.api}/v3/whatis/${id}`,
            { auth: `ApiSecret ${getEnv("API_SECRET")}` }
        );

        switch(whatIs.type) {
            case "USER":
                return res.redirect(302, root + `/user/${id}`);
            case "CHARACTER":
                return res.redirect(302, root + `/character/${id}`);
        }
    } catch (error) {
        if (error instanceof AdvancedError) {
            log.db.error(error).save();
            return res.status(error.code).json({
                id: error.id,
                message: error.message,
            });
        }
        log.unknown.error(error).save();
        return res.status(500).json({
            message: i18n.t("responses.unknown"),
        });
    }
});
