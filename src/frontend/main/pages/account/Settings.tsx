import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";

import Metadata from "../../../_common/components/Metadata.js";
import { CheckboxInput } from "../../../_common/components/CheckboxInput.js";
import { Link, useNavigate, useParams } from "react-router-dom";
import { apiBaseUrl, authBaseUrl, mainBaseUrl } from "../../../_common/scripts/domains.js";
import { toast } from "../../../_common/scripts/toast.js";
import { SessionType } from "../../../../_common/types/session.type.js";
import { formatShortRelative } from "../../../_common/scripts/time.js";
import { UserAgentType } from "../../../../_common/types/userAgent.type.js";
import { GeoIpType } from "../../../../_common/types/geoIp.type.js";
import { ModerationReasonNameType, ModerationType } from "../../../../_common/types/moderation.type.js";
import getModerationReason from "../../../../_common/helpers/getModerationReason.js";
import MarkdownRenderer from "../../../_common/components/markdown/Renderer.js";
import { showCaptcha } from "../../../_common/scripts/captchaService.js";
import { loginWithGoogle, loginWithMicrosoft, loginWithX, loginWithDiscord, loginWithGitHub } from "../../../_common/scripts/oauth2.js";
import { UserAccountType } from "../../../../_common/types/userAccount.type.js";
import { ConnectionType } from "../../../../backend/auth/types/connection.type.js";
import { useModals } from "../../../_common/hooks/ModalContext.hook.js";

const sections = [
    {
        id: "experiments",
        label: "Experiments",
        group: "developer",
        icon: ""
    },
    {
        id: "bots",
        label: "Bots",
        group: "developer",
        icon: ""
    },
    {
        id: "standing",
        label: "Account Standing",
        group: "account",
        icon: ""
    },
    {
        id: "billing",
        label: "Billing",
        group: "account",
        icon: ""
    },
    {
        id: "sessions",
        label: "Sessions",
        group: "account",
        icon: ""
    },
    {
        id: "interests",
        label: "Interests",
        group: "account",
        icon: ""
    },
    {
        id: "privacy",
        label: "Data & Privacy",
        group: "account",
        icon: ""
    },
    {
        id: "connections",
        label: "Connections",
        group: "account",
        icon: ""
    },
    {
        id: "manage",
        label: "Manage Account",
        group: "account",
        icon: ""
    }
];

