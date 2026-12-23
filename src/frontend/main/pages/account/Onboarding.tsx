import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import Metadata from "../../../_common/components/Metadata.js";
import { authBaseUrl, cdnBaseUrl, mainBaseUrl, shortlinkBaseUrl, supportBaseUrl } from "../../../_common/scripts/domains.js";
import { useModals } from "../../../_common/hooks/ModalContext.hook.js";
import { GetUserItemType } from "../../../../_common/types/user.type.js";
import { toast } from "../../../_common/scripts/toast.js";
import { DateInput } from "../../../_common/components/DateInput.js";
import { useNavigate } from "react-router-dom";

const isCompleteDate = (isoDate?: string): boolean => {
    if (!isoDate) return false;

    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
    if (!match) return false;

    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);

    const dob = new Date(year, month - 1, day);
    if (
        dob.getFullYear() !== year ||
        dob.getMonth() !== month - 1 ||
        dob.getDate() !== day
    ) {
        return false;
    }

    return dob <= new Date();
};

const isAtLeast13 = (isoDate: string): boolean => {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
    if (!match) return false;

    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);

    const dob = new Date(year, month - 1, day);
    if (
        dob.getFullYear() !== year ||
        dob.getMonth() !== month - 1 ||
        dob.getDate() !== day
    ) {
        return false;
    }

    const today = new Date();
    let age = today.getFullYear() - year;
    const monthDiff = today.getMonth() - (month - 1);
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < day)) {
        age--;
    }

    return age >= 13;
};

