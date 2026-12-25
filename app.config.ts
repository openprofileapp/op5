/* 
————————————————————————————————————————————————————————————————
This and ./env are the ONLY config files you should be edting. 
The rest are either importing this file or updated via the sync 
command. When the translate command is ran the metadata.locale 
file will be translated to all generation.translations.

DO NOT EDIT THE FOLLOWING FILES:
- ./package.json
- ./ecosystem.config.cjs
- ./dev.ecosystem.config.cjs
- ./eslint.config.js
- ./tsconfig.json
- ./vite.config.ts
- ./src/backend/vite.ts
- ./public/manifest.json
- ./src-tauri/Cargo.toml
- ./src-tauri/tauri.conf.json
- ./inno.iss

———————————————————————————————————————————————————————————————— 
QUICK CONFIG
———————————————————————————————————————————————————————————————— 
*/

// ONLY FOR USE IF MIGRATING DATA BEFORE v5.1
const doMigration51 = isTrue(getEnv("DO_MIGRATION_51"));

// Disables Vite, unsafe SSL, dev domains, and shared data
const isProduction = isTrue(getEnv("IS_PRODUCTION"));

// Enable nightly mode
const isNightly = isTrue(getEnv("IS_NIGHTLY"));

// Enable CAPTCHA; automatically disabled during isMaintenance && allowMaintenanceBypass
const useCAPTCHA = isTrue(getEnv("USE_CAPTCHA"));

// Enable maintenance mode
const isMaintenance = isTrue(getEnv("IS_MAINTENANCE"));
const maintenanceText = getEnv("MAINTENANCE_TEXT");
const allowMaintenanceBypass = isTrue(getEnv("ALLOW_MAINTENANCE_BYPASS")); // Requires BYPASS_CONNECTION_LIMIT permission

// Version name is editable in ./src/assets/locales/*.json
const semver = "5.1.0"; // 5.major.minor.patch
const stage = isNightly ? "nightly" : "beta"; // prealpha | alpha | beta | rc | release | nightly
const build = "build-1bcbf38"; // DO NOT EDIT, AUTO-GENERATED
const buildDate = "2026-12-25T04:40:08.198Z"; // DO NOT EDIT, AUTO-GENERATED
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore
const fullVersion = stage === "release"
        ? semver
        : stage === "beta"
            ? `${semver}-${stage}`
            : `${semver}-${stage}-${build}`;

const envPrefix = isProduction ? "prod" : "dev";
const useCustomDomain = isTrue(getEnv("USE_CUSTOM_DOMAIN"));

