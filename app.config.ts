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
const doMigration51 = false;

// Disables Vite, unsafe SSL, dev domains, and shared data
const isProduction = false;

// Enable nightly mode
const isNightly = true;

// Enable CAPTCHA; automatically disabled during isMaintenance && allowMaintenanceBypass
const useCAPTCHA = false;

// Enable maintenance mode
const isMaintenance = false;
const maintenanceText = "OpenProfile is unavailable until January 1, 2027. We're running tests and updating OpenProfle to a new version.";
const allowMaintenanceBypass = true; // Requires BYPASS_CONNECTION_LIMIT permission

// Version name is editable in ./src/assets/locales/*.json
const semver = "5.1.0"; // 5.major.minor.patch
const stage = isNightly ? "nightly" : "beta"; // prealpha | alpha | beta | rc | release | nightly
const build = "build-9281e41"; // DO NOT EDIT, AUTO-GENERATED
const buildDate = "2026-12-23T14:51:30.856Z"; // DO NOT EDIT, AUTO-GENERATED
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore
const fullVersion = stage === "release"
        ? semver
        : stage === "beta"
            ? `${semver}-${stage}`
            : `${semver}-${stage}-${build}`;

const envPrefix = isProduction ? "prod" : "dev";
const useCustomDomain = isEnvTrue(process.env.USE_CUSTOM_DOMAIN);

