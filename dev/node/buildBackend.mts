import fs from "node:fs";
import path from "node:path";
import * as esbuild from "esbuild";

const rootDir = path.resolve(import.meta.dirname, "../..");

const externalizeDepsPlugin: esbuild.Plugin = {
    name: "externalize-deps",
    setup(build) {
        build.onResolve({ filter: /.*/ }, (args) => {
            if (args.kind === "entry-point") return null;

            if (args.path.endsWith("app.config.js") || args.path.endsWith("app.config.ts")) {
                return { path: "../../../../app.config.js", external: true };
            }

            if (args.path.startsWith("node:") || (!args.path.startsWith(".") && !args.path.startsWith("/"))) {
                return { path: args.path, external: true };
            }

            return null;
        });
    },
};

const entryPoints = [
    "src/backend/main/server.ts",
    "src/integrations/discord/client.ts",
].map((rel) => path.join(rootDir, rel));

for (const entry of entryPoints) {
    if (!fs.existsSync(entry)) {
        throw new Error(`Missing required entry point: ${entry}`);
    }
}

const common: esbuild.BuildOptions = {
    absWorkingDir: rootDir,
    bundle: true,
    platform: "node",
    format: "esm",
    sourcemap: false,
    plugins: [externalizeDepsPlugin],
};

await esbuild.build({
    ...common,
    entryPoints,
    outbase: path.join(rootDir, "src"),
    outdir: path.join(rootDir, "dist/src"),
});

await esbuild.build({
    ...common,
    entryPoints: [path.join(rootDir, "app.config.ts")],
    outfile: path.join(rootDir, "dist/app.config.js"),
});