const domains = {
    stable: {
        gateway: useCustomDomain
            ? `gateway.${envPrefix}.${getEnv("CUSTOM_DOMAIN")}`
            : "localhost",
        websocket: useCustomDomain
            ? `ws.${envPrefix}.${getEnv("CUSTOM_DOMAIN")}`
            : "localhost/ws",
        main: useCustomDomain
            ? `${envPrefix}.${getEnv("CUSTOM_DOMAIN")}`
            : "localhost",
        studio: useCustomDomain
            ? `studio.${envPrefix}.${getEnv("CUSTOM_DOMAIN")}`
            : "localhost/studio",
        status: useCustomDomain
            ? `status.${envPrefix}.${getEnv("CUSTOM_DOMAIN")}`
            : "localhost/status",
        auth: useCustomDomain
            ? `auth.${envPrefix}.${getEnv("CUSTOM_DOMAIN")}`
            : "localhost/auth",
        api: useCustomDomain
            ? `api.${envPrefix}.${getEnv("CUSTOM_DOMAIN")}`
            : "localhost/api",
        cdn: useCustomDomain
            ? `cdn.${envPrefix}.${getEnv("CUSTOM_DOMAIN")}`
            : "localhost/cdn",
        support: useCustomDomain
            ? `support.${envPrefix}.${getEnv("CUSTOM_DOMAIN")}`
            : "localhost/support",
        main_nightly: useCustomDomain
            ? `nightly.${envPrefix}.${getEnv("CUSTOM_DOMAIN")}`
            : "localhost",
        shortlink: useCustomDomain
            ? `${envPrefix}.${getEnv("CUSTOM_SHORTLINK_DOMAIN")}`
            : "localhost/shortlink",
        discord_api: useCustomDomain
            ? `discord-api.${envPrefix}.${getEnv("CUSTOM_DOMAIN")}`
            : "localhost/discord-api",
        console: useCustomDomain
            ? `console.${envPrefix}.${getEnv("CUSTOM_DOMAIN")}`
            : "localhost/console",
    },

    nightly: {
        gateway: useCustomDomain
            ? `gateway.nightly.${envPrefix}.${getEnv("CUSTOM_DOMAIN")}`
            : "localhost",
        websocket: useCustomDomain
            ? `ws.nightly.${envPrefix}.${getEnv("CUSTOM_DOMAIN")}`
            : "localhost/ws",
        main: useCustomDomain
            ? `nightly.${envPrefix}.${getEnv("CUSTOM_DOMAIN")}`
            : "localhost",
        studio: useCustomDomain
            ? `studio.nightly.${envPrefix}.${getEnv("CUSTOM_DOMAIN")}`
            : "localhost/studio",
        status: useCustomDomain
            ? `status.nightly.${envPrefix}.${getEnv("CUSTOM_DOMAIN")}`
            : "localhost/status",
        auth: useCustomDomain
            ? `auth.nightly.${envPrefix}.${getEnv("CUSTOM_DOMAIN")}`
            : "localhost/auth",
        api: useCustomDomain
            ? `api.nightly.${envPrefix}.${getEnv("CUSTOM_DOMAIN")}`
            : "localhost/api",
        cdn: useCustomDomain
            ? `cdn.nightly.${envPrefix}.${getEnv("CUSTOM_DOMAIN")}`
            : "localhost/cdn",
        support: useCustomDomain
            ? `support.nightly.${envPrefix}.${getEnv("CUSTOM_DOMAIN")}`
            : "localhost/support",
        shortlink: useCustomDomain
            ? `nightly.${envPrefix}.${getEnv("CUSTOM_SHORTLINK_DOMAIN")}`
            : "localhost/shortlink",
        discord_api: useCustomDomain
            ? `discord-api.nightly.${envPrefix}.${getEnv("CUSTOM_DOMAIN")}`
            : "localhost/discord-api",
        console: useCustomDomain
            ? `console.nightly.${envPrefix}.${getEnv("CUSTOM_DOMAIN")}`
            : "localhost/console",
    },
};

/* 
————————————————————————————————————————————————————————————————
FULL CONFIG
———————————————————————————————————————————————————————————————— 
*/

import { fileURLToPath } from "url";
import fs from "fs";
import path from "path";
import getEnv, { isTrue } from "./src/_common/helpers/getEnv.js";

const dir = path.dirname(fileURLToPath(import.meta.url));

function resolveSharedRootDir(): string | null {
    const explicitRoot = getEnv("SHARED_ROOT_DIR") || getEnv("APP_ROOT");
    if (explicitRoot && fs.existsSync(path.join(explicitRoot, "start.sh"))) {
        return path.resolve(explicitRoot);
    }

    const startPoints = [process.cwd(), dir];
    for (const start of startPoints) {
        let current = path.resolve(start);
        for (let i = 0; i < 5; i++) {
            const hasStart = fs.existsSync(path.join(current, "start.sh"));
            const hasEnv =
                fs.existsSync(path.join(current, ".env")) ||
                fs.existsSync(path.join(current, "env"));
            if (hasStart && hasEnv) {
                return current;
            }
            const parent = path.dirname(current);
            if (parent === current) break;
            current = parent;
        }
    }

    return null;
}

const sharedRootDir = resolveSharedRootDir();
const projectRoot = path.basename(dir) === "dist" ? path.resolve(dir, "..") : dir;
const baseDir = sharedRootDir ?? projectRoot;

