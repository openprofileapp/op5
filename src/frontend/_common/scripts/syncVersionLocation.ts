export function syncVersionLocation(redirectToNightly: boolean): void {
    if (!window.config.isProduction) return;

    const { protocol, hostname, pathname, search, hash } = window.location;
    const parts = hostname.split(".");

    if (parts.length < 3) return;

    const withoutNightly = parts.filter((part) => part !== "nightly");

    let nextHost: string;
    if (redirectToNightly) {
        const envIndex = withoutNightly.findIndex((part) => part === "dev" || part === "prod");
        const insertAt = envIndex !== -1 ? envIndex : 1;
        withoutNightly.splice(insertAt, 0, "nightly");
        nextHost = withoutNightly.join(".");
    } else {
        nextHost = withoutNightly.join(".");
    }

    if (nextHost === hostname) return;

    window.location.replace(`${protocol}//${nextHost}${pathname}${search}${hash}`);
}
