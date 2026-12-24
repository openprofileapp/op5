import fs from "node:fs/promises";
import path from "node:path";
import * as esbuild from "esbuild";

const distDir = path.resolve("dist");
const banner = "/* This file is part of OpenProfile. Copyright © 2017-2027 OpenProfile™. All rights reserved. */";

async function collectFiles(dir: string): Promise<string[]> {
    const entries = await fs.readdir(dir, { withFileTypes: true });
    const files: string[] = [];

    for (const entry of entries) {
        const fullPath = path.join(dir, entry.name);
        if (entry.isDirectory()) {
            files.push(...(await collectFiles(fullPath)));
        } else if (/\.(m?js|cjs|css|html|json)$/i.test(entry.name)) {
            files.push(fullPath);
        }
    }

    return files;
}

const files = await collectFiles(distDir);

for (const file of files) {
    const code = await fs.readFile(file, "utf8");
    const ext = path.extname(file).toLowerCase();

    if (ext === ".json") {
        try {
            const minified = JSON.stringify(JSON.parse(code));
            await fs.writeFile(file, minified, "utf8");
        } catch {
            // Skip invalid JSON files
        }
        continue;
    }

    const loader: esbuild.Loader =
        ext === ".css" ? "css" : ext === ".html" ? "copy" : "js";

    if (loader === "copy") {
        const minifiedHtml = code
            .replace(/<!--[\s\S]*?-->/g, "")
            .replace(/>\s+</g, "><")
            .trim();
        await fs.writeFile(file, minifiedHtml, "utf8");
        continue;
    }

    const result = await esbuild.transform(code, {
        loader,
        minify: true,
        banner,
    });

    await fs.writeFile(file, result.code, "utf8");
}
