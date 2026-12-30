import {
  Cart,
  Category,
  Customer,
  NotificationItem,
  Product,
  Retailer,
  ShoppingList,
  SplitBasketSuggestion,
  StockMovement,
  Store,
  StoreBasketComparison,
  StoreInventory,
  StoreOrder,
  StoreProduct,
  StoreReview,
} from "@/types";

export const INITIAL_CATEGORIES: Category[] = [
  {
    slug: "atta-grains",
    name: "Atta & Grains",
    hindiName: "आटा और अनाज",
    image: "/images/atta-chakki.png",
    alt: "Atta and Grains",
  },
  {
    slug: "rice-pulses",
    name: "Rice & Pulses",
    hindiName: "चावल और दाल",
    image: "/images/toor-dal.png",
    alt: "Rice and Pulses",
  },
  {
    slug: "spices-masalas",
    name: "Spices & Masalas",
    hindiName: "मसाले",
    image: "/images/turmeric-haldi.png",
    alt: "Spices and Masalas",
  },
  {
    slug: "oils-ghee",
    name: "Oils & Ghee",
    hindiName: "तेल और घी",
    image: "/images/oils-and-ghee.png",
    alt: "Oils and Ghee",
  },
  {
    slug: "fresh-sabzi",
    name: "Fresh Sabzi",
    hindiName: "ताज़ी सब्ज़ी",
    image: "/images/desi-tomatoes.png",
    alt: "Fruits and Vegetables",
  },
  {
    slug: "tea-snacks",
    name: "Tea & Snacks",
    hindiName: "चाय और नाश्ता",
    image: "/images/tata-tea-gold.png",
    alt: "Tea and Beverages",
  },
];

export const INITIAL_CUSTOMERS: Customer[] = [
  {
    id: "AB-CUS-100001",
    fullName: "Anjali Deshmukh",
    initials: "AD",
    mobile: "+91 98204 51290",
    email: "anjali.deshmukh@example.in",
    preferredLanguage: "en",
    addresses: [
      {
        id: "addr-1",
        houseNumber: "Flat 302, Green View Apts",
        street: "12th Main, HAL 2nd Stage",
        area: "Indiranagar",
        landmark: "Near ESI Hospital",
        city: "Bengaluru",
        state: "Karnataka",
        pinCode: "560038",
        addressType: "Home",
        isDefault: true,
      },
      {
        id: "addr-2",
        houseNumber: "4th Floor, Trade Point",
        street: "100 Feet Road",
        area: "Indiranagar",
        landmark: "Opposite CMH Park",
        city: "Bengaluru",
        state: "Karnataka",
        pinCode: "560038",
        addressType: "Work",
      },
    ],
    location: {
      label: "Indiranagar, Bengaluru 560038",
      city: "Bengaluru",
      area: "Indiranagar",
      pinCode: "560038",
      lat: 12.9784,
      lng: 77.6408,
      source: "manual",
    },
    favouriteStoreIds: ["AB-SHOP-100001", "AB-SHOP-100003"],
    savedProductIds: ["prod-chakki-atta", "prod-tea-gold"],
    createdAtLabel: "10 Nov 2026",
  },
];

export const INITIAL_RETAILERS: Retailer[] = [
  {
    id: "AB-RET-100001",
    shopId: "AB-SHOP-100001",
    ownerName: "Ramesh ji",
    mobile: "+91 98450 11223",
    email: "ramesh.sharma@sharmakirana.in",
    alternatePhone: "+91 80412 33445",
    applicationStatus: "Approved",
    submittedAtLabel: "01 Oct 2026",
  },
  {
    id: "AB-RET-100002",
    shopId: "AB-SHOP-100002",
    ownerName: "Venkatesh Rao",
    mobile: "+91 98801 44556",
    email: "venkatesh@srilakshmiprovisions.in",
    applicationStatus: "Approved",
    submittedAtLabel: "12 Oct 2026",
  },
  {
    id: "AB-RET-100003",
    shopId: "AB-SHOP-100003",
    ownerName: "Meena Kulkarni",
    mobile: "+91 97390 22881",
    email: "meena@annapurnafresh.in",
    applicationStatus: "Approved",
    submittedAtLabel: "25 Oct 2026",
  },
  {
    id: "AB-RET-100004",
    shopId: "AB-SHOP-100004",
    ownerName: "Suresh Gowda",
    mobile: "+91 99005 77112",
    email: "suresh@kaverisupermart.in",
    applicationStatus: "Approved",
    submittedAtLabel: "03 Nov 2026",
  },
  {
    id: "AB-RET-100005",
    shopId: "AB-SHOP-100005",
    ownerName: "Prakash Gupta",
    mobile: "+91 96112 90870",
    email: "prakash@guptakiranas.in",
    applicationStatus: "Pending Verification",
    submittedAtLabel: "18 Dec 2026",
  },
];