export const config = {
    doMigration51,
    isProduction,
    isNightly,
    useCAPTCHA: isMaintenance && allowMaintenanceBypass ? false : useCAPTCHA,
    useDiscord: getEnv("INTEGRATION_DISCORD_ASSISTANT_BOT_TOKEN") !== "",

    // https://nerdfonts.com
    useNerdFonts: true,

    // Sends debug logs
    debug: {
        config: false,
        snowflake: false,

        // Save all logs to file
        logger: {
            main: false,
            studio: false,
            status: false,
            auth: false,
            api: false,
            cdn: false,
            support: false,
            discord_api: false,
            console: false,
            websocket: false
        }
    },

    // Global limits
    limits: {
        rateLimit: 240,
        softConnectedSessions: 500,
        hardConnectedSessions: 650,
        assetsPerPage: 30,
        uploadSize: 1 * 1024 * 1024, // 1 MB
        accessTokenExpireInMinutes: 15,
        setIdlePresenceInMinutes: 10,
        paypalGraceTime: 5 * 24 * 60 * 60 * 1000 // 5 days
    },

    // Platform mascot
    mascotAccountId: "0000000000000000",
    supportAccountId: "9534968913312158",
    adminAccountId: "8610182191678108",

    // Displays the maintenance landing
    maintenance: {
        isEnabled: isMaintenance,
        reason: maintenanceText,
        allowBypass: allowMaintenanceBypass
        // Per-locale reason is editable in ./src/assets/locales/*.json and only displays if no maintenanceText
    },

    theme: {
        primary: "#160202",
        accent: "#ce1616"
    },

    metadata: {
        id: "app.openprofile.op5",
        name: "OpenProfile",
        // tagline is editable in ./src/assets/locales/*.json
        // description is editable in ./src/assets/locales/*.json
        // keywords are editable in ./src/assets/locales/*.json
        theme: "system", // dark | light | system
        locale: "en",
        urls: {
            main: "https://openprofile.app",
            github: "https://github.com/openprofileapp",
            source: "https://avatarkage.dev/openprofile/v5",
            x: "https://x.com/openprofileapp",
            bluesky: "https://bsky.app/profile/openprofile.app",
            instagram: "https://instagram.com/openprofileapp",
            facebook: "https://facebook.com/openprofileapp",
            youtube: "https://youtube.com/@openprofile",
            tiktok: "https://tiktok.com/@openprofileapp",
            discord: {
                main: "https://discord.gg/w6aV9gkz8g",
                joinUpdateRoles: "https://discord.gg/pBrPZQTbsj"
            } 
        },

        version: {
            // eslint-disable-next-line @typescript-eslint/ban-ts-comment
            // @ts-ignore
            full: fullVersion,
            semver,
            stage,
            build,
            buildDate
        },

        // Relative to the ./public folder
        assets: {
            logo: "/branding/logo.svg",
            icon: "/branding/icon.svg",
            banner: "/branding/banner.svg",
            wordmark: "/branding/wordmark.svg",
            noImage: "/media/no-image.png",
            favorites: "/media/favorites.png"
        },

        legal: {
            owner: "OpenProfile", // Include suffix for registered entity
            license: {
                text: "Copyright © 2017-2027 OpenProfile™. All rights reserved.", // https://choosealicense.com
                code: "OPPL", // https://choosealicense.com
            },
            trademarks: ["OpenProfile™"] // Include ™ or (TM) for trademarks, OR ® or (R) for registered trademarks
        },

        contact: {
            support: `support@${getEnv("CUSTOM_DOMAIN")}`,
            legal: `support@${getEnv("CUSTOM_DOMAIN")}`
        }
    },

    // Identification sent to servers crawled
    crawler: {
        name: "OpenProfile",
        version: "1.0",
        website: `https://${getEnv("CUSTOM_DOMAIN")}`,
        contact: `admin@${getEnv("CUSTOM_DOMAIN")}`
    },

    // Port numbers on localhost (default: 1052* and 3955*)
    ports: {
        // main is fixed at 80
        ws: {
            main: 39551,
            studio: 39552,
            status: 39553,
            support: 39554,
            console: 39555
        }
    },

    // IP addresses assigned to each server
    ips: {
        gateway: !isNightly ? "127.0.0.0" : "127.0.0.0",
        websocket: !isNightly ? "127.0.0.0" : "127.0.0.0",
        main: !isNightly ? "127.0.0.0" : "127.0.0.0",
        studio: !isNightly ? "127.0.0.0" : "127.0.0.0",
        status: !isNightly ? "127.0.0.0" : "127.0.0.0",
        auth: !isNightly ? "127.0.0.0" : "127.0.0.0",
        api: !isNightly ? "127.0.0.0" : "127.0.0.0",
        cdn: !isNightly ? "127.0.0.0" : "127.0.0.0",
        support: !isNightly ? "127.0.0.0" : "127.0.0.0",
        nightly: !isNightly ? "127.0.0.0" : "127.0.0.0",
        discord_api: !isNightly ? "127.0.0.0" : "127.0.0.0",
        console: !isNightly ? "127.0.0.0" : "127.0.0.0"
    },

    // Domains assigned to each server
    useCustomDomain,
    rawDomains: domains,
    domains: domains[isNightly ? "nightly" : "stable"],

    // Third-party applications (public ids only; put private ones in the .env)
    integrations: {
        webPush: getEnv("VAPID_PUBLIC"),
        hcaptcha: getEnv("INTEGRATION_HCAPTCHA_CLIENT"),
        adsence: getEnv("INTEGRATION_GOOGLE_ADSENSE"),
        brandfetch: getEnv("INTEGRATION_BRANDFETCH_CLIENT"),
        oauth2: {
            google: getEnv("INTEGRATION_GOOGLE_AUTH_CLIENT"),
            microsoft: getEnv("INTEGRATION_MICROSOFT_AUTH_CLIENT"),
            apple: "",
            x: getEnv("INTEGRATION_X_AUTH_CLIENT"),
            facebook: getEnv("INTEGRATION_FACEBOOK_AUTH_CLIENT"),
            reddit: "",
            discord: isNightly ? getEnv("INTEGRATION_DISCORD_NIGHTLY_CLIENT_ID") : getEnv("INTEGRATION_DISCORD_CLIENT_ID"),
            github: getEnv("INTEGRATION_GITHUB_AUTH_CLIENT")
        },
        discord: {
            presence: {
                assistant: {
                    status: "dnd", // online | idle | dnd | invisible
                    activity: {
                        type: "Playing", // Playing | Streaming | Listening | Watching | Competing
                        text: [
                            "Viewing a user profile",
                            "Reading a character profile",
                            "Editing a character profile",
                            "Working on a character template",
                            "Inserting dataset entries",
                            "Editing a block"
                        ],
                    }
                },
                status: "online", // online | idle | dnd | invisible
                activity: {
                    type: "Playing", // Playing | Streaming | Listening | Watching | Competing
                    text: `v${fullVersion}`,
                }
            },
            modules: {
                utilities: true
            },
            guild: {
                id: getEnv("INTEGRATION_DISCORD_GUILD_ID")
            },
            channels: {
                status: getEnv("INTEGRATION_DISCORD_CHANNEL_STATUS_ID"),
                statusDev: getEnv("INTEGRATION_DISCORD_CHANNEL_STATUS_DEV_ID"),
                commands: getEnv("INTEGRATION_DISCORD_CHANNEL_COMMANDS_ID"),
                commandsDev: getEnv("INTEGRATION_DISCORD_CHANNEL_COMMANDS_DEV_ID"),
                logs: getEnv("INTEGRATION_DISCORD_CHANNEL_LOGS_ID"),
                bugReports: getEnv("INTEGRATION_DISCORD_CHANNEL_BUG_REPORTS_ID"),
                contentReports: getEnv("INTEGRATION_DISCORD_CHANNEL_CONTENT_REPORTS_ID")
            },
            roles: {
                premium: getEnv("INTEGRATION_DISCORD_ROLE_PREMIUM_ID"),
                moderator: getEnv("INTEGRATION_DISCORD_ROLE_MODERATOR_ID")
            }
        }
    },

    // Dynamic generation (snowflake, etc.)
    generation: {
        machine: 0, // (valid: 0-1023)
        epoch: "2026-01-01T00:00:00.000Z",
        seed: "",
        translations: [
            // Do not include metadata.locale from ./app.client.config.ts
            // Supports standard and/or localized
            // e.g., es and/or es-MX
            "zh", // Chinese
            "es", // Spanish
            "hi", // Hindi
            "ar", // Arabic
            "ru", // Russian
            "id", // Indonesian
            "ja" // Japanese
        ]
    },

    folders: {
        root: projectRoot,
        logs: path.resolve(baseDir, "logs", `${!isNightly ? "stable" : "nightly"}`),
        data: path.resolve(baseDir, "data"),
        backups: path.resolve(baseDir, "backups"),
        sql: {
            auth: path.resolve(dir, "src", "backend", "auth", "databases", "sql"),
            api: path.resolve(dir, "src", "backend", "api", "databases", "sql")
        },
        public: path.resolve(dir, "public"),
        commands: {
            api: path.resolve(dir, "src", "backend", "discord-api", "commands"),
            integrations: path.resolve(dir, "src", "integrations", "discord", "commands")
        }
    }
} as const;

export type Config = typeof config;
