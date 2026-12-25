export interface ServiceRequestItem {
  id: string;
  buyer_id: string;
  category_id: number;
  title: string;
  description: string;
  budget_iqd: number;
  delivery_days: number;
  governorate: string;
  status: "open" | "closed";
  offers_count: number;
  created_at: string;
  category?: {
    id: number;
    slug: string;
    name_ar: string;
  };
  buyer?: {
    full_name: string;
  };
}

export interface RequestOfferItem {
  id: string;
  request_id: string;
  seller_id: string;
  price_iqd: number;
  delivery_days: number;
  message: string;
  created_at: string;
  seller?: {
    id: string;
    full_name: string;
    is_kyc_verified: boolean;
    rating_avg: number;
  };
}

// shortcut: preview-only requests shown when service_requests table is empty or Supabase is unconfigured.
export const PREVIEW_REQUESTS: ServiceRequestItem[] = [
  {
    id: "req-preview-1",
    buyer_id: "buyer-1",
    category_id: 1,
    title: "أحتاج تصميم هوية بصرية كاملة لمتجر عطور في بغداد",
    description:
      "متجر إلكتروني جديد للعطور الفاخرة، نحتاج شعار عربي وإنجليزي + ألوان + قوالب إنستغرام (5 تصاميم جاهزة).",
    budget_iqd: 60000,
    delivery_days: 5,
    governorate: "بغداد",
    status: "open",
    offers_count: 2,
    created_at: "2026-12-25T12:00:00Z",
    category: { id: 1, slug: "design", name_ar: "تصميم" },
    buyer: { full_name: "أحمد كريم" },
  },
  {
    id: "req-preview-2",
    buyer_id: "buyer-2",
    category_id: 3,
    title: "ربط بوابة زين كاش مع متجر Next.js وإرسال إشعارات تيليجرام",
    description:
      "لدي متجر قائم وأريد مطوراً لإضافة إشعار فوري على بوت تيليجرام عند كل طلب جديد مع صفحة متابعة الطلب.",
    budget_iqd: 120000,
    delivery_days: 4,
    governorate: "أربيل",
    status: "open",
    offers_count: 1,
    created_at: "2026-12-25T09:30:00Z",
    category: { id: 3, slug: "programming", name_ar: "برمجة وتطوير" },
    buyer: { full_name: "سرمد جبار" },
  },
  {
    id: "req-preview-3",
    buyer_id: "buyer-3",
    category_id: 2,
    title: "مونتاج 5 فيديوهات ريلز لحملة تخفيضات نهاية السنة",
    description:
      "المواد الخام جاهزة بدقة 4K، مطلوب مونتاج سريع مع ترجمة عربية متحركة ومؤثرات صوتية متناسقة.",
    budget_iqd: 75000,
    delivery_days: 3,
    governorate: "البصرة",
    status: "open",
    offers_count: 3,
    created_at: "2026-12-24T18:10:00Z",
    category: { id: 2, slug: "video-audio", name_ar: "فيديو وأنيميشن وصوتيات" },
    buyer: { full_name: "نور علي" },
  },
];
