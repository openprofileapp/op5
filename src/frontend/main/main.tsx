import React, { useEffect } from "react"
import ReactDOM from "react-dom/client"
import { createBrowserRouter, Navigate, RouterProvider, Outlet, Link, useNavigate, useParams } from "react-router-dom"
import { HelmetProvider } from "react-helmet-async"
import { I18nextProvider } from "react-i18next"

import i18n from "../_common/i18n.js"
import { ModalProvider } from "../_common/hooks/ModalContext.hook.js"

import setupWebPushNotifications from "../_common/scripts/webPush.js"
import { apiBaseUrl, authBaseUrl, mainBaseUrl } from "../_common/scripts/domains.js"
import { banner } from "../_common/scripts/banner.js"
import { verifySession } from "../_common/scripts/session.js"
import { applyTheme, fonts } from "../_common/scripts/themes.js"
import { cookie } from "../_common/scripts/cookies.js";

import "../_common/styles/tailwind.css";
import "../_common/styles/app.css"
import "./scripts/main.js";

const style = document.createElement("style");

style.textContent = fonts;

document.head.appendChild(style);

import Layout from "./Layout.js"

import Home from "./pages/Home.js"
import Search from "./pages/Search.js"
import Browse from "./pages/Browse.js"
import Premium from "./pages/Premium.js"
import Download from "./pages/Download.js"
import UserProfile from "./pages/UserProfile.js"

import Read from "./pages/Read.js"
import MarkdownFile from "./pages/MarkdownFile.js"

import Onboarding from "./pages/account/Onboarding.js"
import Partner from "./pages/account/Partner.js"
import Notifications from "./pages/account/Notifications.js"

import ComingSoon from "../_common/pages/ComingSoon.js"
import NotFound from "../_common/pages/NotFound.js"
import Unavailable from "../_common/pages/Unavailable.js"
import Maintenance from "../_common/pages/Maintenance.js"

import { getImportantChanges } from "../_common/scripts/getImportantChanges.js"

import { WhatIsType } from "../../_common/types/whatIs.type.js"
import { InviteType } from "../../_common/types/invite.type.js"
import { GetSubscriptionType } from "../../_common/types/subscription.type.js"
import { formatShortRelative } from "../_common/scripts/time.js"
import Settings from "./pages/account/Settings.js"
import { syncVersionLocation } from "../_common/scripts/syncVersionLocation.js"

const markdownRoutes = [
    {
        paths: ["/tos", "/terms", "/terms-of-service"],
        fileName: "terms-of-service"
    },
    {
        paths: ["/brand", "/brand-guidelines"],
        fileName: "brand-guidelines"
    },
    {
        paths: ["/privacy", "/privacy-policy"],
        fileName: "privacy-policy"
    },
    {
        paths: ["/license"],
        fileName: "license"
    },
    {
        paths: ["/credits"],
        fileName: "credits"
    }
];

// eslint-disable-next-line react-refresh/only-export-components
function RootLayout() {
    return (
        <ModalProvider>
            <Layout>
                <Outlet />
            </Layout>
        </ModalProvider>
    );
}

// eslint-disable-next-line react-refresh/only-export-components
function CharacterRedirect() {
    const { id } = useParams();
    const navigate = useNavigate();

    useEffect(() => {
        async function redirectToOwner() {
            try {
                const response = await fetch(
                    `${apiBaseUrl}/v3/whatis/${id}`,
                    { credentials: "include" }
                );

                if (!response.ok) {
                    navigate("/404", { replace: true });
                    return;
                }

                const whatIsCharacterData: WhatIsType = await response.json();

                if (whatIsCharacterData.ownerId) {
                    const response = await fetch(
                        `${apiBaseUrl}/v3/whatis/${whatIsCharacterData.ownerId}`,
                        { credentials: "include" }
                    );

                    if (!response.ok) {
                        navigate("/404", { replace: true });
                        return;
                    }

                    const whatIsOwnerData: WhatIsType = await response.json();
                    
                    navigate(
                        `/user/${whatIsOwnerData.primaryUsername}/characters?view=${id}`,
                        { replace: true }
                    );
                }
            } catch {
                navigate("/404", { replace: true });
            }
        }

        redirectToOwner();
    }, [id, navigate]);

    return (
        <div className="flex min-h-screen items-center justify-center">
            <span className="loading loading-lg" />
        </div>
    );
}

