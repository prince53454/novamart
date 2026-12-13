/**
 * Small translation table. The English text is the key, so a missing
 * translation falls back to English and never shows a blank label.
 */
export const LANGS = [
  ['en', 'English'],
  ['hi', 'हिंदी'],
];

export const HI = {
  'Shop all': 'सभी उत्पाद',
  'New arrivals': 'नए उत्पाद',
  'Best sellers': 'सबसे लोकप्रिय',
  Deals: 'ऑफ़र',
  Brands: 'ब्रांड',
  Search: 'खोजें',
  'Search products, or ask Nova anything…': 'उत्पाद खोजें, या Nova से कुछ भी पूछें…',
  'Search or ask Nova': 'खोजें या Nova से पूछें',
  'Sign in': 'साइन इन',
  'Sign out': 'साइन आउट',
  'Track order': 'ऑर्डर ट्रैक करें',
  Help: 'सहायता',
  'My account': 'मेरा खाता',
  'My orders': 'मेरे ऑर्डर',
  Addresses: 'पते',
  Wishlist: 'विशलिस्ट',
  Notifications: 'सूचनाएँ',
  Profile: 'प्रोफ़ाइल',
  Cart: 'कार्ट',
  'Loyalty & referrals': 'रिवॉर्ड और रेफ़रल',
  'Secure checkout': 'सुरक्षित भुगतान',
  '7-day returns': '7 दिन में वापसी',
  'Open menu': 'मेन्यू खोलें',
  'Close menu': 'मेन्यू बंद करें',
  'Add to bag': 'कार्ट में डालें',
  'Buy now': 'अभी खरीदें',
  'Quick view': 'झलक देखें',
  Compare: 'तुलना करें',
  'Compare products': 'उत्पादों की तुलना',
  'Your cart': 'आपका कार्ट',
  'Your orders': 'आपके ऑर्डर',
  'Saved addresses': 'सहेजे गए पते',
  'Track your order': 'अपना ऑर्डर ट्रैक करें',
  SHOP: 'खरीदें',
  HELP: 'सहायता',
  COMPANY: 'कंपनी',
  'GET IN TOUCH': 'संपर्क करें',
  COUNTRY: 'देश',
  'Free delivery over': 'इससे ऊपर मुफ़्त डिलीवरी',
};

export function translate(lang, key) {
  if (lang === 'hi' && HI[key]) return HI[key];
  return key;
}