export const INITIAL_STORES: Store[] = [
  {
    id: "AB-SHOP-100001",
    retailerId: "AB-RET-100001",
    name: "Sharma Kirana & General Store",
    shortName: "Sharma Kirana, Indiranagar",
    description:
      "Neighbourhood family kirana offering fresh 6 AM mandi sabzi, chakki atta, pulses, and daily household staples since 2004.",
    shopTypes: ["Grocery / Kirana Store", "Fruits and Vegetables"],
    establishedYear: "2004",
    contactPhone: "+91 98450 11223",
    contactEmail: "ramesh.sharma@sharmakirana.in",
    address: {
      shopNumber: "14",
      street: "100 Feet Road",
      locality: "HAL 2nd Stage",
      area: "Indiranagar",
      landmark: "Near Metro Pillar 78",
      city: "Bengaluru",
      state: "Karnataka",
      pinCode: "560038",
      formatted: "14, 100 Feet Road, Indiranagar, Bengaluru 560038",
    },
    coordinates: { lat: 12.9784, lng: 77.6408 },
    photos: [
      {
        id: "seed-photo-1",
        label: "Mock store display",
        dataUrl: "/images/hero-fresh-vegetables.png",
        fileName: "store-display.png",
        fileSizeBytes: 1633226,
      },
    ],
    legalInfo: {
      gstin: "29ABCDS1234F1Z5",
      businessType: "Sole Proprietorship",
      fssaiNumber: "11224331000412",
      operatingHours: "7:30 AM – 9:30 PM",
    },
    offeredCategories: [
      "Rice and Grains",
      "Pulses and Dals",
      "Spices and Masalas",
      "Edible Oils and Ghee",
      "Fruits and Vegetables",
      "Dairy Products",
    ],
    services: {
      inStorePickup: true,
      homeDelivery: true,
      sameDayDelivery: true,
      scheduledDelivery: false,
    },
    minOrderAmount: 100,
    deliveryRadiusKm: 2.5,
    deliveryCharge: 15,
    freeDeliveryAbove: 500,
    pickupAvailable: true,
    isOpen: true,
    openingTime: "7:30 AM",
    closingTime: "9:30 PM",
    defaultPrepTime: "15–20 mins",
    estimatedDeliveryLabel: "30–40 mins",
    rating: 4.8,
    reviewCount: 142,
    offerTag: "Free pickup · Sample ₹500 free delivery",
    distanceKm: 0.4,
    approvalStatus: "Approved",
    dashboardLanguage: "English",
    smsOrderAlert: true,
    morningStockSummary: true,
    isMockSeed: true,
  },
  {
    id: "AB-SHOP-100002",
    retailerId: "AB-RET-100002",
    name: "Sri Lakshmi Provision Mart",
    shortName: "Sri Lakshmi Mart, Indiranagar",
    description:
      "Bulk & monthly kirana provision store known for wholesale-style savings on rice, dals, atta, and cooking oils.",
    shopTypes: ["Grocery / Kirana Store", "Wholesale Grocery"],
    establishedYear: "2011",
    contactPhone: "+91 98801 44556",
    address: {
      shopNumber: "88",
      street: "CMH Road",
      locality: "Stage 1",
      area: "Indiranagar",
      landmark: "Opposite Lakshmipuram Bus Stop",
      city: "Bengaluru",
      state: "Karnataka",
      pinCode: "560038",
      formatted: "88, CMH Road, Indiranagar, Bengaluru 560038",
    },
    coordinates: { lat: 12.9765, lng: 77.6382 },
    photos: [
      {
        id: "seed-photo-2",
        label: "Mock store grains section",
        dataUrl: "/images/basmati-rice.png",
        fileName: "grains-aisle.png",
        fileSizeBytes: 1281432,
      },
    ],
    legalInfo: {
      gstin: "29AAASL9812D1Z2",
      businessType: "Partnership",
      fssaiNumber: "11224331000890",
      operatingHours: "8:00 AM – 10:00 PM",
    },
    offeredCategories: [
      "Rice and Grains",
      "Pulses and Dals",
      "Spices and Masalas",
      "Edible Oils and Ghee",
      "Snacks and Beverages",
    ],
    services: {
      inStorePickup: true,
      homeDelivery: true,
      sameDayDelivery: true,
      scheduledDelivery: true,
    },
    minOrderAmount: 150,
    deliveryRadiusKm: 3.0,
    deliveryCharge: 20,
    freeDeliveryAbove: 600,
    pickupAvailable: true,
    isOpen: true,
    openingTime: "8:00 AM",
    closingTime: "10:00 PM",
    defaultPrepTime: "20–25 mins",
    estimatedDeliveryLabel: "35–45 mins",
    rating: 4.6,
    reviewCount: 98,
    offerTag: "Bulk staple savings (Sample offer)",
    distanceKm: 0.9,
    approvalStatus: "Approved",
    dashboardLanguage: "English",
    smsOrderAlert: true,
    morningStockSummary: true,
    isMockSeed: true,
  },
  {
    id: "AB-SHOP-100003",
    retailerId: "AB-RET-100003",
    name: "Annapurna Fresh & Staples",
    shortName: "Annapurna Fresh, Indiranagar",
    description:
      "Farm-to-counter sabzi, unpolished grains, and cold-pressed oils with quick in-store counter pickup.",
    shopTypes: ["Fruits and Vegetables", "Grocery / Kirana Store"],
    establishedYear: "2018",
    contactPhone: "+91 97390 22881",
    address: {
      shopNumber: "21",
      street: "80 Feet Road",
      locality: "Michael Palya",
      area: "Indiranagar",
      landmark: "Next to Canara Bank",
      city: "Bengaluru",
      state: "Karnataka",
      pinCode: "560038",
      formatted: "21, 80 Feet Road, Indiranagar, Bengaluru 560038",
    },
    coordinates: { lat: 12.9718, lng: 77.6494 },
    photos: [
      {
        id: "seed-photo-3",
        label: "Mock fresh produce counter",
        dataUrl: "/images/desi-tomatoes.png",
        fileName: "fresh-counter.png",
        fileSizeBytes: 1274906,
      },
    ],
    legalInfo: {
      businessType: "Sole Proprietorship",
      operatingHours: "6:30 AM – 9:00 PM",
    },
    offeredCategories: [
      "Fruits and Vegetables",
      "Rice and Grains",
      "Pulses and Dals",
      "Edible Oils and Ghee",
      "Dairy Products",
    ],
    services: {
      inStorePickup: true,
      homeDelivery: false,
      sameDayDelivery: false,
      scheduledDelivery: false,
    },
    minOrderAmount: 50,
    deliveryRadiusKm: 0,
    deliveryCharge: 0,
    pickupAvailable: true,
    isOpen: true,
    openingTime: "6:30 AM",
    closingTime: "9:00 PM",
    defaultPrepTime: "15 mins",
    rating: 4.7,
    reviewCount: 74,
    offerTag: "6 AM fresh mandi counter (Sample)",
    distanceKm: 1.3,
    approvalStatus: "Approved",
    dashboardLanguage: "English",
    smsOrderAlert: true,
    morningStockSummary: false,
    isMockSeed: true,
  },
  {
    id: "AB-SHOP-100004",
    retailerId: "AB-RET-100004",
    name: "Kaveri Supermart Express",
    shortName: "Kaveri Supermart, Domlur",
    description:
      "Full-range neighbourhood supermarket carrying branded packaged foods, dairy, staples, and spices.",
    shopTypes: ["Supermarket", "General Store"],
    establishedYear: "2016",
    contactPhone: "+91 99005 77112",
    address: {
      shopNumber: "5, Ground Floor",
      street: "2nd Main Road",
      locality: "Domlur Layout",
      area: "Domlur",
      landmark: "Near Domlur Flyover",
      city: "Bengaluru",
      state: "Karnataka",
      pinCode: "560071",
      formatted: "5, 2nd Main Road, Domlur, Bengaluru 560071",
    },
    coordinates: { lat: 12.961, lng: 77.6387 },
    photos: [
      {
        id: "seed-photo-4",
        label: "Mock supermarket shelf",
        dataUrl: "/images/tata-tea-gold.png",
        fileName: "supermarket-shelf.png",
        fileSizeBytes: 1040700,
      },
    ],
    legalInfo: {
      gstin: "29AAACK4510R1Z9",
      businessType: "Private Limited",
      fssaiNumber: "11224331001122",
      operatingHours: "8:00 AM – 10:30 PM",
    },
    offeredCategories: [
      "Rice and Grains",
      "Pulses and Dals",
      "Spices and Masalas",
      "Edible Oils and Ghee",
      "Dairy Products",
      "Snacks and Beverages",
      "Personal Care",
    ],
    services: {
      inStorePickup: true,
      homeDelivery: true,
      sameDayDelivery: true,
      scheduledDelivery: true,
    },
    minOrderAmount: 200,
    deliveryRadiusKm: 4,
    deliveryCharge: 25,
    freeDeliveryAbove: 800,
    pickupAvailable: true,
    isOpen: true,
    openingTime: "8:00 AM",
    closingTime: "10:30 PM",
    defaultPrepTime: "20–30 mins",
    estimatedDeliveryLabel: "40–55 mins",
    rating: 4.5,
    reviewCount: 116,
    offerTag: "Combo discounts on pantry (Sample)",
    distanceKm: 1.8,
    approvalStatus: "Approved",
    dashboardLanguage: "English",
    smsOrderAlert: true,
    morningStockSummary: true,
    isMockSeed: true,
  },
  {
    id: "AB-SHOP-100005",
    retailerId: "AB-RET-100005",
    name: "Gupta Kirana Mart",
    shortName: "Gupta Kirana, Jeevan Bima Nagar",
    description:
      "Newly submitted neighbourhood grocery shop awaiting prototype approval.",
    shopTypes: ["Grocery / Kirana Store"],
    contactPhone: "+91 96112 90870",
    address: {
      shopNumber: "42",
      street: "10th Cross",
      locality: "Jeevan Bima Nagar",
      area: "Indiranagar",
      landmark: "Near Water Tank",
      city: "Bengaluru",
      state: "Karnataka",
      pinCode: "560075",
      formatted: "42, 10th Cross, Jeevan Bima Nagar, Bengaluru 560075",
    },
    coordinates: { lat: 12.966, lng: 77.652 },
    photos: [],
    legalInfo: {
      businessType: "Sole Proprietorship",
      operatingHours: "8:00 AM – 9:30 PM",
    },
    offeredCategories: ["Rice and Grains", "Pulses and Dals"],
    services: {
      inStorePickup: true,
      homeDelivery: false,
      sameDayDelivery: false,
      scheduledDelivery: false,
    },
    minOrderAmount: 0,
    deliveryRadiusKm: 1.5,
    deliveryCharge: 0,
    pickupAvailable: true,
    isOpen: true,
    openingTime: "8:00 AM",
    closingTime: "9:30 PM",
    defaultPrepTime: "15–20 mins",
    distanceKm: 2.1,
    approvalStatus: "Pending Verification",
    dashboardLanguage: "English",
    smsOrderAlert: true,
    morningStockSummary: false,
    isMockSeed: true,
  },
];