const router = createBrowserRouter([
    {
        element: <RootLayout />,
        children: [
            { path: "/", element: <Home /> },
            { path: "/search", element: <Search /> },
            { path: "/universes", element: <ComingSoon /> },

            { path: "/trending", element: <Browse /> },
            { path: "/popular", element: <Browse /> },
            { path: "/recent", element: <Browse /> },
            { path: "/browse", element: <Browse /> },
            { path: "/browse/:tag", element: <Browse /> },

            { path: "/premium", element: <Premium /> },
            { path: "/download", element: <Download /> },

            { path: "/account/onboarding", element: <Onboarding /> },
            { path: "/account/library", element: <ComingSoon /> },
            { path: "/account/partner", element: <Partner /> },
            { path: "/account/notifications", element: <Notifications /> },
            { path: "/account/settings/:section?", element: <Settings /> },

            { path: "/user/:id/:tab?", element: <UserProfile /> },
            { path: "/character/:id", element: <CharacterRedirect /> },
            { path: "/read/:assetId/:categoryId?/:blockId?", element: <Read /> },

            ...markdownRoutes.flatMap(({ paths, fileName }) =>
                paths.map(path => ({
                    path,
                    element: <MarkdownFile fileName={fileName} />,
                }))
            ),

            { path: "/503", element: <Unavailable /> },
            { path: "/404", element: <NotFound /> },
            { path: "*", element: <Navigate to="/404" replace /> },
        ],
    },
]);

