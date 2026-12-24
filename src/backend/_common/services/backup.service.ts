import fs from "fs";
import path from "path";
import { config } from "../../../../app.config.js";

/**
 * Backs up a directory (databases/uploads/etc.) into a date-stamped folder
 * and prunes oldest backups when count exceeds 30.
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

        const deleted: string[] = [];
        if (fs.existsSync(backupsPath)) {
            const entries = fs.readdirSync(backupsPath, { withFileTypes: true })
                .filter((entry) => entry.isDirectory())
                .map((entry) => entry.name)
                .sort((a, b) => a.localeCompare(b));

            if (entries.length > 30) {
                const toDelete = entries.slice(0, entries.length - 30);
                for (const name of toDelete) {
                    const target = path.join(backupsPath, name);
                    fs.rmSync(target, { recursive: true, force: true });
                    deleted.push(target);
                }
            }
        }

        return {
            success: true,
            source: basePath,
            backupPath: backupDir,
            name: dateString,
            deleted,
        };
    } catch (error: unknown) {
        if (error instanceof Error) {
            throw error;
        }

        throw new Error("Unknown error occurred");
    }
}