export const INITIAL_PRODUCTS: Product[] = [
  {
    id: "prod-tomatoes",
    slug: "desi-red-tomatoes",
    name: "Desi Red Tomatoes",
    brand: "Local Mandi",
    grade: "Grade A Fresh",
    category: "fresh-sabzi",
    categoryLabel: "Fresh Sabzi",
    packSize: "1 kg",
    unit: "kg",
    mrp: 50,
    image: "/images/desi-tomatoes.png",
    description:
      "Hand-picked ripe desi tomatoes sourced at 6:00 AM from the neighbourhood mandi. Tangy, juicy, and ideal for daily sabzi and dal tadka.",
    searchKeywords: ["tamatar", "tomato", "tomatoes", "sabzi", "fresh"],
    popularityScore: 98,
    frequentlyBoughtWith: ["prod-onions", "prod-toor-dal"],
  },
  {
    id: "prod-onions",
    slug: "nashik-red-onions",
    name: "Nashik Red Onions",
    brand: "Local Mandi",
    grade: "Grade A Dry",
    category: "fresh-sabzi",
    categoryLabel: "Fresh Sabzi",
    packSize: "1 kg",
    unit: "kg",
    mrp: 44,
    image: "/images/nashik-onions.png",
    description:
      "Firm, dry-skin Nashik red onions sorted at the shop counter for crisp texture and balanced pungency.",
    searchKeywords: ["pyaaz", "pyaz", "onion", "onions", "sabzi", "nashik"],
    popularityScore: 95,
    frequentlyBoughtWith: ["prod-tomatoes", "prod-mustard-oil"],
  },
  {
    id: "prod-basmati-rice",
    slug: "classic-basmati-rice",
    name: "Classic Basmati Rice",
    brand: "India Gate",
    grade: "Aged 2 Years",
    category: "rice-pulses",
    categoryLabel: "Rice & Pulses",
    packSize: "5 kg pack",
    unit: "kg",
    mrp: 610,
    image: "/images/basmati-rice.png",
    description:
      "Extra-long, slender grains aged for two years for authentic aroma and non-sticky texture. Ideal for daily steamed rice, jeera rice, and weekend biryani.",
    searchKeywords: ["chawal", "rice", "basmati", "india gate"],
    popularityScore: 99,
    frequentlyBoughtWith: ["prod-toor-dal", "prod-cow-ghee-500"],
  },
  {
    id: "prod-toor-dal",
    slug: "unpolished-toor-dal",
    name: "Unpolished Toor Dal",
    brand: "Tata Sampann",
    grade: "Unpolished",
    category: "rice-pulses",
    categoryLabel: "Rice & Pulses",
    packSize: "1 kg pack",
    unit: "kg",
    mrp: 185,
    image: "/images/toor-dal.png",
    description:
      "Naturally unpolished arhar dal retaining protein and authentic taste. Ideal for daily dal tadka and sambar.",
    searchKeywords: ["toor", "arhar", "dal", "daal", "pulses", "tata"],
    popularityScore: 94,
    frequentlyBoughtWith: ["prod-basmati-rice", "prod-haldi"],
  },
  {
    id: "prod-chakki-atta",
    slug: "shudh-chakki-atta",
    name: "Shudh Chakki Atta",
    brand: "Aashirvaad",
    grade: "100% Whole Wheat",
    category: "atta-grains",
    categoryLabel: "Atta & Grains",
    packSize: "5 kg pack",
    unit: "kg",
    mrp: 265,
    image: "/images/atta-chakki.png",
    description:
      "100% whole wheat chakki-milled atta for soft rotis that stay fluffy for hours.",
    searchKeywords: ["atta", "aata", "flour", "wheat", "aashirvaad", "gehu"],
    popularityScore: 97,
    frequentlyBoughtWith: ["prod-cow-ghee-500", "prod-toor-dal"],
  },
  {
    id: "prod-mustard-oil",
    slug: "kachi-ghani-mustard-oil",
    name: "Kachi Ghani Mustard Oil",
    brand: "Fortune",
    grade: "Cold Pressed",
    category: "oils-ghee",
    categoryLabel: "Oils & Ghee",
    packSize: "1 L bottle",
    unit: "litre",
    mrp: 190,
    image: "/images/mustard-oil.png",
    description:
      "Traditional cold-pressed kachi ghani mustard oil with natural pungency for tadka, pickles, and everyday Indian cooking.",
    searchKeywords: ["sarso", "sarson", "tel", "mustard oil", "oil", "fortune"],
    popularityScore: 90,
    frequentlyBoughtWith: ["prod-haldi", "prod-onions"],
  },
  {
    id: "prod-cow-ghee-500",
    slug: "pure-cow-ghee-500ml",
    name: "Pure Cow Ghee",
    brand: "Amul",
    grade: "Pure Cow Milk",
    category: "oils-ghee",
    categoryLabel: "Oils & Ghee",
    packSize: "500 ml jar",
    unit: "ml",
    mrp: 350,
    image: "/images/cow-ghee.png",
    description:
      "Rich granular pure cow ghee made from fresh cream with authentic aroma for rotis, dal, and sweets.",
    searchKeywords: ["ghee", "cow ghee", "amul", "500 ml"],
    popularityScore: 89,
    frequentlyBoughtWith: ["prod-chakki-atta", "prod-basmati-rice"],
  },
  {
    id: "prod-tea-gold",
    slug: "assam-gold-leaf-tea",
    name: "Assam Gold Leaf Tea",
    brand: "Tata Tea",
    grade: "Gold Blend",
    category: "tea-snacks",
    categoryLabel: "Tea & Snacks",
    packSize: "500 g box",
    unit: "gram",
    mrp: 295,
    image: "/images/tata-tea-gold.png",
    description:
      "Rich Assam CTC blend with 15% gently rolled long leaves for strong colour and fresh morning aroma.",
    searchKeywords: ["chai", "tea", "patti", "tata tea", "assam"],
    popularityScore: 87,
    frequentlyBoughtWith: ["prod-sugar", "prod-milk"],
  },
  {
    id: "prod-haldi",
    slug: "turmeric-powder-haldi",
    name: "Turmeric Powder (Haldi)",
    brand: "Everest",
    grade: "High Curcumin",
    category: "spices-masalas",
    categoryLabel: "Spices & Masalas",
    packSize: "200 g pouch",
    unit: "gram",
    mrp: 72,
    image: "/images/turmeric-haldi.png",
    description:
      "Bright, high-curcumin Salem turmeric ground hygienically for everyday curries and warm haldi doodh.",
    searchKeywords: ["haldi", "turmeric", "masala", "everest", "spice"],
    popularityScore: 88,
    frequentlyBoughtWith: ["prod-toor-dal", "prod-mustard-oil"],
  },
  {
    id: "prod-cow-ghee-1l",
    slug: "pure-cow-ghee-1l",
    name: "Pure Cow Ghee (1 L)",
    brand: "Amul",
    grade: "Pure Cow Milk",
    category: "oils-ghee",
    categoryLabel: "Oils & Ghee",
    packSize: "1 L jar",
    unit: "litre",
    mrp: 675,
    image: "/images/amul-cow-ghee-pack.png",
    description:
      "Family 1-litre jar of pure Amul cow ghee for daily cooking and festive sweets.",
    searchKeywords: ["ghee", "amul", "1 l", "cow ghee"],
    popularityScore: 85,
    frequentlyBoughtWith: ["prod-chakki-atta"],
  },
  {
    id: "prod-milk",
    slug: "amul-taaza-toned-milk",
    name: "Amul Taaza Toned Milk",
    brand: "Amul",
    grade: "UHT Toned",
    category: "dairy-bakery",
    categoryLabel: "Dairy & Bakery",
    packSize: "1 L",
    unit: "litre",
    mrp: 56,
    fallbackIcon: "local_drink",
    description:
      "Fresh pasteurised toned milk suitable for morning tea, coffee, curd setting, and daily household use.",
    searchKeywords: ["doodh", "milk", "amul", "taaza", "dairy"],
    popularityScore: 93,
    frequentlyBoughtWith: ["prod-tea-gold", "prod-sugar"],
  },
  {
    id: "prod-sugar",
    slug: "sulphur-free-sugar",
    name: "Sulphur-Free Sugar (Cheeni)",
    brand: "Apna Staple",
    grade: "Sulphur-Free M30",
    category: "atta-grains",
    categoryLabel: "Atta & Grains",
    packSize: "500 g",
    unit: "gram",
    mrp: 30,
    fallbackIcon: "grocery",
    description:
      "Clean, fine-crystal sulphur-free white sugar packed fresh at neighbourhood kiranas.",
    searchKeywords: ["cheeni", "chini", "sugar", "shakkar"],
    popularityScore: 84,
    frequentlyBoughtWith: ["prod-tea-gold", "prod-milk"],
  },
  {
    id: "prod-garam-masala",
    slug: "everest-garam-masala",
    name: "Everest Garam Masala",
    brand: "Everest",
    grade: "Standard Blend",
    category: "spices-masalas",
    categoryLabel: "Spices & Masalas",
    packSize: "100 g",
    unit: "gram",
    mrp: 95,
    image: "/images/turmeric-haldi.png",
    description:
      "Aromatic blend of whole roasted spices for finishing curries, paneer dishes, and biryanis.",
    searchKeywords: ["garam masala", "masala", "everest", "spices"],
    popularityScore: 54,
  },
  {
    id: "prod-brown-sugar",
    slug: "organic-brown-sugar",
    name: "Organic Brown Sugar",
    brand: "Organic Tattva",
    grade: "Certified Organic",
    category: "atta-grains",
    categoryLabel: "Atta & Grains",
    packSize: "500 g",
    unit: "gram",
    mrp: 85,
    fallbackIcon: "grocery",
    description:
      "Unrefined natural cane brown sugar with mild molasses warmth for chai and baking.",
    searchKeywords: ["brown sugar", "shakkar", "organic", "sugar"],
    popularityScore: 48,
  },
];