async function bootstrap() {
    if (!cookie.get("theme")) {
        cookie.set("theme", window.session?.user?.theme || "dark");
    }

    await applyTheme(
        window.session?.user?.theme || cookie.get("theme") || "dark"
    );
    
    if (!window.config.maintenance.isEnabled || window.config.maintenance.allowBypass) {
        await verifySession();
        await getImportantChanges();

        const url = new URL(window.location.href);
        url.searchParams.delete("invite");

        window.history.replaceState(window.history.state, "", url);

        if (window.session?.userId) {
            const response = await fetch(
                `${apiBaseUrl}/v3/users?id=${window.session.userId}`,
                { credentials: "include" }
            );

            const data = await response.json()

            window.session.user = data?.items?.[0];

            syncVersionLocation(window.session.user?.redirectToNightly as boolean);

            setupWebPushNotifications();
        }

        if (!cookie.get("theme")) {
            cookie.set("theme", window.session?.user?.theme || "dark");
        }

        await applyTheme(
            window.session?.user?.theme || cookie.get("theme") || "dark"
        );

        if (!cookie.get("locale")) {
            cookie.set(
                "locale", 
                window.session.locale || window.config.metadata.locale
            );
        }

        if (cookie.get("locale")) {
            await i18n.changeLanguage(cookie.get("locale") as string);

            if (
                (
                    cookie.get("locale")?.startsWith("zh") ||
                    cookie.get("locale")?.startsWith("es") ||
                    cookie.get("locale")?.startsWith("hi") ||
                    cookie.get("locale")?.startsWith("ar") ||
                    cookie.get("locale")?.startsWith("ru") ||
                    cookie.get("locale")?.startsWith("id") ||
                    cookie.get("locale")?.startsWith("ja")
                ) &&
                !cookie.get("hasSeenLocaleBanner")
            ) {
                banner.show(
                    i18n.t("banners.locale"),
                    {
                        type: "warning",
                        closeAction: { 
                            onClick: () => {
                                cookie.set("hasSeenLocaleBanner", "true");
                            } 
                        }
                    }
                );
            }
        }

        if (!localStorage.getItem("hasSeenBetaBanner")) {
            banner.show(
                i18n.t("banners.beta"),
                {
                    type: "error",
                    button: { 
                        label: "Join our Discord", 
                        onClick: () => {
                            window.open(window.config.metadata.urls.discord.main, "_blank");
                        } 
                    },
                    closeAction: { 
                        onClick: () => {
                            localStorage.setItem("hasSeenBetaBanner", "true");
                        } 
                    }
                }
            );
        }

        if (
            window.config.maintenance.isEnabled && window.config.maintenance.allowBypass &&
            cookie.get("hasSeenMaintenanceBanner")?.split("T")[0] !==
                new Date().toISOString().split("T")[0]
        ) {
            banner.show(
                "OpenProfile is under maintenance. Most users are currently unable to interact, but your permissions allow you to continue using OpenProfile normally.",
                {
                    type: "warning",
                    closeAction: {
                        onClick: () => {
                            cookie.set(
                                "hasSeenMaintenanceBanner",
                                new Date().toISOString()
                            );
                        }
                    }
                }
            );
        }

        if (
            !localStorage.getItem("hasSeenInviteBanner") 
            && cookie.get("inviteCode") 
            && !window.session?.userId
        ) {
            try {
                const inviteRes = await fetch(
                    `${apiBaseUrl}/v3/invites/code/${cookie.get("inviteCode")}`,
                    { credentials: "include" }
                );

                if (inviteRes.ok) {
                    const inviteResponse: InviteType = await inviteRes.json();

                    if (inviteResponse?.ownerId) {
                        const whoIsRes = await fetch(
                            `${apiBaseUrl}/v3/whatis/${inviteResponse.ownerId}`,
                            { credentials: "include" }
                        );

                        if (whoIsRes.ok) {
                            const whoIsResponse: WhatIsType = await whoIsRes.json();

                            banner.show(
                                // eslint-disable-next-line @typescript-eslint/ban-ts-comment
                                // @ts-ignore
                                <>
                                    <Link to={`${mainBaseUrl}/user/${whoIsResponse.primaryUsername}`} className="underline">
                                        {whoIsResponse.displayName || whoIsResponse.primaryUsername || whoIsResponse.id}
                                    </Link>
                                    {" "}invited you to join OpenProfile with a gift of 30 days{" "}
                                    <Link to={`${mainBaseUrl}/premium`} className="underline">
                                        premium
                                    </Link>
                                    !
                                </>,
                                {
                                    type: "premium",
                                    button: {
                                        label: "Register",
                                        onClick: () => {
                                            const dialog = document.getElementById("login") as HTMLDialogElement | null;
                                            dialog?.showModal();
                                        }
                                    },
                                    closeAction: {
                                        onClick: () => {
                                            localStorage.setItem("hasSeenInviteBanner", "true");
                                        }
                                    }
                                }
                            );
                        }
                    }
                }
            } catch {
                // Ignore invalid or expired invite codes so bootstrap still renders
            }
        }

        if (
            !localStorage.getItem("hasSeenSubscribeBanner") 
            && window.session?.userId
        ) {
            try {
                const response = await fetch(
                    `${authBaseUrl}/billing/subscription`,
                    { credentials: "include" }
                );

                if (response.ok) {
                    const data: GetSubscriptionType = await response.json();

                    if (data.isCanceledAndLastWeek) {
                        banner.show(
                            `Your ad-free experience and other benefits will end on ${formatShortRelative(data?.endDate)}.`,
                            {
                                type: "premium",
                                button: {
                                    label: "Resubscribe",
                                    onClick: () => {
                                        window.dispatchEvent(new Event("open-subscribe-modal"));
                                    }
                                },
                                closeAction: {
                                    onClick: () => {
                                        localStorage.setItem("hasSeenSubscribeBanner", "true");
                                    }
                                }
                            }
                        );
                    }
                }
            } catch {
                // Ignore subscription fetch errors so bootstrap still renders
            }
        }
    }

    ReactDOM.createRoot(document.getElementById("root")!).render(
        <React.StrictMode>
            <HelmetProvider>
                <I18nextProvider i18n={i18n}>
                    {(
                        (window.config.maintenance.isEnabled &&
                            !(
                                window.config.maintenance.allowBypass &&
                                window.session?.userId &&
                                window.session?.permissions?.array?.includes("BYPASS_CONNECTION_LIMIT")
                            )) ||
                        window.session.action === "DISPLAY_MAINTENANCE"
                    ) ? (
                        <RouterProvider
                            router={createBrowserRouter([
                                {
                                    path: "*",
                                    element: <Maintenance />,
                                },
                            ])}
                        />
                    ) : (
                        <RouterProvider router={router} />
                    )}
                </I18nextProvider>
            </HelmetProvider>
        </React.StrictMode>
    );
}

bootstrap();
