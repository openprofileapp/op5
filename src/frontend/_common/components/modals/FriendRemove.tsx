
import { useTranslation } from "react-i18next";
import {
    useState,
    useRef,
    useImperativeHandle,
    forwardRef,
    Dispatch,
    SetStateAction
} from "react";

import { GetUserItemType } from "../../../../_common/types/user.type.js";
import { useInteractions } from "../../hooks/useInteractions.hook.js";

export interface InteractionOptions {
    isFriend: boolean;
    hasReceivedFriendRequest: boolean;
    hasSentFriendRequest: boolean;
    setIsFriend: Dispatch<SetStateAction<boolean>>;
    setHasReceivedFriendRequest: Dispatch<SetStateAction<boolean>>;
    setHasSentFriendRequest: Dispatch<SetStateAction<boolean>>;
    setIsFriendInteractionLoading?: (loading: boolean) => void;
}

export interface FriendRemoveModalRef {
    open: (data: GetUserItemType, options: InteractionOptions) => void;
    close: () => void;
}

const FriendRemoveModal = forwardRef<FriendRemoveModalRef>((_, ref) => {
    const { ready } = useTranslation();
    const { handleUnfriendInteraction } = useInteractions();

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
                if (!dialogRef.current?.open) {
                    dialogRef.current?.showModal();
                }
            });
        },
        close
    }));

    const handleRemove = async () => {
        if (!data || !options || isLoading) return;

        setIsLoading(true);

        try {
            const success = await handleUnfriendInteraction(data, {
                ...options,
                isFriendInteractionLoading: false,
                setIsFriendInteractionLoading: setIsLoading
            });

            if (success) {
                dialogRef.current?.close();
                resetState();
            }
        } finally {
            window.location.reload();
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
                        Remove Friend
                    </h3>

                    <p className="py-4 text-center">
                        Are you sure you want to remove{" "}
                        <strong>{data.displayName || data.id}</strong>?
                    </p>

                    <div className="flex gap-2 pt-2">
                        <button
                            type="button"
                            className="btn flex-1 bg-base-300 text-white border-[var(--color-base-300)]"
                            disabled={isLoading}
                            onClick={close}
                        >
                            Cancel
                        </button>

                        <button
                            type="button"
                            className="btn flex-1 bg-error text-white border-error"
                            disabled={isLoading}
                            onClick={handleRemove}
                        >
                            {isLoading ? (
                                <span className="loading loading-spinner" />
                            ) : (
                                "Remove"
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

FriendRemoveModal.displayName = "FriendRemoveModal";
export default FriendRemoveModal;