// Helper to build multi-store prices & stock cleanly
function sp(
  storeId: string,
  productId: string,
  sellingPrice: number,
  purchaseCost: number,
  opts: Partial<StoreProduct> = {}
): StoreProduct {
  return {
    id: `sp-${storeId}-${productId}`,
    storeId,
    productId,
    sellingPrice,
    purchaseCost,
    isAvailable: true,
    ...opts,
  };
}

function inv(
  storeId: string,
  productId: string,
  stockQty: number,
  minStockThreshold = 6
): StoreInventory {
  return {
    storeId,
    productId,
    stockQty,
    minStockThreshold,
    lastUpdatedAt: "Today, 6:15 AM",
  };
}

export const INITIAL_STORE_PRODUCTS: StoreProduct[] = [
  // AB-SHOP-100001 — Sharma Kirana (preserves exact Phase 1 Stitch prices!)
  sp("AB-SHOP-100001", "prod-tomatoes", 42, 32, {
    isFreshArrival: true,
    freshArrivalPublishedAt: "Today, 6:15 AM",
  }),
  sp("AB-SHOP-100001", "prod-onions", 38, 28, {
    isFreshArrival: true,
    freshArrivalPublishedAt: "Today, 6:15 AM",
  }),
  sp("AB-SHOP-100001", "prod-basmati-rice", 545, 470),
  sp("AB-SHOP-100001", "prod-toor-dal", 168, 142),
  sp("AB-SHOP-100001", "prod-chakki-atta", 245, 215),
  sp("AB-SHOP-100001", "prod-mustard-oil", 172, 150),
  sp("AB-SHOP-100001", "prod-cow-ghee-500", 335, 295),
  sp("AB-SHOP-100001", "prod-tea-gold", 275, 235),
  sp("AB-SHOP-100001", "prod-haldi", 64, 51),
  sp("AB-SHOP-100001", "prod-cow-ghee-1l", 650, 590),
  sp("AB-SHOP-100001", "prod-milk", 54, 48),
  sp("AB-SHOP-100001", "prod-sugar", 26, 21),
  sp("AB-SHOP-100001", "prod-garam-masala", 88, 70),
  sp("AB-SHOP-100001", "prod-brown-sugar", 75, 58),

  // AB-SHOP-100002 — Sri Lakshmi Provision Mart (cheapest staples, NO tomatoes)
  sp("AB-SHOP-100002", "prod-onions", 35, 26),
  sp("AB-SHOP-100002", "prod-basmati-rice", 515, 460),
  sp("AB-SHOP-100002", "prod-toor-dal", 156, 136),
  sp("AB-SHOP-100002", "prod-chakki-atta", 232, 208),
  sp("AB-SHOP-100002", "prod-mustard-oil", 165, 146),
  sp("AB-SHOP-100002", "prod-cow-ghee-500", 322, 288),
  sp("AB-SHOP-100002", "prod-tea-gold", 268, 230),
  sp("AB-SHOP-100002", "prod-haldi", 60, 49),
  sp("AB-SHOP-100002", "prod-cow-ghee-1l", 625, 575),
  sp("AB-SHOP-100002", "prod-milk", 52, 46),
  sp("AB-SHOP-100002", "prod-sugar", 24, 20),

  // AB-SHOP-100003 — Annapurna Fresh & Staples (cheapest full basket with fresh produce)
  sp("AB-SHOP-100003", "prod-tomatoes", 38, 29, {
    isFreshArrival: true,
    freshArrivalPublishedAt: "Today, 6:30 AM",
  }),
  sp("AB-SHOP-100003", "prod-onions", 34, 25, {
    isFreshArrival: true,
    freshArrivalPublishedAt: "Today, 6:30 AM",
  }),
  sp("AB-SHOP-100003", "prod-basmati-rice", 530, 465),
  sp("AB-SHOP-100003", "prod-toor-dal", 160, 139),
  sp("AB-SHOP-100003", "prod-chakki-atta", 240, 210),
  sp("AB-SHOP-100003", "prod-mustard-oil", 169, 148),
  sp("AB-SHOP-100003", "prod-cow-ghee-500", 330, 292),
  sp("AB-SHOP-100003", "prod-tea-gold", 272, 234),
  sp("AB-SHOP-100003", "prod-haldi", 62, 50),
  sp("AB-SHOP-100003", "prod-milk", 53, 47),
  sp("AB-SHOP-100003", "prod-sugar", 25, 20),

  // AB-SHOP-100004 — Kaveri Supermart Express
  sp("AB-SHOP-100004", "prod-tomatoes", 46, 34),
  sp("AB-SHOP-100004", "prod-onions", 41, 30),
  sp("AB-SHOP-100004", "prod-basmati-rice", 560, 480),
  sp("AB-SHOP-100004", "prod-toor-dal", 174, 145),
  sp("AB-SHOP-100004", "prod-chakki-atta", 252, 218),
  sp("AB-SHOP-100004", "prod-mustard-oil", 178, 152),
  sp("AB-SHOP-100004", "prod-cow-ghee-500", 342, 298),
  sp("AB-SHOP-100004", "prod-tea-gold", 282, 238),
  sp("AB-SHOP-100004", "prod-haldi", 66, 52),
  sp("AB-SHOP-100004", "prod-cow-ghee-1l", 640, 585),
  sp("AB-SHOP-100004", "prod-milk", 55, 48),
  sp("AB-SHOP-100004", "prod-sugar", 28, 22),
  sp("AB-SHOP-100004", "prod-garam-masala", 90, 72),
  sp("AB-SHOP-100004", "prod-brown-sugar", 79, 60),
];

