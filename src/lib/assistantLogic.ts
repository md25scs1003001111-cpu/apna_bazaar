import { ResolvedStoreProduct, StoreOrder } from "@/types";

export interface MatchedGroceryLine {
  product: ResolvedStoreProduct;
  quantity: number;
  detailLabel: string;
  lineTotal: number;
}

export interface AssistantLanguageOption {
  value: string;
  label: string;
  speechLang: string;
}

export const ASSISTANT_LANGUAGES: AssistantLanguageOption[] = [
  { value: "Hinglish", label: "Hinglish", speechLang: "hi-IN" },
  { value: "हिन्दी", label: "हिन्दी (Hindi)", speechLang: "hi-IN" },
  { value: "English", label: "English", speechLang: "en-IN" },
  { value: "اردو", label: "اردو (Urdu)", speechLang: "ur-IN" },
  { value: "Bhojpuri", label: "Bhojpuri (भोजपुरी)", speechLang: "hi-IN" },
  { value: "Maithili", label: "Maithili (मैथिली)", speechLang: "hi-IN" },
];

export const CUSTOMER_SUGGESTED_PROMPTS = [
  "Mujhe 1 kg chawal, 2 litre doodh aur 500 gram chini chahiye.",
  "5 kg atta aur 1 L sarso tel",
  "Fresh tamatar aur pyaaz 1 kg",
];

export const RETAILER_SUGGESTED_PROMPTS = [
  "Aaj ki total sale batao.",
  "Kaun se products ka stock kam hai?",
  "Aaj ke sabse zyada bikne wale products dikhao.",
  "Toor dal ka stock 10 kg increase karo.",
];

export function parseCustomerQuery(
  query: string,
  products: ResolvedStoreProduct[]
): MatchedGroceryLine[] {
  const q = query.toLowerCase();
  const matches: MatchedGroceryLine[] = [];

  const pushMatch = (id: string, qty: number) => {
    const product = products.find(
      (p) => p.id === id && !p.isArchived && p.isAvailable && p.stockQty > 0
    );
    if (product && !matches.some((m) => m.product.id === product.id)) {
      const clampedQty = Math.max(1, Math.min(qty, Math.floor(product.stockQty)));
      matches.push({
        product,
        quantity: clampedQty,
        detailLabel: `${product.packSize} · In stock`,
        lineTotal: product.price * clampedQty,
      });
    }
  };

  if (q.includes("chawal") || q.includes("rice")) {
    pushMatch("prod-basmati-rice", 1);
  }
  if (q.includes("doodh") || q.includes("milk")) {
    pushMatch("prod-milk", q.includes("2") ? 2 : 1);
  }
  if (q.includes("chini") || q.includes("cheeni") || q.includes("sugar")) {
    pushMatch("prod-sugar", 1);
  }
  if (q.includes("atta") || q.includes("aata")) {
    pushMatch("prod-chakki-atta", 1);
  }
  if (q.includes("tel") || q.includes("sarso") || q.includes("oil")) {
    pushMatch("prod-mustard-oil", 1);
  }
  if (q.includes("ghee")) {
    pushMatch("prod-cow-ghee-500ml", 1);
  }
  if (q.includes("tamatar") || q.includes("tomato")) {
    pushMatch("prod-tomatoes", 1);
  }
  if (q.includes("pyaaz") || q.includes("onion")) {
    pushMatch("prod-onions", 1);
  }
  if (q.includes("dal") || q.includes("toor") || q.includes("arhar")) {
    pushMatch("prod-toor-dal", 1);
  }
  if (q.includes("haldi") || q.includes("turmeric")) {
    pushMatch("prod-haldi", 1);
  }
  if (q.includes("chai") || q.includes("tea")) {
    pushMatch("prod-tea-gold", 1);
  }

  // Fallback general staples match if unrecognized
  if (matches.length === 0) {
    pushMatch("prod-toor-dal", 1);
    pushMatch("prod-haldi", 1);
  }

  return matches;
}

export interface RetailerInsightResult {
  replyText: string;
  metrics: { label: string; value: string; tone?: "default" | "error" }[];
  stockDraft: { product: ResolvedStoreProduct; delta: number } | null;
}

