import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";

import { GetDraftCharacterItemType } from "../../../_common/types/characters/character.type.js";
import { apiBaseUrl } from "../../_common/scripts/domains.js";
import Metadata from "../../_common/components/Metadata.js";
import { Pagination } from "../../_common/components/Pagination.js";
import CharacterCard from "../../_common/components/CharacterCard.js";
import { TypeableDropdownInput } from "../../_common/components/TypeableDropdownInput.js";
import SkeletonCharacterCard from "../../_common/components/SkeletonCharacterCard.js";
import { useModals } from "../../_common/hooks/ModalContext.hook.js";

function stripViewParamFromUrl() {
    const url = new URL(window.location.href);
    if (!url.searchParams.has("view")) return;
    url.searchParams.delete("view");
    window.history.replaceState(window.history.state, "", url.toString());
}

export default function Content() {
    const { t, ready: isTranslationReady } = useTranslation();
    const [searchParams, setSearchParams] = useSearchParams();
    const { characterModal } = useModals();

    const viewCharacterId = searchParams.get("view");
    const query = searchParams.get("q") || "";
    const sortBy = searchParams.get("sortBy") || "recent";
    const currentPage = parseInt(searchParams.get("page") || "1", 10);

    const [pageCount, setPageCount] = useState(0);
    const [characters, setCharacters] = useState<GetDraftCharacterItemType[]>([]);
    const [areCharactersLoading, setAreCharactersLoading] = useState(true);
    const [hasLoadedCharactersOnce, setHasLoadedCharactersOnce] = useState(false);

    const charactersRef = useRef(characters);
    // eslint-disable-next-line react-hooks/refs
    charactersRef.current = characters;

    const characterModalRef = useRef(characterModal);
    // eslint-disable-next-line react-hooks/refs
    characterModalRef.current = characterModal;

    useEffect(() => {
        if (!viewCharacterId) return;

        const controller = new AbortController();

        const openCharacter = async () => {
            try {
                let character = charactersRef.current.find(
                    (item) => String(item.id) === viewCharacterId
                );

                if (!character) {
                    const res = await fetch(
                        `${apiBaseUrl}/v3/characters/drafts?id=${encodeURIComponent(viewCharacterId)}&includeMedia=true&includeChangelogs=true`,
                        { credentials: "include", signal: controller.signal }
                    );

                    if (!res.ok) {
                        throw new Error(
                            `Failed to fetch draft character ${viewCharacterId}: ${res.status}`
                        );
                    }

                    const json = await res.json();
                    character = json?.item ?? json?.items?.[0] ?? json;
                }

                if (controller.signal.aborted) return;

                if (!character?.id) {
                    throw new Error(`Draft character not found: ${viewCharacterId}`);
                }

                characterModalRef.current.open(character as GetDraftCharacterItemType);
                stripViewParamFromUrl();
            } catch (error) {
                if ((error as Error).name !== "AbortError") {
                    console.error("Failed to open draft character modal:", error);
                }
            }
        };

        const timer = window.setTimeout(() => {
            void openCharacter();
        }, 100);

        return () => {
            window.clearTimeout(timer);
            controller.abort();
        };
    }, [viewCharacterId]);

    const updateParams = useCallback(
        (updater: (params: URLSearchParams) => void) => {
            setSearchParams(
                (prev) => {
                    const params = new URLSearchParams(prev);
                    updater(params);
                    return params;
                },
                { replace: true }
            );
        },
        [setSearchParams]
    );

    const handleSearchChange = (newQuery: string) => {
        updateParams((params) => {
            if (newQuery) {
                params.set("q", newQuery);
            } else {
                params.delete("q");
            }
            params.delete("page");
        });
    };

    const handlePageChange = (page: number) => {
        updateParams((params) => {
            if (page === 1) {
                params.delete("page");
            } else {
                params.set("page", page.toString());
            }
        });
    };

    const handleSortChange = (newSortBy: string) => {
        updateParams((params) => {
            params.set("sortBy", newSortBy);
            params.delete("page");
        });
    };

    useEffect(() => {
        const userId = window.session?.userId;
        if (!userId) return;

        const controller = new AbortController();

        const fetchCharacters = async () => {
            if (!hasLoadedCharactersOnce) {
                setAreCharactersLoading(true);
            }

            try {
                const params = new URLSearchParams({
                    owner: String(userId),
                    q: query,
                    sortBy,
                    page: String(currentPage),
                    includeMedia: "true",
                    includeChangelogs: "true",
                });

                const res = await fetch(
                    `${apiBaseUrl}/v3/characters/drafts?${params.toString()}`,
                    { credentials: "include", signal: controller.signal }
                );

                if (!res.ok) return;

                const json = await res.json();
                if (controller.signal.aborted) return;

                setCharacters(json?.items || []);
                if (json?.pageCount !== undefined) {
                    setPageCount(json.pageCount);
                }
                setHasLoadedCharactersOnce(true);
            } catch (err) {
                if ((err as Error).name !== "AbortError") {
                    console.error(err);
                }
            } finally {
                if (!controller.signal.aborted) {
                    setAreCharactersLoading(false);
                }
            }
        };

        void fetchCharacters();

        return () => controller.abort();
    }, [currentPage, query, sortBy, hasLoadedCharactersOnce]);

    if (!isTranslationReady) return null;

    return (
        <>
            <Metadata title="Your Characters" />

            <div className="w-full min-h-screen px-4 md:px-9 py-2">
                <div className="my-6 text-xl font-bold text-left flex-4">
                    Your Characters
                </div>

                <div className="flex flex-col md:flex-row gap-3 mb-6">
                    <fieldset className="fieldset flex-1">
                        <legend className="fieldset-legend">{t("words.Search")}</legend>
                        <label className="input w-full">
                            <span className="font-nerdfont text-base mr-1"></span>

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

                    <fieldset className="fieldset md:w-64">
                        <legend className="fieldset-legend">Filter</legend>
                        <TypeableDropdownInput
                            value={sortBy}
                            options={[
                                { id: "recent", name: "Recently Edited" },
                                { id: "popularDesc", name: "Most Popular" },
                                { id: "popularAsc", name: "Least Popular" },
                                { id: "newest", name: "Newest First" },
                                { id: "oldest", name: "Oldest First" },
                                { id: "nameAsc", name: "Name (A-Z)" },
                                { id: "nameDesc", name: "Name (Z-A)" },
                            ]}
                            placeholder="Filter Results"
                            typeable={false}
                            onChange={(id) => handleSortChange(id as string)}
                        />
                    </fieldset>
                </div>

                {areCharactersLoading ? (
                    <div className="flex flex-wrap gap-4">
                        {Array.from({ length: 5 }).map((_, index) => (
                            <SkeletonCharacterCard key={index} />
                        ))}
                    </div>
                ) : (
                    <>
                        <div className="flex flex-wrap gap-4">
                            {characters.map((character) => (
                                <CharacterCard
                                    key={character.id}
                                    data={character}
                                    isStudio={true}
                                />
                            ))}
                        </div>

                        {characters.length === 0 && (
                            <div className="text-center py-12 text-sub text-base">
                                {t("pages.userProfile.noCharactersFound")}
                            </div>
                        )}

                        {characters.length > 0 && (
                            <>
                                {currentPage === pageCount && (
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
