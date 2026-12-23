import fs from "node:fs/promises";
import path from "node:path";
import * as esbuild from "esbuild";

const distDir = path.resolve("dist");
const banner = "/* This file is part of OpenProfile. Copyright © 2017-2027 OpenProfile™. All rights reserved. */";

const excludedFiles = new Set([
    path.resolve(distDir, "app.config.js"),
    path.resolve(distDir, "app.config.ts")
]);

async function collectFiles(dir: string): Promise<string[]> {
    const entries = await fs.readdir(dir, { withFileTypes: true });
    const files: string[] = [];

    for (const entry of entries) {
        const fullPath = path.join(dir, entry.name);
        if (entry.isDirectory()) {
            files.push(...(await collectFiles(fullPath)));
        } else if (/\.(m?js|cjs|css)$/i.test(entry.name)) {
            if (excludedFiles.has(path.resolve(fullPath))) continue;
            files.push(fullPath);
        }
    }

    return files;
}

const files = await collectFiles(distDir);

for (const file of files) {
    const code = await fs.readFile(file, "utf8");
    const isCss = file.endsWith(".css");

    const result = await esbuild.transform(code, {
        loader: isCss ? "css" : "js",
        minify: true,
        banner: isCss ? undefined : banner,
    });

    await fs.writeFile(file, result.code, "utf8");
}
