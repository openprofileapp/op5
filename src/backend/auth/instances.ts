import path from "path";

import { Logger, Snowflake } from "kage-library";

import { config } from "../../../app.config.js";

export const log = new Logger({
    path: `${path.relative(config.folders.root, config.folders.logs).replace(/\\/g, "/")}/auth`,
    useNerdFonts: config.useNerdFonts,
    saveAllToFile: config.debug.logger.api
});

export const snowflake = new Snowflake(config.generation.epoch, 0);