export const INITIAL_STORE_INVENTORY: StoreInventory[] = [
  // AB-SHOP-100001 — Sharma Kirana (preserves exact Stitch stock levels)
  inv("AB-SHOP-100001", "prod-tomatoes", 3.5, 5),
  inv("AB-SHOP-100001", "prod-onions", 22, 8),
  inv("AB-SHOP-100001", "prod-basmati-rice", 18, 6),
  inv("AB-SHOP-100001", "prod-toor-dal", 4, 10),
  inv("AB-SHOP-100001", "prod-chakki-atta", 16, 8),
  inv("AB-SHOP-100001", "prod-mustard-oil", 14, 6),
  inv("AB-SHOP-100001", "prod-cow-ghee-500", 9, 5),
  inv("AB-SHOP-100001", "prod-tea-gold", 12, 5),
  inv("AB-SHOP-100001", "prod-haldi", 28, 10),
  inv("AB-SHOP-100001", "prod-cow-ghee-1l", 0, 4),
  inv("AB-SHOP-100001", "prod-milk", 20, 8),
  inv("AB-SHOP-100001", "prod-sugar", 30, 10),
  inv("AB-SHOP-100001", "prod-garam-masala", 24, 6),
  inv("AB-SHOP-100001", "prod-brown-sugar", 15, 5),

  // AB-SHOP-100002 — Sri Lakshmi Provision Mart
  inv("AB-SHOP-100002", "prod-onions", 30, 10),
  inv("AB-SHOP-100002", "prod-basmati-rice", 25, 6),
  inv("AB-SHOP-100002", "prod-toor-dal", 20, 8),
  inv("AB-SHOP-100002", "prod-chakki-atta", 32, 10),
  inv("AB-SHOP-100002", "prod-mustard-oil", 18, 6),
  inv("AB-SHOP-100002", "prod-cow-ghee-500", 14, 5),
  inv("AB-SHOP-100002", "prod-tea-gold", 16, 5),
  inv("AB-SHOP-100002", "prod-haldi", 35, 10),
  inv("AB-SHOP-100002", "prod-cow-ghee-1l", 11, 4),
  inv("AB-SHOP-100002", "prod-milk", 22, 8),
  inv("AB-SHOP-100002", "prod-sugar", 40, 10),

  // AB-SHOP-100003 — Annapurna Fresh & Staples
  inv("AB-SHOP-100003", "prod-tomatoes", 18, 5),
  inv("AB-SHOP-100003", "prod-onions", 26, 8),
  inv("AB-SHOP-100003", "prod-basmati-rice", 12, 5),
  inv("AB-SHOP-100003", "prod-toor-dal", 15, 6),
  inv("AB-SHOP-100003", "prod-chakki-atta", 10, 6),
  inv("AB-SHOP-100003", "prod-mustard-oil", 10, 5),
  inv("AB-SHOP-100003", "prod-cow-ghee-500", 8, 4),
  inv("AB-SHOP-100003", "prod-tea-gold", 9, 4),
  inv("AB-SHOP-100003", "prod-haldi", 20, 8),
  inv("AB-SHOP-100003", "prod-milk", 16, 6),
  inv("AB-SHOP-100003", "prod-sugar", 24, 8),

  // AB-SHOP-100004 — Kaveri Supermart Express
  inv("AB-SHOP-100004", "prod-tomatoes", 14, 5),
  inv("AB-SHOP-100004", "prod-onions", 20, 8),
  inv("AB-SHOP-100004", "prod-basmati-rice", 22, 6),
  inv("AB-SHOP-100004", "prod-toor-dal", 18, 8),
  inv("AB-SHOP-100004", "prod-chakki-atta", 24, 8),
  inv("AB-SHOP-100004", "prod-mustard-oil", 16, 6),
  inv("AB-SHOP-100004", "prod-cow-ghee-500", 12, 4),
  inv("AB-SHOP-100004", "prod-tea-gold", 14, 5),
  inv("AB-SHOP-100004", "prod-haldi", 25, 8),
  inv("AB-SHOP-100004", "prod-cow-ghee-1l", 7, 3),
  inv("AB-SHOP-100004", "prod-milk", 30, 10),
  inv("AB-SHOP-100004", "prod-sugar", 28, 8),
  inv("AB-SHOP-100004", "prod-garam-masala", 18, 5),
  inv("AB-SHOP-100004", "prod-brown-sugar", 12, 4),
];

