import { useRef, useState, type ChangeEvent } from "react";
import { useTranslation } from "react-i18next";
import { AssetNameType } from "../../../../_common/types/asset.type.js";
import { useModals } from "../../hooks/ModalContext.hook.js";
import { useNavigate } from "react-router-dom";
import { NewBlockType } from "../../../studio/components/modals/NewBlockModal.js";
import { apiBaseUrl, studioBaseUrl } from "../../scripts/domains.js";
import { toast } from "../../scripts/toast.js";

type ImportAssetMethod = "CHARACTER_OLD" | "TEMPLATE_OLD";

interface AssetTypeOption {
    method: AssetNameType | ImportAssetMethod;
    icon: string;
    title: string;
    description: string;
    disabled?: boolean;
}

const TYPES: AssetTypeOption[] = [
    {
        method: "CHARACTER",
        icon: "",
        title: "New Character",
        description: "Write about your character in detail using templates"
    },
    {
        method: "CHARACTER_OLD",
        icon: "",
        title: "Import Character",
        description: "Import an existing character from OpenProfile Beta"
    },
    {
        method: "UNIVERSE",
        icon: `
            <svg width="24" height="24" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                <path d="M20.8544 8.37058C23.866 11.3822 24.2665 16.0132 22.0594 19.458C22.0821 19.5181 22.1004 19.5822 22.1252 19.6461C22.3595 20.2508 22.7073 21.0766 23.0596 22.0241C23.1786 22.3462 23.1016 22.7093 22.8608 22.954C22.619 23.1987 22.255 23.2804 21.931 23.165C20.9381 22.8099 20.1193 22.4721 19.4933 22.2321C19.4391 22.2114 19.3856 22.1933 19.3342 22.174C15.8916 24.3666 11.2725 23.964 8.26671 20.9582C5.2723 17.9638 4.86015 13.3674 7.02492 9.92893C6.99483 9.84754 6.96724 9.76091 6.93317 9.67201C6.69318 9.04601 6.35545 8.22749 6.00029 7.23431C5.88432 6.90997 5.96627 6.54654 6.21134 6.3045C6.45612 6.06356 6.81903 5.98646 7.14115 6.10569C8.08841 6.45791 8.91471 6.80585 9.51921 7.04009C9.61808 7.07839 9.71524 7.10619 9.80519 7.13949C13.2458 4.96038 17.8541 5.37032 20.8544 8.37058Z" fill="#eaeaea"/>
                <path d="M3.09602 0.626051C5.03139 -0.491276 7.43306 -0.0648266 8.87922 1.52156C8.91278 1.51823 8.94795 1.51762 8.98372 1.51375C9.32201 1.4771 9.78778 1.41224 10.3157 1.36238C10.4951 1.34584 10.6688 1.43467 10.7601 1.58992C10.8513 1.74568 10.843 1.94138 10.7406 2.08992C10.4259 2.54477 10.1435 2.9137 9.93684 3.19832C9.91896 3.22295 9.90279 3.24816 9.88606 3.27156C9.98075 3.57206 10.0415 3.8781 10.0736 4.18465C9.9221 4.24946 9.7715 4.31708 9.62239 4.38875C9.1467 4.19801 8.57246 3.9708 8.01301 3.76277L8.00911 3.76082C6.78256 3.30687 5.39633 3.59853 4.45735 4.52254L4.45442 4.52547C3.51426 5.45414 3.20446 6.84158 3.64583 8.07625C3.77731 8.44393 3.91117 8.79779 4.03743 9.12605C3.27435 8.88721 2.5706 8.45403 2.00813 7.84675C1.96294 7.85094 1.91506 7.85331 1.86555 7.85847C1.51576 7.89508 1.05469 7.95495 0.503248 8.00007C0.323143 8.0148 0.149296 7.92468 0.0598885 7.76765C-0.0289832 7.61087 -0.0179192 7.4157 0.0862557 7.26863C0.393287 6.83657 0.681417 6.46497 0.882154 6.1905C0.91497 6.14563 0.942929 6.10068 0.971998 6.05965C0.334808 4.01987 1.16793 1.73923 3.09602 0.626051Z" fill="#eaeaea"/>
            </svg>
        `,
        title: "Universe",
        description: "Write about your universe in detail and link characters to it",
        disabled: true
    },
    {
        method: "COLLECTION",
        icon: "󰉓",
        title: "Collection",
        description: "Curate characters you like or feel they would fit well together",
        disabled: true
    },
    {
        method: "TEMPLATE",
        icon: "󱔗",
        title: "Template",
        description: "Create a preset profile to reuse for multiple characters"
    },
    {
        method: "TEMPLATE_OLD",
        icon: "󱔗",
        title: "Import Template",
        description: "Import an existing template from OpenProfile Beta"
    },
    {
        method: "BLOCK",
        icon: "",
        title: "Block",
        description: "Create a preset of fields and values reusable in templates"
    },
    {
        method: "DATASET",
        icon: "󰆼",
        title: "Dataset",
        description: "Organize information for random roll or dropdown options"
    }
];

