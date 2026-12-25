import React from "react"
import ReactDOM from "react-dom/client"
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom"
import { HelmetProvider } from "react-helmet-async"
import { I18nextProvider } from "react-i18next"

import i18n from "../_common/i18n.js"
import { ModalProvider } from "../_common/hooks/ModalContext.hook.js"

import { apiBaseUrl, isIpOrLocalhost } from "../_common/scripts/domains.js"
import { banner } from "../_common/scripts/banner.js"
import { verifySession } from "../_common/scripts/session.js"
import setupWebPushNotifications from "../_common/scripts/webPush.js"
import { applyTheme, fonts } from "../_common/scripts/themes.js"
import { cookie } from "../_common/scripts/cookies.js"
import { getImportantChanges } from "../_common/scripts/getImportantChanges.js"

import "../_common/styles/tailwind.css"
import "../_common/styles/app.css"
import "./scripts/main.js"

const FONT_STYLE_ID = "openprofile-fonts-style"
let fontStyleEl = document.getElementById(FONT_STYLE_ID) as HTMLStyleElement | null
if (!fontStyleEl) {
    fontStyleEl = document.createElement("style")
    fontStyleEl.id = FONT_STYLE_ID
    document.head.appendChild(fontStyleEl)
}
fontStyleEl.textContent = fonts

import Layout from "./Layout.js"

import ToastContainer from "../_common/components/ToastContainer.js"
import CaptchaPortal from "../_common/components/modals/CaptchaPortal.js"
import Messages from "../_common/components/Messages.js"

import Dashboard from "./pages/Dashboard.js"
import Analytics from "./pages/Analytics.js"
import Content from "./pages/Content.js"
import Templates from "./pages/Templates.js"
import Blocks from "./pages/Blocks.js"
import Datasets from "./pages/Datasets.js"
import Trash from "./pages/Trash.js"

import Character from "./pages/Character.js"
import Template from "./pages/Template.js"
import Block from "./pages/Block.js"

import Unavailable from "../_common/pages/Unavailable.js"
import NotFound from "../_common/pages/NotFound.js"
import Maintenance from "../_common/pages/Maintenance.js"
import { syncVersionLocation } from "../_common/scripts/syncVersionLocation.js"

// eslint-disable-next-line react-refresh/only-export-components
function RootLayout() {
    return <Layout />
}

type RootGlobal = typeof globalThis & {
    __openprofileRoot?: ReactDOM.Root
    __openprofileBootstrapped?: boolean
}

function getOrCreateRoot(container: HTMLElement): ReactDOM.Root {
    const globalForRoot = globalThis as RootGlobal
    if (!globalForRoot.__openprofileRoot) {
        globalForRoot.__openprofileRoot = ReactDOM.createRoot(container)
    }
    return globalForRoot.__openprofileRoot
}

async function bootstrap() {
    if (!cookie.get("theme")) {
        cookie.set("theme", window.session?.user?.theme || "dark");
    }

    await applyTheme(
        window.session?.user?.theme || cookie.get("theme") || "dark"
    );
    
    if (!window.config.maintenance.isEnabled || window.config.maintenance.allowBypass) {
        await verifySession()
        await getImportantChanges()

        if (window.session?.userId) {
            const response = await fetch(
                `${apiBaseUrl}/v3/users?id=${window.session.userId}`,
                { credentials: "include" }
            )

            const data = await response.json()

            window.session.user = data?.items?.[0]

            syncVersionLocation(window.session.user?.redirectToNightly as boolean)

            if (window.isSecureContext && "serviceWorker" in navigator) {
                void setupWebPushNotifications()
            }
        }

        if (!cookie.get("theme")) {
            cookie.set("theme", window.session?.user?.theme || "dark")
        }

        await applyTheme(
            window.session?.user?.theme || cookie.get("theme") || "dark"
        )

        if (!cookie.get("locale")) {
            cookie.set(
                "locale",
                window.session.locale || window.config.metadata.locale
            )
        }

        if (cookie.get("locale")) {
            await i18n.changeLanguage(cookie.get("locale") as string)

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
                                cookie.set("hasSeenLocaleBanner", "true")
                            }
                        }
                    }
                )
            }
        }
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

    const container = document.getElementById("root")
    if (!container) {
        throw new Error("Root container #root not found")
    }

    const root = getOrCreateRoot(container)

    root.render(
        <React.StrictMode>
            <HelmetProvider>
                <I18nextProvider i18n={i18n}>
                    <BrowserRouter>
                        {(
                            (window.config.maintenance.isEnabled &&
                                !(
                                    window.config.maintenance.allowBypass &&
                                    window.session?.userId &&
                                    window.session?.permissions?.array?.includes("BYPASS_CONNECTION_LIMIT")
                                )) ||
                            window.session.action === "DISPLAY_MAINTENANCE"
                        ) ? (
                            <Maintenance />
                        ) : (
                            <ModalProvider>
                                <ToastContainer />
                                <CaptchaPortal
                                    siteKey={window.config.integrations.hcaptcha}
                                />
                                <Messages />

                                <Routes>
                                    <Route
                                        path={`${isIpOrLocalhost() ? "/studio" : ""}/character/:assetId/:categoryId?/:blockId?`}
                                        element={<Character />}
                                    />

                                    <Route
                                        path={`${isIpOrLocalhost() ? "/studio" : ""}/template/:templateId/:categoryId?/:blockId?`}
                                        element={<Template />}
                                    />

                                    <Route element={<RootLayout />}>
                                        <Route
                                            path={`${isIpOrLocalhost() ? "/studio" : ""}/`}
                                            element={<Navigate to={`${isIpOrLocalhost() ? "/studio" : ""}/dashboard`} replace />}
                                        />
                                        <Route path={`${isIpOrLocalhost() ? "/studio" : ""}/dashboard`} element={<Dashboard />} />
                                        <Route path={`${isIpOrLocalhost() ? "/studio" : ""}/analytics`} element={<Analytics />} />
                                        <Route path={`${isIpOrLocalhost() ? "/studio" : ""}/content`} element={<Content />} />
                                        <Route path={`${isIpOrLocalhost() ? "/studio" : ""}/templates`} element={<Templates />} />
                                        <Route path={`${isIpOrLocalhost() ? "/studio" : ""}/blocks`} element={<Blocks />} />
                                        <Route path={`${isIpOrLocalhost() ? "/studio" : ""}/datasets`} element={<Datasets />} />
                                        <Route path={`${isIpOrLocalhost() ? "/studio" : ""}/block/:blockId`} element={<Block />} />
                                        <Route path={`${isIpOrLocalhost() ? "/studio" : ""}/trash`} element={<Trash />} />

                                        <Route path={`${isIpOrLocalhost() ? "/studio" : ""}/503`} element={<Unavailable />} />
                                        <Route path={`${isIpOrLocalhost() ? "/studio" : ""}/404`} element={<NotFound />} />
                                        <Route path="*" element={<Navigate to={`${isIpOrLocalhost() ? "/studio" : ""}/404`} replace />} />
                                    </Route>
                                </Routes>
                            </ModalProvider>
                        )}
                    </BrowserRouter>
                </I18nextProvider>
            </HelmetProvider>
        </React.StrictMode>
    )
}

const globalForBoot = globalThis as RootGlobal
if (!globalForBoot.__openprofileBootstrapped) {
    globalForBoot.__openprofileBootstrapped = true
    void bootstrap()
}