export const INITIAL_CART: Cart = {
  items: [
    { productId: "prod-basmati-rice", quantity: 1 },
    { productId: "prod-toor-dal", quantity: 1 },
    { productId: "prod-tomatoes", quantity: 1 },
  ],
  selectedStoreId: "AB-SHOP-100001",
  splitPlanAccepted: false,
};

export const INITIAL_ORDERS: StoreOrder[] = [
  {
    id: "AB-1046",
    storeId: "AB-SHOP-100001",
    storeName: "Sharma Kirana & General Store",
    customerId: "AB-CUS-100001",
    customerName: "Anjali Deshmukh",
    customerPhone: "+91 98204 51290",
    fulfillmentType: "pickup",
    pickupSlot: "In 20 mins",
    paymentMethod: "upi",
    paymentLabel: "UPI Paid",
    status: "preparing",
    createdAtLabel: "Today, 1:05 PM",
    estimatedReadyLabel: "1:25 PM",
    items: [
      {
        productId: "prod-basmati-rice",
        name: "Classic Basmati Rice",
        packSize: "5 kg",
        quantity: 1,
        unitPrice: 545,
        mrp: 610,
      },
      {
        productId: "prod-toor-dal",
        name: "Unpolished Toor Dal",
        packSize: "1 kg",
        quantity: 1,
        unitPrice: 168,
        mrp: 168,
      },
      {
        productId: "prod-tomatoes",
        name: "Desi Red Tomatoes",
        packSize: "1 kg",
        quantity: 1,
        unitPrice: 42,
        mrp: 50,
      },
    ],
    subtotalMrp: 828,
    discount: 73,
    deliveryFee: 0,
    total: 755,
  },
  {
    id: "AB-1045",
    storeId: "AB-SHOP-100001",
    storeName: "Sharma Kirana & General Store",
    customerId: "AB-CUS-100002",
    customerName: "Priya Nair",
    customerPhone: "+91 98451 22018",
    fulfillmentType: "pickup",
    pickupSlot: "In 20 mins",
    paymentMethod: "upi",
    paymentLabel: "UPI Paid",
    status: "new",
    createdAtLabel: "Today, 12:55 PM",
    estimatedReadyLabel: "1:15 PM",
    items: [
      {
        productId: "prod-chakki-atta",
        name: "Shudh Chakki Atta",
        packSize: "5 kg",
        quantity: 1,
        unitPrice: 245,
        mrp: 265,
      },
      {
        productId: "prod-tea-gold",
        name: "Assam Gold Leaf Tea",
        packSize: "500 g",
        quantity: 1,
        unitPrice: 275,
        mrp: 295,
      },
      {
        productId: "prod-haldi",
        name: "Turmeric Powder (Haldi)",
        packSize: "200 g",
        quantity: 2,
        unitPrice: 64,
        mrp: 64,
      },
      {
        productId: "prod-milk",
        name: "Amul Taaza Toned Milk",
        packSize: "1 L",
        quantity: 2,
        unitPrice: 54,
        mrp: 54,
      },
    ],
    subtotalMrp: 796,
    discount: 40,
    deliveryFee: 0,
    total: 756,
  },
  {
    id: "AB-1044",
    storeId: "AB-SHOP-100001",
    storeName: "Sharma Kirana & General Store",
    customerId: "AB-CUS-100003",
    customerName: "Vikram Malhotra",
    customerPhone: "+91 99001 44321",
    fulfillmentType: "pickup",
    pickupSlot: "In 20 mins",
    paymentMethod: "cash",
    paymentLabel: "Cash at pickup",
    status: "preparing",
    createdAtLabel: "Today, 12:42 PM",
    estimatedReadyLabel: "1:05 PM",
    items: [
      {
        productId: "prod-chakki-atta",
        name: "Shudh Chakki Atta",
        packSize: "5 kg",
        quantity: 1,
        unitPrice: 245,
        mrp: 265,
      },
      {
        productId: "prod-mustard-oil",
        name: "Kachi Ghani Mustard Oil",
        packSize: "1 L",
        quantity: 1,
        unitPrice: 172,
        mrp: 172,
      },
    ],
    subtotalMrp: 437,
    discount: 17,
    deliveryFee: 0,
    total: 420,
  },
  {
    id: "AB-1043",
    storeId: "AB-SHOP-100001",
    storeName: "Sharma Kirana & General Store",
    customerId: "AB-CUS-100004",
    customerName: "Sunita Verma",
    customerPhone: "+91 97412 88910",
    fulfillmentType: "pickup",
    pickupSlot: "5:00 – 6:00 PM",
    paymentMethod: "upi",
    paymentLabel: "UPI Paid",
    status: "ready",
    createdAtLabel: "Today, 12:18 PM",
    estimatedReadyLabel: "Ready now",
    counterShelf: "Counter shelf B",
    items: [
      {
        productId: "prod-basmati-rice",
        name: "Classic Basmati Rice",
        packSize: "5 kg",
        quantity: 1,
        unitPrice: 545,
        mrp: 610,
      },
      {
        productId: "prod-cow-ghee-500",
        name: "Pure Cow Ghee",
        packSize: "500 ml",
        quantity: 1,
        unitPrice: 335,
        mrp: 335,
      },
      {
        productId: "prod-tea-gold",
        name: "Assam Gold Leaf Tea",
        packSize: "500 g",
        quantity: 1,
        unitPrice: 275,
        mrp: 295,
      },
      {
        productId: "prod-sugar",
        name: "Sulphur-Free Sugar (Cheeni)",
        packSize: "500 g",
        quantity: 1,
        unitPrice: 26,
        mrp: 26,
      },
    ],
    subtotalMrp: 1266,
    discount: 85,
    deliveryFee: 0,
    total: 1181,
  },
  {
    id: "AB-1019",
    storeId: "AB-SHOP-100001",
    storeName: "Sharma Kirana & General Store",
    customerId: "AB-CUS-100001",
    customerName: "Anjali Deshmukh",
    customerPhone: "+91 98204 51290",
    fulfillmentType: "pickup",
    pickupSlot: "7:00 – 8:00 PM",
    paymentMethod: "upi",
    paymentLabel: "UPI Paid",
    status: "collected",
    createdAtLabel: "12 Dec 2026",
    estimatedReadyLabel: "Collected",
    items: [
      {
        productId: "prod-chakki-atta",
        name: "Shudh Chakki Atta",
        packSize: "5 kg",
        quantity: 1,
        unitPrice: 245,
        mrp: 265,
      },
      {
        productId: "prod-mustard-oil",
        name: "Kachi Ghani Mustard Oil",
        packSize: "1 L",
        quantity: 1,
        unitPrice: 172,
        mrp: 172,
      },
      {
        productId: "prod-haldi",
        name: "Turmeric Powder (Haldi)",
        packSize: "200 g",
        quantity: 1,
        unitPrice: 64,
        mrp: 64,
      },
    ],
    subtotalMrp: 501,
    discount: 20,
    deliveryFee: 0,
    total: 481,
  },
  // Store 2 sample order (isolated from Store 1!)
  {
    id: "AB-2011",
    storeId: "AB-SHOP-100002",
    storeName: "Sri Lakshmi Provision Mart",
    customerId: "AB-CUS-100005",
    customerName: "Karthik Iyer",
    customerPhone: "+91 98455 71022",
    fulfillmentType: "delivery",
    pickupSlot: "5:00 – 6:00 PM",
    paymentMethod: "upi",
    paymentLabel: "UPI Paid",
    status: "new",
    createdAtLabel: "Today, 12:50 PM",
    estimatedReadyLabel: "35–45 mins",
    items: [
      {
        productId: "prod-basmati-rice",
        name: "Classic Basmati Rice",
        packSize: "5 kg pack",
        quantity: 1,
        unitPrice: 515,
        mrp: 610,
      },
    ],
    subtotalMrp: 610,
    discount: 95,
    deliveryFee: 20,
    total: 535,
  },
];