export interface DataProps {
    id: string;
    label: string;
    type: AssetNameType;
    url?: string;
    value?: string;
    options?: string[];
}

async function handleImportedAssetData(
    method: ImportAssetMethod,
    importedData,
    file: File,
    automodModal
) {
    // Ignore method for now; version control (also in importedData.data)
    // Ignore file for now; idk if it will ever be needed

    try {
        const updateRes = await fetch(`${apiBaseUrl}/v3/characters/update`, {
            credentials: "include",
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ data: importedData.overview, isImport: true, importedData }),
        });

        const updateResData = await updateRes.json();

        if (updateResData.ok) {
            window.location.assign(`${studioBaseUrl}/content?view=${updateResData.id}`);
        } else {
            toast.show(
                "Failed to create character",
                {
                    subtext: `${updateResData.id || ""}${updateResData.id ? ": " : ""}${updateResData.message}`,
                    type: "error",
                }
            );

            if (updateResData.status === 512) {
                automodModal.open(updateResData);
            }
        }
    } catch (error) {
        console.error("Failed to create character:", error);
    }
}

async function handleImportedTemplateData(
    method: ImportAssetMethod,
    importedData,
    file: File,
    automodModal
) {
    // Ignore method for now; version control (also in importedData.data)
    // Ignore file for now; idk if it will ever be needed

    try {
        const updateRes = await fetch(`${apiBaseUrl}/v3/templates/update`, {
            credentials: "include",
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ data: importedData.overview, isImport: true, importedData }),
        });

        const updateResData = await updateRes.json();

        if (updateResData.ok) {
            window.location.assign(`${studioBaseUrl}/templates`);
        } else {
            toast.show(
                "Failed to create template",
                {
                    subtext: `${updateResData.id || ""}${updateResData.id ? ": " : ""}${updateResData.message}`,
                    type: "error",
                }
            );

            if (updateResData.status === 512) {
                automodModal.open(updateResData);
            }
        }
    } catch (error) {
        console.error("Failed to create template:", error);
    }
}