const domains = {
    stable: {
        gateway: useCustomDomain
            ? `gateway.${envPrefix}.openprofile.app`
            : "localhost",
        websocket: useCustomDomain
            ? `ws.${envPrefix}.openprofile.app`
            : "localhost",
        main: useCustomDomain
            ? `${envPrefix}.openprofile.app`
            : "localhost",
        studio: useCustomDomain
            ? `studio.${envPrefix}.openprofile.app`
            : "localhost/studio",
        status: useCustomDomain
            ? `status.${envPrefix}.openprofile.app`
            : "localhost/status",
        auth: useCustomDomain
            ? `auth.${envPrefix}.openprofile.app`
            : "localhost/auth",
        api: useCustomDomain
            ? `api.${envPrefix}.openprofile.app`
            : "localhost/api",
        cdn: useCustomDomain
            ? `cdn.${envPrefix}.openprofile.app`
            : "localhost/cdn",
        support: useCustomDomain
            ? `support.${envPrefix}.openprofile.app`
            : "localhost/support",
        main_nightly: useCustomDomain
            ? `nightly.${envPrefix}.openprofile.app`
            : "localhost",
        shortlink: useCustomDomain
            ? `${envPrefix}.op5.to`
            : "localhost/shortlink",
        discord_api: useCustomDomain
            ? `discord-api.${envPrefix}.openprofile.app`
            : "localhost/discord-api",
        console: useCustomDomain
            ? `console.${envPrefix}.openprofile.app`
            : "localhost/console",
    },

    nightly: {
        gateway: useCustomDomain
            ? `gateway.nightly.${envPrefix}.openprofile.app`
            : "localhost",
        websocket: useCustomDomain
            ? `ws.nightly.${envPrefix}.openprofile.app`
            : "localhost",
        main: useCustomDomain
            ? `nightly.${envPrefix}.openprofile.app`
            : "localhost",
        studio: useCustomDomain
            ? `studio.nightly.${envPrefix}.openprofile.app`
            : "localhost/studio",
        status: useCustomDomain
            ? `status.nightly.${envPrefix}.openprofile.app`
            : "localhost/status",
        auth: useCustomDomain
            ? `auth.nightly.${envPrefix}.openprofile.app`
            : "localhost/auth",
        api: useCustomDomain
            ? `api.nightly.${envPrefix}.openprofile.app`
            : "localhost/api",
        cdn: useCustomDomain
            ? `cdn.nightly.${envPrefix}.openprofile.app`
            : "localhost/cdn",
        support: useCustomDomain
            ? `support.nightly.${envPrefix}.openprofile.app`
            : "localhost/support",
        shortlink: useCustomDomain
            ? `nightly.${envPrefix}.op5.to`
            : "localhost/shortlink",
        discord_api: useCustomDomain
            ? `discord-api.nightly.${envPrefix}.openprofile.app`
            : "localhost/discord-api",
        console: useCustomDomain
            ? `console.nightly.${envPrefix}.openprofile.app`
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
import path, { resolve } from "path";

const dir = path.dirname(fileURLToPath(import.meta.url));

function isEnvTrue(value: string | undefined): boolean {
    if (!value) return false;
    return ["1", "true", "yes", "on"].includes(value.trim().toLowerCase());
}

function resolveSharedRootDir(): string | null {
    const cwd = resolve(process.cwd());
    const cwdLevels = path.basename(cwd) === "dist" ? "../../.." : "../..";
    const dirLevels = path.basename(dir) === "dist" ? "../../.." : "../..";

    const candidates = [
        resolve(cwd, cwdLevels),
        resolve(dir, dirLevels),
    ];

    for (const candidate of candidates) {
        if (
            fs.existsSync(path.join(candidate, "start.sh")) &&
            fs.existsSync(path.join(candidate, ".env"))
        ) {
            return candidate;
        }
    }

    return null;
}

const sharedRootDir = resolveSharedRootDir();
const baseDir = sharedRootDir ?? dir;

export const config = {
    doMigration51,
    isProduction,
    isNightly,
    useCAPTCHA: isMaintenance && allowMaintenanceBypass ? false : useCAPTCHA,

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
            support: "support@openprofile.app",
            legal: "support@openprofile.app"
        }
    },

    // Identification sent to servers crawled
    crawler: {
        name: "OpenProfile",
        version: "1.0",
        website: "https://openprofile.app",
        contact: "admin@openprofile.app"
    },

    // Port numbers on localhost (default: 1052* and 3955*)
    ports: {
        // main is fixed at 443
        // gateway is fixed at 444
        ws: {
            main: 39551,
            studio: 39552,
            status: 39553,
            support: 39554,
            console: 39555,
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
        webPush: "BK3b8F41-0Gc1HBJS4JgNrSsziMhwY6T78ys5h0RmEVJYc7-4Q3KIscdUOhlvb_3Y9kzjBx-6QFGUgUle7FBGcI",
        hcaptcha: "7fb2b75a-fdb6-4fe8-a4e4-6000ef8e7464",
        adsence: "ca-pub-5934702627096796",
        brandfetch: "1idIC6Sv51YBcf8zmpU",
        oauth2: {
            google: "173110862947-3jrkouleg7m08eu8qe5rqr2sp355bdn2.apps.googleusercontent.com",
            microsoft: "03fe61da-efa0-454b-afad-773fafd71239",
            apple: "",
            x: "eUQweG5FWjdDMFV2NUhTTUFwSDE6MTpjaQ",
            facebook: "835575549270309",
            reddit: "",
            discord: isNightly ? "1265629411491971072" : "895502984363003946",
            github: "Ov23liCcfxitn4zDGE7c"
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
                id: "854387025837817917"
            },
            channels: {
                status: "1226198336009408583",
                statusDev: "1564950143185199225",
                commands: "907182663775948841",
                commandsDev: "1514196888138678392",
                logs: "1207075758082629692",
                bugReports: "1584584385372360827",
                contentReports: "1584584473498886216"
            },
            roles: {
                premium: "1135278048099434567",
                moderator: "907602498276196392"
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
        root: resolve(dir),
        logs: resolve(dir, "logs"),
        data: resolve(baseDir, "data"),
        backups: resolve(baseDir, "backups"),
        sql: {
            auth: resolve(dir, "src", "backend", "auth", "databases", "sql"),
            api: resolve(dir, "src", "backend", "api", "databases", "sql")
        },
        public: resolve(dir, "public"),
        commands: {
            api: resolve(dir, "src", "backend", "discord-api", "commands"),
            integrations: resolve(dir, "src", "integrations", "discord", "commands")
        }
    }
} as const;

export type Config = typeof config;