export const INITIAL_STOCK_MOVEMENTS: StockMovement[] = [
  {
    id: "mov-1",
    storeId: "AB-SHOP-100001",
    productId: "prod-onions",
    productName: "Nashik Red Onions",
    type: "stock-in",
    quantityDelta: 25,
    unitLabel: "kg",
    note: "Mandi morning delivery",
    timestampLabel: "Today, 6:15 AM",
  },
  {
    id: "mov-2",
    storeId: "AB-SHOP-100001",
    productId: "prod-tomatoes",
    productName: "Desi Red Tomatoes",
    type: "wastage",
    quantityDelta: -1.5,
    unitLabel: "kg",
    note: "Damaged / bruised",
    timestampLabel: "Yesterday, 8:40 PM",
  },
];

export const WEEKLY_SALES_TREND = [
  { day: "Sat", amount: 11200, label: "11.2k", heightClass: "h-20", peak: false },
  { day: "Sun", amount: 16800, label: "16.8k", heightClass: "h-32", peak: true },
  { day: "Mon", amount: 12400, label: "12.4k", heightClass: "h-24", peak: false },
  { day: "Tue", amount: 13100, label: "13.1k", heightClass: "h-24", peak: false },
  { day: "Wed", amount: 13900, label: "13.9k", heightClass: "h-28", peak: false },
  { day: "Thu", amount: 14700, label: "14.7k", heightClass: "h-28", peak: false },
  { day: "Fri", amount: 14300, label: "14.3k", heightClass: "h-28", peak: true },
];

export const INITIAL_SHOPPING_LISTS: ShoppingList[] = [
  {
    id: "list-monthly-ration",
    name: "Monthly Kirana Ration (Sample)",
    items: [
      { productId: "prod-chakki-atta", quantity: 1 },
      { productId: "prod-basmati-rice", quantity: 1 },
      { productId: "prod-toor-dal", quantity: 1 },
      { productId: "prod-mustard-oil", quantity: 1 },
    ],
    updatedAtLabel: "Updated 2 days ago",
  },
  {
    id: "list-morning-sabzi",
    name: "Weekend Morning Basket",
    items: [
      { productId: "prod-tomatoes", quantity: 1 },
      { productId: "prod-onions", quantity: 2 },
      { productId: "prod-tea-gold", quantity: 1 },
    ],
    updatedAtLabel: "Updated yesterday",
  },
];

export const INITIAL_NOTIFICATIONS: NotificationItem[] = [
  {
    id: "notif-cus-1",
    role: "customer",
    title: "Order #AB-1046 received",
    message:
      "Sharma Kirana & General Store received your pickup order (Sample notification).",
    type: "order",
    timestampLabel: "5 mins ago",
    read: false,
    href: "/orders/AB-1046",
  },
  {
    id: "notif-cus-2",
    role: "customer",
    title: "Price comparison available",
    message:
      "Compare your current basket across 4 nearby approved kirana stores.",
    type: "offer",
    timestampLabel: "Today, 9:00 AM",
    read: false,
    href: "/cart",
  },
  {
    id: "notif-ret-1",
    role: "retailer",
    title: "New order awaiting acceptance",
    message: "Order #AB-1046 is queued in your Order Management dashboard.",
    type: "order",
    timestampLabel: "5 mins ago",
    read: false,
    href: "/owner/orders",
  },
  {
    id: "notif-ret-2",
    role: "retailer",
    title: "Low-stock inventory alert",
    message: "Amul Pure Cow Ghee (1 L) is out of stock. Review Inventory.",
    type: "stock",
    timestampLabel: "Today, 8:15 AM",
    read: false,
    href: "/owner/inventory",
  },
];

export const INITIAL_STORE_REVIEWS: StoreReview[] = [
  {
    id: "rev-1",
    storeId: "AB-SHOP-100001",
    customerName: "Anjali D.",
    rating: 5,
    comment:
      "Morning tomatoes and chakki atta were packed cleanly for 15-minute counter pickup.",
    dateLabel: "14 Dec 2026 (Sample review)",
    verifiedPurchase: true,
  },
  {
    id: "rev-2",
    storeId: "AB-SHOP-100001",
    customerName: "Vikram S.",
    rating: 5,
    comment: "Transparent MRP discounts and polite counter staff.",
    dateLabel: "10 Dec 2026 (Sample review)",
    verifiedPurchase: true,
  },
  {
    id: "rev-3",
    storeId: "AB-SHOP-100002",
    customerName: "Kavita R.",
    rating: 5,
    comment: "Lowest monthly ration prices for 5 kg basmati rice and dals.",
    dateLabel: "12 Dec 2026 (Sample review)",
    verifiedPurchase: true,
  },
  {
    id: "rev-4",
    storeId: "AB-SHOP-100003",
    customerName: "Rohan M.",
    rating: 4,
    comment: "Very fresh morning greens and cold-pressed oils.",
    dateLabel: "09 Dec 2026 (Sample review)",
    verifiedPurchase: false,
  },
];

/**
 * Compare the complete basket across all approved stores.
 * Only compares equivalent products (matching canonical productId -> brand, grade, packSize, unit).
 */
