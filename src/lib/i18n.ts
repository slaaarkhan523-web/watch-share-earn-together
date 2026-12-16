export type Language = "en" | "ur";

const translations = {
  en: {
    appName: "Sidoo",
    tagline: "Short videos from creators you love",
    home: "Home",
    search: "Search",
    upload: "Upload",
    profile: "Profile",
    forYou: "For You",
    following: "Following",
    login: "Sign In",
    logout: "Sign Out",
    coins: "Coins",
    dailyCheckin: "Daily Check-in",
    watchRewardedAd: "Watch Ad - Get 50 Coins",
    notifications: "Notifications",
    settings: "Settings",
  },
  ur: {
    appName: "سیڈو (Sidoo)",
    tagline: "آپ کے پسندیدہ کریئیٹرز کی مختصر ویڈیوز",
    home: "ہوم",
    search: "تلاش",
    upload: "اپلوڈ",
    profile: "پروفائل",
    forYou: "آپ کے لیے",
    following: "فالوونگ",
    login: "لاگ ان",
    logout: "لاگ آؤٹ",
    coins: "سکے",
    dailyCheckin: "روزانہ چیک ان",
    watchRewardedAd: "ایڈ دیکھیں = 50 سکے",
    notifications: "اطلاعات",
    settings: "سیٹنگز",
  },
} as const;

export type TranslationKey = keyof typeof translations.en;

export function t(lang: Language, key: TranslationKey): string {
  return translations[lang][key] ?? translations.en[key];
}
