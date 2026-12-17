export type EmailType = {
    userId: string;
    email: string;
    isVerified: boolean;
    isSuspended: boolean;
    isMfa: boolean;
    isSubscribedToNewsletters: boolean;
    isSubscribedToAccountNotifications: boolean;
    isSubscribedToPromotionalMaterial: boolean;
}
