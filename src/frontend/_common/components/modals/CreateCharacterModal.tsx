/* eslint-disable @typescript-eslint/ban-ts-comment */

import { useTranslation } from "react-i18next";
import { useState, useRef, useImperativeHandle, forwardRef, useMemo, useEffect } from "react";
import { DndContext, closestCenter, DragEndEvent } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy, useSortable, arrayMove } from "@dnd-kit/sortable";
import { restrictToVerticalAxis } from "@dnd-kit/modifiers";

import { CSS } from "@dnd-kit/utilities";
import ImageInput from "../ImageInput.js";
import { useObjectURL } from "../../hooks/useObjectURL.hook.js";
import ColorInput from "../ColorInput.js";
import { TypeableDropdownInput } from "../TypeableDropdownInput.js";
import { apiBaseUrl, cdnBaseUrl, studioBaseUrl } from "../../scripts/domains.js";
import { VisibilityType } from "../../../../_common/types/visibility.type.js";
import { Tooltip } from "../Tooltip.js";
import { toast } from "../../scripts/toast.js";
import { CheckboxInput } from "../CheckboxInput.js";
import { recommendedTags } from "../../scripts/tags.js";
import TagInput from "../TagInput.js";
import { GetDraftCharacterItemType } from "../../../../_common/types/characters/character.type.js";
import CharacterCard from "../CharacterCard.js";
import { GetMediaType } from "../../../../_common/types/media.type.js";
import { useModals } from "../../hooks/ModalContext.hook.js";

export interface CreateCharacterModalRef {
    open: (
        incomingData?: Partial<GetDraftCharacterItemType> | null,
        onSave?: (createdData: GetDraftCharacterItemType) => void
    ) => Promise<GetDraftCharacterItemType | null>;
    close: () => void;
}

type MediaItem = NonNullable<GetDraftCharacterItemType["media"]>[number] & { _id: string };

interface SortableMediaItemProps {
    item: MediaItem;
    index: number;
    isFirst: boolean;
    isLast: boolean;
    onChangeUrl: (id: string, value: string) => void;
    onChangeOptions: (
        id: string,
        options: {
            description: string;
            credit: string;
        }
    ) => void;
    onDelete: (id: string) => void;
}

function createEmptyCharacterDraft(
    incomingData?: Partial<GetDraftCharacterItemType> | null
): GetDraftCharacterItemType {
    const ownerUsername = window.session?.user?.displayName || window.session?.user?.usernames[0].username || window.session?.userId;

    const base = {
        id: "",
        displayName: "New Character",
        about: "",
        license: `© ${new Date().getFullYear()} ${ownerUsername}. All Rights Reserved.`,
        avatar: "",
        animatedAvatar: "",
        banner: "",
        isAuraEnabled: false,
        auraPrimary: "#ce1616",
        auraSecondary: "#000000",
        isSensitive: false,
        isMature: false,
        isConfidential: false,
        isPublished: false,
        tags: [],
        media: [],
        changelogs: [],
        visibility: "public" as VisibilityType,
        readVisibility: "public" as VisibilityType,
        sendComments: "default" as VisibilityType,
        owner: {
            id: window.session?.userId,
            username: window.session?.user?.usernames[0].username,
            displayName: window.session?.user?.displayName
        }
    } as unknown as GetDraftCharacterItemType;

    if (!incomingData) {
        return base;
    }

    return {
        ...base,
        ...incomingData,
        owner: {
            ...(base as unknown as { owner?: Record<string, unknown> }).owner,
            ...(incomingData as unknown as { owner?: Record<string, unknown> }).owner,
        },
    } as GetDraftCharacterItemType;
}