export function buildRetailerResponse(
  query: string,
  orders: StoreOrder[],
  products: ResolvedStoreProduct[],
  storeId?: string | null
): RetailerInsightResult {
  const q = query.toLowerCase();
  const activeProducts = products.filter((p) => !p.isArchived);
  const lowAndZero = activeProducts.filter(
    (p) => p.stockQty <= p.minStockThreshold
  );
  const isSeedShop = storeId === "AB-SHOP-100001";
  const completedCount =
    (isSeedShop ? 23 : 0) +
    orders.filter((o) => o.status === "collected").length;
  const todaySales =
    (isSeedShop ? 11168 : 0) +
    orders
      .filter((o) => o.status !== "cancelled" && o.id !== "AB-1019")
      .reduce((sum, o) => sum + o.total, 0);

  // Detect explicit restock / stock-increase intent ONLY
  const hasRestockIntent =
    q.includes("increase") ||
    q.includes("add stock") ||
    q.includes("restock") ||
    q.includes("badhao") ||
    q.includes("badha") ||
    q.includes("daal") ||
    q.includes("plus");

  let stockDraft: RetailerInsightResult["stockDraft"] = null;
  if (hasRestockIntent) {
    const qtyMatch = q.match(/\b(\d{1,3})\b/);
    const parsedQty = qtyMatch ? Math.max(1, Math.min(500, Number(qtyMatch[1]))) : 10;

    let target: ResolvedStoreProduct | undefined;
    if (q.includes("atta") || q.includes("aata")) {
      target = products.find((p) => p.id === "prod-chakki-atta");
    } else if (q.includes("ghee")) {
      target =
        products.find((p) => p.id === "prod-cow-ghee-1l") ??
        products.find((p) => p.id === "prod-cow-ghee-500ml");
    } else if (q.includes("dal") || q.includes("toor")) {
      target = products.find((p) => p.id === "prod-toor-dal");
    } else if (q.includes("rice") || q.includes("chawal")) {
      target = products.find((p) => p.id === "prod-basmati-rice");
    } else if (lowAndZero[0]) {
      target = lowAndZero[0];
    }

    if (target) {
      stockDraft = { product: target, delta: parsedQty };
      return {
        replyText: `I prepared a stock-in draft for ${target.name} (+${parsedQty} ${target.unit}). Confirm below to apply it.`,
        metrics: [
          { label: "Current stock", value: `${target.stockQty} ${target.unit}` },
          { label: "Adjustment", value: `+${parsedQty} ${target.unit}` },
          { label: "New stock", value: `${target.stockQty + parsedQty} ${target.unit}` },
        ],
        stockDraft,
      };
    }
  }

  // Low stock intent (English + Hinglish)
  if (
    (q.includes("stock") && q.includes("kam")) ||
    q.includes("low stock") ||
    q.includes("out of stock") ||
    q.includes("khatam")
  ) {
    return {
      replyText:
        lowAndZero.length > 0
          ? `You currently have ${lowAndZero.length} low or out-of-stock SKUs.`
          : "All tracked products are currently well stocked!",
      metrics: [
        {
          label: "Low / OOS SKUs",
          value: `${lowAndZero.length} items`,
          tone: lowAndZero.length > 0 ? "error" : "default",
        },
        {
          label: "Most urgent",
          value: lowAndZero[0]?.name ?? "None",
        },
        {
          label: "Remaining qty",
          value: lowAndZero[0]
            ? `${lowAndZero[0].stockQty} ${lowAndZero[0].unit}`
            : "Healthy",
        },
      ],
      stockDraft: null,
    };
  }

  // Best-selling intent
  if (q.includes("bikne") || q.includes("best") || q.includes("top") || q.includes("selling")) {
    return {
      replyText: isSeedShop
        ? "Here are your top-performing staples (sample baseline):"
        : "Top products will populate as orders are fulfilled for your store.",
      metrics: isSeedShop
        ? [
            { label: "#1 Best seller", value: "Shudh Chakki Atta" },
            { label: "#2 Best seller", value: "Classic Basmati Rice" },
            { label: "Fresh Sabzi", value: "Desi Red Tomatoes" },
          ]
        : [
            { label: "Tracked SKUs", value: `${activeProducts.length}` },
            { label: "Orders", value: `${orders.length}` },
            { label: "Low stock", value: `${lowAndZero.length}` },
          ],
      stockDraft: null,
    };
  }

  // Default sales summary
  return {
    replyText: isSeedShop
      ? "Here is your store summary for today (includes sample baseline):"
      : "Here is your live store summary for today:",
    metrics: [
      { label: "Today's sales", value: `₹${todaySales.toLocaleString("en-IN")}` },
      { label: "Completed orders", value: `${completedCount}` },
      {
        label: "Low-stock alerts",
        value: `${lowAndZero.length}`,
        tone: lowAndZero.length > 0 ? "error" : "default",
      },
    ],
    stockDraft: null,
  };
}
