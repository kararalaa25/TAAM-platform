export const PLATFORM_FEE_PERCENT = Number(
  process.env.NEXT_PUBLIC_PLATFORM_FEE_PERCENT ?? 15
);

export const MIN_TRANSFER_IQD = Number(
  process.env.NEXT_PUBLIC_MIN_TRANSFER_IQD ?? 10000
);

export const DEFAULT_IQD_PER_USD = Number(
  process.env.NEXT_PUBLIC_IQD_PER_USD ?? 1550
);

export const AUTO_RELEASE_HOURS = 72;

export const IRAQI_GOVERNORATES = [
  "بغداد",
  "البصرة",
  "نينوى",
  "أربيل",
  "السليمانية",
  "دهوك",
  "النجف",
  "كربلاء",
  "بابل",
  "ذي قار",
  "ميسان",
  "المثنى",
  "القادسية",
  "واسط",
  "ديالى",
  "الأنبار",
  "صلاح الدين",
  "كركوك",
] as const;

export const ORDER_STATUS_LABELS: Record<string, string> = {
  awaiting_requirements: "بانتظار التعليمات",
  in_progress: "جاري التنفيذ",
  delivered: "تم التسليم",
  revision: "طلب تعديل",
  completed: "مكتمل",
  disputed: "قيد المراجعة",
  cancelled: "ملغى",
};

export const PUBLIC_UPLOAD_ALLOWED_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export const PUBLIC_UPLOAD_MAX_BYTES = 5 * 1024 * 1024; // 5 MB