function SortableMediaItem({
    item,
    index,
    isFirst,
    isLast,
    onChangeUrl,
    onChangeOptions,
    onDelete,
}: SortableMediaItemProps) {
    const { attributes, listeners, setNodeRef, transform, transition } =
        useSortable({
            id: item._id,
        });

    const [localUrl, setLocalUrl] = useState(item.url ?? "");

    useEffect(() => {
        setLocalUrl(item.url ?? "");
    }, [item.url]);

    const handleImageChange = (
        file: File | null | undefined,
        base64Url: string,
        _staticFile?: File | null,
        _staticBase64?: string,
        updatedOptions?: {
            description?: string;
            credit?: string;
        }
    ) => {
        if (file && file.size > 1 * 1024 * 1024) {
            toast.show("File is too large (1 MB maximum)", {
                type: "error",
            });
            return;
        }

        if (!base64Url) {
            return;
        }

        onChangeUrl(item._id, base64Url);

        onChangeOptions(item._id, {
            description: updatedOptions?.description ?? item.description ?? "",
            credit: updatedOptions?.credit ?? item.credit ?? "",
        });
    };

    const mediaUrl = useMemo(() => {
        const url = localUrl;

        if (!url) {
            return "";
        }

        if (
            url.startsWith("data:") ||
            url.startsWith("blob:") ||
            url.startsWith("http://") ||
            url.startsWith("https://")
        ) {
            return url;
        }

        return `${cdnBaseUrl}${url}`;
    }, [localUrl]);

    const mediaOptions = useMemo(
        () => ({
            description: item.description ?? "",
            credit: item.credit ?? "",
        }),
        [item.description, item.credit]
    );

    return (
        <div
            ref={setNodeRef}
            style={{
                transform: CSS.Transform.toString(transform),
                transition,
            }}
            className={`
                text-xs w-full border border-base-300 p-3
                transition-colors flex items-center gap-3
                ${index % 2 === 0 ? "bg-base-200" : "bg-[#151515]"}
                ${isFirst ? "rounded-t" : ""}
                ${isLast ? "rounded-b" : ""}
            `}
        >
            <button
                type="button"
                className="
                    cursor-grab active:cursor-grabbing
                    opacity-60 hover:opacity-100
                    flex items-center justify-center p-1
                "
                {...attributes}
                {...listeners}
            >
                <span className="font-nerdfont text-xl leading-none">
                    󰇝
                </span>
            </button>

            <ImageInput
                value={null}
                defaultUrl={mediaUrl}
                options={mediaOptions}
                // @ts-ignore
                onChange={handleImageChange}
                accept="image/png, image/jpeg, image/jpg"
                aspectRatio={2}
                height="32"
                width="full"
                label="media"
                useModal={true}
            />

            <button
                type="button"
                className="text-error w-8 cursor-pointer"
                onClick={() => onDelete(item._id)}
            >
                <span className="font-nerdfont text-lg leading-none">
                    
                </span>
            </button>
        </div>
    );
}

