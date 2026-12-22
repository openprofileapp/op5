export type SessionActionType =
    | "DISPLAY_503"
    | "DISPLAY_503_BYPASS"
    | "REFRESH_PAGE"
    | "DISPLAY_ONBOARDING"
    | "DISPLAY_MAINTENANCE"
;

export type ValidSessionType = {
    sessionId: string;
    userId?: string;
    permissions: {
        value: string;
        array: string[];
    };
    locale: string;
    timezone: string;
    inviteCode: string;
    delegatedAccounts?: string[];
    mfaToken?: string;
    accessToken?: string;
    isAdult: boolean;
    action?: SessionActionType;
};
