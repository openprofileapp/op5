import { useTranslation } from "react-i18next";
import {
    useState,
    useRef,
    useImperativeHandle,
    forwardRef,
    SetStateAction,
    Dispatch
} from "react";

import { GetUserItemType } from "../../../../_common/types/user.type.js";
import { useInteractions } from "../../hooks/useInteractions.hook.js";
import UserCard from "../UserCard.js";

export interface InteractionOptions {
    isFriend?: boolean;
    hasReceivedFriendRequest?: boolean;
    hasSentFriendRequest?: boolean;
    setIsFriend?: Dispatch<SetStateAction<boolean>>;
    setHasReceivedFriendRequest?: Dispatch<SetStateAction<boolean>>;
    setHasSentFriendRequest?: Dispatch<SetStateAction<boolean>>;
    setIsFriendInteractionLoading?: (loading: boolean) => void;
}

export interface FriendReviewModalRef {
    open: (data: GetUserItemType, options?: InteractionOptions) => void;
    close: () => void;
}

const FriendReviewModal = forwardRef<FriendReviewModalRef>((_, ref) => {
    const { ready } = useTranslation();
    const { handleFriendInteraction, handleUnfriendInteraction } = useInteractions();

    const dialogRef = useRef<HTMLDialogElement>(null);

    const [data, setData] = useState<GetUserItemType>();
    const [options, setOptions] = useState<InteractionOptions>();
    const [isLoading, setIsLoading] = useState(false);

    const resetState = () => {
        setData(undefined);
        setOptions(undefined);
        setIsLoading(false);
    };

    const close = () => {
        if (isLoading) return;

        dialogRef.current?.close();
        resetState();
    };

    useImperativeHandle(ref, () => ({
        open: (userData, interactionOptions) => {
            setData(userData);
            setOptions(interactionOptions);
            setIsLoading(false);

            requestAnimationFrame(() => {
                if (dialogRef.current && !dialogRef.current.open) {
                    dialogRef.current.showModal();
                }
            });
        },
        close
    }));

    const handleAccept = async () => {
        if (!data || isLoading) return;

        setIsLoading(true);

        try {
            const success = await handleFriendInteraction(
                data as never,
                false,
                true,
                false,
                false,
                options?.setIsFriend,
                options?.setHasReceivedFriendRequest,
                options?.setHasSentFriendRequest
            );

            if (success) {
                dialogRef.current?.close();
                resetState();
                window.location.reload();
            }
        } catch (err) {
            console.error("Accept failed:", err);
        } finally {
            setIsLoading(false);
        }
    };

    const handleReject = async () => {
        if (!data || isLoading) return;

        setIsLoading(true);

        try {
            const success = await handleUnfriendInteraction(
                data as never,
                false,
                true,
                false,
                false,
                options?.setIsFriend,
                options?.setHasReceivedFriendRequest,
                options?.setHasSentFriendRequest
            );

            if (success) {
                dialogRef.current?.close();
                resetState();
                window.location.reload();
            }
        } catch (err) {
            console.error("Reject failed:", err);
        } finally {
            setIsLoading(false);
        }
    };

    if (!ready) return null;

    return (
        <dialog
            ref={dialogRef}
            className="modal"
            onCancel={(event) => {
                if (isLoading) event.preventDefault();
                else resetState();
            }}
        >
            {data && (
                <div className="modal-box relative">
                    <button
                        type="button"
                        className="absolute right-5 top-5 cursor-pointer text-2xl font-nerdfont"
                        disabled={isLoading}
                        onClick={close}
                    >
                        
                    </button>

                    <h3 className="text-center text-2xl font-bold">
                        New Friend Request
                    </h3>

                    <div className="py-4">
                        <UserCard data={data} />
                    </div>

                    <div className="flex gap-2 pt-2">
                        <button
                            type="button"
                            className="btn flex-1 bg-base-300 text-white border-[var(--color-base-300)]"
                            disabled={isLoading}
                            onClick={handleReject}
                        >
                            Reject
                        </button>

                        <button
                            type="button"
                            className="btn flex-1 bg-success text-white border-success"
                            disabled={isLoading}
                            onClick={handleAccept}
                        >
                            {isLoading ? (
                                <span className="loading loading-spinner" />
                            ) : (
                                "Accept"
                            )}
                        </button>
                    </div>
                </div>
            )}

            <form method="dialog" className="modal-backdrop">
                <button
                    type="submit"
                    disabled={isLoading}
                    onClick={(event) => {
                        if (isLoading) {
                            event.preventDefault();
                            return;
                        }

                        resetState();
                    }}
                >
                    close
                </button>
            </form>
        </dialog>
    );
});

FriendReviewModal.displayName = "FriendReviewModal";
export default FriendReviewModal;
