import { useTranslation } from "react-i18next";
import { useState, useRef, useImperativeHandle, forwardRef, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";

import { cdnBaseUrl, mainBaseUrl, studioBaseUrl } from "../../scripts/domains.js";
import { DraftCharacterType, GetPublishedCharacterItemType } from "../../../../_common/types/characters/character.type.js";
import ZoomableMedia from "../ZoomableMedia.js";
import { formatNumber } from "kage-library/client";
import Badges from "../Badges.js";
import { formatShortRelative } from "../../scripts/time.js";
import { formatDisplayNameToUrl } from "../../scripts/formatDisplayNameToUrl.js";
import { useModals } from "../../hooks/ModalContext.hook.js";

export interface CharacterModalRef {
    open: (data: GetPublishedCharacterItemType) => void;
    close: () => void;
}

interface ChangeLogEntryProps {
    item: {
        _id: string;
        date: string | Date;
        text: string;
    };
    index: number;
    isLast: boolean;
}

function ChangeLogEntry({
    item,
    index,
    isLast,
}: ChangeLogEntryProps) {
    const [isExpanded, setIsExpanded] = useState(false);
    const [date, setDate] = useState(formatShortRelative(item.date));

    useEffect(() => {
        const interval = setInterval(() => {
            setDate(formatShortRelative(item.date));
        }, 1000);

        return () => clearInterval(interval);
    }, [item.date]);

    return (
        <div
            className={`
                w-full border border-base-300
                transition-colors
                ${index % 2 === 0 ? "bg-base-200" : "bg-[#151515]"}
                ${index === 0 ? "rounded-t" : ""}
                ${isLast ? "rounded-b" : ""}
            `}
        >
            <button
                type="button"
                className="w-full flex items-center gap-3 p-3 text-left cursor-pointer"
                onClick={() => setIsExpanded((prev) => !prev)}
                aria-expanded={isExpanded}
            >
                <span className="font-nerdfont leading-none text-center text-sm w-4">
                    {isExpanded ? "" : ""}
                </span>

                <span className="text-sm text-sub">
                    {date}
                </span>
            </button>

            {isExpanded && (
                <div className="px-3 pb-3">
                    <div className="text-sm leading-relaxed whitespace-pre-wrap break-words">
                        {item.text}
                    </div>
                </div>
            )}
        </div>
    );
}

const CharacterModal = forwardRef<CharacterModalRef>((_, ref) => {
    const { t, ready: isTranslationReady } = useTranslation();
    const { editCharacterModal } = useModals();
    const dialogRef = useRef<HTMLDialogElement | null>(null);
    const boxRef = useRef<HTMLDivElement | null>(null);
    const openTimerRef = useRef<number | null>(null);
    const closeTimerRef = useRef<number | null>(null);
    const isClosingRef = useRef(false);

    const [data, setData] = useState<GetPublishedCharacterItemType>();
    const [loading, setLoading] = useState<boolean>(true);
    const [updatedDate, setUpdatedDate] = useState<string>();

    const [showChangeLogs, setShowChangeLogs] = useState<boolean>(false);

    const isStudio = window.location.hostname.includes(window.config.domains.studio);
    const isTrash = /(^|\/)trash(\/|$)/.test(window.location.pathname);

    const clearTimers = useCallback(() => {
        if (openTimerRef.current !== null) {
            window.clearTimeout(openTimerRef.current);
            openTimerRef.current = null;
        }
        if (closeTimerRef.current !== null) {
            window.clearTimeout(closeTimerRef.current);
            closeTimerRef.current = null;
        }
    }, []);

    const resetState = useCallback(() => {
        clearTimers();
        isClosingRef.current = false;
        setData(undefined);
        setLoading(true);
        setShowChangeLogs(false);
    }, [clearTimers]);

    const finishCloseAfterAnimation = useCallback(() => {
        if (!isClosingRef.current) return;
        const dialog = dialogRef.current;
        if (dialog?.open) return;
        resetState();
    }, [resetState]);

    const beginClose = useCallback(() => {
        clearTimers();
        isClosingRef.current = true;

        const dialog = dialogRef.current;
        if (dialog?.isConnected && dialog.open) {
            try {
                dialog.close();
            } catch (err) {
                console.warn("CharacterModal close error:", err);
                resetState();
                return;
            }
        }

        closeTimerRef.current = window.setTimeout(() => {
            closeTimerRef.current = null;
            finishCloseAfterAnimation();
        }, 250);
    }, [clearTimers, finishCloseAfterAnimation, resetState]);

    useImperativeHandle(ref, () => ({
        open: (nextData: GetPublishedCharacterItemType) => {
            clearTimers();
            isClosingRef.current = false;
            setData(nextData);
            setLoading(false);
            setUpdatedDate(formatShortRelative(nextData?.updatedDate));

            openTimerRef.current = window.setTimeout(() => {
                openTimerRef.current = null;
                const dialog = dialogRef.current;
                if (!dialog || !dialog.isConnected || dialog.open || isClosingRef.current) {
                    return;
                }
                try {
                    dialog.showModal();
                } catch (err) {
                    console.warn("CharacterModal showModal error:", err);
                }
            }, 0);
        },
        close: beginClose,
    }), [beginClose, clearTimers]);

    const handleClose = useCallback(() => {
        beginClose();
    }, [beginClose]);

    useEffect(() => {
        return () => clearTimers();
    }, [clearTimers]);

    useEffect(() => {
        const interval = setInterval(() => {
            setUpdatedDate(formatShortRelative(data?.updatedDate));
        }, 1000);

        return () => clearInterval(interval);
    }, [data?.updatedDate]);

    const resolveMediaUrl = (url?: string | null, fallback?: string): string => {
        if (!url || !url.trim()) {
            return fallback ?? "";
        }
        if (
            url.startsWith("blob:") ||
            url.startsWith("data:") ||
            url.startsWith("http://") ||
            url.startsWith("https://")
        ) {
            return url;
        }
        const base = cdnBaseUrl.endsWith("/") ? cdnBaseUrl.slice(0, -1) : cdnBaseUrl;
        const path = url.startsWith("/") ? url : `/${url}`;
        return `${base}${path}`;
    };

    const noImageUrl = resolveMediaUrl(window.config.metadata.assets.noImage);
    const avatarSrc = resolveMediaUrl(data?.avatar, noImageUrl);
    const animatedAvatarSrc = resolveMediaUrl(data?.animatedAvatar);
    const hasAnimatedAvatar = Boolean(animatedAvatarSrc.trim());

    if (!isTranslationReady) return null;

    const auraStyle: React.CSSProperties = data?.isAuraEnabled
        ? {
            ["--aura-type" as string]: `aura-${data.auraType || "flow"}`,
            ["--aura-primary" as string]: data.auraPrimary || "var(--color-accent)",
            ["--aura-secondary" as string]: data.auraSecondary || "var(--color-accent)",
        }
        : {
            border: "1px solid #222222",
        };

    return (
        <dialog
            ref={dialogRef}
            className="modal"
            onClose={() => {
                if (!isClosingRef.current) {
                    isClosingRef.current = true;
                }
                if (closeTimerRef.current === null) {
                    closeTimerRef.current = window.setTimeout(() => {
                        closeTimerRef.current = null;
                        finishCloseAfterAnimation();
                    }, 250);
                }
            }}
        >
            {data && (
                <div
                    ref={boxRef}
                    className="modal-box aura-effect max-w-180 h-164 relative flex flex-col pt-[110px] md:pt-[140px]"
                    style={auraStyle}
                    onAnimationEnd={(e) => {
                        if (e.target === boxRef.current && isClosingRef.current) {
                            finishCloseAfterAnimation();
                        }
                    }}
                    onTransitionEnd={(e) => {
                        if (e.target === boxRef.current && isClosingRef.current) {
                            finishCloseAfterAnimation();
                        }
                    }}
                >
                    <form method="dialog">
                        <button
                            type="button"
                            className="cursor-pointer absolute right-0 top-0 m-5 text-2xl font-nerdfont z-30"
                            onClick={handleClose}
                        >
                            
                        </button>
                    </form>

                    {loading ? (
                        <div className="mask-graident skeleton absolute z-1 top-0 left-0 md:rounded-t-lg h-[110px] md:h-[164px] w-full object-cover"/>
                    ) : (
                        (() => {
                            const Component = data.banner ? ZoomableMedia : "img";

                            return (
                                <Component
                                    className="mask-graident absolute z-1 top-0 left-0 md:rounded-t-lg h-[110px] md:h-[164px] w-full object-cover"
                                    src={loading ? "" : data.banner ? `${cdnBaseUrl}${data.banner}` : `${cdnBaseUrl}${window.config.metadata.assets.noImage}`}
                                    alt={loading ? "" : "banner"}
                                />
                            );
                        })()
                    )}

                    <div className="absolute z-3 top-14 hidden md:block w-40 h-40 rounded-full overflow-hidden border-8 border-base-200 bg-base-100">
                        {loading ? (
                            <div className="skeleton w-full h-full rounded-full" />
                        ) : hasAnimatedAvatar && data.owner.badges.some(badge => badge.type === "PREMIUM") ? (
                            <ZoomableMedia
                                className="w-full h-full object-cover"
                                src={animatedAvatarSrc}
                                alt="animated avatar"
                            />
                        ) : (
                            <ZoomableMedia
                                className="w-full h-full object-cover"
                                src={avatarSrc}
                                alt="avatar"
                            />
                        )}
                    </div>

                    <div className="relative pt-4 z-2 flex flex-col md:flex-row gap-6 w-full flex-1 min-h-0 overflow-y-auto md:overflow-hidden scrollbar">
                        <div className="flex flex-col justify-between w-full md:flex-1 order-2 md:order-1 gap-4 border-t md:border-t-0 md:border-r border-base-300 pt-4 md:pt-18 md:pr-4 shrink-0 md:shrink min-h-0 overflow-visible md:overflow-hidden">
                            <div className="flex flex-col gap-4 w-full overflow-visible md:overflow-y-auto scrollbar pr-1 flex-1 min-h-0 pb-2">
                                <div className="grid grid-cols-1 gap-2.5 text-xs">
                                    <div className="flex flex-col">
                                        <span className="font-bold text-sub uppercase tracking-wider">
                                            {loading ? (
                                                <div className="skeleton rounded-full h-4 w-24"></div>
                                            ) : (
                                                "Registered"
                                            )}
                                        </span>
                                        {loading ? (
                                            <div className="skeleton rounded-full h-4 w-36 mt-1"></div>
                                        ) : (
                                            formatShortRelative(data.createdDate)
                                        )}
                                    </div>

                                    <div className="flex flex-col">
                                        <span className="text-sub font-bold uppercase tracking-wider">
                                            {loading ? (
                                                <div className="skeleton rounded-full h-4 w-24"></div>
                                            ) : (
                                                <>
                                                    {isStudio ? "Last Edited" : "Last Updated"}
                                                </>
                                            )}
                                        </span>
                                        {loading ? (
                                            <div className="skeleton rounded-full h-4 w-36 mt-2"></div>
                                        ) : (
                                            <div className="flex flex-col gap-2">
                                                {updatedDate}

                                                {data?.changelogs?.length > 0 && (
                                                    <button
                                                        type="button"
                                                        className="flex items-center gap-1.5 w-fit cursor-pointer"
                                                        onClick={() => setShowChangeLogs(!showChangeLogs)}
                                                    >
                                                        <span className="font-nerdfont leading-none text-sm">
                                                            󰈙
                                                        </span>

                                                        <span className="underline">
                                                            {showChangeLogs ? "Hide Change Logs" : "Show Change Logs"}
                                                        </span>
                                                    </button>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                </div>

                                <div className="text-xs border-t border-base-300 pt-4">
                                    <div className="flex flex-col">
                                        <span className="text-sub font-bold uppercase tracking-wider">
                                            {loading ? (
                                                <div className="skeleton rounded-full h-4 w-24"></div>
                                            ) : (
                                                "Owner"
                                            )}
                                        </span>
                                        {loading ? (
                                            <div className="skeleton rounded-full h-4 w-36 mt-1"></div>
                                        ) : (
                                            <Link
                                                className="text-sm hover:underline w-fit"
                                                to={`${mainBaseUrl}/user/${data.owner?.username || data.owner?.id}`}
                                                onClick={handleClose}
                                            >
                                                {data.owner?.displayName || data.owner?.username || data.owner?.id}
                                            </Link>
                                        )}
                                    </div>
                                </div>

                                <div className="border-t border-base-300 pt-4">
                                    <div className="flex flex-col">
                                        <span className="text-sub font-bold uppercase tracking-wider">
                                            {loading && (
                                                <div className="skeleton rounded-full h-4 w-24"></div>
                                            )}
                                        </span>
                                        {loading && (
                                            <div className="skeleton rounded-full h-4 w-36 mt-1"></div>
                                        )}
                                    </div>

                                    {!loading && (
                                        <span className="text-xs uppercase text-sub tracking-wider font-bold block">
                                            Collaborations coming soon
                                        </span>
                                    )}
                                </div>
                            </div>

                            <div className="flex flex-col gap-1 text-xs border-t border-base-300 pt-2 shrink-0 max-h-none md:max-h-[35%] overflow-visible md:overflow-y-auto scrollbar">
                                <span className="text-xs uppercase text-sub tracking-wider font-bold block">
                                    {loading ? (
                                        <div className="skeleton rounded-full h-4 w-24"></div>
                                    ) : (
                                        "Legal Information"
                                    )}
                                </span>
                                {loading ? (
                                    <div className="skeleton rounded-full h-4 w-36 mt-1"></div>
                                ) : (
                                    <span className="text-xs text-sub">
                                        {data.license || "All Rights Reserved"}
                                    </span>
                                )}
                            </div>
                        </div>

                        <div className="flex flex-col w-full md:flex-[2.7] order-1 md:order-2 flex-none md:flex-1 min-h-0 overflow-visible relative">
                            {loading ? (
                                <div className="skeleton z-30 my-1 mt-3 mb-2 rounded-full pb-2 flex items-center gap-2 w-64 h-7 overflow-visible shrink-0 relative"></div>
                            ) : (
                                <div className="z-30 pt-2 pb-2 flex items-center gap-2 w-full overflow-visible shrink-0 relative">
                                    <h1 className="text-2xl font-bold truncate leading-snug min-w-0">
                                        {data.displayName}
                                    </h1>

                                    <Badges
                                        data={data}
                                        assetType={"CHARACTER"}
                                        largeIcons={true}
                                    />
                                </div>
                            )}

                            {showChangeLogs ? (
                                <div className="relative z-2 flex flex-col flex-1 min-h-0 overflow-hidden pt-4">
                                    <div className="flex-1 min-h-0 overflow-y-auto scrollbar pr-2 pb-2">
                                        <div className="flex flex-col">
                                            {data.changelogs
                                                ?.slice()
                                                .sort(
                                                    (a, b) =>
                                                        new Date(b.date).getTime() -
                                                        new Date(a.date).getTime()
                                                )
                                                .map((item, index, array) => (
                                                    <ChangeLogEntry
                                                        key={item._id}
                                                        item={item}
                                                        index={index}
                                                        isLast={index === array.length - 1}
                                                    />
                                                ))}
                                        </div>
                                    </div>
                                </div>
                            ) : (
                                <div className="flex flex-col gap-4 overflow-visible md:overflow-y-auto scrollbar pr-2 pb-2 flex-1 min-h-0">
                                    {loading ? (
                                        <div className="flex flex-col gap-1">
                                            <div className="skeleton rounded-full h-4 w-[95%]"></div>
                                            <div className="skeleton rounded-full h-4 w-[85%]"></div>
                                        </div>
                                    ) : (
                                        <div className="flex flex-col gap-1">
                                            <span className="text-sm leading-relaxed whitespace-pre-wrap">
                                                {data.about || t("defaults.noCharacterAbout")}
                                            </span>
                                        </div>
                                    )}

                                    {(loading || (data.media && data.media.length > 0)) && (
                                        <div className="flex flex-col gap-2 mt-2">
                                            <span className="text-xs font-bold text-sub uppercase tracking-wider">
                                                {loading ? (
                                                    <div className="skeleton rounded-full h-4 w-24"></div>
                                                ) : (
                                                    "Media"
                                                )}
                                            </span>
                                            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-3 gap-2 pb-2">
                                                {loading ? (
                                                    <>
                                                        <div className="skeleton rounded h-36 w-full"/>
                                                        <div className="skeleton rounded h-36 w-full"/>
                                                        <div className="skeleton rounded h-36 w-full"/>
                                                    </>
                                                ) : (
                                                    data.media
                                                        ?.slice()
                                                        .map((item, index) => (
                                                            <ZoomableMedia
                                                                key={index}
                                                                src={item.url ? `${cdnBaseUrl}${item.url}` : `${cdnBaseUrl}${window.config.metadata.assets.noImage}`}
                                                                className="w-full h-full aspect-square rounded object-cover"
                                                                alt={item.description || "Media"}
                                                                description={item.description}
                                                                credit={item.credit}
                                                            />
                                                        ))
                                                )}
                                            </div>
                                        </div>
                                    )}

                                    {(loading || (data.tags && data.tags.length > 0)) && (
                                        <div className="flex flex-col gap-2 mt-1">
                                            <span className="text-xs font-bold text-sub uppercase tracking-wider">
                                                {loading ? (
                                                    <div className="skeleton rounded-full h-4 w-24"></div>
                                                ) : (
                                                    "Tags"
                                                )}
                                            </span>

                                            <div className="flex flex-wrap gap-1.5">
                                                {loading ? (
                                                    <>
                                                        <div className="skeleton rounded-full h-6 w-28"/>
                                                        <div className="skeleton rounded-full h-6 w-36"/>
                                                        <div className="skeleton rounded-full h-6 w-24"/>
                                                    </>
                                                ) : (
                                                    data.tags.map((tag) => (
                                                        <Link
                                                            key={tag}
                                                            to={`${mainBaseUrl}/browse/${encodeURIComponent(tag)}`}
                                                            onClick={handleClose}
                                                        >
                                                            <div className="flex gap-2 items-center justify-center rounded-full bg-base-100 text-xs px-3 py-1 border border-base-300">
                                                                <span className="font-nerdfont leading-none"></span>

                                                                <span className="mb-0.5 hover:underline">{tag}</span>
                                                            </div>
                                                        </Link>
                                                    ))
                                                )}
                                            </div>
                                        </div>
                                    )}

                                    {!loading && (
                                        <div className="flex flex-col gap-2 mt-2">
                                            <span className="text-xs font-bold text-sub uppercase tracking-wider">
                                                Statistics
                                            </span>

                                            <div className="flex flex-row flex-wrap gap-x-8 gap-y-2 justify-start text-sm w-full">
                                                <div className="flex items-center">
                                                    <span
                                                        className={`font-nerdfont text-base ${data.interactions?.views?.hasInteracted ? "text-accent" : ""}`}
                                                    >
                                                        󰈈
                                                    </span>
                                                    <span className="text-xs ml-2 font-medium">
                                                        {formatNumber(data.interactions?.views?.count || 0).short}
                                                        {" "}
                                                        {data.interactions?.views?.count === 1 ? "View" : "Views"}
                                                    </span>
                                                </div>

                                                <div className="flex items-center">
                                                    <span className={`font-nerdfont text-base ${data.interactions?.reads?.hasInteracted ? "text-accent" : ""}`}>
                                                        
                                                    </span>
                                                    <span className="text-xs ml-2 font-medium">
                                                        {formatNumber(data.interactions?.reads?.count || 0).short}
                                                        {" "}
                                                        {data.interactions?.reads?.count === 1 ? "Read" : "Reads"}
                                                    </span>
                                                </div>

                                                <div className="flex items-center">
                                                    <span className={`font-nerdfont text-base ${data.interactions?.follows?.hasInteracted ? "text-accent" : ""}`}>
                                                        
                                                    </span>
                                                    <span className="text-xs ml-2 font-medium">
                                                        {formatNumber(data.interactions?.follows?.count || 0).short}
                                                        {" "}
                                                        {data.interactions?.follows?.count === 1 ? "Follower" : "Followers"}
                                                    </span>
                                                </div>

                                                <div className="flex items-center">
                                                    <span className={`font-nerdfont text-base ${data.interactions?.likes?.hasInteracted ? "text-accent" : ""}`}>
                                                        
                                                    </span>
                                                    <span className="text-xs ml-2 font-medium">
                                                        {formatNumber(data.interactions?.likes?.count || 0).short}
                                                        {" "}
                                                        {data.interactions?.likes?.count === 1 ? "Like" : "Likes"}
                                                    </span>
                                                </div>

                                                <div className="hidden flex items-center">
                                                    <span className={`font-nerdfont text-base ${data.interactions?.shares?.hasInteracted ? "text-accent" : ""}`}>
                                                        󰒗
                                                    </span>
                                                    <span className="text-xs ml-2 font-medium">
                                                        {formatNumber(data.interactions?.shares?.count || 0).short}
                                                        {" "}
                                                        {data.interactions?.shares?.count === 1 ? "Share" : "Shares"}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>
                                    )}

                                    {/*(!loading && Boolean(window.session.user?.isDeveloper)) && (
                                        <div className="flex text-xs flex-col mt-1">
                                            <span className="text-sub font-bold uppercase tracking-wider">
                                                Developer View
                                            </span>
                                            <div className="mt-1">
                                                <span>Algorithm Score:</span> {data.algorithmScore.toFixed(0)}
                                            </div>
                                        </div>
                                    )*/}
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="flex items-center gap-2 sm:gap-3 flex-row w-full mt-2 pt-4 z-10 shrink-0">
                        <button
                            type="button"
                            className="btn btn-neutral flex-1"
                            onClick={handleClose}
                        >
                            Close
                        </button>

                        {!isTrash && (
                            <>
                                {isStudio ? (
                                    <>
                                        <button
                                            type="button"
                                            className="btn btn-accent flex-1"
                                            onClick={async () => {
                                                await editCharacterModal.open(data as unknown as DraftCharacterType, () => {
                                                    window.location.reload();
                                                });
                                            }}
                                        >
                                            Edit Overview
                                        </button>

                                        <Link
                                            type="button"
                                            className="btn btn-accent flex-2"
                                            to={`${studioBaseUrl}/character/${data.id}${formatDisplayNameToUrl(data?.displayName as string)}`}
                                            onClick={handleClose}
                                        >
                                            Edit Content
                                        </Link>
                                    </>
                                ) : (
                                    <>
                                        {data.isReadable && (
                                            <Link
                                                type="button"
                                                className="btn btn-accent flex-3"
                                                to={`${mainBaseUrl}/read/${data.id}${formatDisplayNameToUrl(data?.displayName as string)}`}
                                                onClick={handleClose}
                                            >
                                                Read
                                            </Link>
                                        )}
                                    </>
                                )}
                            </>
                        )}
                    </div>
                </div>
            )}
            <form method="dialog" className="modal-backdrop">
                <button type="submit">close</button>
            </form>
        </dialog>
    );
});

CharacterModal.displayName = "CharacterModal";
export default CharacterModal;
