/* eslint-disable @typescript-eslint/ban-ts-comment */

import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";

import { formatNumber } from "kage-library/client";

import { apiBaseUrl, cdnBaseUrl } from "../../_common/scripts/domains.js";
import Metadata from "../../_common/components/Metadata.js";
import { Pagination } from "../../_common/components/Pagination.js";
import { BlockItemType } from "../../../_common/types/blocks/block.type.js";
import { NewBlockType } from "../components/modals/NewBlockModal.js";
import { toast } from "../../_common/scripts/toast.js";
import AssetContextMenu from "../components/AssetContextMenu.js";

export default function Blocks() {
    const { t, ready: isTranslationReady } = useTranslation();
    const [searchParams, setSearchParams] = useSearchParams();

    const query = searchParams.get("q") || "";
    const currentPage = parseInt(searchParams.get("page") || "1", 10);

    const [pageCount, setPageCount] = useState(0);

    const [blocks, setBlocks] = useState<BlockItemType[]>([]);
    const [areBlocksLoading, setAreBlocksLoading] = useState(true);

    const [hiddenBlockIds, setHiddenBlockIds] = useState<string[]>([]);
    const requestIdRef = useRef(0);

    const hideBlock = (blockId: string) => {
        setHiddenBlockIds((prev) => (prev.includes(blockId) ? prev : [...prev, blockId]));
    };

    const handleSearchChange = (newQuery: string) => {
        setSearchParams(
            (prev) => {
                if (newQuery) {
                    prev.set("q", newQuery);
                } else {
                    prev.delete("q");
                }
                prev.delete("page");
                return prev;
            },
            { replace: true }
        );
    };

    const handlePageChange = (page: number) => {
        setSearchParams(
            (prev) => {
                if (page === 1) {
                    prev.delete("page");
                } else {
                    prev.set("page", page.toString());
                }
                return prev;
            },
            { replace: true }
        );
    };

    const fetchBlocks = useCallback(async (signal?: AbortSignal) => {
        const userId = window.session?.userId;
        if (!userId) {
            setBlocks([]);
            setPageCount(0);
            setAreBlocksLoading(false);
            return;
        }

        const requestId = ++requestIdRef.current;
        setAreBlocksLoading(true);

        try {
            const res = await fetch(
                `${apiBaseUrl}/v3/blocks/drafts?q=${encodeURIComponent(query)}&page=${currentPage}`,
                { credentials: "include", signal }
            );

            if (!res.ok) {
                if (requestId === requestIdRef.current) {
                    setBlocks([]);
                }
                return;
            }

            const json = await res.json();
            if (requestId !== requestIdRef.current) return;

            setBlocks(json?.items || []);

            if (json?.pageCount !== undefined) {
                setPageCount(json.pageCount);
            }
        } catch (err) {
            if ((err as Error).name !== "AbortError") {
                console.error(err);
            }
        } finally {
            if (requestId === requestIdRef.current) {
                setAreBlocksLoading(false);
            }
        }
    }, [currentPage, query]);

    useEffect(() => {
        const controller = new AbortController();
        // eslint-disable-next-line react-hooks/set-state-in-effect
        void fetchBlocks(controller.signal);
        return () => controller.abort();
    }, [fetchBlocks]);

    const handleUpdateBlock = async (
        blockId: string,
        incoming: NewBlockType
    ): Promise<boolean> => {
        let json;

        try {
            const response = await fetch(
                `${apiBaseUrl}/v3/blocks/${blockId}/update`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    credentials: "include",
                    body: JSON.stringify({
                        data: {
                            ...incoming,
                            displayName: incoming.label,
                            about: incoming.description,
                            // @ts-ignore
                            categoryType: incoming.categoryType,
                        },
                    }),
                }
            );

            json = await response.json();

            if (!response.ok) {
                toast.show("Failed to save block", {
                    subtext: `${json.id || ""}${json.id ? ": " : ""}${json.message}`,
                    type: "error",
                });

                return false;
            }

            // @ts-ignore
            setBlocks((prev) =>
                prev.map((block) =>
                    block.blockId === blockId
                        ? {
                            ...block,
                            ...incoming,
                            displayName: incoming.label,
                            about: incoming.description,
                        }
                        : block
                )
            );

            return true;
        } catch (error) {
            console.error("Failed to save block:", error);

            toast.show("Failed to save block", {
                subtext: String(error),
                type: "error",
            });

            return false;
        }
    };

    if (!isTranslationReady) return null;

    const visibleBlocks = blocks.filter((data) => !hiddenBlockIds.includes(data?.blockId));

    return (
        <>
            <Metadata title="Your Blocks" />

            <div className="w-full min-h-screen px-4 md:px-9 py-2">
                <div className="my-6 text-xl font-bold text-left flex-4">
                    Your Blocks
                </div>

                <div className="flex flex-col md:flex-row gap-3 mb-6">
                    <fieldset className="fieldset flex-1">
                        <legend className="fieldset-legend">{t("words.Search")}</legend>
                        <label className="input w-full">
                            <span className="font-nerdfont text-base mr-1">
                                
                            </span>

                            <input
                                type="search"
                                placeholder={t("pages.userProfile.searchCharacters")}
                                value={query}
                                onChange={(e) => handleSearchChange(e.target.value)}
                            />

                            {query && (
                                <button
                                    type="button"
                                    className="w-4 h-4 font-nerdfont leading-none text-base cursor-pointer bg-base-100"
                                    onClick={() => handleSearchChange("")}
                                >
                                    
                                </button>
                            )}
                        </label>
                    </fieldset>
                </div>

                {areBlocksLoading ? (
                    <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-4">
                        {Array.from({ length: 10 }).map((_, index) => (
                            <div
                                key={index}
                                className="aspect-square w-full bg-base-200 border border-base-300 rounded skeleton"
                            />
                        ))}
                    </div>
                ) : (
                    <>
                        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-4">
                            {visibleBlocks.map((data) => {
                                const handleContextMenu = (e: React.MouseEvent) => {
                                    e.preventDefault();

                                    const popover = document.getElementById(
                                        `block-${data.blockId}`
                                    ) as HTMLElement | null;

                                    if (!popover) return;

                                    popover.showPopover();

                                    requestAnimationFrame(() => {
                                        const rect = popover.getBoundingClientRect();

                                        popover.style.left = `${Math.min(
                                            e.clientX,
                                            window.innerWidth - rect.width - 8
                                        )}px`;

                                        popover.style.top = `${Math.min(
                                            e.clientY,
                                            window.innerHeight - rect.height - 8
                                        )}px`;
                                    });
                                };

                                return (
                                    <Fragment key={data.blockId}>
                                        <AssetContextMenu
                                            data={data}
                                            onChange={handleUpdateBlock}
                                            onDelete={() => hideBlock(data.blockId)}
                                        />

                                        <Link
                                            to={`/block/${data.blockId}`}
                                            className="aspect-square w-full relative flex flex-col justify-between items-center p-4 bg-base-200 hover:bg-[#151515] border border-base-300 rounded cursor-pointer text-center group overflow-hidden"
                                            id={`block-${data.blockId}`}
                                            onContextMenu={handleContextMenu}
                                        >
                                            {data.source === "official" && (
                                                <div className="absolute top-1 left-1">
                                                    <span className="flex gap-2 text-xs font-medium rounded-br items-center px-3 py-1.5">
                                                        <span className="font-nerdfont leading-none text-sm">
                                                            󰏔
                                                        </span>

                                                        {formatNumber(data.uses || 0).short} Use{data.uses === 1 ? "" : "s"}
                                                    </span>
                                                </div>
                                            )}

                                            {/* @ts-ignore */}
                                            {data.isPublished && (
                                                <span className="absolute top-2 right-2 font-bold text-xs text-sub bg-base-200 border border-base-300 rounded px-2 py-1">
                                                    <span className="font-nerdfont leading-none mr-1.5"></span>
                                                    PUBLISHED
                                                </span>
                                            )}

                                            <div className="flex flex-col items-center justify-center my-auto w-full">
                                                {data.icon && (
                                                    <img
                                                        className="h-16 w-16 object-contain rounded"
                                                        src={
                                                            data.icon?.startsWith("data:") ||
                                                            data.icon?.startsWith("http")
                                                                ? data.icon
                                                                : `${cdnBaseUrl}${data.icon}`
                                                        }
                                                        alt="icon"
                                                    />
                                                )}

                                                <div className="flex gap-2 items-center truncate">
                                                    <span className="font-bold text-lg truncate">{data.displayName || data.blockId}</span>
                                                </div>
                                                {data.about && (
                                                    <span className="text-xs text-sub mt-1 line-clamp-4">
                                                        {data.about}
                                                    </span>
                                                )}
                                            </div>
                                        </Link>
                                    </Fragment>
                                );
                            })}
                        </div>

                        {visibleBlocks.length === 0 && (
                            <div className="text-center py-12 text-sub text-base">
                                {t("pages.blocks.notFound")}
                            </div>
                        )}

                        {visibleBlocks.length > 0 && (
                            <>
                                {(currentPage === pageCount || currentPage === 1) && (
                                    <div className="text-center my-16 text-xl">
                                        {t("pages.userProfile.end")}
                                    </div>
                                )}

                                <Pagination
                                    pageCount={pageCount}
                                    currentPage={currentPage}
                                    onPageChange={handlePageChange}
                                />
                            </>
                        )}
                    </>
                )}
            </div>
        </>
    );
}
