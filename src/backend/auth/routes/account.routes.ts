import { Router } from "express";

import { readTermsController } from "../controllers/readTerms.controller.js";
import { completedOnboardingController } from "../controllers/completedOnboarding.controller.js";
import { birthdateController } from "../controllers/birthdate.controller.js";

const accountRoutes = Router();

accountRoutes.get("/onboard", completedOnboardingController);
accountRoutes.get("/tos", readTermsController);

accountRoutes.post("/birthdate", birthdateController);

export default accountRoutes;
