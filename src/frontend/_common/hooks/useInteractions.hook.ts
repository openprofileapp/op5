import { Dispatch, SetStateAction } from "react";
import { useTranslation } from "react-i18next";
import { DateTime } from "luxon";

import { possessivize } from "@kagejs/utilities";

import { postInteraction } from "../scripts/postInteraction.js";
import { toast } from "../scripts/toast.js";
import { GetAssetType } from "../../../_common/types/asset.type.js";
import { apiBaseUrl } from "../scripts/domains.js";

function getAssetLabel(data: GetAssetType): string {
    const primaryUsername =
        "usernames" in data && Array.isArray(data.usernames)
            ? data.usernames.find(u => u.isPrimary)?.username
            : undefined;

    return data.displayName || primaryUsername || data.id;
}

function callSetter(
    setter: Dispatch<SetStateAction<boolean>> | undefined,
    value: boolean
): void {
    if (typeof setter === "function") {
        setter(value);
    }
}

export const useInteractions = () => {
    const { t, ready: isTranslationReady } = useTranslation();

    const handleDismissInteraction = async (
        data: GetAssetType,
        isDismissed: boolean,
        isDismissedInteractionLoading: boolean,
        setIsDismissed: Dispatch<SetStateAction<boolean>>,
        setIsDismissedInteractionLoading: (loading: boolean) => void
    ): Promise<boolean> => {
        if (!isTranslationReady || isDismissedInteractionLoading) return false;

        setIsDismissedInteractionLoading(true);
        const label = getAssetLabel(data);

        try {
            const response = await postInteraction(data.id, "dismisses");

            if (response.ok) {
                setIsDismissed(!isDismissed);

                toast.show(
                    `${t("words.You")} ${t("words.dismissed")} ${label}`,
                    { type: isDismissed ? "info" : "success" }
                );

                return true;
            }

            toast.show(
                `${t("words.FailedTo")} ${t("words.dismiss")} ${label}`,
                {
                    subtext: `${response.id ? `${response.id}: ` : ""}${response.message ?? ""}`,
                    type: "error",
                }
            );

            return false;
        } finally {
            setIsDismissedInteractionLoading(false);
        }
    };

    const handleViewInteraction = async (
        data: GetAssetType,
        isViewInteractionLoading: boolean,
        lastViewDate: string,
        setIsViewed: Dispatch<SetStateAction<boolean>>,
        setIsViewInteractionLoading: (loading: boolean) => void,
        setLastViewDate: Dispatch<SetStateAction<string>>,
        setViewCount: Dispatch<SetStateAction<number>>
    ): Promise<boolean> => {
        if (!isTranslationReady || isViewInteractionLoading) return false;

        setIsViewInteractionLoading(true);

        try {
            const response = await postInteraction(data.id, "views");

            if (!response.ok) return false;

            setIsViewed(true);

            let shouldIncrementCount = false;

            if (!lastViewDate) {
                shouldIncrementCount = true;
            } else {
                const lastInteraction = DateTime.fromISO(lastViewDate, { zone: "utc" }).toLocal();
                const now = DateTime.local();
                const diffInHours = now.diff(lastInteraction, "hours").hours;
                const isLoggedUser = Boolean(window.session?.userId);
                const requiredHours = isLoggedUser ? 1 : 24;

                if (diffInHours >= requiredHours) {
                    shouldIncrementCount = true;
                }
            }

            if (shouldIncrementCount) {
                setViewCount(prev => prev + 1);
                setLastViewDate(DateTime.now().toUTC().toISO() ?? "");
                return true;
            }

            return false;
        } finally {
            setIsViewInteractionLoading(false);
        }
    };

    const handleReadInteraction = async (
        data: GetAssetType
    ): Promise<boolean> => {
        if (!isTranslationReady) return false;

        try {
            const response = await postInteraction(data.id, "reads");

            if (!response.ok) return false;

            return true;
        } catch {
            return false;
        }
    };

    const handleFollowInteraction = async (
        data: GetAssetType,
        isFollowing: boolean,
        isFollowInteractionLoading: boolean,
        setIsFollowing: Dispatch<SetStateAction<boolean>>,
        setIsFollowInteractionLoading: (loading: boolean) => void,
        setFollowCount: Dispatch<SetStateAction<number>>
    ): Promise<boolean> => {
        if (!isTranslationReady || isFollowInteractionLoading) return false;

        setIsFollowInteractionLoading(true);
        const label = getAssetLabel(data);

        try {
            const response = await postInteraction(data.id, "follows");
            const is422 = response.code === 422;

            if (response.ok) {
                setIsFollowing(!isFollowing);
                setFollowCount(prev => (isFollowing ? prev - 1 : prev + 1));

                toast.show(
                    `${t("words.You")} ${isFollowing ? t("words.unfollowed") : t("words.followed")} ${label}`,
                    { type: isFollowing ? "info" : "success" }
                );

                return true;
            }

            toast.show(
                `${t("words.FailedTo")} ${isFollowing ? t("words.unfollow") : t("words.follow")} ${label}`,
                {
                    subtext: `${is422 ? "" : response.id ? `${response.id}: ` : ""}${response.message ?? ""}`,
                    type: "error",
                }
            );

            return false;
        } finally {
            setIsFollowInteractionLoading(false);
        }
    };

    const handleRemoveFollowerInteraction = async (
        data: GetAssetType,
        isFollowingBack: boolean,
        isFollowBackInteractionLoading: boolean,
        setIsFollowingBack: Dispatch<SetStateAction<boolean>>,
        setIsFollowBackInteractionLoading: (loading: boolean) => void
    ): Promise<boolean> => {
        if (!isTranslationReady || isFollowBackInteractionLoading) return false;

        setIsFollowBackInteractionLoading(true);
        const possessedLabel = possessivize(getAssetLabel(data));

        try {
            const response = await fetch(
                `${apiBaseUrl}/v3/interactions/remove-follower/${data.id}`,
                { method: "POST", credentials: "include" }
            );

            let responseData: { code?: number; id?: string; message?: string } = {};
            try {
                responseData = await response.json();
            } catch {
                // Non-JSON response body
            }

            const is422 = responseData.code === 422;

            if (response.ok) {
                setIsFollowingBack(false);

                toast.show(
                    `${t("words.You")} removed ${possessedLabel} follow`,
                    { type: "error" }
                );

                return true;
            }

            toast.show(
                `${t("words.FailedTo")} remove ${possessedLabel} follow`,
                {
                    subtext: `${is422 ? "" : responseData.id ? `${responseData.id}: ` : ""}${responseData.message ?? response.statusText}`,
                    type: "error",
                }
            );

            return false;
        } finally {
            setIsFollowBackInteractionLoading(false);
        }
    };

    const handleFriendInteraction = async (
        data: GetAssetType,
        isFriend: boolean,
        hasReceivedFriendRequest?: boolean,
        hasSentFriendRequest?: boolean,
        isFriendInteractionLoading?: boolean,
        setIsFriend?: Dispatch<SetStateAction<boolean>>,
        setHasReceivedFriendRequest?: Dispatch<SetStateAction<boolean>>,
        setHasSentFriendRequest?: Dispatch<SetStateAction<boolean>>,
        setIsFriendInteractionLoading?: (loading: boolean) => void
    ): Promise<boolean> => {
        if (!isTranslationReady || isFriendInteractionLoading) {
            return false;
        }

        if (typeof setIsFriendInteractionLoading === "function") {
            setIsFriendInteractionLoading(true);
        }

        const username = getAssetLabel(data);
        const actionVerb = isFriend
            ? "unfriend"
            : hasReceivedFriendRequest
              ? "accept friend request from"
              : hasSentFriendRequest
                ? "cancel friend request to"
                : "friend";

        try {
            const response = await postInteraction(data.id, "friends");

            if (!response.ok) {
                const is422 = response.code === 422;

                toast.show(
                    `${t("words.FailedTo")} ${actionVerb} ${username}`,
                    {
                        subtext: `${is422 ? "" : response.id ? `${response.id}: ` : ""}${response.message ?? ""}`,
                        type: "error"
                    }
                );

                return false;
            }

            if (isFriend) {
                callSetter(setIsFriend, false);
                callSetter(setHasReceivedFriendRequest, false);
                callSetter(setHasSentFriendRequest, false);
                toast.show(`${t("words.You")} unfriended ${username}`, { type: "info" });
            } else if (hasReceivedFriendRequest) {
                callSetter(setIsFriend, true);
                callSetter(setHasReceivedFriendRequest, false);
                callSetter(setHasSentFriendRequest, false);
                toast.show(`${t("words.You")} friended ${username}`, { type: "success" });
            } else if (hasSentFriendRequest) {
                callSetter(setHasSentFriendRequest, false);
                toast.show(`${t("words.You")} canceled friend request to ${username}`, { type: "info" });
            } else {
                callSetter(setHasSentFriendRequest, true);
                toast.show(`${t("words.You")} sent friend request to ${username}`, { type: "success" });
            }

            return true;
        } catch (error) {
            toast.show(
                `${t("words.FailedTo")} ${actionVerb} ${username}`,
                {
                    subtext:
                        error instanceof Error
                            ? error.message
                            : "An unexpected error occurred.",
                    type: "error"
                }
            );

            return false;
        } finally {
            if (typeof setIsFriendInteractionLoading === "function") {
                setIsFriendInteractionLoading(false);
            }
        }
    };

    const handleUnfriendInteraction = async (
        data: GetAssetType,
        _isFriend?: boolean,
        _hasReceivedFriendRequest?: boolean,
        _hasSentFriendRequest?: boolean,
        isFriendInteractionLoading?: boolean,
        setIsFriend?: Dispatch<SetStateAction<boolean>>,
        setHasReceivedFriendRequest?: Dispatch<SetStateAction<boolean>>,
        setHasSentFriendRequest?: Dispatch<SetStateAction<boolean>>,
        setIsFriendInteractionLoading?: (loading: boolean) => void
    ): Promise<boolean> => {
        if (!isTranslationReady || isFriendInteractionLoading) {
            return false;
        }

        if (typeof setIsFriendInteractionLoading === "function") {
            setIsFriendInteractionLoading(true);
        }

        const possessedLabel = possessivize(getAssetLabel(data));

        try {
            const response = await fetch(
                `${apiBaseUrl}/v3/interactions/unfriend/${data.id}`,
                { credentials: "include" }
            );

            let responseData: { code?: number; id?: string; message?: string } = {};
            try {
                responseData = await response.json();
            } catch {
                // Non-JSON response body
            }

            const is422 = responseData.code === 422;

            if (response.ok) {
                callSetter(setIsFriend, false);
                callSetter(setHasReceivedFriendRequest, false);
                callSetter(setHasSentFriendRequest, false);

                toast.show(
                    `${t("words.You")} ${data?.isFriends ? "unfriended" : "canceled"} ${data?.isFriends ? getAssetLabel(data) : "the request" }`,
                    { type: "info" }
                );

                return true;
            }

            toast.show(
                `${t("words.FailedTo")} ${data?.isFriends ? "unfriended" : "cancel"} ${possessedLabel}`,
                {
                    subtext: `${is422 ? "" : responseData.id ? `${responseData.id}: ` : ""}${responseData.message ?? response.statusText}`,
                    type: "error",
                }
            );

            return false;
        } catch (error) {
            toast.show(
                `${t("words.FailedTo")} ${data?.isFriends ? "unfriended" : "cancel"} ${possessedLabel}`,
                {
                    subtext:
                        error instanceof Error
                            ? error.message
                            : "An unexpected error occurred.",
                    type: "error",
                }
            );

            return false;
        } finally {
            if (typeof setIsFriendInteractionLoading === "function") {
                setIsFriendInteractionLoading(false);
            }
        }
    };

    const handleLikeInteraction = async (
        data: GetAssetType,
        isLiked: boolean,
        isLikeInteractionLoading: boolean,
        setIsLiked: Dispatch<SetStateAction<boolean>>,
        setIsLikeInteractionLoading: (loading: boolean) => void,
        setLikeCount: Dispatch<SetStateAction<number>>
    ): Promise<boolean> => {
        if (!isTranslationReady || isLikeInteractionLoading) return false;

        setIsLikeInteractionLoading(true);
        const label = getAssetLabel(data);

        try {
            const response = await postInteraction(data.id, "likes");
            const is422 = response.code === 422;

            if (response.ok) {
                setIsLiked(!isLiked);
                setLikeCount(prev => (isLiked ? prev - 1 : prev + 1));

                toast.show(
                    `${t("words.You")} ${isLiked ? t("words.unliked") : t("words.liked")} ${label}`,
                    { type: isLiked ? "info" : "success" }
                );

                return true;
            }

            toast.show(
                `${t("words.FailedTo")} ${isLiked ? t("words.unlike") : t("words.like")} ${label}`,
                {
                    subtext: `${is422 ? "" : response.id ? `${response.id}: ` : ""}${response.message ?? ""}`,
                    type: "error",
                }
            );

            return false;
        } finally {
            setIsLikeInteractionLoading(false);
        }
    };

    const handleHideInteraction = async (
        data: GetAssetType,
        isHidden: boolean,
        isHideInteractionLoading: boolean,
        setIsHidden: Dispatch<SetStateAction<boolean>>,
        setIsHideInteractionLoading: (loading: boolean) => void
    ): Promise<boolean> => {
        if (!isTranslationReady || isHideInteractionLoading) return false;

        setIsHideInteractionLoading(true);
        const label = getAssetLabel(data);

        try {
            const response = await postInteraction(data.id, "hides");

            if (response.ok) {
                setIsHidden(!isHidden);

                toast.show(
                    !isHidden
                        ? `${t("components.toasts.notInterested")} ${label}`
                        : `${t("components.toasts.interested")} ${label} ${t("words.again")}`,
                    { type: isHidden ? "success" : "info" }
                );

                return true;
            }

            toast.show(
                `${t("words.FailedTo")} ${isHidden ? t("words.hide") : t("words.unhide")} ${label}`,
                {
                    subtext: `${response.id ? `${response.id}: ` : ""}${response.message ?? ""}`,
                    type: "error",
                }
            );

            return false;
        } finally {
            setIsHideInteractionLoading(false);
        }
    };

    const handleRestrictInteraction = async (
        data: GetAssetType,
        isRestricted: boolean,
        isRestrictInteractionLoading: boolean,
        setIsRestricted: Dispatch<SetStateAction<boolean>>,
        setIsRestrictInteractionLoading: (loading: boolean) => void
    ): Promise<boolean> => {
        if (!isTranslationReady || isRestrictInteractionLoading) return false;

        setIsRestrictInteractionLoading(true);
        const label = getAssetLabel(data);

        try {
            const response = await postInteraction(data.id, "restricts");

            if (response.ok) {
                setIsRestricted(!isRestricted);

                toast.show(
                    `${t("words.You")} ${isRestricted ? t("words.unrestricted") : t("words.restricted")} ${label}`,
                    { icon: isRestricted ? "" : "", type: isRestricted ? "info" : "error" }
                );

                return true;
            }

            toast.show(
                `${t("words.FailedTo")} ${isRestricted ? t("words.unrestrict") : t("words.restrict")} ${label}`,
                {
                    subtext: `${response.id ? `${response.id}: ` : ""}${response.message ?? ""}`,
                    type: "error",
                }
            );

            return false;
        } finally {
            setIsRestrictInteractionLoading(false);
        }
    };

    const handleBlockInteraction = async (
        data: GetAssetType,
        isBlocked: boolean,
        isBlockInteractionLoading: boolean,
        setIsBlocked: Dispatch<SetStateAction<boolean>>,
        setIsBlockInteractionLoading: (loading: boolean) => void
    ): Promise<boolean> => {
        if (!isTranslationReady || isBlockInteractionLoading) return false;

        setIsBlockInteractionLoading(true);
        const label = getAssetLabel(data);

        try {
            const response = await postInteraction(data.id, "blocks");

            if (response.ok) {
                setIsBlocked(!isBlocked);

                toast.show(
                    `${t("words.You")} ${isBlocked ? t("words.unblocked") : t("words.blocked")} ${label}`,
                    { icon: isBlocked ? "" : "", type: isBlocked ? "info" : "error" }
                );

                return true;
            }

            toast.show(
                `${t("words.FailedTo")} ${isBlocked ? t("words.unblock") : t("words.block")} ${label}`,
                {
                    subtext: `${response.id ? `${response.id}: ` : ""}${response.message ?? ""}`,
                    type: "error",
                }
            );

            return false;
        } finally {
            setIsBlockInteractionLoading(false);
        }
    };

    const handleShareInteraction = async (
        data: GetAssetType,
        isShareInteractionLoading: boolean,
        lastShareDate: string,
        setIsShared: Dispatch<SetStateAction<boolean>>,
        setIsShareInteractionLoading: (loading: boolean) => void,
        setLastShareDate: Dispatch<SetStateAction<string>>,
        setShareCount: Dispatch<SetStateAction<number>>
    ): Promise<boolean> => {
        if (!isTranslationReady || isShareInteractionLoading) return false;

        setIsShareInteractionLoading(true);

        try {
            const response = await postInteraction(data.id, "shares");

            if (!response.ok) return false;

            setIsShared(true);

            let shouldIncrementCount = false;

            if (!lastShareDate) {
                shouldIncrementCount = true;
            } else {
                const lastInteraction = DateTime.fromISO(lastShareDate, { zone: "utc" }).toLocal();
                const now = DateTime.local();
                const diffInHours = now.diff(lastInteraction, "hours").hours;
                const isLoggedUser = Boolean(window.session?.userId);
                const requiredHours = isLoggedUser ? 1 : 24;

                if (diffInHours >= requiredHours) {
                    shouldIncrementCount = true;
                }
            }

            if (shouldIncrementCount) {
                setShareCount(prev => prev + 1);
                setLastShareDate(DateTime.now().toUTC().toISO() ?? "");
                return true;
            }

            return false;
        } finally {
            setIsShareInteractionLoading(false);
        }
    };

    return {
        handleDismissInteraction,
        handleViewInteraction,
        handleReadInteraction,
        handleFollowInteraction,
        handleRemoveFollowerInteraction,
        handleFriendInteraction,
        handleUnfriendInteraction,
        handleLikeInteraction,
        handleHideInteraction,
        handleRestrictInteraction,
        handleBlockInteraction,
        handleShareInteraction
    };
};