export default function Settings() {
    const { section } = useParams();
    const navigate = useNavigate();
    
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { t, ready: isTranslationReady } = useTranslation();
    const { deleteModal } = useModals();

    const [activeSection, setActiveSection] = useState(section || sections[0].id);
    const [loading, setLoading] = useState<string | null>(null);

    const [sessions, setSessions] = useState<SessionType[]>([]);
    const [moderationHistory, setModerationHistory] = useState<ModerationType[]>([]);

    const [quickActionsBar, setQuickActionsBar] = useState<boolean>(window.session.user?.flags.includes("QUICK_ACTIONS_BAR") ?? false);
    const [useBrandfetchIcons, setUseBrandfetchIcons] = useState<boolean>(window.session.user?.flags.includes("USE_BRANDFETCH_ICONS") ?? false);

    const [allowPersonalizedFeed, setAllowPersonalizedFeed] = useState<boolean>(false);
    const [allowPersonalizedAds, setAllowPersonalizedAds] = useState<boolean>(false);
    const [allowAdditionalData, setAllowAdditionalData] = useState<boolean>(false);
    const [arePushNotificationsEnabled, setArePushNotificationsEnabled] = useState<boolean>(false);

    const [isDeveloper, setIsDeveloper] = useState<boolean>(window.session.user?.isDeveloper ?? false);
    const [redirectToNightly, setIsRedirectToNightly] = useState<boolean>(window.session.user?.redirectToNightly ?? false);
    const [hideMatureContent, setHideMatureContent] = useState<boolean>(window.session.user?.hideMatureContent ?? false);
    
    const [characterCount, setCharacterCount] = useState<number>(0);
    const [deleteAllData, setDeleteAllData] = useState<boolean>(false);

    const [connections, setConnections] = useState<ConnectionType[]>([]);

    const googleConnection = connections?.find((connection) => connection.connectionName === "GOOGLE");
    const microsoftConnection = connections?.find((connection) => connection.connectionName === "MICROSOFT");
    const xConnection = connections?.find((connection) => connection.connectionName === "X");
    const discordConnection = connections?.find((connection) => connection.connectionName === "DISCORD");
    const githubConnection = connections?.find((connection) => connection.connectionName === "GITHUB");

    const groupedSections = sections.reduce<
        Record<string, typeof sections>
    >((groups, section) => {
        if (!groups[section.group]) {
            groups[section.group] = [];
        }

        groups[section.group].push(section);

        return groups;
    }, {});

    useEffect(() => {
        if (!window.session.userId) {
            navigate("/404", { replace: true });
        }
    }, [navigate]);

    const revokedPermissions = useMemo(() => {
        const permissions = new Map<string, number>();

        moderationHistory.forEach(item => {
            if (item.status !== "ACTIVE") return;

            const expiresAt =
                new Date(item.createdDate).getTime() + item.revokedPermissionsDuration;

            // eslint-disable-next-line @typescript-eslint/ban-ts-comment
            // @ts-ignore
            item.revokedPermissionsArray.forEach(permission => {
                permissions.set(
                    permission,
                    Math.max(permissions.get(permission) ?? 0, expiresAt)
                );
            });
        });

        return permissions;
    }, [moderationHistory]);

    useEffect(() => {
        if (activeSection !== section) {
            navigate(`/account/settings/${activeSection}`, { replace: true });
        }
    }, [activeSection, section, navigate]);

    useEffect(() => {
        const fetchCharacterCount = async () => {
            try {
                const response = await fetch(
                    `${apiBaseUrl}/v3/characters/count/${window.session.userId}`,
                    { credentials: "include" }
                );

                const data: { count: number } = await response.json();

                if (!response.ok) {
                    toast.show("Failed to get character count", {
                        // eslint-disable-next-line @typescript-eslint/ban-ts-comment
                        // @ts-ignore
                        subtext: `${data.id || ""}${data.id ? ": " : ""}${data?.message}`,
                        type: "error"
                    });

                    return;
                }

                setCharacterCount(data.count)
            } catch (error) {
                toast.show("Failed to get character count", {
                    subtext: String(error),
                    type: "error"
                });
            }
        };

        fetchCharacterCount();
    }, []);

    useEffect(() => {
        const fetchAccountData = async () => {
            try {
                const response = await fetch(
                    `${authBaseUrl}/settings/${window.session.userId}`,
                    { credentials: "include" }
                );

                const data: UserAccountType = await response.json();

                if (!response.ok) {
                    toast.show("Failed to get account data", {
                        // eslint-disable-next-line @typescript-eslint/ban-ts-comment
                        // @ts-ignore
                        subtext: `${data.id || ""}${data.id ? ": " : ""}${data?.message}`,
                        type: "error"
                    });

                    return;
                }

                setArePushNotificationsEnabled(data?.arePushNotificationsEnabled as boolean);
                setAllowAdditionalData(data?.allowAdditionalData as boolean);
                setAllowPersonalizedAds(data?.allowPersonalizedAds as boolean);
                setAllowPersonalizedFeed(data?.allowPersonalizedFeed as boolean);
                // eslint-disable-next-line @typescript-eslint/ban-ts-comment
                // @ts-ignore
                setConnections(data?.connections);
            } catch (error) {
                toast.show("Failed to get account data", {
                    subtext: String(error),
                    type: "error"
                });
            }
        };

        fetchAccountData();
    }, []);

    useEffect(() => {
        const fetchSessions = async () => {
            try {
                const response = await fetch(
                    `${authBaseUrl}/session/all`,
                    { credentials: "include" }
                );

                const data: SessionType[] = await response.json();

                if (!response.ok) {
                    toast.show("Failed to get sessions", {
                        // eslint-disable-next-line @typescript-eslint/ban-ts-comment
                        // @ts-ignore
                        subtext: `${data.id || ""}${data.id ? ": " : ""}${data?.message}`,
                        type: "error"
                    });

                    return;
                }

                data.sort(
                    (a, b) =>
                        new Date(b.lastConnectedDate).getTime() -
                        new Date(a.lastConnectedDate).getTime()
                );

               data.sort(
                    (a, b) =>
                        Number(b.sessionId === window.session.sessionId) -
                        Number(a.sessionId === window.session.sessionId)
                );

                setSessions(data);
            } catch (error) {
                toast.show("Failed to get sessions", {
                    subtext: String(error),
                    type: "error"
                });
            }
        };

        fetchSessions();
    }, []);

    useEffect(() => {
        const fetchModerationHistory = async () => {
            try {
                const response = await fetch(
                    `${apiBaseUrl}/v3/moderate/history/${window.session.userId}`,
                    { credentials: "include" }
                );

                const data: ModerationType[] = await response.json();

                if (!response.ok) {
                    toast.show("Failed to get moderation history", {
                        // eslint-disable-next-line @typescript-eslint/ban-ts-comment
                        // @ts-ignore
                        subtext: `${data.id || ""}${data.id ? ": " : ""}${data?.message}`,
                        type: "error"
                    });

                    return;
                }

                data.sort(
                    (a, b) =>
                        (new Date(b.createdDate).getTime() + b.duration) -
                        (new Date(a.createdDate).getTime() + a.duration)
                );

                data.sort(
                    (a, b) =>
                        Number(b.status === "ACTIVE") -
                        Number(b.status === "ACTIVE")
                );

                setModerationHistory(data);
            } catch (error) {
                toast.show("Failed to get moderation history", {
                    subtext: String(error),
                    type: "error"
                });
            }
        };

        fetchModerationHistory();
    }, []);


    if (!isTranslationReady) return null;

    return (
        <>
            <Metadata
                title="Settings"
                allowIndex={false}
            />

            <div className="min-h-[calc(100vh-152px)] w-full max-w-6xl mx-auto px-4 my-16 border-x border-base-300">

                <div className="mb-8">
                    <h1 className="text-4xl font-bold">
                        Settings
                    </h1>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <aside className="md:col-span-1 border-r border-base-300 pr-4">
                        <div className="flex flex-col gap-6">
                            {Object.entries(groupedSections).map(
                                ([group, groupSections]) => (
                                    <div
                                        key={group}
                                        className="flex flex-col"
                                    >
                                        <span className="text-xs font-bold uppercase text-sub mb-2">
                                            {group}
                                        </span>

                                        {groupSections
                                            .filter(section => isDeveloper || section.id !== "bots")
                                            .map((section, index, sections) => (
                                                <button
                                                    key={section.id}
                                                    onClick={() => setActiveSection(section.id)}
                                                    className={`btn justify-start gap-4 h-12 border border-base-300 ${
                                                        index === 0 ? "rounded-t-lg" : "rounded-t-none"
                                                    } ${
                                                        index === sections.length - 1
                                                            ? "rounded-b-lg"
                                                            : "rounded-b-none"
                                                    } ${
                                                        index !== 0 ? "border-t-0" : ""
                                                    } ${
                                                        activeSection === section.id
                                                            ? "bg-base-300"
                                                            : "bg-base-200"
                                                    }`}
                                                >
                                                    <span className="font-nerdfont leading-none text-lg">
                                                        {section.icon}
                                                    </span>
                                                    {section.label}
                                                </button>
                                            ))}
                                    </div>
                                )
                            )}
                        </div>
                    </aside>

                    <main className="md:col-span-3 min-w-0">
                        {activeSection === "experiments" && (
                            <div className="flex flex-col gap-2">
                                <div>
                                    <h2 className="text-2xl font-bold">
                                        Experiments
                                    </h2>
                                    <p className="text-sm text-base-content/60 mt-1">
                                       Test new features early before they are released or canceled
                                    </p>
                                </div>

                                <div className="flex flex-col gap-2 mt-6">
                                    <span className="text-sub text-sm">
                                        Pins common options to the top of the context menu.
                                    </span>
                                    
                                    <CheckboxInput
                                        label="QUICK_ACTIONS_BAR"
                                        checked={quickActionsBar}
                                        onChange={async (checked) => {
                                            setQuickActionsBar(checked as unknown as boolean);

                                            // eslint-disable-next-line @typescript-eslint/no-explicit-any
                                            const response: any = await fetch(
                                                `${apiBaseUrl}/v3/settings/experiments/quickactionsbar`, 
                                                { 
                                                    credentials: "include", 
                                                    method: "POST", 
                                                    headers: {"Content-Type": "application/json"}, 
                                                    body: JSON.stringify({ checked })
                                                }
                                            );

                                            if (response.ok) {
                                                window.location.reload();

                                                toast.show(
                                                    checked ? `Enabled QUICK_ACTIONS_BAR` : `Disabled QUICK_ACTIONS_BAR`,
                                                    { 
                                                        type: checked ? "success" : "info",
                                                        icon: ""
                                                    }
                                                );
                                            } else {
                                                setQuickActionsBar(!checked as unknown as boolean)

                                                toast.show(
                                                    checked ? `Failed to disable QUICK_ACTIONS_BAR` : `Failed to enable QUICK_ACTIONS_BAR`,
                                                    {
                                                        subtext: `${response.id || ""}${response.id ? ": " : ""}${response.message}`,
                                                        type: "error",
                                                    }
                                                );
                                            }
                                        }}
                                    />
                                </div>

                                <hr />

                                <div className="flex flex-col gap-2">
                                    <span className="text-sub text-sm">
                                        Replaces low resolution URL icons from OpenProfile's API with high-definition ones from Brandfetch's API
                                    </span>
                                    
                                    <CheckboxInput
                                        label="USE_BRANDFETCH_ICONS"
                                        checked={useBrandfetchIcons}
                                        onChange={async (checked) => {
                                            setUseBrandfetchIcons(checked as unknown as boolean);

                                            // eslint-disable-next-line @typescript-eslint/no-explicit-any
                                            const response: any = await fetch(
                                                `${apiBaseUrl}/v3/settings/experiments/usebrandfetchicons`, 
                                                { 
                                                    credentials: "include", 
                                                    method: "POST", 
                                                    headers: {"Content-Type": "application/json"}, 
                                                    body: JSON.stringify({ checked })
                                                }
                                            );

                                            if (response.ok) {
                                                window.location.reload();

                                                toast.show(
                                                    checked ? `Enabled USE_BRANDFETCH_ICONS` : `Disabled USE_BRANDFETCH_ICONS`,
                                                    { 
                                                        type: checked ? "success" : "info",
                                                        icon: ""
                                                    }
                                                );
                                            } else {
                                                setUseBrandfetchIcons(!checked as unknown as boolean)

                                                toast.show(
                                                    checked ? `Failed to disable USE_BRANDFETCH_ICONS` : `Failed to enable USE_BRANDFETCH_ICONS`,
                                                    {
                                                        subtext: `${response.id || ""}${response.id ? ": " : ""}${response.message}`,
                                                        type: "error",
                                                    }
                                                );
                                            }
                                        }}
                                    />
                                </div>
                            </div>
                        )}

                        {activeSection === "bots" && isDeveloper && (
                            <div className="flex flex-col gap-4">
                                <div>
                                    <h2 className="text-2xl font-bold">
                                        Coming Soon
                                    </h2>
                                    <p className="text-sm text-base-content/60 mt-1">
                                       Check back later.
                                    </p>
                                </div>
                            </div>
                        )}

                        {activeSection === "billing" && (
                            <div className="flex flex-col gap-4">
                                <div>
                                    <h2 className="text-2xl font-bold">
                                        Coming Soon
                                    </h2>
                                    <p className="text-sm text-base-content/60 mt-1">
                                       Check back later.
                                    </p>
                                </div>

                                <div>
                                    In the meantime, manage your premium subscription <Link className="link" to="/premium">here</Link>.
                                </div>
                            </div>
                        )}

                        {activeSection === "sessions" && (
                            <div className="flex flex-col gap-4">
                                <div>
                                    <h2 className="text-2xl font-bold">
                                        Sessions
                                    </h2>
                                    <p className="text-sm text-base-content/60 mt-1">
                                       View and manage sessions that are logged-in to this account.
                                    </p>
                                </div>

                                <div>
                                    {sessions.map((session, index) => {
                                        const isFirst = index === 0;
                                        const isLast = index === sessions.length - 1;
                                        const isCurrent = session.sessionId === window.session.sessionId

                                        const userAgent: UserAgentType = JSON.parse(session.userAgent as unknown as string)
                                        const geoIp: GeoIpType = JSON.parse(session.geoIpLatestFetch as unknown as string)

                                        return (
                                            <div
                                                key={session.sessionId}
                                                className={`
                                                    w-full border-x border-b border-base-300 p-3 transition-colors flex items-center gap-3
                                                    ${isFirst ? "border-t rounded-t" : ""}
                                                    ${isLast ? "rounded-b" : ""}
                                                    ${index % 2 === 0 ? "bg-base-200" : "bg-[#151515]"}
                                                `}
                                            >
                                                <button
                                                    type="button"
                                                    className="opacity-100 flex items-center justify-center p-1"
                                                >
                                                    <span className="font-nerdfont text-xl leading-none text-center w-6">
                                                        {userAgent.device.type === "desktop" ? "" : ""}
                                                    </span>
                                                </button>

                                                <div className="flex-1 flex flex-col gap-1.5 w-full">
                                                    <div className="font-semibold text-sm">
                                                        {userAgent.client.name} on {userAgent.os.name} {isCurrent && (
                                                            <span className="text-success uppercase text-xs ml-2">Current Session</span>                                                                
                                                        )}
                                                    </div>
                                                    <div className="text-sub text-xs inline-flex items-center">
                                                        {session.isConnected ? (
                                                                <span className="relative flex size-2 mr-2">
                                                                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-75"></span>
                                                                    <span className="relative inline-flex size-2 rounded-full bg-success"></span>
                                                                </span>
                                                            ) : (<></>)
                                                        }

                                                        {session.isConnected 
                                                            ? "Active now " : `Last active ${formatShortRelative(session.lastConnectedDate)} `}from{" "}
                                                        {geoIp?.city}
                                                        {geoIp?.city ? ", " : ""}
                                                        {geoIp?.state}
                                                        {geoIp?.state ? ", " : ""}
                                                        {geoIp?.country}
                                                    </div>
                                                </div>

                                                {!isCurrent && (
                                                    <button
                                                        type="button"
                                                        className="text-error w-8 cursor-pointer"
                                                        onClick={async () => {
                                                            // eslint-disable-next-line @typescript-eslint/no-explicit-any
                                                            const response: any = await fetch(
                                                                `${authBaseUrl}/session/terminate/${session.sessionId}`, 
                                                                { credentials: "include" }
                                                            );

                                                            if (response.ok) {
                                                                setSessions((prev) =>
                                                                    prev.filter((s) => s.sessionId !== session.sessionId)
                                                                );
                                                                
                                                                toast.show(
                                                                    "Terminated session",
                                                                    { type: "success" }
                                                                );
                                                            } else {
                                                                toast.show(
                                                                    "Failed to terminate session",
                                                                    {
                                                                        subtext: `${response.id || ""}${response.id ? ": " : ""}${response.message}`,
                                                                        type: "error",
                                                                    }
                                                                );
                                                            }
                                                        }}
                                                    >
                                                        <span className="font-nerdfont text-lg leading-none">
                                                            
                                                        </span>
                                                    </button>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        )}

                        {activeSection === "standing" && (
                            <div className="flex flex-col gap-6">
                                <div>
                                    <h2 className="text-2xl font-bold">Account Standing</h2>
                                    <p className="text-sm text-base-content/60 mt-1">
                                        Check your account status and review any issues affecting your account.
                                    </p>
                                </div>

                                <div className={`
                                    flex gap-4 mt-2 text-sm  border p-4 rounded-xl items-center
                                    ${revokedPermissions.size === 0 ? "bg-success/20 border-success" : "bg-warning/20 border-warning"}
                                `}>
                                    <div className={`
                                        flex items-center justify-center size-12 rounded-full p-2
                                        ${revokedPermissions.size === 0 ? "bg-success/20" : "bg-warning/20"}
                                    `}>
                                        <span className={`
                                            font-nerdfont text-3xl
                                            ${revokedPermissions.size === 0 ? "text-success" : "text-warning"}
                                        `}>
                                            {revokedPermissions.size === 0 ? "" : ""}
                                        </span>
                                    </div>

                                    <div className="flex-1">
                                        <div className={`
                                            text-2xl font-bold
                                            ${revokedPermissions.size === 0 ? "text-success" : "text-warning"}
                                        `}>
                                            {revokedPermissions.size === 0 ? "All Good" : "Limited"}
                                        </div>

                                        {revokedPermissions.size > 0 && (
                                            <MarkdownRenderer
                                                className="text-sm text-warning my-4"
                                                content={`You lost some permissions.\n${Array.from(revokedPermissions.entries())
                                                    .map(([permission, expiresAt]) =>
                                                        `- \`${permission}\` Returns ${formatShortRelative(new Date(expiresAt))}`
                                                    )
                                                    .join("\n")}`}
                                            />
                                        )}
                                    </div>
                                </div>

                                <div className="flex flex-col gap-3">
                                    <div className="flex gap-3 mb-2 text-sub items-center">
                                        <span className="font-nerdfont text-lg"></span>
                                        <p className="text-xs">
                                            Account standing reflects your compliance with our <Link to={`/terms`} className="link">Terms of Service</Link>. 
                                            Any restrictions or moderation actions will appear here.
                                            These actions are currently unable to be appealed as our moderation tools are still under construction.
                                        </p>
                                    </div>

                                    <div className="overflow-y-scroll rounded-xl border border-base-300 flex flex-col items-center justify-center">
                                        {moderationHistory.map((moderation, index) => {
                                            const isLast = index === moderationHistory.length - 1;

                                            const expiresAt = new Date(
                                                new Date(moderation.createdDate).getTime() + moderation.duration
                                            );

                                            return (
                                                <div
                                                    key={moderation.id}
                                                    className={`
                                                        w-full border-base-300 p-3
                                                        transition-colors flex items-center gap-3
                                                        ${isLast ? "" : "border-b"}
                                                        ${index % 2 === 0 ? "bg-base-200" : "bg-[#151515]"}
                                                    `}
                                                >
                                                    <span className={`
                                                        font-nerdfont text-xl leading-none text-center w-6 shrink-0
                                                        ${moderation.status === "ACTIVE" ? "text-warning" : "text-success"}
                                                    `}>
                                                        {moderation.status === "ACTIVE" ? "" : ""}
                                                    </span>

                                                    <div className="flex-1 min-w-0 flex flex-col justify-center gap-1.5">
                                                        <div className="font-semibold text-sm wrap-break-word">
                                                            {getModerationReason(
                                                                moderation.type as ModerationReasonNameType
                                                            ).name}
                                                        </div>

                                                        <div className="text-sub text-xs wrap-break-word">
                                                            {getModerationReason(
                                                                moderation.type as ModerationReasonNameType
                                                            ).description}
                                                        </div>

                                                        <div className={`
                                                            text-xs wrap-break-word
                                                            ${moderation.status === "ACTIVE" ? "text-warning" : "text-success"}
                                                        `}>
                                                            {moderation.status === "ACTIVE"
                                                                ? `Active until ${formatShortRelative(expiresAt)}`
                                                                : `Expired ${formatShortRelative(expiresAt)}`}
                                                        </div>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            </div>
                        )}

                        {activeSection === "interests" && (
                            <div className="flex flex-col gap-4">
                                <div>
                                    <h2 className="text-2xl font-bold">
                                        Coming Soon
                                    </h2>
                                    <p className="text-sm text-base-content/60 mt-1">
                                        Check back later.
                                    </p>
                                </div>
                            </div>
                        )}

                        {activeSection === "privacy" && (
                            <div className="flex flex-col gap-2">
                                <div>
                                    <h2 className="text-2xl font-bold">
                                        Data & Privacy
                                    </h2>
                                    <p className="text-sm text-sub mt-1">
                                        Choose how your data is collected and used.
                                        Google AdSense is active. Google may independently collect, personalize, and use data in accordance with its own privacy policies. We do not control Google's data practices, and we do not send your data to Google services.
                                        Read our privacy policy <Link className="link" to="/privacy">here</Link>.
                                    </p>
                                </div>

                                <hr />

                                <div className="flex flex-col gap-2">
                                    <span className="text-sub text-sm">
                                        Your interests are inferred from the content you interact with on OpenProfile. You can review and edit them at any time in the interests section of account settings.
                                    </span>
                                    <CheckboxInput
                                        label="Allow OpenProfile to personalize my feed based on my interests and activity."
                                        checked={allowPersonalizedFeed}
                                        onChange={async (checked) => {
                                            setAllowPersonalizedFeed(checked as unknown as boolean);

                                            // eslint-disable-next-line @typescript-eslint/no-explicit-any
                                            const response: any = await fetch(
                                                `${authBaseUrl}/settings/data/feed`, 
                                                { 
                                                    credentials: "include", 
                                                    method: "POST", 
                                                    headers: {"Content-Type": "application/json"}, 
                                                    body: JSON.stringify({ checked })
                                                }
                                            );

                                            if (response.ok) {
                                                toast.show(
                                                    checked ? `You will now get personalized feed` : `You will no longer get personalized feed`,
                                                    { 
                                                        type: checked ? "success" : "info"
                                                    }
                                                );
                                            } else {
                                                setAllowPersonalizedFeed(!checked as unknown as boolean)

                                                toast.show(
                                                    checked ? `Failed to disable personalized feed` : `Failed to enable personalized feed`,
                                                    {
                                                        subtext: `${response.id || ""}${response.id ? ": " : ""}${response.message}`,
                                                        type: "error",
                                                    }
                                                );
                                            }
                                        }}
                                    />
                                </div>

                                <div className="flex flex-col gap-2">
                                    <CheckboxInput
                                        label="Allow OpenProfile to personalize the ads and promotions I see based on my interests and activity."
                                        checked={allowPersonalizedAds}
                                        onChange={async (checked) => {
                                            setAllowPersonalizedAds(checked as unknown as boolean);

                                            // eslint-disable-next-line @typescript-eslint/no-explicit-any
                                            const response: any = await fetch(
                                                `${authBaseUrl}/settings/data/ads`, 
                                                { 
                                                    credentials: "include", 
                                                    method: "POST", 
                                                    headers: {"Content-Type": "application/json"}, 
                                                    body: JSON.stringify({ checked })
                                                }
                                            );

                                            if (response.ok) {
                                                toast.show(
                                                    checked ? `You will now get personalized ads` : `You will no longer get personalized ads`,
                                                    { 
                                                        type: checked ? "success" : "info"
                                                    }
                                                );
                                            } else {
                                                setAllowPersonalizedAds(!checked as unknown as boolean)

                                                toast.show(
                                                    checked ? `Failed to disable personalized ads` : `Failed to enable personalized ads`,
                                                    {
                                                        subtext: `${response.id || ""}${response.id ? ": " : ""}${response.message}`,
                                                        type: "error",
                                                    }
                                                );
                                            }
                                        }}
                                    />
                                </div>

                                <hr />

                                <div className="flex flex-col gap-2">
                                    <span className="text-sub text-sm">
                                        Optional Opt-in
                                    </span>
                                    <CheckboxInput
                                        label="Allow OpenProfile to collect and analyze anonymous usage data, such as navigation patterns and time spent interacting with pages. This helps us understand how people use our services, identify areas for improvement, and create a better user experience."
                                        checked={allowAdditionalData}
                                        onChange={async (checked) => {
                                            setAllowAdditionalData(checked as unknown as boolean);

                                            // eslint-disable-next-line @typescript-eslint/no-explicit-any
                                            const response: any = await fetch(
                                                `${authBaseUrl}/settings/data/additional`, 
                                                { 
                                                    credentials: "include", 
                                                    method: "POST", 
                                                    headers: {"Content-Type": "application/json"}, 
                                                    body: JSON.stringify({ checked })
                                                }
                                            );

                                            if (response.ok) {
                                                toast.show(
                                                    checked ? `Thank you for allowing us to collect additional data` : `We will no longer collect additional data`,
                                                    { 
                                                        type: checked ? "success" : "info"
                                                    }
                                                );
                                            } else {
                                                setAllowAdditionalData(!checked as unknown as boolean)

                                                toast.show(
                                                    checked ? `Failed to disable additional data collection` : `Failed to enable additional data collection`,
                                                    {
                                                        subtext: `${response.id || ""}${response.id ? ": " : ""}${response.message}`,
                                                        type: "error",
                                                    }
                                                );
                                            }
                                        }}
                                    />
                                </div>

                                <hr />

                                <span className="text-sub text-sm">
                                    You can request your data every 30 days. (coming soon)
                                </span>

                                <button 
                                    className="btn btn-accent"
                                    disabled={true}
                                >
                                    Request Your Data
                                </button>
                            </div>
                        )}

                        {activeSection === "connections" && (
                            <div className="flex flex-col gap-2">
                                <div>
                                    <h2 className="text-2xl font-bold">
                                        Connections
                                    </h2>
                                    <p className="text-sm text-sub mt-1">
                                        Manage your third party connections. You need at least one active connection to access your OpenProfile account. OpenProfile does not share your data with these services, however, we collect your identification information from them to provide you access to our service.
                                    </p>
                                </div>

                                <div className="pt-2 flex gap-2 flex-col h-60 relative">
                                    {/* Google */}
                                    <button 
                                        className="btn flex-1 bg-white text-black border-white tooltip tooltip-top" 
                                        onClick={async () => {
                                            try {
                                                if (connections.length <= 1 && Boolean(googleConnection)) {
                                                    return toast.show("You need to have at least one active connection to access your account", { type: "error" });
                                                }

                                                setLoading("google");
                                                const { token } = await showCaptcha();

                                                const response = await loginWithGoogle(token, true, Boolean(googleConnection));
                                                if (!response?.ok) throw new Error();
                                            } catch {
                                                setLoading(null);
                                                toast.show("CAPTCHA failed! Please try again.", { icon: "󰚩", type: "error" });
                                            }
                                        }}
                                    >
                                        <div className="absolute left-2">
                                            <svg height="30" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><g><path d="m0 0H512V512H0" fill="#fff"></path><path fill="#34a853" d="M153 292c30 82 118 95 171 60h62v48A192 192 0 0190 341"></path><path fill="#4285f4" d="m386 400a140 175 0 0053-179H260v74h102q-7 37-38 57"></path><path fill="#fbbc02" d="m90 341a208 200 0 010-171l63 49q-12 37 0 73"></path><path fill="#ea4335" d="m153 219c22-69 116-109 179-50l55-54c-78-75-230-72-297 55"></path></g></svg>
                                        </div>

                                        {googleConnection ? (
                                            <>
                                                <span>Disconnect Google ({googleConnection.connectionEmail ?? googleConnection.connectionText ?? googleConnection.connectionId})</span>
                                                
                                                <div className={`absolute right-3 text-2xl font-nerdfont ${loading === "google" ? "loading" : ""}`}>
                                                    
                                                </div>
                                            </>
                                        ) : (
                                            <span>Connect Google</span>
                                        )}
                                    </button>

                                    {/* Microsoft */}
                                    <button 
                                        className="btn flex-1 bg-white text-black border-white tooltip tooltip-top" 
                                        onClick={async () => {
                                            try {
                                                if (connections.length <= 1 && Boolean(microsoftConnection)) {
                                                    return toast.show("You need to have at least one active connection to access your account", { type: "error" });
                                                }

                                                setLoading("microsoft");
                                                const { token } = await showCaptcha();

                                                const response = await loginWithMicrosoft(token, true, Boolean(microsoftConnection));
                                                if (!response?.ok) throw new Error();
                                            } catch {
                                                setLoading(null);
                                                toast.show("CAPTCHA failed! Please try again.", { icon: "󰚩", type: "error" });
                                            }
                                        }}
                                    >
                                        <div className="absolute left-2">
                                            <svg height="30" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><path d="M96 96H247V247H96" fill="#f24f23"></path><path d="M265 96V247H416V96" fill="#7eba03"></path><path d="M96 265H247V416H96" fill="#3ca4ef"></path><path d="M265 265H416V416H265" fill="#f9ba00"></path></svg>
                                        </div>

                                        {microsoftConnection ? (
                                            <>
                                                <span>Disconnect Microsoft ({microsoftConnection.connectionEmail ?? microsoftConnection.connectionText ?? microsoftConnection.connectionId})</span>
                                                
                                                <div className={`absolute right-3 text-2xl font-nerdfont ${loading === "microsoft" ? "loading" : ""}`}>
                                                    
                                                </div>
                                            </>
                                        ) : (
                                            <span>Connect Microsoft</span>
                                        )}
                                    </button>

                                    {/* Apple */}
                                    <button 
                                        className="btn btn-disabled hidden flex-1 bg-white text-black border-white tooltip tooltip-top" 
                                        onClick={() => {
                                            setLoading("apple");
                                        }}
                                    >
                                        <div className="absolute left-3 text-2xl font-nerdfont">
                                            
                                        </div>

                                        Connect Apple
                                    </button>

                                    {/* X */}
                                    <button 
                                        className="btn flex-1 bg-base-100 text-white border-[var(--color-base-300)] tooltip tooltip-top" 
                                        onClick={async () => {
                                            try {
                                                if (connections.length <= 1 && Boolean(xConnection)) {
                                                    return toast.show("You need to have at least one active connection to access your account", { type: "error" });
                                                }

                                                setLoading("x");
                                                const { token } = await showCaptcha();

                                                const response = await loginWithX(token, true, Boolean(xConnection));
                                                if (!response?.ok) throw new Error();
                                            } catch {
                                                setLoading(null);
                                                toast.show("CAPTCHA failed! Please try again.", { icon: "󰚩", type: "error" });
                                            }
                                        }}
                                    >
                                        <div className="absolute left-3 text-2xl font-nerdfont">
                                            
                                        </div>

                                        {xConnection ? (
                                            <>
                                                <span>Disconnect X ({xConnection.connectionEmail ?? xConnection.connectionText ?? xConnection.connectionId})</span>
                                                
                                                <div className={`absolute right-3 text-2xl font-nerdfont ${loading === "x" ? "loading" : ""}`}>
                                                    
                                                </div>
                                            </>
                                        ) : (
                                            <span>Connect X</span>
                                        )}
                                    </button>

                                    {/* Facebook */}
                                    <button
                                        className="btn btn-disabled hidden flex-1 bg-[#1A77F2] text-white border-[#1A77F2] tooltip tooltip-top"
                                        onClick={() => {
                                            setLoading("facebook");
                                        }}
                                    >
                                        <div className="absolute left-3 text-2xl font-nerdfont">
                                            
                                        </div>

                                        Connect Facebook
                                    </button>

                                    {/* Reddit */}
                                    <button
                                        className="btn btn-disabled hidden flex-1 bg-[#FF4500] text-white border-[#FF4500] tooltip tooltip-top"
                                        onClick={() => {
                                            setLoading("reddit");
                                        }}
                                    >
                                        <div className="absolute left-3 text-2xl font-nerdfont">
                                            
                                        </div>

                                        Connect Reddit
                                    </button>

                                    {/* Discord */}
                                    <button
                                        className="btn flex-1 bg-[#5865F2] text-white border-[#5865F2] tooltip tooltip-top"
                                        onClick={async () => {
                                            try {
                                                if (connections.length <= 1 && Boolean(discordConnection)) {
                                                    return toast.show("You need to have at least one active connection to access your account", { type: "error" });
                                                }

                                                setLoading("discord");
                                                const { token } = await showCaptcha();

                                                const response = await loginWithDiscord(token, true, Boolean(discordConnection));
                                                if (!response?.ok) throw new Error();
                                            } catch {
                                                setLoading(null);
                                                toast.show("CAPTCHA failed! Please try again.", { icon: "󰚩", type: "error" });
                                            }
                                        }}
                                    >
                                        <div className="absolute left-3 text-2xl font-nerdfont">
                                            
                                        </div>

                                        {discordConnection ? (
                                            <>
                                                <span>Disconnect Discord ({discordConnection.connectionEmail ?? discordConnection.connectionText ?? discordConnection.connectionId})</span>
                                                
                                                <div className={`absolute right-3 text-2xl font-nerdfont ${loading === "discord" ? "loading" : ""}`}>
                                                    
                                                </div>
                                            </>
                                        ) : (
                                            <span>Connect Discord</span>
                                        )}
                                    </button>
                                    
                                    {/* Bluesky */}
                                    <button 
                                        className="btn btn-disabled hidden flex-1 bg-[#1185FE] text-white border-[#1185FE] tooltip tooltip-top" 
                                        onClick={() => {
                                            setLoading("bluesky");
                                        }}
                                    >
                                        <div className="absolute left-2">
                                            <svg height="24" fill="#ffffff" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path d="M5.202 2.857C7.954 4.922 10.913 9.11 12 11.358c1.087-2.247 4.046-6.436 6.798-8.501C20.783 1.366 24 .213 24 3.883c0 .732-.42 6.156-.667 7.037-.856 3.061-3.978 3.842-6.755 3.37 4.854.826 6.089 3.562 3.422 6.299-5.065 5.196-7.28-1.304-7.847-2.97-.104-.305-.152-.448-.153-.327 0-.121-.05.022-.153.327-.568 1.666-2.782 8.166-7.847 2.97-2.667-2.737-1.432-5.473 3.422-6.3-2.777.473-5.899-.308-6.755-3.369C.42 10.04 0 4.615 0 3.883c0-3.67 3.217-2.517 5.202-1.026"/></svg>
                                        </div>

                                        Connect BlueSky
                                    </button>

                                    {/* GitHub */}
                                    <button 
                                        className="btn flex-1 bg-[#6e5494] text-white border-[#6e5494] tooltip tooltip-top" 
                                        onClick={async () => {
                                            try {
                                                if (connections.length <= 1 && Boolean(githubConnection)) {
                                                    return toast.show("You need to have at least one active connection to access your account", { type: "error" });
                                                }

                                                setLoading("github");
                                                const { token } = await showCaptcha();

                                                const response = await loginWithGitHub(token, true, Boolean(githubConnection));
                                                if (!response?.ok) throw new Error();
                                            } catch {
                                                setLoading(null);
                                                toast.show("CAPTCHA failed! Please try again.", { icon: "󰚩", type: "error" });
                                            }
                                        }}
                                    >
                                        <div className="absolute left-3 text-2xl font-nerdfont">
                                            󰊤
                                        </div>

                                        {githubConnection ? (
                                            <>
                                                <span>Disconnect GitHub ({githubConnection.connectionEmail ?? githubConnection.connectionText ?? githubConnection.connectionId})</span>
                                                
                                                <div className={`absolute right-3 text-2xl font-nerdfont ${loading === "github" ? "loading" : ""}`}>
                                                    
                                                </div>
                                            </>
                                        ) : (
                                            <span>Connect GitHub</span>
                                        )}
                                    </button>
                                </div>
                            </div>
                        )}

                        {activeSection === "manage" && (
                            <div className="flex flex-col gap-2">
                                <div>
                                    <h2 className="text-2xl font-bold">
                                        Manage Account
                                    </h2>
                                    <p className="text-sm text-sub mt-1">
                                        Manage your account.
                                    </p>
                                </div>

                                <div className="flex flex-col gap-2 mt-4">
                                    <CheckboxInput
                                        label="Push Notifications"
                                        checked={arePushNotificationsEnabled}
                                        onChange={async (checked) => {
                                            setArePushNotificationsEnabled(checked as unknown as boolean);

                                            // eslint-disable-next-line @typescript-eslint/no-explicit-any
                                            const response: any = await fetch(
                                                `${authBaseUrl}/settings/toggle/push`, 
                                                { 
                                                    credentials: "include", 
                                                    method: "POST", 
                                                    headers: {"Content-Type": "application/json"}, 
                                                    body: JSON.stringify({ checked })
                                                }
                                            );

                                            if (response.ok) {
                                                toast.show(
                                                    checked ? `You will now recieve push notifications` : `You will no longer recieve push notifications`,
                                                    { 
                                                        type: checked ? "success" : "info",
                                                        icon: checked ? "󰂚" : "󰂛"
                                                    }
                                                );
                                            } else {
                                                setArePushNotificationsEnabled(!checked as unknown as boolean)

                                                toast.show(
                                                    checked ? `Failed to disable push notifications` : `Failed to enable push notifications`,
                                                    {
                                                        subtext: `${response.id || ""}${response.id ? ": " : ""}${response.message}`,
                                                        type: "error",
                                                    }
                                                );
                                            }
                                        }}
                                    />
                                </div>

                                <div className="flex flex-col gap-2">
                                    <CheckboxInput
                                        label="Developer Mode (access bots and identifiers)"
                                        checked={isDeveloper}
                                        onChange={async (checked) => {
                                            setIsDeveloper(checked as unknown as boolean);

                                            // eslint-disable-next-line @typescript-eslint/no-explicit-any
                                            const response: any = await fetch(
                                                `${apiBaseUrl}/v3/settings/dev`, 
                                                { 
                                                    credentials: "include", 
                                                    method: "POST", 
                                                    headers: {"Content-Type": "application/json"}, 
                                                    body: JSON.stringify({ checked })
                                                }
                                            );

                                            if (response.ok) {
                                                window.location.reload();

                                                toast.show(
                                                    checked ? `You are now a developer` : `You are no longer a developer`,
                                                    { 
                                                        type: checked ? "success" : "info",
                                                        icon: ""
                                                    }
                                                );
                                            } else {
                                                setIsDeveloper(!checked as unknown as boolean)

                                                toast.show(
                                                    checked ? `Failed to disable developer` : `Failed to enable developer`,
                                                    {
                                                        subtext: `${response.id || ""}${response.id ? ": " : ""}${response.message}`,
                                                        type: "error",
                                                    }
                                                );
                                            }
                                        }}
                                    />
                                </div>

                                <div className="flex flex-col gap-2">
                                    <CheckboxInput
                                        label="Redirect all urls to Nightly"
                                        checked={redirectToNightly}
                                        onChange={async (checked) => {
                                            setIsRedirectToNightly(checked as unknown as boolean);

                                            // eslint-disable-next-line @typescript-eslint/no-explicit-any
                                            const response: any = await fetch(
                                                `${apiBaseUrl}/v3/settings/nightly`, 
                                                { 
                                                    credentials: "include", 
                                                    method: "POST", 
                                                    headers: {"Content-Type": "application/json"}, 
                                                    body: JSON.stringify({ checked })
                                                }
                                            );

                                            if (response.ok) {
                                                window.location.reload();

                                                toast.show(
                                                    checked ? `You will now be automatically redirected to Nightly` : `You will now be automatically redirected to Stable`,
                                                    { 
                                                        type: checked ? "success" : "info",
                                                        icon: ""
                                                    }
                                                );
                                            } else {
                                                setIsRedirectToNightly(!checked as unknown as boolean)

                                                toast.show(
                                                    checked ? `Failed to disable nightly redirect` : `Failed to enable nightly redirect`,
                                                    {
                                                        subtext: `${response.id || ""}${response.id ? ": " : ""}${response.message}`,
                                                        type: "error",
                                                    }
                                                );
                                            }
                                        }}
                                    />
                                </div>

                                <div className="flex flex-col gap-2">
                                    <CheckboxInput
                                        label="Hide mature content"
                                        checked={hideMatureContent}
                                        onChange={async (checked) => {
                                            setHideMatureContent(checked as unknown as boolean);

                                            // eslint-disable-next-line @typescript-eslint/no-explicit-any
                                            const response: any = await fetch(
                                                `${apiBaseUrl}/v3/settings/mature`, 
                                                { 
                                                    credentials: "include", 
                                                    method: "POST", 
                                                    headers: {"Content-Type": "application/json"}, 
                                                    body: JSON.stringify({ checked })
                                                }
                                            );

                                            if (response.ok) {
                                                window.location.reload();

                                                toast.show(
                                                    checked ? `You will no longer see mature content` : `You will now see mature content`,
                                                    { 
                                                        type: checked ? "success" : "info",
                                                        icon: checked ? "󰈈" : "󰈉"
                                                    }
                                                );
                                            } else {
                                                setHideMatureContent(!checked as unknown as boolean)

                                                toast.show(
                                                    checked ? `Failed to disable mature content` : `Failed to enable mature content`,
                                                    {
                                                        subtext: `${response.id || ""}${response.id ? ": " : ""}${response.message}`,
                                                        type: "error",
                                                    }
                                                );
                                            }
                                        }}
                                    />
                                </div>

                                <hr />

                                <p className="text-sm text-sub mt-1">
                                    Deleting your account will remove most of the data we have on you including your interactions.
                                    If your account has moderation or payment history, we may retain your IP addresses, emails, and connections for legal purposes.
                                    The edits you made on characters you do not own will not be deleted.
                                    Read our privacy policy <Link className="link" to="/privacy">here</Link>.
                                </p>

                                <div className="flex flex-col gap-2">
                                    <CheckboxInput
                                        label="Delete my comments and messages on account deletion."
                                        checked={deleteAllData}
                                        onChange={async (checked) => {
                                            setDeleteAllData(checked as unknown as boolean);
                                        }}
                                    />
                                </div>

                                <button 
                                    className="btn btn-accent"
                                    disabled={characterCount !== 0}
                                    onClick={() => {
                                        deleteModal.open(
                                            {
                                                id: window.session.userId, 
                                                displayName: "Account"
                                            },
                                            { 
                                                assetId: window.session.userId,
                                                type: "account",
                                                deleteAllData,
                                                onConfirm: () => {
                                                    window.location.assign(mainBaseUrl);
                                                },
                                            }
                                        )
                                    }}
                                >
                                    Delete Account
                                </button>

                                <span className="text-sub text-sm">
                                    You must own 0 characters to delete your account. You currently own <span className="text-base-content font-medium">{characterCount}</span>.
                                </span>
                            </div>
                        )}
                    </main>
                </div>
            </div>
        </>
    );
}
