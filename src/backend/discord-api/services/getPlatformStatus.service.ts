import { formatNumber } from "kage-library";
import { config } from "../../../../app.config.js";
import getEnv from "../../../_common/helpers/getEnv.js";
import { GetInteractionsResult } from "../../../_common/types/interaction.type.js";
import { discord, discordMessage, snowflake, wc } from "../instances.js";
import { DateTime } from "luxon";

type ServerHealth = {
    url: string
    ok: boolean
    latency: number
}

type HealthType = {
    stable: ServerHealth | Record<string, ServerHealth>
    nightly: ServerHealth | Record<string, ServerHealth>
}

type UgcType = {
    userCount: number
    publishedCharacterCount: number
    interactions: Record<string, GetInteractionsResult> | GetInteractionsResult[]
}

const ENV_ORDER = ["stable", "nightly"] as const;

function normalizeEnvServers(
    envName: "stable" | "nightly",
    rawEnvHealth: unknown
): Array<{ name: string; server: ServerHealth }> {
    const label = envName === "nightly" ? "Nightly" : "Stable";

    if (Array.isArray(rawEnvHealth)) {
        return rawEnvHealth.map((server, idx) => ({
            name: (server as { name?: string })?.name ?? `${label} ${idx + 1}`,
            server: server as ServerHealth,
        }));
    }

    if (rawEnvHealth && typeof rawEnvHealth === "object" && "ok" in rawEnvHealth) {
        return [{ name: label, server: rawEnvHealth as ServerHealth }];
    }

    return Object.entries((rawEnvHealth ?? {}) as Record<string, ServerHealth>).map(
        ([name, server]) => ({
            name: `${label} (${name})`,
            server,
        })
    );
}

export default async function getPlatformStatusService() {
    const headers = { auth: `ApiSecret ${getEnv("API_SECRET")}` };

    const [health, auth, ugc] = await Promise.all([
        wc.callAPI(`${config.useCustomDomain ? "https://" : "http://"}${config.domains.status}/check`, headers) as Promise<HealthType>,
        wc.callAPI(`${config.useCustomDomain ? "https://" : "http://"}${config.domains.auth}/check`, headers) as Promise<{ onlineUsers: number }>,
        wc.callAPI(`${config.useCustomDomain ? "https://" : "http://"}${config.domains.api}/v3/check`, headers) as Promise<UgcType>,
    ]);

    const getNetworkIcon = (latency: number) => {
        if (latency < 100) return "<:op_icon_network_full:1557799767877357608>";
        if (latency < 200) return "<:op_icon_network_strong:1557799788420800642>";
        if (latency < 300) return "<:op_icon_network_fair:1557799808121700454>";
        return "<:op_icon_network_weak:1557799836647030844>";
    };

    const servers = ENV_ORDER.flatMap((envName) =>
        normalizeEnvServers(envName, health?.[envName])
    );

    const interactionEntries = Array.isArray(ugc.interactions)
        ? ugc.interactions.map((item, idx) => [item.name ?? `Stat ${idx + 1}`, item] as const)
        : Object.entries(ugc.interactions ?? {});

    const payload = {
        flags: 32768,
        components: [
            {
                type: 17,
                components: [
                    ...(config.isNightly ? [
                        {
                            type: 10,
                            content: `-# This was sent from a nightly build using backup data.`
                        },
                        {
                            type: 14,
                            spacing: 1
                        }
                    ] : []),
                    {
                        type: 10,
                        content: `## OpenProfile \`${config.metadata.version.full}\``
                    },
                    {
                        type: 10,
                        content: `<:op_icon_users:1557815247988068393> **${auth.onlineUsers}/${config.limits.softConnectedSessions}** Online Users`
                    },
                    {
                        type: 14,
                        spacing: 1
                    },
                    {
                        type: 10,
                        content: servers
                            .map(({ name, server }) =>
                                `${server?.ok
                                    ? getNetworkIcon(server.latency)
                                    : "<:op_icon_network_none:1557799856305610833>"
                                } ${name.charAt(0).toUpperCase()}${name.slice(1)} \`${server?.ok ? `${server.latency}ms` : "OFFLINE"}\``
                            )
                            .join("\n")
                    },
                    {
                        type: 14,
                        spacing: 1
                    },
                    {
                        type: 1,
                        components: [
                            {
                                style: 2,
                                type: 2,
                                label: `${formatNumber(ugc.userCount).string} Registered Users`,
                                flow: { actions: [] },
                                custom_id: snowflake.gen()
                            },
                            {
                                style: 2,
                                type: 2,
                                label: `${formatNumber(ugc.publishedCharacterCount).string} Published Characters`,
                                flow: { actions: [] },
                                custom_id: snowflake.gen()
                            }
                        ]
                    },
                    {
                        type: 1,
                        components: interactionEntries.map(([name, interaction]) => ({
                            style: 2,
                            type: 2,
                            label: `${formatNumber(interaction.count).string} ${name.charAt(0).toUpperCase()}${name.slice(1)}`,
                            flow: { actions: [] },
                            custom_id: snowflake.gen()
                        }))
                    },
                    {
                        type: 14,
                        spacing: 1
                    },
                    {
                        type: 10,
                        content: `-# Last refreshed <t:${Math.floor(DateTime.now().toSeconds())}:R>`
                    }
                ]
            }
        ]
    };

    const channelId = !config.isProduction
        ? config.integrations.discord.channels.statusDev
        : config.integrations.discord.channels.status;

    const channel = await discord.channels.fetch(channelId);

    if (!channel?.isTextBased()) {
        throw new Error(`Channel ${channelId} is not a text-based channel`);
    }

    const messages = await channel.messages.fetch({ limit: 100 });
    const botId = discord?.user?.id;

    const existingStatusMessage = botId
        ? messages.find(message => message.author.id === botId)
        : undefined;

    if (existingStatusMessage) {
        await existingStatusMessage.edit(payload);
        return;
    }

    await discordMessage.send(channelId, payload);
}
