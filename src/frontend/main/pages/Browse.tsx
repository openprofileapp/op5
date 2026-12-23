import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useLocation, useParams, useSearchParams } from "react-router-dom";

import Metadata from "../../_common/components/Metadata.js";
import CharacterCard from "../../_common/components/CharacterCard.js";
import SkeletonCharacterCard from "../../_common/components/SkeletonCharacterCard.js";
import { Pagination } from "../../_common/components/Pagination.js";
import { TypeableDropdownInput } from "../../_common/components/TypeableDropdownInput.js";
import { apiBaseUrl } from "../../_common/scripts/domains.js";
import { useModals } from "../../_common/hooks/ModalContext.hook.js";
import LoginModal from "../../_common/components/modals/LoginModal.js";

export interface CharacterProfile {
    id: string | number;
    [key: string]: unknown;
}

interface CharactersResponse {
    items?: CharacterProfile[];
    pages?: number;
}

const SORT_OPTIONS = [
    { id: "recommended", name: "Recommended" },
    { id: "limited", name: "Limited" },
    { id: "verified", name: "Verified" },
    { id: "popularDesc", name: "Most Popular" },
    { id: "popularAsc", name: "Least Popular" },
    { id: "newest", name: "Newest First" },
    { id: "oldest", name: "Oldest First" },
    { id: "nameAsc", name: "Name (A-Z)" },
    { id: "nameDesc", name: "Name (Z-A)" },
];

export default function Browse() {
    const { tag } = useParams();
    const { ready: isTranslationReady } = useTranslation();
    const location = useLocation();
    const [searchParams, setSearchParams] = useSearchParams();
    const { createCharacterModal } = useModals();

    const parsedPage = Number.parseInt(searchParams.get("page") || "1", 10);
    const currentPage = Number.isNaN(parsedPage) || parsedPage < 1 ? 1 : parsedPage;
    const sortBy = searchParams.get("sortBy") || "recommended";

    const [profiles, setProfiles] = useState<CharacterProfile[]>([]);
    const [count, setCount] = useState(0);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const isOnPopularPage = location.pathname === "/popular";
    const isOnTrendingPage = location.pathname === "/trending";
    const isOnRecentPage = location.pathname === "/recent";
    const isOnBrowsePage = location.pathname === "/browse";
    const isOnTagPage = location.pathname.startsWith("/browse/");

    let endpoint = "";
    if (isOnPopularPage) {
        endpoint = "/popular";
    } else if (isOnTrendingPage) {
        endpoint = "/trending";
    } else if (isOnRecentPage) {
        endpoint = "/recent";
    } else if (isOnTagPage && tag) {
        endpoint = `/tag/${encodeURIComponent(tag)}`;
    }

    const handlePageChange = (page: number) => {
        setSearchParams((prev) => {
            const params = new URLSearchParams(prev);
            if (page <= 1) {
                params.delete("page");
            } else {
                params.set("page", String(page));
            }
            return params;
        });
    };

    const handleSortChange = (newSortBy: string) => {
        setSearchParams((prev) => {
            const params = new URLSearchParams(prev);
            params.set("sortBy", newSortBy);
            params.delete("page");
            return params;
        });
    };

    useEffect(() => {
        const controller = new AbortController();

        const fetchProfiles = async () => {
            setLoading(true);
            setError(null);

            try {
                const query = new URLSearchParams({
                    ref: "browse",
                    sortBy,
                    page: String(currentPage),
                    includeMedia: "true",
                    includeChangelogs: "true",
                });

                const res = await fetch(
                    `${apiBaseUrl}/v3/characters${endpoint}?${query.toString()}`,
                    {
                        credentials: "include",
                        signal: controller.signal,
                    }
                );

                if (!res.ok) {
                    throw new Error(`Request failed with status ${res.status}`);
                }

                const data = (await res.json()) as CharactersResponse;

                if (!controller.signal.aborted) {
                    setProfiles(data.items ?? []);
                    setCount(data.pages ?? 0);
                    setLoading(false);
                }
            } catch (err) {
                if ((err as Error).name !== "AbortError" && !controller.signal.aborted) {
                    console.error(err);
                    setError("Could not load characters. Please try again.");
                    setLoading(false);
                }
            }
        };

        fetchProfiles();

        return () => controller.abort();
    }, [endpoint, sortBy, currentPage]);

    if (!isTranslationReady) return null;

    const headingText = isOnPopularPage
        ? "Popular (Top 30)"
        : isOnRecentPage
            ? "New & Updated (Last 30 Days)"
            : isOnTrendingPage
                ? "Trending (Top 30)"
                : isOnBrowsePage
                    ? "Browsing All"
                    : isOnTagPage && tag
                        ? `Browsing #${tag}`
                        : "";

    return (
        <>
            <Metadata 
                title="Search"
                allowIndex={false}
            />

            <LoginModal />

            <div className="px-4 py-4 md:px-14">
                <div className="px-0 flex flex-row gap-3">
                    <div className="mt-4 mb-6 text-xl font-bold text-left flex-4">
                        {headingText}
                    </div>

                    {(isOnBrowsePage || isOnTagPage) && (
                        <div className="flex-1 mt-2 mr-5">
                            <TypeableDropdownInput
                                value={sortBy}
                                options={SORT_OPTIONS}
                                placeholder="Filter Results"
                                typeable={false}
                                onChange={(id) => handleSortChange(String(id))}
                            />
                        </div>
                    )}
                </div>

                <Pagination
                    pageCount={count}
                    currentPage={currentPage}
                    onPageChange={handlePageChange}
                />

                <div className="flex flex-wrap gap-4">
                    {loading ? (
                        Array.from({ length: 24 }).map((_, index) => (
                            <SkeletonCharacterCard key={`skeleton-initial-${index}`} />
                        ))
                    ) : error ? (
                        <div className="flex w-full flex-col items-center justify-center py-16 text-center">
                            <p className="text-lg font-medium">{error}</p>
                        </div>
                    ) : profiles.length > 0 ? (
                        profiles.map((profile, index) => (
                            <CharacterCard
                                key={profile.id ?? index}
                                data={profile as never}
                            />
                        ))
                    ) : (
                        <div className="flex w-full flex-col items-center justify-center py-16 text-center">
                            <p className="text-lg font-medium">
                                {isOnTagPage && tag
                                    ? `No results found for #${tag}`
                                    : "No results found"}
                            </p>
                            <p className="mt-1 text-sm text-sub">
                                Be the first to create a character for this tag!
                            </p>
                            <button
                                type="button"
                                className="mt-6 rounded btn btn-accent px-6 py-2 text-sm font-medium"
                                onClick={() => {
                                    if (window.session.userId) {
                                        createCharacterModal.open({ tags: [`${tag}`] })
                                    } else {
                                        const dialog = document.getElementById("login") as HTMLDialogElement | null;
                                        dialog?.showModal();
                                    }
                                }}
                            >
                                Create Character
                            </button>
                        </div>
                    )}
                </div>

                <Pagination
                    pageCount={count}
                    currentPage={currentPage}
                    onPageChange={handlePageChange}
                />
            </div>
        </>
    );
}
