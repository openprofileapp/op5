import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import * as esbuild from "esbuild";

const rootDir = path.resolve(import.meta.dirname, "../..");
const srcDir = path.join(rootDir, "src");
const distDir = path.join(rootDir, "dist");
const distSrcDir = path.join(distDir, "src");
const distConfigPath = path.join(distDir, "app.config.mjs");
const distConfigUrl = pathToFileURL(distConfigPath).href;

const entryPoints = [
    "src/backend/main/server.ts",
    "src/integrations/discord/client.ts",
].map((rel) => path.join(rootDir, rel));

for (const entry of entryPoints) {
    if (!fs.existsSync(entry)) {
        throw new Error(`Missing required entry point: ${entry}`);
    }
}

const externalizeDepsPlugin: esbuild.Plugin = {
    name: "externalize-deps",
    setup(build) {
        build.onResolve({ filter: /.*/ }, (args) => {
            if (args.kind === "entry-point") return null;

            if (/(?:^|\/)app\.config(?:\.[cm]?[jt]s)?(?:\?.*)?$/.test(args.path)) {
                return { path: distConfigUrl, external: true };
            }

            if (args.path.startsWith("node:") || (!args.path.startsWith(".") && !args.path.startsWith("/"))) {
                return { path: args.path, external: true };
            }

            return null;
        });
    },
};

const externalizeConfigBareDepsPlugin: esbuild.Plugin = {
    name: "externalize-config-bare-deps",
    setup(build) {
        build.onResolve({ filter: /.*/ }, (args) => {
            if (args.path.startsWith("node:") || (!args.path.startsWith(".") && !args.path.startsWith("/"))) {
                return { path: args.path, external: true };
            }
            return null;
        });
    },
};

function collectFiles(dirs: string[], predicate: (filePath: string, entryName: string) => boolean): string[] {
    const results: string[] = [];

    const walk = (dir: string) => {
        if (!fs.existsSync(dir)) return;
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
            const fullPath = path.join(dir, entry.name);
            if (entry.isDirectory()) {
                walk(fullPath);
            } else if (predicate(fullPath, entry.name)) {
                results.push(fullPath);
            }
        }
    };

    for (const relDir of dirs) {
        walk(path.join(rootDir, relDir));
    }

    return results;
}

await esbuild.build({
    absWorkingDir: rootDir,
    bundle: true,
    platform: "node",
    format: "esm",
    sourcemap: false,
    plugins: [externalizeDepsPlugin],
    entryPoints,
    outbase: srcDir,
    outdir: distSrcDir,
});

const configEntry = path.join(rootDir, "app.config.ts");

fs.mkdirSync(distDir, { recursive: true });

const configResult = await esbuild.build({
    absWorkingDir: rootDir,
    entryPoints: [configEntry],
    bundle: true,
    platform: "node",
    format: "esm",
    minify: true,
    metafile: true,
    outfile: distConfigPath,
    plugins: [externalizeConfigBareDepsPlugin],
});

const leakedConfigImports = Object.values(configResult.metafile.outputs)
    .flatMap((meta) => meta.imports)
    .filter(
        (imp) =>
            imp.external &&
            (imp.path.startsWith(".") || imp.path.startsWith("/") || imp.path.startsWith("file:")),
    );

if (leakedConfigImports.length > 0) {
    throw new Error(
        `Unbundled local imports found in dist/app.config.mjs:\n${leakedConfigImports
            .map((imp) => imp.path)
            .join("\n")}`,
    );
}

const sqlDirs = [
    "src/backend/auth/databases/sql",
    "src/backend/api/databases/sql",
];

for (const relDir of sqlDirs) {
    const srcAssetDir = path.join(rootDir, relDir);
    const distAssetDir = path.join(distDir, relDir);
    if (fs.existsSync(srcAssetDir)) {
        fs.cpSync(srcAssetDir, distAssetDir, { recursive: true, force: true });
    }
}

const commandDirs = [
    "src/backend/discord-api/commands",
    "src/integrations/discord/commands",
];

const commandEntries = collectFiles(
    commandDirs,
    (_fullPath, name) => /\.(ts|mts|cts)$/i.test(name) && !name.endsWith(".d.ts"),
);

if (commandEntries.length > 0) {
    const commandMeta = await esbuild.build({
        absWorkingDir: rootDir,
        bundle: true,
        platform: "node",
        format: "esm",
        sourcemap: false,
        metafile: true,
        plugins: [externalizeDepsPlugin],
        entryPoints: commandEntries,
        outbase: srcDir,
        outdir: distSrcDir,
    });

    const leakedLocalImports: string[] = [];
    for (const [outputPath, meta] of Object.entries(commandMeta.metafile.outputs)) {
        if (!outputPath.includes("/commands/")) continue;
        for (const imp of meta.imports) {
            if (imp.external && (imp.path.startsWith(".") || imp.path.startsWith("/"))) {
                leakedLocalImports.push(`${outputPath} -> ${imp.path}`);
            }
        }
    }

    if (leakedLocalImports.length > 0) {
        throw new Error(
            `Unbundled local imports found in compiled commands:\n${leakedLocalImports.join("\n")}`,
        );
    }
}

const migrationEntries = collectFiles(
    ["src/backend/auth/databases/migration"],
    (_fullPath, name) => /\.(ts|mts|cts)$/i.test(name) && !name.endsWith(".d.ts"),
);

if (migrationEntries.length > 0) {
    await esbuild.build({
        absWorkingDir: rootDir,
        bundle: false,
        platform: "node",
        format: "esm",
        sourcemap: false,
        plugins: [externalizeDepsPlugin],
        entryPoints: migrationEntries,
        outbase: srcDir,
        outdir: distSrcDir,
    });
}
