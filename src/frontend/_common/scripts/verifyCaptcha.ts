import { isIpOrLocalhost } from "./domains.js";

export async function verifyCaptcha(token: string) {
    if (!window.config.useCAPTCHA) return true;

    const response = await fetch(
        `${!isIpOrLocalhost ? "https://" : "http://"}${window.config.domains.auth}/captcha/verify`,
        {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            credentials: "include",
            body: JSON.stringify({
                token,
            }),
        }
    );

    return response.ok;
}