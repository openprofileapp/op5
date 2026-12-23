import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import * as esbuild from "esbuild";
import ts from "typescript";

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

function preserveCommentsTransform(sourceText: string) {
    const scanner = ts.createScanner(
        ts.ScriptTarget.Latest,
        false,
        ts.LanguageVariant.Standard,
        sourceText,
    );

    const comments: string[] = [];
    const spans: Array<{ start: number; end: number; index: number }> = [];
    const markerPrefix = "__OP_COMMENT_";

    let token = scanner.scan();
    while (token !== ts.SyntaxKind.EndOfFileToken) {
        if (
            token === ts.SyntaxKind.SingleLineCommentTrivia ||
            token === ts.SyntaxKind.MultiLineCommentTrivia
        ) {
            const start = scanner.getTokenPos();
            const end = scanner.getTextPos();
            const rawComment = sourceText.slice(start, end);
            const index = comments.push(rawComment) - 1;
            spans.push({ start, end, index });
        }
        token = scanner.scan();
    }

    let markedSource = sourceText;
    for (let i = spans.length - 1; i >= 0; i--) {
        const { start, end, index } = spans[i];
        markedSource =
            markedSource.slice(0, start) +
            `/*! ${markerPrefix}${index} */` +
            markedSource.slice(end);
    }

    return { markedSource, comments, markerPrefix };
}

// 1. Bundle primary backend entry points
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

// 2. Emit dist/app.config.mjs with all comments preserved for live editing
const configSource = fs.readFileSync(path.join(rootDir, "app.config.ts"), "utf8");
const { markedSource, comments, markerPrefix } = preserveCommentsTransform(configSource);

const compiledConfig = await esbuild.transform(markedSource, {
    loader: "ts",
    format: "esm",
    minify: false,
    legalComments: "inline",
});

const restoredConfigCode = compiledConfig.code.replace(
    new RegExp(`\\/\\*!\\s*${markerPrefix}(\\d+)\\s*\\*\\/`, "g"),
    (_, idx) => comments[Number(idx)] ?? "",
);

fs.mkdirSync(distDir, { recursive: true });
fs.writeFileSync(distConfigPath, restoredConfigCode, "utf8");

if (restoredConfigCode.includes(markerPrefix)) {
    throw new Error("Comment restoration left unexpanded markers in dist/app.config.mjs");
}

// 3. Copy SQL templates into dist/src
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

// 4. Bundle Discord commands so local helpers (like syncRoles.ts) are inlined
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

    // Fail loudly if a local relative import was left external inside a compiled command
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

// 5. Compile migration modules with bundle: false so dynamic imports keep exact filenames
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
