export function isIpOrLocalhost(): boolean {
    const hostname = window.location.hostname;

    const isPrivateIP =
        /^10\./.test(hostname) ||
        /^192\.168\./.test(hostname) ||
        /^172\.(1[6-9]|2\d|3[0-1])\./.test(hostname);

    return (
        hostname === window.config.domains.gateway ||
        hostname === "localhost" ||
        hostname === "127.0.0.1" ||
        isPrivateIP
    );
}

export function isNightly(): boolean {
    return window.location.hostname === 
        window.config.domains.nightly;
}

const protocal = isIpOrLocalhost() ? "http://" : "https://";

export const authBaseUrl = [
    protocal,
    isIpOrLocalhost() ? window.location.host : window.config.domains.auth,
    isIpOrLocalhost() ? "/auth" : ""
].join("");

export const apiBaseUrl = [
    protocal,
    isIpOrLocalhost() ? window.location.host : window.config.domains.api,
    isIpOrLocalhost() ? "/api" : ""
].join("");

export const cdnBaseUrl = [
    protocal,
    isIpOrLocalhost() ? window.location.host : window.config.domains.cdn,
    isIpOrLocalhost() ? "/cdn" : ""
].join("");

export const mainBaseUrl = [
    protocal,
    isIpOrLocalhost() ? window.location.host : window.config.domains.main,
].join("");

export const supportBaseUrl = [
    protocal,
    isIpOrLocalhost() ? window.location.host : window.config.domains.support,
    isIpOrLocalhost() ? "/support" : ""
].join("");

export const studioBaseUrl = [
    protocal,
    isIpOrLocalhost() ? window.location.host : window.config.domains.studio,
    isIpOrLocalhost() ? "/studio" : ""
].join("");

export const nightlyBaseUrl = [
    protocal,
    window.config.domains.nightly
].join("");

export const shortlinkBaseUrl = [
    protocal,
    window.config.domains.shortlink,
    isIpOrLocalhost() ? "/shortlink" : ""
].join("");
