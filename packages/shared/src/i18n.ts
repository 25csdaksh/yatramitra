import type { Language } from './constants.js';

export interface TranslationStrings {
  nav: {
    flights: string;
    hotels: string;
    trains: string;
    buses: string;
    cabs: string;
    holidays: string;
    tripPlanner: string;
    myTrips: string;
    login: string;
    signup: string;
    admin: string;
  };
  hero: {
    badge: string;
    heading: string;
    subtitle: string;
    searchButton: string;
    demoNote: string;
  };
  sections: {
    popularDestinations: string;
    popularSubtitle: string;
    exploreByVibes: string;
    trendingPackages: string;
    bestDeals: string;
    whyChoose: string;
    plannerTitle: string;
    plannerSubtitle: string;
    plannerCta: string;
    testimonials: string;
    newsletterTitle: string;
  };
}

export const TRANSLATIONS: Record<Language, TranslationStrings> = {
  en: {
    nav: {
      flights: 'Flights',
      hotels: 'Hotels',
      trains: 'Trains',
      buses: 'Buses',
      cabs: 'Cabs',
      holidays: 'Holidays',
      tripPlanner: 'Trip Planner',
      myTrips: 'My Trips',
      login: 'Log in',
      signup: 'Sign up',
      admin: 'Admin',
    },
    hero: {
      badge: 'India’s Smart Travel Companion',
      heading: 'Explore More. Spend Smarter.',
      subtitle: 'Plan realistic trips across India, compare stays, flights, trains, buses, cabs, and curated holidays — all in INR with transparent budgets.',
      searchButton: 'Search',
      demoNote: 'Demo inventory mode active — live carrier APIs & Razorpay live mode are disabled until configured.',
    },
    sections: {
      popularDestinations: 'Popular Destinations',
      popularSubtitle: 'Handpicked Indian escapes photographed on location with realistic daily budget estimates.',
      exploreByVibes: 'Explore by Vibes',
      trendingPackages: 'Trending Holiday Packages',
      bestDeals: 'Best Travel Deals',
      whyChoose: 'Why Choose Yatra Mitra',
      plannerTitle: 'Plan a complete India trip around your real budget',
      plannerSubtitle: 'Our AI Smart Trip Planner allocates transport, stays, food, local travel, activities, and an emergency buffer — with realistic feasibility checks.',
      plannerCta: 'Launch AI Trip Planner',
      testimonials: 'Stories from fellow travellers',
      newsletterTitle: 'Seasonal routes & transparent fare alerts',
    },
  },
  gu: {
    nav: {
      flights: 'ફ્લાઇટ્સ',
      hotels: 'હોટેલ્સ',
      trains: 'ટ્રેનો',
      buses: 'બસો',
      cabs: 'કેબ',
      holidays: 'હોલિડેઝ',
      tripPlanner: 'ટ્રિપ પ્લાનર',
      myTrips: 'મારી ટ્રિપ્સ',
      login: 'લોગ ઇન',
      signup: 'સાઇન અપ',
      admin: 'એડમિન',
    },
    hero: {
      badge: 'ભારતનો સ્માર્ટ પ્રવાસ સાથી',
      heading: 'વધુ ફરો. સમજદારીથી ખર્ચ કરો.',
      subtitle: 'ભારતભરમાં વાસ્તવિક બજેટ સાથે પ્રવાસનું આયોજન કરો — ફ્લાઇટ, હોટેલ, ટ્રેન, બસ, કેબ અને હોલિડે પેકેજ એક જ જગ્યાએ.',
      searchButton: 'શોધો',
      demoNote: 'ડેમો ઇન્વેન્ટરી મોડ ચાલુ છે — લાઇવ API અને ચુકવણી હજી જોડાયેલા નથી.',
    },
    sections: {
      popularDestinations: 'લોકપ્રિય સ્થળો',
      popularSubtitle: 'વાસ્તવિક દૈનિક બજેટ અંદાજ સાથે પસંદ કરેલા ભારતીય પ્રવાસ સ્થળો.',
      exploreByVibes: 'મૂડ મુજબ શોધો',
      trendingPackages: 'ટ્રેન્ડિંગ હોલિડે પેકેજો',
      bestDeals: 'શ્રેષ્ઠ ટ્રાવેલ ડીલ્સ',
      whyChoose: 'યાત્રા મિત્ર શા માટે પસંદ કરવું',
      plannerTitle: 'તમારા વાસ્તવિક બજેટમાં સંપૂર્ણ પ્રવાસ પ્લાન બનાવો',
      plannerSubtitle: 'અમારું AI ટ્રિપ પ્લાનર મુસાફરી, રહેવા, ખોરાક, પ્રવૃત્તિઓ અને ઇમરજન્સી બફરની ગણતરી કરે છે.',
      plannerCta: 'AI ટ્રિપ પ્લાનર શરૂ કરો',
      testimonials: 'પ્રવાસીઓના અનુભવો',
      newsletterTitle: 'મોસમી પ્રવાસ અને ડીલ્સ મેળવો',
    },
  },
  hi: {
    nav: {
      flights: 'फ़्लाइट्स',
      hotels: 'होटल',
      trains: 'ट्रेन',
      buses: 'बस',
      cabs: 'कैब',
      holidays: 'हॉलिडे',
      tripPlanner: 'ट्रिप प्लानर',
      myTrips: 'मेरी यात्राएं',
      login: 'लॉग इन',
      signup: 'साइन अप',
      admin: 'एडमिन',
    },
    hero: {
      badge: 'भारत का स्मार्ट ट्रैवल साथी',
      heading: 'ज्यादा घूमें। समझदारी से खर्च करें।',
      subtitle: 'अपने वास्तविक बजट में भारत की यात्रा की योजना बनाएं — फ़्लाइट, होटल, ट्रेन, बस, कैब और हॉलिडे पैकेज एक साथ।',
      searchButton: 'खोजें',
      demoNote: 'डेमो इन्वेंट्री मोड सक्रिय है — लाइव API और लाइव भुगतान अभी बंद हैं।',
    },
    sections: {
      popularDestinations: 'लोकप्रिय स्थान',
      popularSubtitle: 'वास्तविक दैनिक बजट अनुमान के साथ चुने गए भारतीय यात्रा गंतव्य।',
      exploreByVibes: 'पसंद के अनुसार खोजें',
      trendingPackages: 'ट्रेंडिंग हॉलिडे पैकेज',
      bestDeals: 'बेस्ट ट्रैवल डील्स',
      whyChoose: 'यात्रा मित्र क्यों चुनें',
      plannerTitle: 'अपने वास्तविक बजट में पूरी भारत यात्रा की योजना बनाएं',
      plannerSubtitle: 'हमारा AI ट्रिप प्लानर परिवहन, होटल, भोजन, स्थानीय यात्रा, गतिविधियों और इमरजेंसी बफर का संतुलित विभाजन करता है।',
      plannerCta: 'AI ट्रिप प्लानर शुरू करें',
      testimonials: 'यात्रियों के अनुभव',
      newsletterTitle: 'सीज़नल रूट और फेयर अलर्ट पाएं',
    },
  },
};
