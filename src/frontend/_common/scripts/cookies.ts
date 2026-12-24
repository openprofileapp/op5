import { URL } from "kage-library/client";
import { isIpOrLocalhost } from "./domains.js";

export const cookie = {
    set(name: string, value: string, maxAge = 2147483647): void {
        const isHttps = window.location.protocol === "https:";

        const parts = [
            `${encodeURIComponent(name)}=${encodeURIComponent(value)}`,
            "Path=/",
            `Max-Age=${maxAge}`,
            `SameSite=${isHttps ? "None" : "Lax"}`,
        ];

        if (!isIpOrLocalhost() && window.config?.domains?.main) {
            const url = new URL(`${!isIpOrLocalhost ? "https://" : "http://"}${window.config.domains.main}`);
            const domain = url.domain;

            if (domain && !isIpOrLocalhost()) {
                parts.push(`Domain=${domain}`);
            }
        }

        if (isHttps) {
            parts.push("Secure");
        }

        document.cookie = parts.join("; ");
    },

    get(name: string): string | null {
        const prefix = `${encodeURIComponent(name)}=`;

        const item = document.cookie
            .split("; ")
            .find(entry => entry.startsWith(prefix));

        return item
            ? decodeURIComponent(item.slice(prefix.length))
            : null;
    },

    has(name: string): boolean {
        return this.get(name) !== null;
    },

    remove(name: string): void {
        this.set(name, "", 0);
    },
};
