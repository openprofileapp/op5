export type UserAccountType = {
    id: string;
    hasEmail: boolean;
    hasPhoneNumber: boolean;
    password: string;
    birthDate: string;
    isMfaEnabled: boolean;
    totpSecret: string;
    permissions: string;
    locale: string;
    timezone: string;
    initialIp: string;
    availableEarningsUSD: number;
    lifetimeEarningsUSD: number;
    hasReadTerms: boolean;
    lastReadTermsVersion: string;
    allowPersonalizedFeed: boolean;
    allowPersonalizedAds: boolean;
    allowAdditionalData: boolean;
    arePushNotificationsEnabled: boolean;
    hasCompletedOnboarding: boolean;
    lastActive: string;
    isSuspended: boolean;
    isDeleted: boolean;
    createdDate: string;
}
