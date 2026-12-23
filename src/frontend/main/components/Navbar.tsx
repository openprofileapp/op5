/* eslint-disable react-hooks/set-state-in-effect */

import React, { useRef } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useEffect, useState } from "react";

import LoginModal from "../../_common/components/modals/LoginModal.js";
import MfaModal from "../../_common/components/modals/MfaModal.js";
import CreateAssetModal from "../../_common/components/modals/CreateAssetModal.js";

import { apiBaseUrl, cdnBaseUrl, mainBaseUrl, studioBaseUrl } from "../../_common/scripts/domains.js";
import { recommendedTags } from "../../_common/scripts/tags.js";
import NavbarUser from "../../_common/components/NavbarUser.js";
import { useModals } from "../../_common/hooks/ModalContext.hook.js";
import { toast } from "../../_common/scripts/toast.js";
import { formatNumber } from "kage-library/client";

export default function Navbar() {
    const { ready: isTranslationReady } = useTranslation();
    const location = useLocation();
    const { pathname } = location;
    const { bugReportModal } = useModals();

    const [scrolled, setScrolled] = useState<boolean>(false);
    const [unreadCount, setUnreadCount] = useState<number>(0);

    const isBannerPage = pathname === "/";
    const hideBottomBorder = isBannerPage && !window.session?.userId && !scrolled;

    const closeMobileDrawer = () => {
        const drawer = document.getElementById("mobile-studio-drawer") as HTMLInputElement | null;
        if (drawer) {
            drawer.checked = false;
        }
    };

    const isActive = (url: string): boolean => {
        const target = new URL(url, window.location.origin);

        if (target.origin !== window.location.origin) {
            return false;
        }

        const normalize = (path: string) =>
            path.replace(/\/+$/, "") || "/";

        const currentPath = normalize(pathname);
        const targetPath = normalize(target.pathname);

        return targetPath === "/"
            ? currentPath === "/"
            : currentPath === targetPath ||
              currentPath.startsWith(`${targetPath}/`);
    };

    useEffect(() => {
        if (!isBannerPage) {
            setScrolled(true);
            return;
        }

        const handleScroll = () => {
            setScrolled(window.scrollY > 16);
        };

        handleScroll();

        window.addEventListener("scroll", handleScroll, {
            passive: true
        });

        return () => window.removeEventListener("scroll", handleScroll);
    }, [isBannerPage]);

    useEffect(() => {
        closeMobileDrawer();
    }, [location.pathname, location.search]);

    useEffect(() => {
        if (!window.session?.userId) {
            setUnreadCount(0);
            return;
        }

        let controller: AbortController | null = null;

        const fetchUnreadCount = async () => {
            controller?.abort();
            controller = new AbortController();

            try {
                const params = new URLSearchParams({
                    limit: "0"
                });

                const response = await fetch(
                    `${apiBaseUrl}/v3/notifications/inbox?${params.toString()}`,
                    {
                        credentials: "include",
                        signal: controller.signal
                    }
                );

                const data = await response.json();

                if (!response.ok) {
                    toast.show(
                        `Failed to load notifications`,
                        {
                            subtext: `${data.id || ""}${data.id ? ": " : ""}${data.message}`,
                            type: "error",
                        }
                    );
                }

                setUnreadCount(Number(data.unreadCount ?? 0));
            } catch (error) {
                if (error instanceof Error && error.name !== "AbortError") {
                    console.error(error);
                }
            }
        };

        void fetchUnreadCount();

        const interval = window.setInterval(() => {
            void fetchUnreadCount();
        }, 5000); // 5 seconds

        return () => {
            window.clearInterval(interval);
            controller?.abort();
        };
    }, [setUnreadCount]);

    const navigate = useNavigate();
    const [searchParams] = useSearchParams();

    const rawQuery = pathname === "/search"
        ? searchParams.get("q") || ""
        : "";

    const [query, setQuery] = useState(rawQuery);

    const previousPathRef = useRef<string | null>(null);
    const searchOriginRef = useRef<string | null>(null);
    const isSearchEditingRef = useRef(false);

    useEffect(() => {
        if (location.pathname !== "/search") {
            previousPathRef.current =
                location.pathname + location.search + location.hash;
        }
    }, [location.pathname, location.search, location.hash]);

    useEffect(() => {
        if (!isSearchEditingRef.current) {
            setQuery(rawQuery);
        }
    }, [rawQuery]);

    const handleSearchChange = (value: string) => {
        isSearchEditingRef.current = true;
        setQuery(value);

        if (value.trim() && pathname !== "/search") {
            const from =
                previousPathRef.current ||
                location.pathname + location.search + location.hash;

            searchOriginRef.current = from;

            navigate("/search", {
                state: { from }
            });
        }
    };

    useEffect(() => {
        if (!isSearchEditingRef.current) return;

        const trimmed = query;

        if (trimmed && pathname !== "/search") return;

        const handler = window.setTimeout(() => {
            if (trimmed) {
                const currentUrlQuery = searchParams.get("q") || "";

                const params = new URLSearchParams();
                params.set("q", trimmed);

                if (trimmed !== currentUrlQuery) {
                    navigate(`/search?${params.toString()}`, {
                        replace: true,
                        state: {
                            from:
                                location.state?.from ||
                                searchOriginRef.current ||
                                previousPathRef.current ||
                                "/"
                        }
                    });
                }
            } else if (pathname === "/search") {
                const returnTo =
                    location.state?.from ||
                    searchOriginRef.current ||
                    previousPathRef.current ||
                    "/";

                searchOriginRef.current = null;

                navigate(returnTo, {
                    replace: true
                });
            }

            isSearchEditingRef.current = false;
        }, 300);

        return () => window.clearTimeout(handler);
    }, [
        query,
        pathname,
        searchParams,
        navigate,
        location.state
    ]);

    if (!isTranslationReady) return null;

    const usernames = window.session?.user?.usernames;
    const primaryUsername =
        usernames?.find((u) => u.isPrimary)?.username ?? usernames?.[0]?.username;
    const isNightly = window.location.hostname.startsWith("nightly");
    const canCreateAssets = window.session?.permissions?.array?.includes("CREATE_ASSETS");
    const canCreateReports = window.session?.permissions?.array?.includes("CREATE_REPORTS");

    return (
        <>
            <LoginModal />
            <MfaModal />
            <CreateAssetModal />

            <div className={`
                    sticky top-0 z-99 hidden md:flex navbar items-center gap-4 px-16
                    ${
                        scrolled
                            ? "bg-base-100 shadow-sm"
                            : "bg-gradient-to-b from-base-100 via-base-100 to-base-100"
                    }
                    ${
                        hideBottomBorder
                            ? "border-b border-transparent"
                            : "border-b border-base-300"
                    }
                `}>
                <div className="flex flex-1 items-center">
                    <Link className="cursor-pointer w-42" to="/">
                        <img
                            alt="OpenProfile wordmark"
                            src={`${cdnBaseUrl}${window.config.metadata.assets.wordmark}`}
                        />
                    </Link>

                    {isNightly ? (
                        <div className="badge bg-nightly border border-nightly border-1 tooltip tooltip-bottom ml-3 p-3.5 flex justify-center rounded-sm">
                            Nightly
                            <div className="tooltip-content">
                                <div className="font-bold">
                                    {`v${window.config.metadata.version.full}`}
                                </div>
                                <div className="text-xs">
                                    Released on {new Date(window.config.metadata.version.buildDate).toLocaleDateString("en-US", {
                                        month: "2-digit",
                                        day: "2-digit",
                                        year: "numeric"
                                    })}
                                </div>
                            </div>
                        </div>
                    ) : (
                        <div className="badge badge-accent tooltip tooltip-bottom tooltip-accent ml-3 p-3.5 flex justify-center rounded-sm">
                            Beta
                            <div className="tooltip-content">
                                <div className="font-bold">
                                    {`v${window.config.metadata.version.semver}-${window.config.metadata.version.stage}`}
                                </div>
                                <div className="text-xs">
                                    Released on {new Date(window.config.metadata.version.buildDate).toLocaleDateString("en-US", {
                                        month: "2-digit",
                                        day: "2-digit",
                                        year: "numeric"
                                    })}
                                </div>
                            </div>
                        </div>
                    )}

                    <div className="flex items-center gap-5 ml-10 text-sm">
                        <Link className="link-hover" to="/">Home</Link>
                        <Link className="link-hover" to="/trending">Trending</Link>
                        <Link className="link-hover" to="/popular">Popular</Link>
                        <Link className="link-hover" to="/recent">New & Updated</Link>

                        <div className="flex-none">
                            <ul className="menu menu-horizontal p-0">
                                <li
                                    className="hover:bg-transparent"
                                    onMouseEnter={(e) =>
                                        e.currentTarget.querySelector("details")?.setAttribute("open", "")
                                    }
                                    onMouseLeave={(e) =>
                                        e.currentTarget.querySelector("details")?.removeAttribute("open")
                                    }
                                >
                                    <details>
                                        <summary className="hover:bg-transparent active:bg-transparent focus:bg-transparent pl-0">
                                            <Link className="link-hover" to="/browse">
                                                Browse
                                            </Link>
                                        </summary>

                                        <ul className="bg-base-100 rounded-lg bg-alt border border-alt p-4 flex flex-col gap-4 w-50">
                                            {recommendedTags.map((item) => (
                                                <Link
                                                    key={item.tag}
                                                    className="link-hover"
                                                    to={`/browse/${item.tag}`}
                                                >
                                                    {item.name}
                                                </Link>
                                            ))}
                                        </ul>
                                    </details>
                                </li>
                            </ul>
                        </div>
                    </div>
                </div>

                <div className="flex items-center gap-5">
                    <form
                        onSubmit={(e) => e.preventDefault()}
                        className="flex flex-1 flex-col w-84"
                    >
                        <label className="input w-full">
                            <span className="font-nerdfont text-base mr-1">
                                
                            </span>

                            <input
                                type="search"
                                placeholder="Characters, franchises, topics..."
                                value={query}
                                onChange={(e) => {
                                    handleSearchChange(e.target.value);
                                }}
                            />

                            {query && (
                                <button
                                    type="button"
                                    className="w-4 h-4 font-nerdfont leading-none text-base cursor-pointer bg-base-100"
                                    onClick={() => {
                                        handleSearchChange("");
                                    }}
                                >
                                    
                                </button>
                            )}
                        </label>
                    </form>

                    {window.session?.userId && (
                        <>
                            {canCreateAssets && (
                                <button
                                    className="cursor-pointer tooltip tooltip-bottom tooltip-accent"
                                    data-tip="Create"
                                    data-guide="create"
                                    onClick={() => {
                                        const dialog = document.getElementById("create-asset") as HTMLDialogElement | null;
                                        dialog?.showModal();
                                    }}
                                >
                                    <span className="font-nerdfont text-xl"></span>
                                </button>
                            )}

                            {canCreateReports && (
                                <button
                                    className="cursor-pointer tooltip tooltip-bottom tooltip-accent"
                                    data-tip="Report Bug"
                                    data-guide="report"
                                    onClick={() => {
                                        bugReportModal.open();
                                    }}
                                >
                                    <span className="font-nerdfont text-xl"></span>
                                </button>
                            )}

                            <button className="hidden cursor-pointer tooltip tooltip-bottom tooltip-accent">
                                <span className="font-nerdfont text-xl">󰍡</span>
                                <div className="tooltip-content">
                                    <div className="font-bold">Messages</div>
                                    <div className="text-xs">No new messages</div>
                                </div>
                            </button>

                            <Link
                                className="cursor-pointer tooltip tooltip-bottom tooltip-accent"
                                to={`${mainBaseUrl}/account/notifications`}
                            >
                                {unreadCount > 0 && window.session?.user?.presence !== "dnd" && (
                                    <span className="absolute -bottom-1 -right-3 border-2 border-base-100 ml-3 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1 text-xs font-medium text-white">
                                        {formatNumber(unreadCount).short}
                                    </span>
                                )}

                                <span className={`font-nerdfont text-xl ${unreadCount > 0 && "text-accent"}`}>󰂚</span>
                                <div className="tooltip-content">
                                    <div className="font-bold">Notifications</div>
                                    <div className="text-xs">{unreadCount > 0 ? `${formatNumber(unreadCount).string} new notification${unreadCount === 1 ? "" : "s"}` : "No new notifications"}</div>
                                </div>
                            </Link>
                        </>
                    )}

                    <NavbarUser />
                </div>
            </div>

            <div className={`md:hidden sticky top-0 z-9999 navbar
                ${
                    scrolled
                        ? "bg-base-100 shadow-sm"
                        : "bg-gradient-to-b from-base-100 via-base-100 to-base-100"
                }
                ${
                    hideBottomBorder
                        ? "border-b border-transparent"
                        : "border-b border-base-300"
                }`}
            >
                <div className="navbar-start">
                    <label
                        htmlFor="mobile-studio-drawer"
                        aria-label="Open navigation menu"
                        className="cursor-pointer ml-2"
                    >
                        <span className="font-nerdfont text-2xl">󰍜</span>
                    </label>
                </div>

                <div className="navbar-center">
                    <Link className="cursor-pointer w-42" to="/">
                        <img
                            alt="OpenProfile wordmark"
                            src={`${cdnBaseUrl}${window.config.metadata.assets.wordmark}`}
                        />
                    </Link>

                    {isNightly ? (
                        <div className="badge bg-nightly border border-nightly border-1 tooltip tooltip-bottom ml-3 p-3.5 flex justify-center rounded-sm">
                            Nightly
                            <div className="tooltip-content">
                                <div className="font-bold">
                                    {`v${window.config.metadata.version.full}`}
                                </div>
                                <div className="text-xs">
                                    Released on {new Date(window.config.metadata.version.buildDate).toLocaleDateString("en-US", {
                                        month: "2-digit",
                                        day: "2-digit",
                                        year: "numeric"
                                    })}
                                </div>
                            </div>
                        </div>
                    ) : (
                        <div className="badge badge-accent tooltip tooltip-bottom tooltip-accent ml-3 p-3.5 flex justify-center rounded-sm">
                            Beta
                            <div className="tooltip-content">
                                <div className="font-bold">
                                    {`v${window.config.metadata.version.semver}-${window.config.metadata.version.stage}`}
                                </div>
                                <div className="text-xs">
                                    Released on {new Date(window.config.metadata.version.buildDate).toLocaleDateString("en-US", {
                                        month: "2-digit",
                                        day: "2-digit",
                                        year: "numeric"
                                    })}
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                <div className="navbar-end">
                    <button
                        className="cursor-pointer mr-2"
                        onClick={() => navigate("/search")}
                    >
                        <span className="font-nerdfont text-xl"></span>
                    </button>
                </div>
            </div>

            <div className="drawer md:hidden">
                <input
                    id="mobile-studio-drawer"
                    type="checkbox"
                    className="drawer-toggle"
                />

                <div className="drawer-side z-10000">
                    <label
                        htmlFor="mobile-studio-drawer"
                        aria-label="Close navigation menu"
                        className="drawer-overlay"
                    />

                    <aside className="flex min-h-full w-72 max-w-[85vw] flex-col bg-base-100 border-r border-base-300">
                        <div className="navbar border-b border-base-300 px-3 justify-between">
                            <NavbarUser />

                            <label
                                htmlFor="mobile-studio-drawer"
                                aria-label="Close navigation menu"
                                className="btn btn-ghost btn-square btn-sm font-nerdfont text-lg"
                            >
                                
                            </label>
                        </div>

                        <div className="menu w-full flex-1 justify-between px-2 py-3 overflow-y-auto">
                            <ul>
                                <li>
                                    <Link
                                        to="/"
                                        className={`flex items-center gap-4 ${isActive("/") ? "active font-medium" : ""}`}
                                        onClick={closeMobileDrawer}
                                    >
                                        <span className="font-nerdfont text-xl flex h-8 w-5 items-center justify-center"></span>
                                        <span className="text-sm">Home</span>
                                    </Link>
                                </li>
                                <li>
                                    <Link
                                        to="/trending"
                                        className={`flex items-center gap-4 ${isActive("/trending") ? "active font-medium" : ""}`}
                                        onClick={closeMobileDrawer}
                                    >
                                        <span className="font-nerdfont text-xl flex h-8 w-5 items-center justify-center">󰺓</span>
                                        <span className="text-sm">Trending</span>
                                    </Link>
                                </li>
                                <li>
                                    <Link
                                        to="/popular"
                                        className={`flex items-center gap-4 ${isActive("/popular") ? "active font-medium" : ""}`}
                                        onClick={closeMobileDrawer}
                                    >
                                        <span className="font-nerdfont text-xl flex h-8 w-5 items-center justify-center"></span>
                                        <span className="text-sm">Popular</span>
                                    </Link>
                                </li>
                                <li>
                                    <Link
                                        to="/recent"
                                        className={`flex items-center gap-4 ${isActive("/recent") ? "active font-medium" : ""}`}
                                        onClick={closeMobileDrawer}
                                    >
                                        <span className="font-nerdfont text-xl flex h-8 w-5 items-center justify-center"></span>
                                        <span className="text-sm">New & Updated</span>
                                    </Link>
                                </li>
                                <li>
                                    <Link
                                        to="/search"
                                        className={`flex items-center gap-4 ${isActive("/search") ? "active font-medium" : ""}`}
                                        onClick={closeMobileDrawer}
                                    >
                                        <span className="font-nerdfont text-xl flex h-8 w-5 items-center justify-center"></span>
                                        <span className="text-sm">Search</span>
                                    </Link>
                                </li>

                                <hr className="my-2 border-base-300" />

                                <li>
                                    <details open={isActive("/browse")}>
                                        <summary className="flex items-center gap-4">
                                            <span className="font-nerdfont text-xl flex h-8 w-5 items-center justify-center">󰉓</span>
                                            <span className="text-sm">Browse</span>
                                        </summary>
                                        <ul>
                                            <li>
                                                <Link 
                                                    to="/browse"
                                                    className="flex items-center gap-4"
                                                    onClick={closeMobileDrawer}
                                                >
                                                    <span className="font-nerdfont text-xl flex h-8 w-5 items-center justify-center"></span>
                                                    <span className="text-sm">All</span>
                                                </Link>
                                            </li>

                                            <hr/>

                                            {recommendedTags.map((item) => (
                                                <li key={item.tag}>
                                                    <Link
                                                        to={`/browse/${item.tag}`}
                                                        className="flex items-center gap-4"
                                                        onClick={closeMobileDrawer}
                                                    >
                                                        <span className="font-nerdfont text-xl flex h-8 w-5 items-center justify-center"></span>
                                                        <span className="text-sm">{item.name}</span>
                                                    </Link>
                                                </li>
                                            ))}
                                        </ul>
                                    </details>
                                </li>
                                
                                {window.session.userId && (
                                    <>
                                        <hr className="my-2 border-base-300" />

                                        <li>
                                            <a
                                                href={`${studioBaseUrl}/content`}
                                                className="flex items-center gap-4"
                                                onClick={closeMobileDrawer}
                                            >
                                                <span className="font-nerdfont text-xl flex h-8 w-5 items-center justify-center"></span>
                                                <span className="text-sm">Go to Studio</span>
                                            </a>
                                        </li>
                                        <li>
                                            <Link
                                                to="/account/library"
                                                className="flex items-center gap-4"
                                                onClick={closeMobileDrawer}
                                            >
                                                <span className="font-nerdfont text-xl flex h-8 w-5 items-center justify-center">󰪷</span>
                                                <span className="text-sm">Your Library</span>
                                            </Link>
                                        </li>

                                        {window.session.permissions.array.includes("PARTNER_ACCESS") && (
                                            <li>
                                                <Link
                                                    to="/account/partner"
                                                    className="flex items-center gap-4"
                                                    onClick={closeMobileDrawer}
                                                >
                                                    <span className="font-nerdfont text-xl flex h-8 w-5 items-center justify-center"></span>
                                                    <span className="text-sm">Partner Stats</span>
                                                </Link>
                                            </li>
                                        )}
                                    </>
                                )}
                            </ul>

                            {window.session.userId && (
                                <ul className="pt-2 border-t border-base-300">
                                    {canCreateReports && (
                                        <li>
                                            <button
                                                type="button"
                                                className="flex items-center gap-4"
                                                onClick={() => {
                                                    closeMobileDrawer();
                                                    bugReportModal.open();
                                                }}
                                            >
                                                <span className="font-nerdfont text-xl flex h-8 w-5 items-center justify-center"></span>
                                                <span className="text-sm">Report Bug</span>
                                            </button>
                                        </li>
                                    )}

                                    <li>
                                        <Link
                                            to={`${mainBaseUrl}/account/settings`}
                                            className="flex items-center gap-4"
                                            onClick={closeMobileDrawer}
                                        >
                                            <span className="font-nerdfont text-xl flex h-8 w-5 items-center justify-center"></span>
                                            <span className="text-sm">Settings</span>
                                        </Link>
                                    </li>
                                </ul>
                            )}
                        </div>
                    </aside>
                </div>
            </div>

            {window.session.userId && (
                <div className="dock md:hidden border-t border-base-300 z-999">
                    <Link
                        to={`${mainBaseUrl}`}
                        className={isActive("/") ? "text-accent" : ""}
                    >
                        <div className="text-xl font-nerdfont"></div>
                        <span className="dock-label">Home</span>
                    </Link>

                    <Link
                        to={`${studioBaseUrl}/content`}
                        className={isActive(`${studioBaseUrl}/content`) ? "text-accent" : ""}
                    >
                        <div className="text-xl font-nerdfont"></div>
                        <span className="dock-label">Studio</span>
                    </Link>

                    <button
                        className="bg-accent rounded-4xl"
                        onClick={() => {
                            if (!window.session?.userId) {
                                (document.getElementById("login") as HTMLDialogElement | null)?.showModal();
                                return;
                            }

                            (document.getElementById("create-asset") as HTMLDialogElement | null)?.showModal();
                        }}
                    >
                        <div className="text-xl font-nerdfont"></div>
                        <span className="dock-label">Create</span>
                    </button>

                    <Link
                        to={`${mainBaseUrl}/account/notifications`}
                        className={isActive(`${mainBaseUrl}/account/notifications`) ? "text-accent" : ""}
                    >
                        {unreadCount > 0 && window.session?.user?.presence !== "dnd" ? (
                            <div className="badge badge-accent badge-sm font-semibold mb-1">
                                {formatNumber(unreadCount).short}
                            </div>
                        ) : (
                            <div className="text-xl font-nerdfont">󰂚</div>
                        )}
                        <span className="dock-label">Notifications</span>
                    </Link>

                    <Link
                        to={
                            primaryUsername
                                ? `${mainBaseUrl}/user/${primaryUsername}`
                                : `${mainBaseUrl}/account`
                        }
                        className={
                            primaryUsername && isActive(`/user/${primaryUsername}`)
                                ? "text-accent"
                                : ""
                        }
                    >
                        <div className="avatar mb-[0.8px]">
                            <div className="w-6 h-6 rounded-full overflow-hidden">
                                <img
                                    src={`${cdnBaseUrl}${window.session?.user?.avatar || window.config.metadata.assets.noImage}`}
                                    alt="My Profile"
                                    className="w-full h-full object-cover"
                                />
                            </div>
                        </div>

                        <span className="dock-label">My Profile</span>
                    </Link>
                </div>
            )}
        </>
    );
}
