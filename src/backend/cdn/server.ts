import path from "path";
import express, { Response } from "express";

import { config } from "../../../app.config.js";
import healthRoute from "../_common/routes/health.route.js";
import cropRoutes from "./routes/crop.routes.js";
import commonRoutes from "../_common/routes/common.routes.js";

/* 
————————————————————————————————————————————————————————————————
Create instances 
———————————————————————————————————————————————————————————————— 
*/

export const cdnApp = express();
cdnApp.set("trust proxy", 1);
cdnApp.set("json spaces", 2);

process.env.NODE_TLS_REJECT_UNAUTHORIZED = 
    config.isProduction ? "1" : "0";


/* 
————————————————————————————————————————————————————————————————
Routes
———————————————————————————————————————————————————————————————— 
*/

cdnApp.use("/", commonRoutes);
cdnApp.use("/health", healthRoute);
cdnApp.use("/crop", cropRoutes);

cdnApp.use("/", express.static(path.join(config.folders.public), 
    {
        immutable: true,
        maxAge: "30d",
        setHeaders: (res: Response) => {
            res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
            res.setHeader("Cache-Control", "public, max-age=2592000");
        }
    }
));

cdnApp.use("/uploads", express.static(path.join(config.folders.data, "uploads"),
    { 
        maxAge: "7d",
        setHeaders: (res) => {
            res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
            res.setHeader("Cache-Control", "public, max-age=604800");
        }
    }
));
