import { Router } from "express";

import { googleConnectController } from "../controllers/integrations/connections/google.controller.js";
import { microsoftConnectController } from "../controllers/integrations/connections/microsoft.controller.js";
import { discordConnectController } from "../controllers/integrations/connections/discord.controller.js";
import { githubConnectController } from "../controllers/integrations/connections/github.controller.js";
import { xConnectController } from "../controllers/integrations/connections/x.controller.js";

const connectionRoutes = Router();

connectionRoutes.get("/google", googleConnectController);
connectionRoutes.get("/microsoft", microsoftConnectController);
connectionRoutes.get("/discord", discordConnectController);
connectionRoutes.get("/github", githubConnectController);
connectionRoutes.get("/x", xConnectController);

export default connectionRoutes;