export default function CreateAssetModal() {
    const { ready: isTranslationReady } = useTranslation();
    const navigate = useNavigate();
    const {
        newBlockModal,
        dataEditorModal,
        createCharacterModal,
        createTemplateModal,
        automodModal
    } = useModals();

    const [loading] = useState(false);
    const fileInputRef = useRef<HTMLInputElement | null>(null);
    const pendingImportMethodRef = useRef<ImportAssetMethod | null>(null);

    function closeModal() {
        const modal = document.getElementById("create-asset") as HTMLDialogElement | null;
        modal?.close();
    }

    function openImportPicker(method: ImportAssetMethod) {
        pendingImportMethodRef.current = method;
        if (!fileInputRef.current) return;
        fileInputRef.current.value = "";
        fileInputRef.current.click();
    }

    async function handleImportFileChange(event: ChangeEvent<HTMLInputElement>) {
        const file = event.target.files?.[0];
        const method = pendingImportMethodRef.current;
        pendingImportMethodRef.current = null;

        if (!file || !method) return;

        try {
            const rawContent = await file.text();
            const importedData: unknown = JSON.parse(rawContent);

            closeModal();

            if (method === "CHARACTER_OLD") {
                await handleImportedAssetData(method, importedData, file, automodModal);
            } else if (method === "TEMPLATE_OLD") {
                await handleImportedTemplateData(method, importedData, file, automodModal);
            }
        } catch (error) {
            console.error("Failed to parse import file:", error);
            toast.show(
                "Invalid import file",
                {
                    subtext: "Select a valid .op5 or .json file.",
                    type: "error",
                }
            );
        } finally {
            event.target.value = "";
        }
    }

    const handleAddBlock = async (
        incoming: NewBlockType
    ): Promise<boolean> => {
        let json;

        try {
            const response = await fetch(
                `${apiBaseUrl}/v3/blocks/insert`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    credentials: "include",
                    body: JSON.stringify({
                        // eslint-disable-next-line @typescript-eslint/ban-ts-comment
                        // @ts-ignore
                        type: incoming?.type,
                        icon: incoming?.icon,
                        label: incoming?.label,
                        description: incoming?.description,
                        // eslint-disable-next-line @typescript-eslint/ban-ts-comment
                        // @ts-ignore
                        tags: incoming?.tags
                    }),
                }
            );

            json = await response.json();

            if (!response.ok) {
                toast.show(
                    "Failed to create block",
                    {
                        subtext: `${json.id || ""}${json.id ? ": " : ""}${json.message}`,
                        type: "error",
                    }
                );

                return false;
            }
        } catch (error) {
            console.error("Failed to create block:", error);

            toast.show(
                "Failed to create block",
                {
                    subtext: String(error),
                    type: "error",
                }
            );

            return false;
        }

        navigate(`${studioBaseUrl}/block/${json.id}`);

        return true;
    };

    async function handleSelectType(option: AssetTypeOption) {
        if (option.disabled) return;

        if (option.method === "CHARACTER_OLD" || option.method === "TEMPLATE_OLD") {
            openImportPicker(option.method);
            return;
        }

        closeModal();

        switch (option.method) {
            case "BLOCK":
                newBlockModal.open({
                    onAddBlock: handleAddBlock,
                    skipSelect: true,
                    isAsset: true
                });
                break;
            case "CHARACTER":
                await createCharacterModal.open();
                break;
            case "TEMPLATE":
                await createTemplateModal.open();
                break;
            case "DATASET":
                await dataEditorModal.open();
                break;
            case "UNIVERSE":
            case "COLLECTION":
                break;
        }
    }

    if (!isTranslationReady) return null;

    return (
        <dialog id="create-asset" className="modal">
            <input
                ref={fileInputRef}
                type="file"
                accept=".op5,.json,application/json"
                className="hidden"
                onChange={handleImportFileChange}
            />

            <div className={`modal-box flex flex-col max-h-[90dvh] overflow-hidden relative ${TYPES.length > 5 ? "max-w-245" : ""}`}>
                <form method="dialog" className="shrink-0">
                    <button
                        type="submit"
                        className="absolute right-0 top-0 m-5 text-2xl font-nerdfont cursor-pointer z-10"
                    >
                        
                    </button>
                </form>

                <div className="shrink-0 mb-4">
                    <h3 className="font-nerdfont text-5xl md:text-6xl text-center mb-2 md:mb-4">
                        
                    </h3>

                    <h3 className="text-center text-2xl font-bold">
                        New Asset
                    </h3>

                    <p className="text-center text-sm text-sub pt-2 pb-1 md:py-4">
                        What type of asset do you want to create?
                    </p>
                </div>

                <div className="flex-1 min-h-0 overflow-y-auto pr-1">
                    {loading && (
                        <div className="flex justify-center py-10">
                            <span className="loading loading-spinner" />
                        </div>
                    )}

                    {!loading && (
                        <div
                            className={`grid gap-2 ${
                                TYPES.length > 5 ? "grid-cols-1 md:grid-cols-2" : "grid-cols-1"
                            }`}
                        >
                            {TYPES.map((m) => (
                                <button
                                    key={m.method}
                                    type="button"
                                    className={`btn bg-base-100 border border-base-300 gap-4 min-h-16 h-auto py-2 justify-start ${m.disabled ? "opacity-50 cursor-default" : ""}`}
                                    onClick={() => handleSelectType(m)}
                                >
                                    <div className="text-xl w-6 font-nerdfont shrink-0">
                                        {m.icon.trim().startsWith("<svg") ? (
                                            <span dangerouslySetInnerHTML={{ __html: m.icon }} />
                                        ) : (
                                            m.icon
                                        )}
                                    </div>

                                    <div className="flex flex-col text-left flex-1 min-w-0">
                                        <div>{m.title}</div>

                                        <div className="text-xs font-normal text-sub">
                                            {m.description}
                                        </div>
                                    </div>
                                </button>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </dialog>
    );
}