const CreateCharacterModal = forwardRef<CreateCharacterModalRef>((_, ref) => {
    const { t, ready: isTranslationReady } = useTranslation();
    const { automodModal } = useModals();

    const dialogRef = useRef<HTMLDialogElement | null>(null);
    const resolveOpenRef = useRef<((value: GetDraftCharacterItemType | null) => void) | null>(null);
    const onSaveRef = useRef<((createdData: GetDraftCharacterItemType) => void) | null>(null);

    const [data, setData] = useState<GetDraftCharacterItemType | null>(null);
    const [isSaving, setIsSaving] = useState<boolean>(false);
    const [activeTab, setActiveTab] = useState("appearance");

    const [avatar, setAvatar] = useState<File | null>(null);
    const [animatedAvatar, setAnimatedAvatar] = useState<File | null>(null);
    const [banner, setBanner] = useState<File | null>(null);

    const avatarUrl = useObjectURL(avatar);
    const animatedAvatarUrl = useObjectURL(animatedAvatar);
    const bannerUrl = useObjectURL(banner);

    const [visibility, setVisibility] = useState<VisibilityType>("public");

    const isPremium = window.session?.permissions?.array?.includes("PREMIUM_ACCESS");

    const templateDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const [template, setTemplate] = useState<Record<string, { id: string; name: string }[]>>({});
    const [isLoadingTemplate, setIsLoadingTemplate] = useState<boolean>(false);
    const [selectedTemplateLabel, setSelectedTemplateLabel] = useState<string>("");
    const hasLoadedInitialTemplateRef = useRef(false);

    useEffect(() => {
        return () => {
            if (templateDebounceRef.current) {
                clearTimeout(templateDebounceRef.current);
            }
        };
    }, []);

    useEffect(() => {
        if (!data) {
            hasLoadedInitialTemplateRef.current = false;
            return;
        }

        if (hasLoadedInitialTemplateRef.current) return;
        hasLoadedInitialTemplateRef.current = true;

        const controller = new AbortController();
        const initialId = (data as { template?: string }).template;

        async function loadtemplate() {
            setIsLoadingTemplate(true);

            try {
                const response = await fetch(`${apiBaseUrl}/v3/templates/get`, {
                    credentials: "include",
                    signal: controller.signal,
                });

                if (!response.ok) {
                    throw new Error(`HTTP ${response.status}`);
                }

                const payload: {
                    drafts?: { id: string; displayName: string }[];
                    published?: { id: string; displayName: string }[];
                } = await response.json();

                const draftItems = Array.isArray(payload.drafts)
                    ? payload.drafts.map((item) => ({
                          id: String(item.id),
                          name: item.displayName,
                      }))
                    : [];

                const publicItems = Array.isArray(payload.published)
                    ? payload.published.map((item) => ({
                          id: String(item.id),
                          name: item.displayName,
                      }))
                    : [];

                setTemplate({
                    Draft: draftItems,
                    Public: publicItems,
                });

                if (initialId) {
                    const match = [...draftItems, ...publicItems].find(
                        (item) => item.id === String(initialId)
                    );
                    if (match) {
                        setSelectedTemplateLabel(match.name);
                    }
                }
            } catch (error) {
                if ((error as Error).name !== "AbortError") {
                    console.error("Failed to fetch templates", error);
                }
            } finally {
                setIsLoadingTemplate(false);
            }
        }

        loadtemplate();

        return () => controller.abort();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [Boolean(data)]);

    const resetState = () => {
        setData(null);
        setActiveTab("appearance");
        setAvatar(null);
        setAnimatedAvatar(null);
        setBanner(null);
        if (templateDebounceRef.current) {
            clearTimeout(templateDebounceRef.current);
            templateDebounceRef.current = null;
        }
        setTemplate({});
        setSelectedTemplateLabel("");
        setIsLoadingTemplate(false);
    };

    const finishOpenPromise = (value: GetDraftCharacterItemType | null) => {
        if (resolveOpenRef.current) {
            const resolve = resolveOpenRef.current;
            resolveOpenRef.current = null;
            resolve(value);
        }
    };

    useImperativeHandle(ref, () => ({
        open: (
            incomingData?: Partial<GetDraftCharacterItemType> | null,
            onSave?: (createdData: GetDraftCharacterItemType) => void
        ) => {
            onSaveRef.current = onSave || null;

            const cloned = createEmptyCharacterDraft(incomingData);

            if (cloned.media) {
                cloned.media = cloned.media.map((m, i) => ({
                    ...m,
                    _id: (m as MediaItem)._id || `media-${Date.now()}-${i}`,
                })) as GetMediaType[];
            }

            setData(cloned);

            setTimeout(() => {
                dialogRef.current?.showModal();
            }, 0);

            return new Promise<GetDraftCharacterItemType | null>((resolve) => {
                resolveOpenRef.current = resolve;
            });
        },
        close: () => {
            finishOpenPromise(null);
            dialogRef.current?.close();
            resetState();
        },
    }));

    const handleClose = () => {
        finishOpenPromise(null);
        dialogRef.current?.close();
        resetState();
    };

    const handleFieldChange = <K extends keyof GetDraftCharacterItemType>(
        field: K,
        value: GetDraftCharacterItemType[K]
    ) => {
        setData((prev) => {
            if (!prev) return prev;
            return {
                ...prev,
                [field]: value,
            };
        });
    };

    const mediaList: MediaItem[] = (data?.media as MediaItem[]) || [];

    const handleMediaDragEnd = (event: DragEndEvent) => {
        const { active, over } = event;

        if (!over || active.id === over.id) {
            return;
        }

        setData((prev) => {
            if (!prev?.media) {
                return prev;
            }

            const media = prev.media as MediaItem[];
            const oldIndex = media.findIndex((item) => item._id === active.id);
            const newIndex = media.findIndex((item) => item._id === over.id);

            if (oldIndex === -1 || newIndex === -1) {
                return prev;
            }

            return {
                ...prev,
                media: arrayMove(media, oldIndex, newIndex),
            };
        });
    };

    const updateMediaItem = (id: string, update: Partial<MediaItem>) => {
        setData((prev) => {
            if (!prev?.media) return prev;

            return {
                ...prev,
                media: (prev.media as MediaItem[]).map((item) =>
                    item._id === id
                        ? {
                            ...item,
                            ...update,
                        }
                        : item
                ),
            };
        });
    };

    const handleMediaUrlChange = (id: string, value: string) => {
        updateMediaItem(id, { url: value });
    };

    const handleMediaOptionsChange = (
        id: string,
        options: { description: string; credit: string }
    ) => {
        updateMediaItem(id, {
            description: options.description,
            credit: options.credit,
        });
    };

    const handleAddMedia = () => {
        if (mediaList.length >= 9) return;

        // @ts-ignore
        const newMedia: MediaItem = {
            _id: `media-${Date.now()}-${mediaList.length}`,
            url: "",
        };
        handleFieldChange("media", [...mediaList, newMedia]);
    };

    const handleDeleteMedia = (id: string) => {
        setData((prev) => {
            if (!prev?.media) return prev;

            return {
                ...prev,
                media: (prev.media as MediaItem[]).filter((item) => item._id !== id),
            };
        });
    };

    function omitId<T>(obj: T): T {
        if (obj === null || typeof obj !== "object") {
            return obj;
        }

        if (Array.isArray(obj)) {
            return obj.map(omitId) as unknown as T;
        }

        const cleanObj: Record<string, unknown> = {};
        for (const [key, value] of Object.entries(obj)) {
            if (key !== "_id") {
                cleanObj[key] = omitId(value);
            }
        }
        return cleanObj as T;
    }

    const handleCreate = async () => {
        if (!data) return;

        setIsSaving(true);

        try {
            const payload = omitId(data);
            const response = await fetch(`${apiBaseUrl}/v3/characters/update`, {
                credentials: "include",
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ data: payload }),
            });

            const responseData = await response.json();

            if (response.ok) {
                const createdCharacter: GetDraftCharacterItemType =
                    responseData?.item || responseData?.data || { ...data, ...responseData };

                if (onSaveRef.current) {
                    onSaveRef.current(createdCharacter);
                }

                finishOpenPromise(createdCharacter);
                dialogRef.current?.close();
                resetState();

                window.location.assign(`${studioBaseUrl}/content?view=${responseData.id}`);

                toast.show(
                    t("defaults.savedYourProfile"),
                    { type: "success" }
                );
            } else {
                setIsSaving(false);

                toast.show(
                    t("defaults.failedToSaveProfile"),
                    {
                        subtext: `${responseData.id || ""}${responseData.id ? ": " : ""}${responseData.message}`,
                        type: "error",
                    }
                );

                if (response.status === 512) {
                    automodModal.open(responseData);
                }
            }
        } catch (error) {
            setIsSaving(false);
            console.error("Failed to create character:", error);
        }
    };

    if (!isTranslationReady || !data) return null;

    const currentAvatar = avatar !== null ? avatarUrl ?? undefined : data.avatar;
    const currentAnimatedAvatar = animatedAvatar !== null ? animatedAvatarUrl ?? undefined : data.animatedAvatar;
    const currentBanner = banner !== null ? bannerUrl ?? undefined : data.banner;

    const previewData: GetDraftCharacterItemType = {
        ...data,
        avatar: currentAvatar,
        animatedAvatar: currentAnimatedAvatar,
        banner: currentBanner,
        visibility,
    };

    const avatarInputDefaultUrl = data.avatar
        ? data.avatar.startsWith("blob:") || data.avatar.startsWith("data:")
            ? data.avatar
            : `${cdnBaseUrl}${data.avatar}`
        : null;

    const bannerInputDefaultUrl = data.banner
        ? data.banner.startsWith("blob:") || data.banner.startsWith("data:")
            ? data.banner
            : `${cdnBaseUrl}${data.banner}`
        : null;

    // @ts-ignore
    const ownerUsername = data.owner?.username || window.session?.username || "Creator";

    return (
        <dialog
            ref={dialogRef}
            className="modal"
            onClose={() => {
                finishOpenPromise(null);
                resetState();
            }}
        >
            <div className="modal-box max-w-235">
                <form method="dialog">
                    <button
                        type="button"
                        className="cursor-pointer absolute right-0 top-0 m-5 text-2xl font-nerdfont z-30"
                        onClick={handleClose}
                    >
                        
                    </button>
                </form>

                <h3 className="font-bold text-2xl text-center pb-6">
                    Create Character
                </h3>

                <div className="flex flex-col md:flex-row">
                    <div className="w-full">
                        <div className="relative md:right-3 tabs tabs-border flex w-full">
                            <button
                                type="button"
                                className={`tab bg-base-200 flex-1 ${
                                    activeTab === "appearance" ? "tab-active" : ""
                                }`}
                                onClick={() => setActiveTab("appearance")}
                            >
                                Appearance
                            </button>

                            <button
                                type="button"
                                className={`tab bg-base-200 flex-1 ${
                                    activeTab === "overview" ? "tab-active" : ""
                                }`}
                                onClick={() => setActiveTab("overview")}
                            >
                                Overview
                            </button>

                            <button
                                type="button"
                                className={`tab bg-base-200 flex-1 ${
                                    activeTab === "media" ? "tab-active" : ""
                                }`}
                                onClick={() => setActiveTab("media")}
                            >
                                Media
                            </button>

                            <button
                                type="button"
                                className={`tab bg-base-200 flex-1 ${
                                    activeTab === "privacy" ? "tab-active" : ""
                                }`}
                                onClick={() => setActiveTab("privacy")}
                            >
                                Privacy
                            </button>

                            <button
                                type="button"
                                className={`md:hidden tab bg-base-200 flex-1 ${
                                    activeTab === "preview" ? "tab-active" : ""
                                }`}
                                onClick={() => setActiveTab("preview")}
                            >
                                Preview
                            </button>
                        </div>

                        <div className="border-base-300 pt-3 md:pr-6 rounded-b overflow-x-hidden overflow-y-auto h-108">
                            {activeTab === "appearance" && (
                                <fieldset className="fieldset w-full">
                                    <div className="flex gap-3">
                                        <div className="w-32">
                                            <label className="label mb-1">
                                                Avatar
                                            </label>

                                            <ImageInput
                                                value={animatedAvatar || avatar}
                                                defaultUrl={avatarInputDefaultUrl}
                                                animatedDefaultUrl={data.animatedAvatar ? `${cdnBaseUrl}${data.animatedAvatar}` : null}
                                                // @ts-ignore
                                                onChange={(file, base64Url, staticPreviewFile, staticPreviewBase64) => {
                                                    if (file && file.size > 1 * 1024 * 1024) {
                                                        toast.show("File is too large (1 MB maximum)", { type: "error" });
                                                        return;
                                                    }

                                                    const isGif = file?.type === "image/gif";

                                                    setAvatar(staticPreviewFile || file);
                                                    setAnimatedAvatar(isGif ? file : null);

                                                    const staticBase64 = staticPreviewBase64 || base64Url;
                                                    const animatedBase64 = isGif ? base64Url : null;

                                                    handleFieldChange("avatar", staticBase64 as GetDraftCharacterItemType["avatar"]);
                                                    handleFieldChange("animatedAvatar", animatedBase64 as GetDraftCharacterItemType["animatedAvatar"]);
                                                }}
                                                accept={`image/png, image/jpeg, image/jpg${isPremium ? ", image/gif" : ""}`}
                                                aspectRatio={1}
                                                height="32"
                                                width="32"
                                                label="avatar"
                                            />
                                        </div>

                                        <div className="w-full">
                                            <label className="label mb-1">
                                                Banner
                                            </label>

                                            <ImageInput
                                                value={banner}
                                                defaultUrl={bannerInputDefaultUrl}
                                                // @ts-ignore
                                                onChange={(file, base64Url) => {
                                                    if (file && file.size > 1 * 1024 * 1024) {
                                                        toast.show("File is too large (1 MB maximum)", { type: "error" });
                                                        return;
                                                    }

                                                    setBanner(file);

                                                    handleFieldChange(
                                                        "banner",
                                                        base64Url as GetDraftCharacterItemType["banner"]
                                                    );
                                                }}
                                                accept="image/png, image/jpeg, image/jpg"
                                                aspectRatio={2}
                                                height="32"
                                                width="full"
                                                label="banner"
                                            />
                                        </div>
                                    </div>

                                    <div className="flex flex-col gap-1 mt-1">
                                        <label className="label">
                                            Display Name ({(data.displayName ?? "").length}/32)
                                        </label>

                                        <input
                                            type="text"
                                            className="input w-full"
                                            placeholder="What is your display name?"
                                            value={data.displayName ?? ""}
                                            maxLength={32}
                                            onChange={(e) =>
                                                handleFieldChange("displayName", e.target.value)
                                            }
                                        />
                                    </div>

                                    <div className="flex flex-col gap-1 mt-1">
                                        <label className="label">
                                            Template (leave blank to start from stratch)
                                        </label>

                                        <TypeableDropdownInput
                                            value={selectedTemplateLabel}
                                            // @ts-ignore
                                            options={template}
                                            placeholder="Type to filter template..."
                                            isLoading={isLoadingTemplate}
                                            isServerSideFiltering={true}
                                            onChange={(id) => {
                                                const nextValue = String(id ?? "");
                                                const allItems = Object.values(template).flat();
                                                const matched = allItems.find((item) => item.id === nextValue);

                                                if (matched) {
                                                    setSelectedTemplateLabel(matched.name);
                                                    handleFieldChange(
                                                        "template" as keyof GetDraftCharacterItemType,
                                                        matched.id as never
                                                    );
                                                    return;
                                                }

                                                if (!nextValue.trim()) {
                                                    setSelectedTemplateLabel("");
                                                    handleFieldChange(
                                                        "template" as keyof GetDraftCharacterItemType,
                                                        "" as never
                                                    );
                                                }

                                                if (templateDebounceRef.current) {
                                                    clearTimeout(templateDebounceRef.current);
                                                }

                                                if (!nextValue.trim()) {
                                                    return;
                                                }

                                                setIsLoadingTemplate(true);

                                                templateDebounceRef.current = setTimeout(async () => {
                                                    try {
                                                        const qParam = encodeURIComponent(nextValue.trim());

                                                        const [draftResponse, publicResponse] = await Promise.all([
                                                            fetch(`${apiBaseUrl}/v3/templates/template/drafts?q=${qParam}`, {
                                                                credentials: "include",
                                                            }),
                                                            fetch(`${apiBaseUrl}/v3/templates/template?q=${qParam}`, {
                                                                credentials: "include",
                                                            }),
                                                        ]);

                                                        const [draftData, publicData] = await Promise.all([
                                                            draftResponse.json(),
                                                            publicResponse.json(),
                                                        ]);

                                                        const draftItems =
                                                            draftResponse.ok && Array.isArray(draftData?.items)
                                                                ? draftData.items.map((item: { id: string; label: string }) => ({
                                                                    id: String(item.id),
                                                                    name: item.label,
                                                                }))
                                                                : [];

                                                        const publicItems =
                                                            publicResponse.ok && Array.isArray(publicData?.items)
                                                                ? publicData.items.map((item: { id: string; label: string }) => ({
                                                                    id: String(item.id),
                                                                    name: item.label,
                                                                }))
                                                                : [];

                                                        setTemplate({
                                                            Draft: draftItems,
                                                            Public: publicItems,
                                                        });
                                                    } catch (error) {
                                                        console.error("Failed to fetch template:", error);
                                                    } finally {
                                                        setIsLoadingTemplate(false);
                                                    }
                                                }, 300);
                                            }}
                                        />
                                    </div>

                                    <div className="divider text-xs my-0 mt-3">
                                        <span
                                            className="flex gap-2 tooltip"
                                            data-tip="Premium Feature"
                                        >
                                            Aura
                                            <span className="font-nerdfont leading-none text-sm text-premium"></span>
                                        </span>
                                    </div>

                                    <CheckboxInput
                                        label="Aura"
                                        checked={data.isAuraEnabled}
                                        disabled={!isPremium}
                                        // @ts-ignore
                                        onChange={(checked) => handleFieldChange("isAuraEnabled", checked)}
                                    />

                                    <div className="flex gap-3">
                                        <div className="w-full">
                                            <label className="label mb-1">
                                                Primary
                                            </label>

                                            {/* @ts-ignore */}
                                            <ColorInput
                                                placeholder="#000000"
                                                value={data.auraPrimary || "#000000"}
                                                disabled={!isPremium}
                                                onChange={(val) =>
                                                    handleFieldChange("auraPrimary", val)
                                                }
                                            />
                                        </div>

                                        <div className="w-full">
                                            <label className="label mb-1">
                                                Secondary
                                            </label>

                                            {/* @ts-ignore */}
                                            <ColorInput
                                                placeholder="#000000"
                                                value={data.auraSecondary || "#000000"}
                                                disabled={!isPremium}
                                                onChange={(val) =>
                                                    handleFieldChange("auraSecondary", val)
                                                }
                                            />
                                        </div>
                                    </div>
                                </fieldset>
                            )}

                            {activeTab === "overview" && (
                                <fieldset className="fieldset w-full">
                                    <div className="flex flex-col">
                                        <label className="label flex gap-2">
                                            Content Flags

                                            <Tooltip
                                                content={(
                                                    <div className="flex flex-col gap-2 tooltip-content bg-base-200 text-xs text-left border border-base-300 rounded shadow-2xl">
                                                        <div>
                                                            <strong>Sensitive Content (viewable by everyone):</strong>
                                                            <br />
                                                            Your content includes sensitive themes, such as trauma, severe mental health struggles (e.g., self-harm or suicide), grief, hate speech, abuse, minor gore, or non-sexual revealing clothing.
                                                        </div>

                                                        {window.session?.isAdult && (
                                                            <div>
                                                                <strong>Mature Content (18+ accounts only):</strong>
                                                                <br />
                                                                Your content includes themes restricted to adult audiences due to explicit detail, such as graphic violence, suggestive sexual content, severe profanity, explicit substance abuse, simulated gambling, or sexually suggestive revealing clothing.
                                                            </div>
                                                        )}
                                                    </div>
                                                )}
                                                position="bottom"
                                            >
                                                <span className="font-nerdfont text-sm"></span>
                                            </Tooltip>
                                        </label>

                                        <div className="flex gap-2">
                                            <CheckboxInput
                                                label="Sensitive Content"
                                                checked={data.isSensitive}
                                                className="mt-1"
                                                onChange={(checked) => handleFieldChange("isSensitive", checked as unknown as boolean)}
                                            />

                                            {window.session?.isAdult && (
                                                <CheckboxInput
                                                    label="Mature Content"
                                                    checked={data.isMature}
                                                    className="mt-1"
                                                    onChange={(checked) => handleFieldChange("isMature", checked as unknown as boolean)}
                                                />
                                            )}
                                        </div>
                                    </div>

                                    <CheckboxInput
                                        label="Confidiential Content (NDA Enclosed)"
                                        checked={data.isConfidential}
                                        className="mt-1"
                                        onChange={(checked) => handleFieldChange("isConfidential", checked as unknown as boolean)}
                                    />

                                    <div className="flex flex-col gap-1 mt-1">
                                        <label className="label">About ({(data.about ?? "").length}/320)</label>

                                        <textarea
                                            className="textarea w-full resize-none !h-auto min-h-[2.5rem] [field-sizing:content]"
                                            placeholder="Tell us about your character..."
                                            value={data.about ?? ""}
                                            maxLength={320}
                                            onChange={(e) =>
                                                handleFieldChange("about", e.target.value)
                                            }
                                        />
                                    </div>

                                    <div className="flex flex-col gap-1 mt-1">
                                        <label className="label">Legal Information</label>

                                        <textarea
                                            className="textarea w-full resize-none !h-auto min-h-[2.5rem] [field-sizing:content]"
                                            placeholder={`© ${ownerUsername}`}
                                            value={data.license ?? ""}
                                            maxLength={320}
                                            onChange={(e) =>
                                                handleFieldChange("license", e.target.value)
                                            }
                                        />
                                    </div>

                                    <div className="divider text-xs my-0 mt-3">
                                        <span className="flex gap-2">
                                            Tags
                                        </span>
                                    </div>

                                    <TagInput
                                        id="tags"
                                        // @ts-ignore
                                        value={data?.tags}
                                        // @ts-ignore
                                        onChange={(tags) => handleFieldChange("tags", tags)}
                                        recommendedTags={recommendedTags}
                                        maxTags={10}
                                        minLength={3}
                                        maxLength={24}
                                        onInvalid={(message) =>
                                            toast.show(message, { type: "error" })
                                        }
                                    />
                                </fieldset>
                            )}

                            {activeTab === "media" && (
                                <fieldset className="fieldset w-full">
                                    <div className="flex flex-col">
                                        <DndContext
                                            collisionDetection={closestCenter}
                                            onDragEnd={handleMediaDragEnd}
                                            modifiers={[restrictToVerticalAxis]}
                                        >
                                            <SortableContext
                                                items={mediaList.map((l) => l._id)}
                                                strategy={verticalListSortingStrategy}
                                            >
                                                {mediaList.map((item, index) => (
                                                    <SortableMediaItem
                                                        key={item._id}
                                                        item={item}
                                                        index={index}
                                                        isFirst={index === 0}
                                                        isLast={index === mediaList.length - 1}
                                                        onChangeUrl={handleMediaUrlChange}
                                                        onChangeOptions={handleMediaOptionsChange}
                                                        onDelete={handleDeleteMedia}
                                                    />
                                                ))}
                                            </SortableContext>
                                        </DndContext>

                                        {mediaList.length < 9 && (
                                            <button
                                                type="button"
                                                onClick={handleAddMedia}
                                                className="mt-3 cursor-pointer border-2 border-dashed border-base-300 rounded flex items-center justify-center py-3 transition-colors text-sm opacity-70 hover:opacity-100"
                                            >
                                                <span className="font-nerdfont text-lg">
                                                    
                                                </span>
                                            </button>
                                        )}
                                    </div>
                                </fieldset>
                            )}

                            {activeTab === "privacy" && (
                                <fieldset className="fieldset w-full">
                                    <div className="flex gap-2">
                                        <div className="flex flex-col gap-1 mt-1">
                                            <label className="label flex gap-2">
                                                Profile Visibility

                                                <Tooltip content={(
                                                    <div className="flex flex-col gap-2 tooltip-content bg-base-200 text-xs text-left border border-base-300 rounded shadow-2xl">
                                                        <div><strong>Public:</strong> Visible to everyone.</div>
                                                        <div><strong>Unlisted:</strong> Only accessible via direct link.</div>
                                                        <div><strong>Registered:</strong> Visible only to logged-in users.</div>
                                                        <div><strong>Friends:</strong> Visible only to friends on your list.</div>
                                                        <div><strong>Private:</strong> Visible only to you.</div>
                                                    </div>
                                                )}>
                                                    <span className="font-nerdfont text-sm"></span>
                                                </Tooltip>
                                            </label>

                                            <TypeableDropdownInput
                                                value={
                                                    "public"
                                                }
                                                options={[
                                                    { id: "public", name: "Public" },
                                                    { id: "unlisted", name: "Unlisted" },
                                                    { id: "registered", name: "Registered" },
                                                    { id: "friends", name: "Friends" },
                                                    { id: "private", name: "Private" },
                                                ]}
                                                placeholder="Select Option"
                                                typeable={false}
                                                onChange={(option) =>
                                                    setVisibility(option)
                                                }
                                            />
                                        </div>

                                        <div className="flex flex-col gap-1 mt-1">
                                            <label className="label flex gap-2">
                                                Read Visibility

                                                <Tooltip content={(
                                                    <div className="flex flex-col gap-2 tooltip-content bg-base-200 text-xs text-left border border-base-300 rounded shadow-2xl">
                                                        <div><strong>Public:</strong> Readable to everyone.</div>
                                                        <div><strong>Registered:</strong> Readable only to logged-in users.</div>
                                                        <div><strong>Friends:</strong> Readable only to friends on your list.</div>
                                                        <div><strong>Private:</strong> Readable only to you.</div>
                                                    </div>
                                                )}>
                                                    <span className="font-nerdfont text-sm"></span>
                                                </Tooltip>
                                            </label>

                                            <TypeableDropdownInput
                                                value={
                                                    "public"
                                                }
                                                options={[
                                                    { id: "public", name: "Public" },
                                                    { id: "registered", name: "Registered" },
                                                    { id: "friends", name: "Friends" },
                                                    { id: "private", name: "Private" },
                                                ]}
                                                placeholder="Select Option"
                                                typeable={false}
                                                onChange={(option) =>
                                                    handleFieldChange("readVisibility", option as VisibilityType)
                                                }
                                            />
                                        </div>
                                    </div>

                                    <div className="divider text-xs my-0 mt-3">
                                        <span className="flex gap-2">
                                            Social
                                        </span>
                                    </div>

                                    <div className="flex gap-2">
                                        <div className="flex flex-col gap-1 mt-1 w-full flex-1">
                                            <label className="label flex gap-2">
                                                Content Comments

                                                <Tooltip content={(
                                                    <div className="flex flex-col gap-2 tooltip-content bg-base-200 text-xs text-left border border-base-300 rounded shadow-2xl">
                                                        <div><strong>Public:</strong> Everyone can post comments.</div>
                                                        <div><strong>Followers:</strong> Users who follow you can post comments.</div>
                                                        <div><strong>Friends:</strong> Friends on your list can post comments.</div>
                                                        <div><strong>Private:</strong> Only you or collaborators can post comments.</div>
                                                    </div>
                                                )}>
                                                    <span className="font-nerdfont text-sm"></span>
                                                </Tooltip>
                                            </label>

                                            <TypeableDropdownInput
                                                value={
                                                    data?.sendComments?.charAt(0)?.toUpperCase() + data?.sendComments?.slice(1)?.toLowerCase()
                                                }
                                                options={[
                                                    { id: "default", name: "Default" },
                                                    { id: "public", name: "Public" },
                                                    { id: "followers", name: "Followers" },
                                                    { id: "friends", name: "Friends" },
                                                    { id: "private", name: "Private" },
                                                ]}
                                                placeholder="Select Option"
                                                typeable={false}
                                                onChange={(option) =>
                                                    handleFieldChange("sendComments", option as VisibilityType)
                                                }
                                            />
                                        </div>
                                    </div>
                                </fieldset>
                            )}

                            {activeTab === "preview" && (
                                <div className="md:hidden">
                                    <CharacterCard
                                        key={JSON.stringify(previewData)}
                                        // @ts-ignore
                                        data={previewData}
                                        isPreview={true}
                                    />
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="hidden md:flex items-center justify-center min-h-[500px] h-full w-full p-4 overflow-hidden">
                        <div className="flex items-center justify-center w-full max-w-[340px]">
                            <CharacterCard
                                key={JSON.stringify(previewData)}
                                // @ts-ignore
                                data={previewData}
                                isPreview={true}
                            />
                        </div>
                    </div>
                </div>

                <div className="flex items-center gap-2 sm:gap-3 flex-row w-full pt-4 z-10 shrink-0">
                    <button
                        type="button"
                        className="btn btn-neutral flex-1"
                        onClick={handleClose}
                    >
                        {t("words.Close")}
                    </button>

                    <button
                        type="button"
                        className="btn btn-success flex-3 flex items-center justify-center border rounded gap-2 transition-colors text-white cursor-pointer"
                        onClick={handleCreate}
                        disabled={isSaving}
                    >
                        <span className={`font-nerdfont leading-none ${isSaving ? "loading w-6 h-6" : ""}`}>
                            {!isSaving && "󰆓"}
                        </span>
                        {!isSaving && "Create"}
                    </button>
                </div>
            </div>
        </dialog>
    );
});

CreateCharacterModal.displayName = "CreateCharacterModal";
export default CreateCharacterModal;
