import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, Outlet } from "react-router-dom";

import BannerContainer from "../_common/components/BannerContainer.js";
import LoginModal from "../_common/components/modals/LoginModal.js";
import MfaModal from "../_common/components/modals/MfaModal.js";
import NavbarUser from "../_common/components/NavbarUser.js";
import CreateAssetModal from "../_common/components/modals/CreateAssetModal.js";
import { useModals } from "../_common/hooks/ModalContext.hook.js";
import { studioBaseUrl } from "../_common/scripts/domains.js";

export default function Layout() {
    const { t, ready: isTranslationReady } = useTranslation();
    const { bugReportModal } = useModals();

    const contentDetailsRef = useRef(null);
    const [isDrawerOpen, setIsDrawerOpen] = useState(!window.matchMedia("(max-width: 768px)").matches);

    useEffect(() => {
        const drawer = document.getElementById("my-drawer");

        if (!drawer) return;

        const handleDrawerChange = () => {
            if (!drawer.checked && contentDetailsRef.current) {
                contentDetailsRef.current.open = false;
            }
        };

        drawer.addEventListener("change", handleDrawerChange);

        return () => {
            drawer.removeEventListener("change", handleDrawerChange);
        };
    }, []);

    if (!isTranslationReady) return null;
    
    return (
        <>
            <header className="sticky top-0 z-9999 w-full">
                <BannerContainer />
            </header>

            <LoginModal />
            <MfaModal />
            <CreateAssetModal />

            <div className="drawer lg:drawer-open">
                <input 
                    id="my-drawer" 
                    type="checkbox" 
                    checked={isDrawerOpen}
                    onChange={(e) => setIsDrawerOpen(e.target.checked)}
                    className="drawer-toggle" 
                />
                <div className="drawer-content border-l border-base-300">
                    <nav className="navbar w-full bg-base-100 border-b border-base-300 justify-between">
                        <div className="flex items-center">
                            <label 
                                htmlFor="my-drawer" 
                                aria-label="open sidebar" 
                                className="btn btn-square btn-ghost hover:bg-base-100 hover:border-base-100"
                            >
                                <span className="flex h-8 w-4 leading-none items-center justify-center">
                                    <span className="font-nerdfont text-xl is-drawer-close:hidden">
                                        
                                    </span>
                                </span>
                            </label>
                            <div className="px-2"><span className="font-light">studio</span>.<span className="font-black">OpenProfile</span> <span className="text-xs text-sub">(alpha)</span></div>
                        </div>

                        <div className="flex">
                            {window.session.permissions.array.includes("CREATE_ASSETS") && (
                                <button
                                    className="cursor-pointer tooltip tooltip-bottom tooltip-accent mr-5"
                                    data-tip="Create"
                                    data-guide="create"
                                    onClick={() => {
                                        const dialog = document.getElementById("create-asset") as HTMLDialogElement | null;
                                        dialog?.showModal();
                                    }}
                                >
                                    <span className="font-nerdfont text-xl"></span>
                                </button>
                            )}

                            {window.session.permissions.array.includes("CREATE_REPORTS") && (
                                <button
                                    className="mr-5 cursor-pointer tooltip tooltip-bottom tooltip-accent"
                                    data-tip="Report Bug"
                                    data-guide="report"
                                    onClick={() => {
                                        bugReportModal.open();
                                    }}
                                >
                                    <span className="font-nerdfont text-xl"></span>
                                </button>
                            )}

                            <div className="mr-4">
                                <NavbarUser />
                            </div>
                        </div>
                    </nav>
                    <div>
                        <Outlet />
                    </div>
                </div>
                
                <div className="drawer-side is-drawer-close:overflow-visible">
                    <label htmlFor="my-drawer" aria-label="close sidebar" className="drawer-overlay"></label>
                    <div className="flex min-h-full flex-col items-start bg-base-100 is-drawer-close:w-14 is-drawer-open:w-64">
                        <div className="menu w-full grow justify-between">
                            <ul>
                                <li>
                                    <Link 
                                        className="flex items-center gap-4 tooltip tooltip-accent tooltip-right"
                                        data-tip="Dashboard"
                                        to={`${studioBaseUrl}/dashboard`}
                                    >
                                        <span className="font-nerdfont text-xl flex h-8 w-4 leading-none items-center justify-center">
                                            󰕮
                                        </span>
                                        <span className="is-drawer-close:hidden text-sm">
                                            Dashboard
                                        </span>
                                    </Link>
                                </li>

                                <li>
                                    <Link 
                                        className="flex items-center gap-4 tooltip tooltip-accent tooltip-right"
                                        data-tip="Analytics"
                                        to={`${studioBaseUrl}/analytics`}
                                    >
                                        <span className="font-nerdfont text-xl flex h-8 w-4 leading-none items-center justify-center">
                                            󱕍
                                        </span>
                                        <span className="is-drawer-close:hidden text-sm">
                                            Analytics
                                        </span>
                                    </Link>
                                </li>

                                <li>
                                    <Link 
                                        className="flex items-center gap-4 tooltip tooltip-accent tooltip-right"
                                        data-tip="Content"
                                        to={`${studioBaseUrl}/content`}
                                    >
                                        <span className="font-nerdfont text-xl flex h-8 w-4 leading-none items-center justify-center">
                                            󰪷
                                        </span>
                                        <span className="is-drawer-close:hidden text-sm">
                                            Content
                                        </span>
                                    </Link>
                                </li>

                                <hr />

                                <li>
                                    <button 
                                        className="flex items-center gap-4 tooltip tooltip-accent tooltip-right"
                                        data-tip="Projects"
                                        disabled={true}
                                        onClick={async () => {
                                            // ACTION HERE
                                        }}
                                    >
                                        <span className="font-nerdfont text-xl flex h-8 w-4 leading-none items-center justify-center">
                                            
                                        </span>
                                        <span className="is-drawer-close:hidden text-sm">
                                            Projects
                                        </span>
                                    </button>
                                </li>

                                <li>
                                    <button 
                                        className="flex items-center gap-4 tooltip tooltip-accent tooltip-right"
                                        data-tip="Collections"
                                        disabled={true}
                                        onClick={async () => {
                                            // ACTION HERE
                                        }}
                                    >
                                        <span className="font-nerdfont text-xl flex h-8 w-4 leading-none items-center justify-center">
                                            󰉓
                                        </span>
                                        <span className="is-drawer-close:hidden text-sm">
                                            Collections
                                        </span>
                                    </button>
                                </li>

                                <li>
                                    <Link 
                                        className="flex items-center gap-4 tooltip tooltip-accent tooltip-right"
                                        data-tip="Templates"
                                        to={`${studioBaseUrl}/templates`}
                                    >
                                        <span className="font-nerdfont text-xl flex h-8 w-4 leading-none items-center justify-center">
                                            󱔗
                                        </span>
                                        <span className="is-drawer-close:hidden text-sm">
                                            Templates
                                        </span>
                                    </Link>
                                </li>

                                <li>
                                    <Link 
                                        className="flex items-center gap-4 tooltip tooltip-accent tooltip-right"
                                        data-tip="Blocks"
                                        to={`${studioBaseUrl}/blocks`}
                                    >
                                        <span className="font-nerdfont text-xl flex h-8 w-4 leading-none items-center justify-center">
                                            
                                        </span>
                                        <span className="is-drawer-close:hidden text-sm">
                                            Blocks
                                        </span>
                                    </Link>
                                </li>

                                <li>
                                    <Link 
                                        className="flex items-center gap-4 tooltip tooltip-accent tooltip-right"
                                        data-tip="Datasets"
                                        to={`${studioBaseUrl}/datasets`}
                                    >
                                        <span className="font-nerdfont text-2xl flex h-8 w-4 leading-none items-center justify-center">
                                            󰆼
                                        </span>
                                        <span className="is-drawer-close:hidden text-sm">
                                            Datasets
                                        </span>
                                    </Link>
                                </li>

                                <hr className="hidden"/>

                                <li className="hidden">
                                    <details
                                        ref={contentDetailsRef}
                                        className="no-arrow tooltip tooltip-accent tooltip-right"
                                        data-tip="Content"
                                        onClick={(e) => {
                                            const drawer = document.getElementById("my-drawer");

                                            // eslint-disable-next-line @typescript-eslint/ban-ts-comment
                                            // @ts-ignore
                                            if (drawer && !drawer.checked) {
                                                e.preventDefault();
                                            }
                                        }}
                                    >
                                        <summary className="flex gap-4">
                                            <span className="font-nerdfont text-xl flex h-8 w-4 leading-none items-center justify-center">
                                                
                                            </span>
                                            <span className="is-drawer-close:hidden text-sm">
                                                Marketplace
                                            </span>
                                            <span className="ml-auto font-nerdfont details-arrow is-drawer-close:hidden">
                                                
                                            </span>
                                        </summary>
                                        
                                        <div className="details-content">
                                            <div>
                                                <ul>
                                                    <li>
                                                        <button 
                                                            className="flex items-center gap-4 tooltip tooltip-accent tooltip-right"
                                                            data-tip="Content"
                                                            onClick={async () => {
                                                                // ACTION HERE
                                                            }}
                                                        >
                                                            <span className="flex h-8 items-center justify-center is-drawer-close:hidden text-sm">
                                                                Add-ons
                                                            </span>
                                                        </button>
                                                    </li>

                                                    <li>
                                                        <button 
                                                            className="flex items-center gap-4 tooltip tooltip-accent tooltip-right"
                                                            data-tip="Content"
                                                            onClick={async () => {
                                                                // ACTION HERE
                                                            }}
                                                        >
                                                            <span className="flex h-8 items-center justify-center is-drawer-close:hidden text-sm">
                                                                Themes
                                                            </span>
                                                        </button>
                                                    </li>

                                                    <li>
                                                        <button 
                                                            className="flex items-center gap-4 tooltip tooltip-accent tooltip-right"
                                                            data-tip="Content"
                                                            onClick={async () => {
                                                                // ACTION HERE
                                                            }}
                                                        >
                                                            <span className="flex h-8 items-center justify-center is-drawer-close:hidden text-sm">
                                                                Templates
                                                            </span>
                                                        </button>
                                                    </li>
                                                </ul>
                                            </div>
                                        </div>
                                    </details>
                                </li>
                            </ul>

                            <ul>
                                <li>
                                    <Link 
                                        className="flex items-center gap-4 tooltip tooltip-accent tooltip-right"
                                        data-tip="Trash"
                                        to={`${studioBaseUrl}/trash`}
                                    >
                                        <span className="font-nerdfont text-2xl flex h-8 w-4 leading-none items-center justify-center">
                                            󰆴
                                        </span>
                                        <span className="is-drawer-close:hidden text-sm">
                                            Trash
                                        </span>
                                    </Link>
                                </li>
                                
                                <hr />

                                <li>
                                    <button 
                                        className="flex items-center gap-4 tooltip tooltip-accent tooltip-right"
                                        data-tip="Feedback"
                                        disabled={true}
                                        onClick={async () => {
                                            // ACTION HERE
                                        }}
                                    >
                                        <span className="font-nerdfont text-xl flex h-8 w-4 leading-none items-center justify-center">
                                            
                                        </span>
                                        <span className="is-drawer-close:hidden text-sm">
                                            Feedback
                                        </span>
                                    </button>
                                </li>

                                <li>
                                    <button 
                                        className="flex items-center gap-4 tooltip tooltip-accent tooltip-right"
                                        data-tip="Resources"
                                        disabled={true}
                                        onClick={async () => {
                                            // ACTION HERE
                                        }}
                                    >
                                        <span className="font-nerdfont text-xl flex h-8 w-4 leading-none items-center justify-center">
                                            
                                        </span>
                                        <span className="is-drawer-close:hidden text-sm">
                                            Resources
                                        </span>
                                    </button>
                                </li>

                                <li>
                                    <button 
                                        className="flex items-center gap-4 tooltip tooltip-accent tooltip-right"
                                        data-tip="Settings"
                                        disabled={true}
                                        onClick={async () => {
                                            // ACTION HERE
                                        }}
                                    >
                                        <span className="font-nerdfont text-xl flex h-8 w-4 leading-none items-center justify-center">
                                            
                                        </span>
                                        <span className="is-drawer-close:hidden text-sm">
                                            Settings
                                        </span>
                                    </button>
                                </li>
                            </ul>
                        </div>
                    </div>
                </div>
            </div>
        </>
    );
}