export function compareBasketAcrossStores(params: {
  cartItems: { product: Product; quantity: number }[];
  stores: Store[];
  storeProducts: StoreProduct[];
  storeInventory: StoreInventory[];
}): StoreBasketComparison[] {
  const { cartItems, stores, storeProducts, storeInventory } = params;
  if (cartItems.length === 0) return [];

  const approvedStores = stores.filter((s) => s.approvalStatus === "Approved");

  const rawList: StoreBasketComparison[] = approvedStores.map((store) => {
    const availableItems: StoreBasketComparison["availableItems"] = [];
    const unavailableItems: StoreBasketComparison["unavailableItems"] = [];

    for (const ci of cartItems) {
      const spItem = storeProducts.find(
        (x) =>
          x.storeId === store.id &&
          x.productId === ci.product.id &&
          x.isAvailable &&
          !x.isArchived
      );
      const invItem = storeInventory.find(
        (x) => x.storeId === store.id && x.productId === ci.product.id
      );
      const inStock = Boolean(spItem && invItem && invItem.stockQty >= ci.quantity);

      if (spItem && inStock) {
        availableItems.push({
          product: ci.product,
          quantity: ci.quantity,
          unitPrice: spItem.sellingPrice,
          lineTotal: spItem.sellingPrice * ci.quantity,
        });
      } else {
        unavailableItems.push({
          product: ci.product,
          quantity: ci.quantity,
        });
      }
    }

    const itemsTotal = availableItems.reduce((sum, x) => sum + x.lineTotal, 0);
    const canFulfillAll = unavailableItems.length === 0;
    const deliveryFee =
      !store.services.homeDelivery
        ? 0
        : store.freeDeliveryAbove && itemsTotal >= store.freeDeliveryAbove
          ? 0
          : store.deliveryCharge;

    return {
      store,
      availableItems,
      unavailableItems,
      itemsTotal,
      deliveryFee,
      pickupTotal: itemsTotal,
      deliveryTotal: store.services.homeDelivery ? itemsTotal + deliveryFee : null,
      canFulfillAll,
      savingsVsHighest: 0,
      badges: [],
    };
  });

  const completeBaskets = rawList.filter((c) => c.canFulfillAll);
  const highestComplete =
    completeBaskets.length > 0
      ? Math.max(...completeBaskets.map((c) => c.pickupTotal))
      : 0;

  let cheapestCompleteId: string | null = null;
  let nearestId: string | null = null;
  let bestOverallId: string | null = null;

  if (completeBaskets.length > 0) {
    cheapestCompleteId = [...completeBaskets].sort(
      (a, b) => a.pickupTotal - b.pickupTotal
    )[0].store.id;
    nearestId = [...completeBaskets].sort(
      (a, b) => a.store.distanceKm - b.store.distanceKm
    )[0].store.id;
    bestOverallId = [...completeBaskets].sort((a, b) => {
      const scoreA =
        a.pickupTotal + a.store.distanceKm * 18 - (a.store.rating ?? 4.5) * 10;
      const scoreB =
        b.pickupTotal + b.store.distanceKm * 18 - (b.store.rating ?? 4.5) * 10;
      return scoreA - scoreB;
    })[0].store.id;
  } else if (rawList.length > 0) {
    nearestId = [...rawList].sort(
      (a, b) => a.store.distanceKm - b.store.distanceKm
    )[0].store.id;
  }

  return rawList
    .map((entry) => {
      const badges: StoreBasketComparison["badges"] = [];
      if (entry.store.id === cheapestCompleteId) badges.push("Cheapest Basket");
      if (entry.store.id === nearestId) badges.push("Nearest Store");
      if (entry.store.id === bestOverallId) badges.push("Best Overall Match");

      return {
        ...entry,
        savingsVsHighest:
          entry.canFulfillAll && highestComplete > entry.pickupTotal
            ? highestComplete - entry.pickupTotal
            : 0,
        badges,
      };
    })
    .sort((a, b) => {
      if (a.canFulfillAll !== b.canFulfillAll) return a.canFulfillAll ? -1 : 1;
      return a.pickupTotal - b.pickupTotal;
    });
}

/**
 * Optional split-basket planner: allocates each cart item to its lowest-priced
 * approved store and groups by store so customers can save more or handle partial stock.
 */
export function computeSplitBasketSuggestion(params: {
  cartItems: { product: Product; quantity: number }[];
  stores: Store[];
  storeProducts: StoreProduct[];
  storeInventory: StoreInventory[];
  bestSingleCompleteTotal: number | null;
}): SplitBasketSuggestion | null {
  const {
    cartItems,
    stores,
    storeProducts,
    storeInventory,
    bestSingleCompleteTotal,
  } = params;
  if (cartItems.length < 2) return null;

  const approvedStores = stores.filter((s) => s.approvalStatus === "Approved");
  const byStore = new Map<
    string,
    {
      store: Store;
      items: {
        product: Product;
        quantity: number;
        unitPrice: number;
        lineTotal: number;
      }[];
    }
  >();

  for (const ci of cartItems) {
    let bestOption: { store: Store; price: number } | null = null;
    for (const store of approvedStores) {
      const spItem = storeProducts.find(
        (x) =>
          x.storeId === store.id &&
          x.productId === ci.product.id &&
          x.isAvailable &&
          !x.isArchived
      );
      const invItem = storeInventory.find(
        (x) => x.storeId === store.id && x.productId === ci.product.id
      );
      if (!spItem || !invItem || invItem.stockQty < ci.quantity) continue;
      if (!bestOption || spItem.sellingPrice < bestOption.price) {
        bestOption = { store, price: spItem.sellingPrice };
      }
    }
    if (!bestOption) return null; // Cannot fulfill item at any store

    const existing = byStore.get(bestOption.store.id) ?? {
      store: bestOption.store,
      items: [],
    };
    existing.items.push({
      product: ci.product,
      quantity: ci.quantity,
      unitPrice: bestOption.price,
      lineTotal: bestOption.price * ci.quantity,
    });
    byStore.set(bestOption.store.id, existing);
  }

  if (byStore.size < 2) return null; // A single store already has the lowest price on every item

  const allocations = Array.from(byStore.values()).map((group) => {
    const itemsSubtotal = group.items.reduce((s, i) => s + i.lineTotal, 0);
    return {
      store: group.store,
      items: group.items,
      itemsSubtotal,
      fulfillmentLabel: "Free in-store pickup",
      charge: 0,
    };
  });

  const combinedItemCost = allocations.reduce((s, a) => s + a.itemsSubtotal, 0);
  const combinedCharges = allocations.reduce((s, a) => s + a.charge, 0);
  const finalCombinedCost = combinedItemCost + combinedCharges;
  const savingsVsBestSingle =
    bestSingleCompleteTotal !== null
      ? Math.max(0, bestSingleCompleteTotal - finalCombinedCost)
      : 0;

  return {
    allocations,
    combinedItemCost,
    combinedCharges,
    finalCombinedCost,
    savingsVsBestSingle,
  };
}
