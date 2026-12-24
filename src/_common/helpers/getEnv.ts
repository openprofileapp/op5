import dotenv from "dotenv";
import path from "path";
import fs from "fs";

const existingEnvKeys = new Set(Object.keys(process.env));
const cwd = path.resolve(process.cwd());

function resolveRootDir(): string {
    const twoLevelsUp = path.resolve(cwd, "../..");
    const twoHasStart = fs.existsSync(path.join(twoLevelsUp, "start.sh"));
    const twoHasEnv = fs.existsSync(path.join(twoLevelsUp, ".env"));

    if (twoHasStart && twoHasEnv) {
        return twoLevelsUp;
    }

    const threeLevelsUp = path.resolve(cwd, "../../..");
    const threeHasStart = fs.existsSync(path.join(threeLevelsUp, "start.sh"));
    const threeHasEnv = fs.existsSync(path.join(threeLevelsUp, ".env"));

    if (threeHasStart && threeHasEnv) {
        return threeLevelsUp;
    }

    return cwd;
}

const rootDir = resolveRootDir();

if (rootDir !== cwd) {
    const rootEnvPath = path.join(rootDir, ".env");
    const rootParsed = dotenv.parse(fs.readFileSync(rootEnvPath));
    for (const [key, val] of Object.entries(rootParsed)) {
        if (!existingEnvKeys.has(key)) {
            process.env[key] = val;
        }
    }
}

const localEnvPath = path.resolve(".env");

if (fs.existsSync(localEnvPath)) {
    const localParsed = dotenv.parse(fs.readFileSync(localEnvPath));
    for (const [key, val] of Object.entries(localParsed)) {
        if (!existingEnvKeys.has(key) && process.env[key] === undefined) {
            process.env[key] = val;
        }
    }
}

export function isTrue(value: unknown): boolean {
    if (typeof value !== "string") return Boolean(value);
    return ["true"].includes(value.trim().toLowerCase());
}

/**
- Get the value of an environment variable.
 */
export default function getEnv(key: string) {
    const value = process.env[key];
    const isNightly = isTrue(process.env.IS_NIGHTLY);
    const isProduction =
        isTrue(process.env.IS_PRODUCTION) || process.env.NODE_ENV === "production";

    if (key === "SSL") {
        if (!value) return undefined;
        return {
            cert: fs.readFileSync(path.join(rootDir, "ssl", `.crt`)),
            key: fs.readFileSync(path.join(rootDir, "ssl", `.key`)),
        };
    }

    if (key === "INTEGRATION_DISCORD_PUBLIC_KEY") {
        return !isNightly
            ? process.env["INTEGRATION_DISCORD_PUBLIC_KEY"]
            : process.env["INTEGRATION_DISCORD_NIGHTLY_PUBLIC_KEY"];
    }

    if (key === "INTEGRATION_DISCORD_CLIENT_ID") {
        return !isNightly
            ? process.env["INTEGRATION_DISCORD_CLIENT_ID"]
            : process.env["INTEGRATION_DISCORD_NIGHTLY_CLIENT_ID"];
    }

    if (key === "INTEGRATION_DISCORD_CLIENT_SECRET") {
        return !isNightly
            ? process.env["INTEGRATION_DISCORD_CLIENT_SECRET"]
            : process.env["INTEGRATION_DISCORD_NIGHTLY_CLIENT_SECRET"];
    }

    if (key === "INTEGRATION_DISCORD_BOT_TOKEN") {
        return !isNightly
            ? process.env["INTEGRATION_DISCORD_BOT_TOKEN"]
            : process.env["INTEGRATION_DISCORD_NIGHTLY_BOT_TOKEN"];
    }

    if (key === "INTEGRATION_PAYPAL_CLIENT") {
        return isProduction
            ? process.env["INTEGRATION_PAYPAL_CLIENT"]
            : process.env["INTEGRATION_PAYPAL_SANDBOX_CLIENT"];
    }

    if (key === "INTEGRATION_PAYPAL_SECRET") {
        return isProduction
            ? process.env["INTEGRATION_PAYPAL_SECRET"]
            : process.env["INTEGRATION_PAYPAL_SANDBOX_SECRET"];
    }

    if (key === "INTEGRATION_PAYPAL_WEBHOOK_ID") {
        if (isNightly) {
            return isProduction
                ? process.env["INTEGRATION_PAYPAL_NIGHTLY_WEBHOOK_ID"]
                : process.env["INTEGRATION_PAYPAL_NIGHTLY_SANDBOX_WEBHOOK_ID"];
        }

        return isProduction
            ? process.env["INTEGRATION_PAYPAL_WEBHOOK_ID"]
            : process.env["INTEGRATION_PAYPAL_SANDBOX_WEBHOOK_ID"];
    }

    if (key === "INTEGRATION_PAYPAL_PLAN_ID") {
        return isProduction
            ? process.env["INTEGRATION_PAYPAL_PLAN_ID"]
            : process.env["INTEGRATION_PAYPAL_SANDBOX_PLAN_ID"];
    }

    return value;
}