export default function Onboarding() {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { t, ready: isTranslationReady } = useTranslation();
    const navigate = useNavigate();

    const { 
        deleteModal,
        editUserProfileModal
    } = useModals();

    const modalRef = useRef<HTMLDialogElement>(null);
    const birthDateModalRef = useRef<HTMLDialogElement>(null);

    useEffect(() => {
        if (isTranslationReady && modalRef.current) {
            modalRef.current.showModal();
            (document.activeElement as HTMLElement | null)?.blur();
        }
    }, [isTranslationReady]);

    const [text, setText] = useState<string>("");
    const [loading, setLoading] = useState(true);
    const [hasReadTerms, setHasReadTerms] = useState(false);
    const [acceptedTerms, setAcceptedTerms] = useState(false);
    const [birthDate, setBirthDate] = useState<string>();
    const [isSavingBirthDate, setIsSavingBirthDate] = useState(false);

    const hasFullBirthDate = isCompleteDate(birthDate);

    useEffect(() => {
        if (!window.session.userId) {
            navigate("/404", { replace: true });
        }
    }, [navigate]);

    useEffect(() => {
        fetch(`${cdnBaseUrl}/terms-of-service.md`)
            .then((res) => res.text())
            .then((data) => {
                setText(data);
                setLoading(false);
            })
            .catch(() => {
                setText("Failed to load Terms of Service.");
                setLoading(false);
            });
    }, []);

    const termsRef = useRef<HTMLDivElement>(null);

    const handleTermsScroll = () => {
        const el = termsRef.current;
        if (!el || hasReadTerms) return;

        const isAtBottom =
            el.scrollTop + el.clientHeight >= el.scrollHeight - 5;

        if (isAtBottom) {
            setHasReadTerms(true);
        }
    };

    const handleBirthDate = async () => {
        if (!birthDate || !isCompleteDate(birthDate)) {
            toast.show("Please enter your birth date", { type: "error" });
            return;
        }

        if (!isAtLeast13(birthDate)) {
            toast.show("You must be at least 13 years old to continue", {
                type: "error",
            });
            return;
        }

        setIsSavingBirthDate(true);

        try {
            const res = await fetch(`${authBaseUrl}/account/birthdate`, {
                method: "POST",
                credentials: "include",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ birthDate }),
            });

            const data = await res.json().catch(() => ({}));

            if (!res.ok) {
                toast.show("Failed to save birth date", {
                    subtext: `${data?.id || ""}${data?.id ? ": " : ""}${data?.message}`,
                    type: "error",
                });

                setIsSavingBirthDate(false);

                return;
            }

            if (window.session?.user) {
                (window.session.user as GetUserItemType).birthDate = birthDate;
            }

            birthDateModalRef.current?.close();
            setIsSavingBirthDate(false);

            requestAnimationFrame(() => {
                const user = window.session?.user as GetUserItemType | undefined;
                if (!user) return;
                void editUserProfileModal.open({
                    ...user,
                    birthDateVisibility: "friends"
                }, null, true);
            });
        } catch (error) {
            console.error("Failed to save birth date:", error);
            toast.show("Failed to save birth date", { type: "error" });

            setIsSavingBirthDate(false);
        }
    };

    if (!isTranslationReady) return null;
    
    return (
        <>
            <Metadata
                title="Onboarding"
                allowIndex={false}
            />
            
            <div className="min-h-[calc(100vh-64px)] flex items-center justify-center">
                <dialog className="modal" ref={modalRef}>
                    <div className="modal-box">
                        <h3 className="font-bold text-2xl text-center">Welcome, {window.session.user?.displayName || window.session.user?.usernames[0].username || window.session.user?.id}!</h3>
                        <p className="pb-5 py-4 text-sm text-center">To continue, please accept our Terms & Conditions.</p>
                        
                        <div 
                            ref={termsRef}
                            onScroll={handleTermsScroll}
                            className="scrollbar text-xs h-70 overflow-y-auto p-4 mb-4 bg-base-100 border border-base-300 rounded whitespace-pre-wrap leading-relaxed"
                        >
                            {loading ? (
                                <div className="flex flex-col gap-4">
                                    <div className="skeleton h-4 w-32"></div>
                                    <div className="skeleton h-4 w-full"></div>
                                    <div className="skeleton h-4 w-full"></div>
                                    <div className="skeleton h-4 w-full"></div>
                                    <div className="skeleton h-4 w-0"></div>
                                    <div className="skeleton h-4 w-64"></div>
                                    <div className="skeleton h-4 w-full"></div>
                                    <div className="skeleton h-4 w-full"></div>
                                </div>
                            ) : (
                                text.replaceAll("{CDN}", cdnBaseUrl)
                                    .replaceAll("{SUPPORT}", supportBaseUrl)
                                    .replaceAll("{SHORTLINK}", shortlinkBaseUrl)
                                    .replace(/^[ \t]*##[ \t]+([^\r\n]+)(\r?\n)(?!\r?\n)/gm, "$1$2$2")
                                    .replaceAll("## ", "")
                                    .replaceAll("**", "")
                                    .replace(/---[\s\S]*?---/g, "")
                                    .trim()
                            )}
                        </div>

                        <fieldset className="flex h-8 items-center fieldset">
                            {hasReadTerms && (
                                <label>
                                    <input
                                        type="checkbox"
                                        className="checkbox"
                                        checked={acceptedTerms}
                                        onChange={async (e) => {
                                            setAcceptedTerms(e.target.checked);

                                            const onboardRes = await fetch(
                                                `${authBaseUrl}/account/onboard`,
                                                { credentials: "include" }
                                            );

                                            const tosRes = await fetch(
                                                `${authBaseUrl}/account/tos`,
                                                { credentials: "include" }
                                            );

                                            const onboardData = await onboardRes.json();
                                            const tosData = await tosRes.json();

                                            if (!onboardRes.ok || !tosRes.ok) {
                                                const failedData = !onboardRes.ok ? onboardData : tosData;

                                                toast.show("Failed to complete onboarding", {
                                                    // eslint-disable-next-line @typescript-eslint/ban-ts-comment
                                                    // @ts-ignore
                                                    subtext: `${failedData.id || ""}${failedData.id ? ": " : ""}${failedData?.message}`,
                                                    type: "error"
                                                });

                                                return;
                                            }
                                        }}
                                    />
                                </label>
                            )}

                            <p className={hasReadTerms ? "ml-2" : ""}>
                                {!hasReadTerms
                                    ? "Please scroll to the bottom to accept"
                                    : "I have read and accept the Terms & Conditions"}
                            </p>
                        </fieldset>

                        <div className="pt-4 flex gap-2 flex-row relative">
                            <button 
                                className="btn flex-1 bg-base-300 text-white border-[var(--color-base-300)]" 
                                onClick={() => {
                                    deleteModal.open(
                                        {
                                            id: window.session.userId, 
                                            displayName: "Account"
                                        },
                                        { 
                                            assetId: window.session.userId,
                                            type: "account",
                                            deleteAllData: true,
                                            onConfirm: () => {
                                                window.location.replace(mainBaseUrl);
                                            },
                                        }
                                    )
                                }}
                            >
                                Delete Account
                            </button>

                            <button
                                className={`btn ${acceptedTerms ? "" : "btn-disabled"} flex-1 bg-accent text-white border-accent`}
                                disabled={!acceptedTerms}
                                onClick={() => {
                                    modalRef.current?.close();
                                    birthDateModalRef.current?.showModal();
                                }}
                            >
                                Continue
                            </button>
                        </div>
                    </div>
                </dialog>
            </div>

            <dialog className="modal" ref={birthDateModalRef}>
                <div className="modal-box">
                    <h3 className="font-bold text-xl text-center">Enter Your Birth Date</h3>

                    <div className="py-4">
                        <div className="flex flex-col gap-1">
                            <DateInput
                                value={birthDate}
                                onChange={(value) => setBirthDate(value)}
                            />
                        </div>
                    </div>

                    <div className="flex gap-2">
                        <button
                            type="button"
                            className="btn flex-1 bg-base-300 text-white border-[var(--color-base-300)]"
                            disabled={isSavingBirthDate}
                            onClick={() => {
                                birthDateModalRef.current?.close();
                                modalRef.current?.showModal();
                            }}
                        >
                            Back
                        </button>

                        <button
                            type="button"
                            className={`btn ${hasFullBirthDate && !isSavingBirthDate ? "" : "btn-disabled"} flex-1 bg-accent text-white border-accent`}
                            disabled={isSavingBirthDate || !hasFullBirthDate}
                            onClick={handleBirthDate}
                        >
                            <span className={isSavingBirthDate ? "loading" : ""}>{isSavingBirthDate ? "" : "Continue"}</span>
                        </button>
                    </div>
                </div>
            </dialog>
        </>
    );
}
