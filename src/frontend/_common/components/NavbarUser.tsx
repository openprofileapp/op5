/* eslint-disable @typescript-eslint/ban-ts-comment */
/* eslint-disable react-hooks/set-state-in-effect */

import React, { useCallback, useEffect, useId, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";

import LoginModal from "../../_common/components/modals/LoginModal.js";
import { toast } from "../../_common/scripts/toast.js";
import { GetUserItemType } from "../../../_common/types/user.type.js";

import { apiBaseUrl, authBaseUrl, cdnBaseUrl, mainBaseUrl, studioBaseUrl } from "../../_common/scripts/domains.js";
import { ThemesType, applyTheme, themes } from "../../_common/scripts/themes.js";
import ThemeOption from "../../_common/components/ThemeOption.js";
import { cookie } from "../../_common/scripts/cookies.js";

type MobileMenuView = "main" | "account" | "theme";

function useIsMobile(query = "(max-width: 767px)") {
    const [matches, setMatches] = useState<boolean>(() =>
        typeof window !== "undefined" ? window.matchMedia(query).matches : false
    );

    useEffect(() => {
        const mq = window.matchMedia(query);
        const update = () => setMatches(mq.matches);

        update();
        mq.addEventListener("change", update);
        return () => mq.removeEventListener("change", update);
    }, [query]);

    return matches;
}

export default function NavbarUser() {
    const { pathname } = useLocation();
    const uid = useId().replace(/:/g, "");
    const menuId = `account-dropdown-${uid}`;

    const isMobile = useIsMobile();

    const [user, setUser] = useState<GetUserItemType | null>(null);
    const [isLoading, setIsLoading] = useState(true);

    const [isContextMenuOpen, setIsContextMenuOpen] = useState(false);
    const [isContextMenuFlipped, setIsContextMenuFlipped] = useState(false);
    const [mobileView, setMobileView] = useState<MobileMenuView>("main");

    const [accounts, setAccounts] = useState<GetUserItemType[]>([]);
    const [isAccountsLoading, setIsAccountsLoading] = useState(true);

    const triggerButtonRef = useRef<HTMLButtonElement>(null);
    const accountDropdownRef = useRef<HTMLUListElement>(null);

    const [currentTheme, setCurrentTheme] = useState<ThemesType>(() => {
        const savedTheme = cookie.get("theme");
        return themes.find(theme => theme.id === savedTheme)
            ?? themes.find(theme => theme.id === "dark")!;
    });

    const closeContextMenu = useCallback(() => {
        setIsContextMenuOpen(false);
        setMobileView("main");

        const menu = accountDropdownRef.current;

        if (menu?.matches(":popover-open")) {
            menu.hidePopover();
        }
    }, []);

    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            const menu = accountDropdownRef.current;
            const button = triggerButtonRef.current;

            if (!menu || !menu.matches(":popover-open")) return;

            const target = e.target as Node;

            if (menu.contains(target) || button?.contains(target)) {
                return;
            }

            closeContextMenu();
        };

        document.addEventListener("mousedown", handleClickOutside);

        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
        };
    }, [closeContextMenu]);

    useEffect(() => {
        closeContextMenu();
    }, [pathname, closeContextMenu]);

    const checkCollectionMenuPosition = (
        e: React.MouseEvent<HTMLLIElement>
    ) => {
        if (isMobile) return;

        const button = e.currentTarget.getBoundingClientRect();
        const submenuWidth = 208;
        const spaceRight = window.innerWidth - button.right;

        setIsContextMenuFlipped(spaceRight < submenuWidth);
    };

    useEffect(() => {
        const controller = new AbortController();
        let mounted = true;

        const fetchDelegatedAccounts = async () => {
            const delegatedIds = window.session?.delegatedAccounts || [];
            const currentUserId = window.session?.userId;

            setIsAccountsLoading(true);

            if (!currentUserId) {
                setAccounts([]);
                setIsAccountsLoading(false);
                return;
            }

            const uniqueIds = [
                ...new Set([currentUserId, ...delegatedIds])
            ];

            try {
                const baseUrl = `${apiBaseUrl}`;

                const requests = uniqueIds.map(async (userId) => {
                    try {
                        const res = await fetch(
                            `${baseUrl}/v3/users?id=${encodeURIComponent(userId)}`,
                            {
                                credentials: "include",
                                signal: controller.signal
                            }
                        );

                        if (!res.ok) return null;

                        const data = await res.json();

                        return (data?.items?.[0] ?? null) as GetUserItemType | null;
                    } catch (error) {
                        if (!controller.signal.aborted) {
                            console.error(
                                `Failed to fetch delegated account ${userId}:`,
                                error
                            );
                        }

                        return null;
                    }
                });

                const results = await Promise.all(requests);

                if (!mounted) return;

                setAccounts(
                    results.filter(
                        (account): account is GetUserItemType =>
                            account !== null
                    )
                );
            } catch (error) {
                if (!mounted) return;

                console.error("Failed to fetch delegated accounts:", error);
                setAccounts([]);
            } finally {
                if (mounted) {
                    setIsAccountsLoading(false);
                }
            }
        };

        fetchDelegatedAccounts();

        return () => {
            mounted = false;
            controller.abort();
        };
    }, []);

    useEffect(() => {
        const controller = new AbortController();
        let mounted = true;

        const loadUserSession = async () => {
            setIsLoading(true);

            try {
                if (!window.session?.userId) {
                    if (mounted) setUser(null);
                    return;
                }

                const res = await fetch(
                    `${apiBaseUrl}/v3/users?id=${encodeURIComponent(window.session.userId)}`,
                    {
                        credentials: "include",
                        signal: controller.signal
                    }
                );

                if (!res.ok) {
                    if (mounted) setUser(null);
                    return;
                }

                const data = await res.json();

                if (mounted) {
                    setUser(data?.items?.[0] ?? null);
                }
            } catch (error) {
                if (!controller.signal.aborted && mounted) {
                    toast.show(`Failed to fetch session: ${error}`, {
                        type: "error"
                    });

                    setUser(null);
                }
            } finally {
                if (mounted) {
                    setIsLoading(false);
                }
            }
        };

        loadUserSession();

        return () => {
            mounted = false;
            controller.abort();
        };
    }, []);

    const monthName = new Intl.DateTimeFormat("en-US", {
        month: "long",
    }).format(new Date()).toLowerCase();

    const hasPremium =
        window.session?.permissions?.array?.includes("PREMIUM_ACCESS") ?? false;

    const hasPartnerAccess =
        window.session?.permissions?.array?.includes("PARTNER_ACCESS") ?? false;

    const isFreeThisMonth = (theme: (typeof themes)[number]) =>
        // @ts-ignore
        theme?.freeMonth?.toLowerCase() === monthName;

    const freeThemes = themes.filter(
        // @ts-ignore
        theme => !theme?.premiumOnly
    );

    const freeThisMonthThemes = themes.filter(
        // @ts-ignore
        theme => theme?.premiumOnly && isFreeThisMonth(theme)
    );

    const premiumThemes = themes.filter(
        // @ts-ignore
        theme => theme?.premiumOnly && !isFreeThisMonth(theme)
    );

    const sortedAccounts = [...accounts].sort((a, b) => {
        const currentUserId = window.session?.userId;
        if (a.id === currentUserId) return -1;
        if (b.id === currentUserId) return 1;

        const nameA = a.usernames?.[0]?.username || "";
        const nameB = b.usernames?.[0]?.username || "";

        return nameA.localeCompare(nameB, undefined, { sensitivity: "base" });
    });

    const renderLogoutItem = () => (
        <li>
            <button
                className="flex items-center justify-between gap-4"
                onClick={() => {
                    const currentPage = encodeURIComponent(window.location.href);

                    window.location.href = `${authBaseUrl}/logout?redirect=${currentPage}`;
                }}
            >
                <span>Logout</span>
                <span className="font-nerdfont text-[22px] flex h-6 w-4 leading-none items-center justify-center">
                    󰗽
                </span>
            </button>
        </li>
    );

    const renderProfileItem = () => (
        <li>
            <Link
                className="flex items-center justify-between gap-4"
                to={`${mainBaseUrl}/user/${user?.usernames?.find(u => u.isPrimary)?.username || user?.id}`}
                onClick={closeContextMenu}
            >
                View Profile
                <span className="font-nerdfont text-lg flex w-4 leading-none items-center justify-center">
                    󰈈
                </span>
            </Link>
        </li>
    );

    const renderSwitchAccountItems = () => {
        if (isAccountsLoading) {
            return (
                <li className="p-4">
                    <div className="flex items-center justify-center">
                        <span className="loading loading-spinner loading-sm" />
                    </div>
                </li>
            );
        }

        const currentUserId = window.session?.userId;
        const hasMultipleAccounts = accounts.length > 1;

        return (
            <>
                {sortedAccounts.map((account) => {
                    const isCurrent = account.id === currentUserId;
                    const username = account.usernames?.[0]?.username || "unknown";

                    return (
                        <React.Fragment key={account.id}>
                            <li>
                                <button
                                    type="button"
                                    className="flex items-center justify-between gap-4"
                                    onClick={() => {
                                        const currentPage = encodeURIComponent(window.location.href);

                                        window.location.href = `${authBaseUrl}/switch/${account.id}?redirect=${currentPage}`;
                                    }}
                                >
                                    <span className="truncate">@{username}</span>
                                    <span className="font-nerdfont text-lg flex h-6 w-5 leading-none items-center justify-center shrink-0">
                                        <img
                                            className="rounded-full h-5 w-5 object-cover"
                                            src={`${cdnBaseUrl}${account.avatar || ""}`}
                                            alt={username}
                                        />
                                    </span>
                                </button>
                            </li>
                            {isCurrent && hasMultipleAccounts && <hr className="my-1 border-base-300/70" />}
                        </React.Fragment>
                    );
                })}

                <hr className="my-1 border-base-300/70" />

                {accounts.length < 8 && (
                    <li>
                        <button
                            type="button"
                            className="flex items-center justify-between gap-4"
                            onClick={() => {
                                closeContextMenu();

                                const dialog = document.getElementById("login") as HTMLDialogElement | null;
                                dialog?.showModal();
                            }}
                        >
                            Add Account
                            <span className="font-nerdfont text-lg flex h-6 w-4 leading-none items-center justify-center">
                                
                            </span>
                        </button>
                    </li>
                )}
            </>
        );
    };

    const renderThemeItems = () => (
        <>
            {freeThemes.map(theme => (
                <li key={theme.id} className="px-1">
                    <ThemeOption
                        theme={theme}
                        selected={currentTheme.id === theme.id}
                        onSelect={async () => {
                            await applyTheme(theme.id);
                            setCurrentTheme(theme);
                        }}
                    />
                </li>
            ))}

            {freeThisMonthThemes.length !== 0 && (
                <div className="divider text-xs my-2">
                    <span className="flex gap-2">
                        Seasonal
                    </span>
                </div>
            )}

            {freeThisMonthThemes.map(theme => (
                <li key={theme.id} className="px-1">
                    <ThemeOption
                        theme={theme}
                        selected={currentTheme.id === theme.id}
                        onSelect={async () => {
                            await applyTheme(theme.id);
                            setCurrentTheme(theme);
                        }}
                    />
                </li>
            ))}

            <div className="divider text-xs my-2">
                <span
                    className="flex gap-2 tooltip"
                    data-tip="Premium Feature"
                >
                    Premium
                    <span className="font-nerdfont leading-none text-sm text-premium"></span>
                </span>
            </div>

            {premiumThemes.map(theme => (
                <li key={theme.id} className="px-1">
                    <ThemeOption
                        theme={theme}
                        selected={currentTheme.id === theme.id}
                        disabled={!hasPremium}
                        onSelect={async () => {
                            await applyTheme(theme.id);
                            setCurrentTheme(theme);
                        }}
                    />
                </li>
            ))}
        </>
    );

    const renderDropdownBody = () => {
        if (isMobile) {
            if (mobileView === "account") {
                return (
                    <>
                        <li className="mb-1">
                            <button
                                type="button"
                                className="flex items-center gap-2 font-semibold"
                                onClick={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    setMobileView("main");
                                }}
                            >
                                <span className="font-nerdfont text-lg leading-none"></span>
                                <span>Switch Account</span>
                            </button>
                        </li>
                        <hr className="my-1 border-base-300/70" />
                        {renderSwitchAccountItems()}
                    </>
                );
            }

            if (mobileView === "theme") {
                return (
                    <>
                        <li className="mb-1">
                            <button
                                type="button"
                                className="flex items-center gap-2 font-semibold"
                                onClick={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    setMobileView("main");
                                }}
                            >
                                <span className="font-nerdfont text-lg leading-none"></span>
                                <span>Theme</span>
                            </button>
                        </li>
                        <hr className="my-1 border-base-300/70" />
                        <div className="max-h-64 overflow-y-auto">
                            {renderThemeItems()}
                        </div>
                    </>
                );
            }

            return (
                <>
                    {renderProfileItem()}

                    <hr className="my-1 border-base-300/70" />
                
                    <li>
                        <button
                            type="button"
                            className="flex items-center justify-between gap-4 w-full"
                            onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                setMobileView("account");
                            }}
                        >
                            <span>Switch Account</span>
                            <span className="font-nerdfont text-lg flex h-6 w-4 leading-none items-center justify-center">
                                
                            </span>
                        </button>
                    </li>

                    <hr className="my-1 border-base-300/70" />

                    <li>
                        <button
                            type="button"
                            className="flex items-center justify-between gap-4 w-full"
                            onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                setMobileView("theme");
                            }}
                        >
                            <span>Theme</span>
                            <span className="flex items-center gap-2">
                                <span className="text-xs text-sub">
                                    {themes.find(theme => theme.id === currentTheme.id)?.name}
                                </span>
                                <span className="font-nerdfont text-lg flex h-6 w-4 leading-none items-center justify-center">
                                    
                                </span>
                            </span>
                        </button>
                    </li>

                    <hr className="my-1 border-base-300/70" />

                    {renderLogoutItem()}
                </>
            );
        }

        return (
            <>
                {renderProfileItem()}

                <hr className="my-1 border-base-300/70" />

                <li>
                    <a
                        className="flex items-center justify-between gap-4"
                        href={`${studioBaseUrl}/content`}
                        onClick={closeContextMenu}
                    >
                        <span>Go to Studio</span>
                        <span className="font-nerdfont text-lg flex h-6 w-4 leading-none items-center justify-center">
                            
                        </span>
                    </a>
                </li>

                <li>
                    <Link
                        className="flex items-center justify-between gap-4"
                        to={`${mainBaseUrl}/account/library`}
                        onClick={closeContextMenu}
                    >
                        Your Library
                        <span className="font-nerdfont text-lg flex w-4 leading-none items-center justify-center">
                            󰪷
                        </span>
                    </Link>
                </li>

                {hasPartnerAccess && (
                    <li>
                        <Link
                            className="flex items-center justify-between gap-4"
                            to={`${mainBaseUrl}/account/partner`}
                            onClick={closeContextMenu}
                        >
                            Partner Stats
                            <span className="font-nerdfont text-lg flex w-4 leading-none items-center justify-center">
                                
                            </span>
                        </Link>
                    </li>
                )}

                <hr className="my-1 border-base-300/70" />

                <li
                    className="relative group"
                    onMouseEnter={checkCollectionMenuPosition}
                >
                    <button
                        type="button"
                        className="flex items-center justify-between gap-4 w-full"
                    >
                        <span>Switch Account</span>
                        <span className="font-nerdfont text-lg flex h-6 w-4 leading-none items-center justify-center">
                            
                        </span>
                    </button>

                    <span className={`absolute ${isContextMenuFlipped ? "right-full" : "left-full"} h-full opacity-0 cursor-default`} />
                    <ul
                        className={`hidden group-hover:block absolute ${
                            isContextMenuFlipped ? "right-[calc(100%+12px)]" : "left-[calc(100%-4px)]"
                        } -top-2 dropdown menu w-fit min-w-54 rounded-box bg-base-100 shadow-sm cursor-default overflow-visible`}
                    >
                        {renderSwitchAccountItems()}
                    </ul>
                </li>

                <li>
                    <Link
                        className="flex items-center justify-between gap-4"
                        to={`${mainBaseUrl}/account/settings`}
                        onClick={closeContextMenu}
                    >
                        Settings
                        <span className="font-nerdfont text-lg flex w-4 leading-none items-center justify-center">
                            
                        </span>
                    </Link>
                </li>

                <hr className="my-1 border-base-300/70" />

                <li
                    className="relative group"
                    onMouseEnter={checkCollectionMenuPosition}
                >
                    <button
                        type="button"
                        className="flex items-center justify-between gap-4 w-full"
                    >
                        <span>Theme</span>

                        <span className="flex items-center gap-2">
                            <span className="text-xs text-sub">
                                {themes.find(theme => theme.id === currentTheme.id)?.name}
                            </span>

                            <span className="font-nerdfont text-lg flex h-6 w-4 leading-none items-center justify-center">
                                
                            </span>
                        </span>
                    </button>

                    <span className={`absolute ${isContextMenuFlipped ? "right-full" : "left-full"} h-full opacity-0 cursor-default`} />
                    <ul
                        className={`hidden group-hover:block absolute ${
                            isContextMenuFlipped ? "right-[calc(100%+12px)]" : "left-[calc(100%-4px)]"
                        } -top-2 max-h-80 overflow-y-auto dropdown menu w-fit min-w-54 rounded-box bg-base-100 shadow-sm cursor-default`}
                    >
                        {renderThemeItems()}
                    </ul>
                </li>

                <hr className="my-1 border-base-300/70" />

                {renderLogoutItem()}
            </>
        );
    };

    return (
        <>
            <LoginModal />

            <div className="tooltip tooltip-bottom tooltip-accent">
                {isLoading ? (
                    <div className="skeleton h-9 w-9 rounded-full" />
                ) : user ? (
                    <>
                        <button
                            ref={triggerButtonRef}
                            type="button"
                            className={`relative avatar cursor-pointer border-3 ${
                                hasPremium ? "border-premium" : "border-base-300"
                            } rounded-full`}
                            popoverTarget={menuId}
                            style={{ anchorName: `--account-anchor-${uid}` } as React.CSSProperties}
                        >
                            <div className="ring-primary ring-offset-base-100 h-8 w-8 rounded-full">
                                <img
                                    src={`${cdnBaseUrl}${user.avatar ?? window.config.metadata.assets.noImage}`}
                                    alt={user.usernames?.[0]?.username ?? "User avatar"}
                                />
                            </div>
                        </button>

                        {hasPremium && (
                            <div className="absolute bottom-[-8px] left-1/2 -translate-x-1/2 font-nerdfont text-base text-premium pointer-events-none">
                                
                            </div>
                        )}

                        <div className="tooltip-content text-center">
                            {hasPremium && (
                                <div className="font-bold text-xs uppercase mb-1">
                                    Premium
                                </div>
                            )}
                            <div className="font-bold">
                                @{user.usernames?.[0]?.username ?? "Unknown"}
                            </div>
                        </div>
                    </>
                ) : (
                    <button
                        type="button"
                        className="cursor-pointer tooltip tooltip-bottom tooltip-accent"
                        data-tip="Login"
                        data-guide="login"
                        onClick={() => {
                            const dialog = document.getElementById("login") as HTMLDialogElement | null;
                            dialog?.showModal();
                        }}
                    >
                        <span className="font-nerdfont text-[22px]">󰗼</span>
                    </button>
                )}
            </div>

            {user && (
                <ul
                    ref={accountDropdownRef}
                    popover="auto"
                    id={menuId}
                    className="dropdown menu w-fit min-w-54 max-w-[calc(100vw-1rem)] max-h-[85dvh] overflow-y-auto md:overflow-visible rounded-box bg-base-100 shadow-sm cursor-default fixed z-50 duration-0"
                    style={{ positionAnchor: `--account-anchor-${uid}` } as React.CSSProperties}
                    onToggle={(e) => {
                        const isOpen = e.currentTarget.matches(":popover-open");
                        setIsContextMenuOpen(isOpen);
                        if (!isOpen) {
                            setMobileView("main");
                        }
                    }}
                >
                    {renderDropdownBody()}
                </ul>
            )}

            {isContextMenuOpen && null}
        </>
    );
}
