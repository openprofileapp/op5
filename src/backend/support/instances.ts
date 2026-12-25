import path from "path";

import { Logger } from "kage-library";

import { config } from "../../../app.config.js";

export const log = new Logger({
    path: `${path.relative(config.folders.root, config.folders.logs).replace(/\\/g, "/")}/support`,
    useNerdFonts: config.useNerdFonts,
    saveAllToFile: config.debug.logger.support
});
