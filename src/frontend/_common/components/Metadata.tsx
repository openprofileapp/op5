import { Helmet } from 'react-helmet-async';
import { URL } from "kage-library/client";
import { useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";

import { cdnBaseUrl, mainBaseUrl } from '../scripts/domains.js';

type Metadata = {
    favicon?: string,
    title?: string,
    description?: string,
    keywords?: string,
    image?: string,
    author?: string,
    allowIndex?: boolean,
    useThumbnail?: boolean
}

export default function Metadata({
    favicon,
    title,
    description,
    keywords,
    image,
    author,
    allowIndex = true,
    useThumbnail = false
}: Metadata) {
    const { t, ready: isTranslationReady } = useTranslation();
    const location = useLocation();

    if (!isTranslationReady) return null;

    const url = new URL(window.location.origin + location.pathname);
    const hostname = window.location.hostname;
    const isStudio = hostname === window.config.domains.studio || hostname.endsWith(`.${window.config.domains.studio}`);
    const isSupport = hostname === window.config.domains.support || hostname.endsWith(`.${window.config.domains.support}`);

    const suffix = `${isStudio ? " Studio" : ""}${isSupport ? " Support" : ""}`;
    const formattedTitle = title
        ? `${title} | ${window.config.metadata.name}${suffix}`
        : `${window.config.metadata.name}${t("metadata.tagline") ? " | " : ""}${t("metadata.tagline")}${suffix}`;

    const formattedDescription = description || t("metadata.description");
    const formattedKeywords = [t("metadata.keywords"), keywords].filter(Boolean).join(", ");

    const imageAsset =
        image ||
        window.config.metadata.assets.banner ||
        window.config.metadata.assets.icon ||
        window.config.metadata.assets.logo;
    const formattedImage = imageAsset?.startsWith("http") ? imageAsset : `${cdnBaseUrl}${imageAsset}`;

    const formattedIcon = `${cdnBaseUrl}/crop/circle?url=${encodeURIComponent(`${cdnBaseUrl}${window.config.metadata.assets.icon}`)}`;
    const formattedAuthor = author || window.config.metadata.legal.owner;
    const formattedUrl = `${url.protocol}://${url.subdomain ?? ""}${url.subdomain ? "." : ""}${url.domain}${url.path}`;
    const formattedVersion = `${window.config.metadata.version.semver}-${window.config.metadata.version.stage}-${window.config.metadata.version.build}`;
    const formattedRobots = allowIndex ? "index, follow" : "noindex, nofollow";

    const twitterCardType = useThumbnail ? "summary" : "summary_large_image";
    const iconHref = favicon || formattedIcon;

    return (
        <Helmet>
            <title>{formattedTitle}</title>
            <meta name="description" content={formattedDescription} />
            <meta name="keywords" content={formattedKeywords} />
            {formattedAuthor && <meta name="author" content={formattedAuthor} />}

            <meta property="og:type" content="website" />
            <meta property="og:title" content={formattedTitle} />
            <meta property="og:description" content={formattedDescription} />
            <meta property="og:image" content={formattedImage} />
            <meta property="og:image:type" content="image/png" />
            {useThumbnail && <meta property="og:image:width" content="600" />}
            {useThumbnail && <meta property="og:image:height" content="600" />}

            <meta property="og:url" content={formattedUrl} />
            <meta property="og:site_name" content={window.config.metadata.name} />

            <meta name="twitter:card" content={twitterCardType} />
            <meta name="twitter:title" content={formattedTitle} />
            <meta name="twitter:description" content={formattedDescription} />
            <meta name="twitter:image" content={formattedImage} />
            {formattedAuthor && <meta name="twitter:creator" content={formattedAuthor} />}
            <meta name="twitter:site" content={window.config.metadata.name} />
            <meta name="twitter:url" content={formattedUrl} />

            <meta name="theme-color" content={window.config.theme.accent} />

            <link rel="icon" href={iconHref} />
            <link rel="apple-touch-icon" href={iconHref} />

            <meta name="application-name" content={window.config.metadata.name} />
            <meta name="apple-mobile-web-app-capable" content="yes" />
            <meta name="apple-mobile-web-app-status-bar-style" content="default" />
            <meta name="mobile-web-app-capable" content="yes" />

            <script type="application/ld+json">
                {JSON.stringify({
                    "@context": "https://schema.org",
                    "@type": "WebSite",
                    name: window.config.metadata.name,
                    description: formattedDescription,
                    image: formattedImage,
                    url: formattedUrl
                })}
            </script>

            <link rel="manifest" href={`${mainBaseUrl}/manifest.json?version=${formattedVersion}`} />
            <link rel="canonical" href={formattedUrl} />
            <meta charSet="utf-8" />
            <meta name="robots" content={formattedRobots} />
            <meta name="noai" content="true" />
            <meta name="noimageai" content="true" />
            <meta name="tdm-reservation" content="1" />
        </Helmet>
    );
}
