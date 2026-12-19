import { banner } from "./banner.js";
import { cookie } from "./cookies.js";
import { authBaseUrl, mainBaseUrl } from "./domains.js";

export const verifySession = async (): Promise<void> => {
    try {
        const inviteCode = new URLSearchParams(window.location.search).get("invite");

        const response = await fetch(
            `${authBaseUrl}/session${inviteCode ? `?invite=${encodeURIComponent(inviteCode)}` : ""}`,
            { credentials: "include" }
        );

        window.session = await response.json();

        const is503Page = window.location.pathname === "/503";
        const is503Action = window.session?.action === "DISPLAY_503";
        const is503BypassAction = window.session?.action === "DISPLAY_503_BYPASS";
        const isOnboarding = window.session?.action === "DISPLAY_ONBOARDING";
        const onboardingUrl = new URL(`${mainBaseUrl}/account/onboarding`, window.location.origin);
        const isOnboardingPage =
            window.location.origin === onboardingUrl.origin &&
            window.location.pathname === onboardingUrl.pathname;

        if (
            is503BypassAction &&
            cookie.get("hasSeen503BypassBanner")?.split("T")[0] !==
                new Date().toISOString().split("T")[0]
        ) {
            banner.show(
                "Your permissions bypass the maximum connected user limit. OpenProfile may run slower than normal.",
                {
                    type: "warning",
                    closeAction: {
                        onClick: () => {
                            cookie.set(
                                "hasSeen503BypassBanner",
                                new Date().toISOString()
                            );
                        }
                    }
                }
            );
        }

        if (is503Action) {
            if (!is503Page) {
                window.location.replace("/503");
            }
            return;
        }

        if (isOnboarding) {
            if (!isOnboardingPage && window.location.href !== onboardingUrl.href) {
                window.location.replace(onboardingUrl.href);
            }
            return;
        }

        if (isOnboardingPage && !isOnboarding) {
            window.location.replace(`${mainBaseUrl}/user/${window.session?.userId}`);
            return;
        }

        if (is503Page && window.location.pathname !== "/") {
            window.location.replace("/");
        }
    } catch (error) {
        console.error("Failed to verify session:", error);
    }
};
