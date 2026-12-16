// FILE COPIED FROM KAGE-LIBRARY

import fs from "fs";
import path from "path";
import { config } from "../../../../app.config.js";

/**
 * Backups a directory (databases/uploads/etc.) into a date-stamped folder.
 *
 * @example
 * const result = backupService(
 *   "/my-app/data",
 *   "/my-app/backups"
 * );
 * console.log(result);
 */
export default function backupService(basePath: string, backupsPath: string) {
    if (!config.isProduction) return;

    const now = new Date();
    const dateString = now.toISOString().replace(/[-:T]/g, "").replace(/^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2}).*$/, "$1-$2-$3-$4$5$6");
    basePath = path.resolve(process.cwd(), basePath);
    backupsPath = path.resolve(process.cwd(), backupsPath);

    const backupDir = path.join(backupsPath, dateString);

    try {
        fs.mkdirSync(backupDir, { recursive: true });

        const copyRecursive = (src: string, dest: string): void => {
            if (!fs.existsSync(src)) return;

            const stats = fs.statSync(src);

            if (stats.isDirectory()) {
                fs.mkdirSync(dest, { recursive: true });

                const files = fs.readdirSync(src);

                for (const file of files) {
                    copyRecursive(
                        path.join(src, file),
                        path.join(dest, file)
                    );
                }
            } else {
                fs.copyFileSync(src, dest);
            }
        };

        copyRecursive(basePath, backupDir);

        return {
            success: true,
            source: basePath,
            backupPath: backupDir,
            name: dateString,
        };
    } catch (error: unknown) {
        if (error instanceof Error) {
            throw error;
        }

        throw new Error("Unknown error occurred");
    }
}
