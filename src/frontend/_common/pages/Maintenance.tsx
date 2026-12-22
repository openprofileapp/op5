import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import Metadata from "../components/Metadata.js";
import Marquee from "../components/Marquee.js";
import { verifySession } from "../scripts/session.js";
import LoginModal from "../components/modals/LoginModal.js";

export default function Maintenance() {
    const { t, ready: isTranslationReady } = useTranslation();
    const [countdown, setCountdown] = useState(60);
    const hasRedirected = useRef(false);

    useEffect(() => {
        if (hasRedirected.current) return;

        const permissions = window.session?.permissions?.array ?? [];
        const hasBypass =
            Boolean(window.config?.maintenance?.allowBypass) &&
            Boolean(window.session?.userId) &&
            window.session?.action !== "DISPLAY_MAINTENANCE" &&
            permissions.includes("BYPASS_CONNECTION_LIMIT");

        if (hasBypass) {
            hasRedirected.current = true;
        }
    }, []);

    useEffect(() => {
        const timer = setInterval(() => {
            setCountdown((prev) => {
                if (prev <= 1) {
                    verifySession();
                    return 60;
                }
                return prev - 1;
            });
        }, 1000);

        return () => clearInterval(timer);
    }, []);

    if (!isTranslationReady) return null;

    return (
        <>
            <Metadata
                title={t("metadata.titles.maintenance")}
                allowIndex={false}
            />

            <LoginModal />

            <div className="relative min-h-screen w-full flex items-center justify-center md:p-4 bg-base-200 overflow-hidden select-none">
                <Marquee
                    primaryText={`${t("pages.maintenance.marquee")} • ${t("pages.maintenance.marquee")} • `}
                />

                <div className="relative z-10 w-full h-screen md:h-auto md:w-128 md:max-w-full md:rounded-lg bg-base-100 p-6 flex flex-col items-center justify-center text-center gap-2 text-2xl border border-base-300">
                    <div>
                        <h3 className="font-nerdfont text-6xl text-center mb-4">
                            
                        </h3>

                        <h3 className="text-center text-2xl font-bold">
                            {t("metadata.titles.maintenance")}
                        </h3>

                        <p className="text-center text-sm text-sub py-4">
                            {window.config.maintenance.reason || t("maintenance.reason")}
                        </p>

                        <p className="text-center text-sm text-sub pb-4">
                            {t("pages.unavailable.update")} {countdown} {t("pages.seconds")}...
                        </p>

                        {window.config.maintenance.allowBypass && (
                            <button
                                className="btn btn-primary h-12 px-8 mt-2"
                                onClick={() => (
                                    document.getElementById("login") as HTMLDialogElement | null
                                )?.showModal()}
                            >
                                Partner/Staff Login
                            </button>
                        )}
                    </div>
                </div>
            </div>
        </>
    );
}
