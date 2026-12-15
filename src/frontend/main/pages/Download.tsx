import { useTranslation } from "react-i18next";

import Metadata from "../../_common/components/Metadata.js";
import { Link } from "react-router-dom";
import { mainBaseUrl } from "../../_common/scripts/domains.js";

export default function Download() {
    const { ready: isTranslationReady } = useTranslation();

    if (!isTranslationReady) return null;

    return (
        <>
            <Metadata
                title="Download"
            />

            <div className="flex flex-col gap-12 min-h-[calc(100vh-64px)] items-center justify-center py-16">
                <span className="text-4xl font-bold pointer-events-none">
                    Download Offline Client
                </span>
                
                <div className="grid grid-cols-1 md:grid-cols-3 gap-5 w-full max-w-5xl mx-auto px-4">
                    <div className="card w-full bg-base-100 border border-alt text-white relative z-1">
                        <div className="card-body rounded-lg flex flex-col">
                            <div className="flex flex-col justify-between items-center my-4 gap-4">
                                <div className="text-8xl font-nerdfont text-center w-full">
                                    
                                </div>

                                <h2 className="text-3xl text-center w-full font-bold">
                                    Windows
                                </h2>
                            </div>

                            <div>
                                <button
                                    className="btn bg-accent btn-disabled text-white btn-block"
                                    disabled={true}
                                    // onClick={} Download the file here
                                >
                                    Coming Soon
                                </button>
                            </div>
                        </div>
                    </div>

                    <div className="card w-full bg-base-100 border border-alt text-white relative z-1">
                        <div className="card-body rounded-lg flex flex-col">
                            <div className="flex flex-col justify-between items-center my-4 gap-4">
                                <div className="text-8xl font-nerdfont text-center w-full">
                                    
                                </div>

                                <h2 className="text-3xl text-center w-full font-bold">
                                    MacOS
                                </h2>
                            </div>

                            <div>
                                <button
                                    className="btn bg-accent btn-disabled text-white btn-block"
                                    disabled={true}
                                    // onClick={} Download the file here
                                >
                                    Coming Soon
                                </button>
                            </div>
                        </div>
                    </div>

                    <div className="card w-full bg-base-100 border border-alt text-white relative z-1">
                        <div className="card-body rounded-lg flex flex-col">
                            <div className="flex flex-col justify-between items-center my-4 gap-4">
                                <div className="text-8xl font-nerdfont text-center w-full">
                                    
                                </div>

                                <h2 className="text-3xl text-center w-full font-bold">
                                    Linux
                                </h2>
                            </div>

                            <div>
                                <button
                                    className="btn bg-accent btn-disabled text-white btn-block"
                                    disabled={true}
                                    // onClick={} Download the file here
                                >
                                    Coming Soon
                                </button>
                            </div>
                        </div>
                    </div>

                    <div className="card w-full md:col-span-3 bg-base-100 border border-alt text-white relative z-1">
                        <div className="card-body rounded-lg">
                            <h2 className="text-3xl font-bold text-center">
                                Self-host
                            </h2>

                            <p className="text-center underline">
                                <Link to={`${mainBaseUrl}/license`}>
                                    License Applies
                                </Link>
                            </p>

                            <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-3">
                                <a 
                                    href={window.config.metadata.urls.source}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="btn bg-[#6e5494] text-white border-[#6e5494] w-full"
                                >
                                    <svg className="w-6 h-6 fill-current flex items-center justify-center min-h-8" viewBox="0 0 1024 1024" fill="none" xmlns="http://www.w3.org/2000/svg">
                                        <path d="M1024 512.633C1024 494.912 1017.46 479.301 1004.38 465.8L787.421 249.455L761.984 287.611L762 287.622L553.35 600.609C554.095 601.869 554.784 603.167 555.414 604.498L745.595 604.48C753.288 588.235 769.832 577 789 577C815.51 577 837 598.49 837 625C837 651.51 815.51 673 789 673C770.007 673 753.59 661.969 745.808 645.964L555.193 645.963C547.41 661.968 530.993 673 512 673C493.006 673 476.59 661.968 468.807 645.963L370.412 645.962L391.16 604.478L468.59 604.491C469.219 603.161 469.908 601.865 470.652 600.606L426.339 534.155L447.701 491.419L505.09 577.494C507.346 577.168 509.654 577 512 577C514.345 577 516.65 577.168 518.905 577.493L697.491 309.572L727.475 264.59L757.471 219.589L557.567 20.2522Q537.948 0 511.367 0C493.646 0 478.035 6.75071 464.534 20.2522L19.6194 464.534C6.53979 478.035 0 493.646 0 511.367C0 529.088 6.75073 544.277 20.2522 556.935L244.669 781.669L353.148 564.699L473.593 323.795C467.569 315.774 464 305.804 464 295C464 268.494 485.484 247.006 511.988 247L512 247C538.51 247 560 268.49 560 295C560 305.823 556.418 315.809 550.375 323.838L604.024 431.224L577.528 470.983L513.598 342.974C513.068 342.991 512.535 343 512 343C511.457 343 510.915 342.991 510.376 342.973L353.148 657.437L353.148 657.449L275.568 812.612L466.433 1003.75Q486.052 1024 512.633 1024C530.354 1024 545.965 1017.25 559.466 1003.75L1004.38 559.466C1017.46 545.965 1024 530.354 1024 512.633ZM303 264C276.49 264 255 285.49 255 312C255 338.51 276.49 360 303 360C305.347 360 307.655 359.832 309.912 359.506L386.648 474.643L408.033 431.914L344.36 336.374C348.579 329.23 351 320.898 351 312C351 285.49 329.51 264 303 264ZM636.03 495.089L609.542 534.874L639.163 594.115L685.548 594.132L636.03 495.089ZM187 625C187 598.49 208.49 577 235 577C254.166 577 270.707 588.232 278.402 604.473L321.704 604.482L300.958 645.964L278.195 645.959C270.413 661.967 253.995 673 235 673C208.49 673 187 651.51 187 625ZM716.647 656.322L670.262 656.298L685.272 686.321C678.838 694.489 675 704.796 675 716C675 742.51 696.49 764 723 764C749.51 764 771 742.51 771 716C771 689.49 749.51 668 723 668C722.829 668 722.657 668.001 722.486 668.003L716.647 656.322Z" fill="#FFFFFF" fill-rule="evenodd" />
                                    </svg>
                                    
                                    Clone Repository
                                </a>

                                <a
                                    href="https://bisecthosting.com/avatarkage?utm_source=openprofile&utm_medium=referral&utm_campaign=self-host"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="btn bg-[#3948b8] text-white border-[#3948b8] py-3 flex flex-col gap-2"
                                >
                                    <div className="flex flex-row items-center gap-2">
                                        <svg
                                            className="w-6 h-6 fill-white"
                                            viewBox="0 0 24 24"
                                            xmlns="http://www.w3.org/2000/svg"
                                        >
                                            <path d="M22.083 5.023 13.02.302a2.717 2.717 0 0 0-2.488 0L1.917 4.789A2.06 2.06 0 0 0 .805 6.623l.006 10.76c0 .773.426 1.476 1.112 1.834l8.59 4.479c.38.198.813.304 1.245.304v-.002c.432 0 .862-.108 1.244-.306l9.083-4.735a2.053 2.053 0 0 0 1.11-1.835V6.857a2.06 2.06 0 0 0-1.112-1.834zm.222 12.103c.003.441-.24.847-.632 1.05l-9.085 4.736a1.81 1.81 0 0 1-1.664 0l-8.59-4.48a1.184 1.184 0 0 1-.637-1.048L1.691 6.625c0-.44.246-.844.636-1.048l8.615-4.491a1.828 1.828 0 0 1 1.666 0l9.063 4.725c.39.205.634.608.634 1.048v10.267zM4.666 9.2v1.088L9.86 9.44V7.954L4.666 9.2zm4.111-.54.604-.132v.552l-.604.106V8.66zm-3.455.76 2.55-.562v.494l-2.55.46V9.42zm4.541 6.74v-1.486l-5.195-.85v1.088l5.195 1.248zm-1.986-.904-2.553-.562v-.395l2.553.46v.497zm1.506.33-.602-.132v-.526l.602.106v.552zm11.583-8.827-2.33-1.214-1.853.694V4.58L13.69 2.966a4.133 4.133 0 0 0-3.827 0l-6.83 3.561a.298.298 0 0 0-.16.26l.007 10.401c0 .11.06.21.16.26l6.805 3.547c1.2.626 2.627.626 3.827 0l3.1-1.614v-1.66l1.852.694 2.348-1.225a.298.298 0 0 0 .16-.262l-.006-9.908a.288.288 0 0 0-.16-.26zM4.398 10.871V8.75l5.541-1.494a.23.23 0 0 1 .29.22V9.83c0 .204-.152.38-.356.402l-5.475.64v-.001zm5.477 3.01a.404.404 0 0 1 .359.4v2.355a.23.23 0 0 1-.29.22l-5.542-1.494v-2.12l5.473.64zm3.137 6.962s.428-.612.48-1.74V14.62s.042-1.68-1.334-2.601c1.376-.92 1.336-2.6 1.336-2.6V5.096c0-1.272-.488-1.975-.488-1.975l3.307 1.725v5.061c0 .076.06.14.136.146l2.14.154a.15.15 0 0 0 .16-.148V6.12l1.967 1.02v9.684L18.75 17.85v-4.247a.15.15 0 0 0-.16-.148l-2.14.156a.148.148 0 0 0-.137.148v5.366l-3.3 1.72v-.002z" />
                                        </svg>

                                        Host with BisectHosting
                                    </div>
                                </a>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </>
    );
}
