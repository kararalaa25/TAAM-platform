export type OrderStatus =
  | "awaiting_requirements"
  | "in_progress"
  | "delivered"
  | "revision"
  | "completed"
  | "disputed"
  | "cancelled";

export interface OrderDeliverable {
  id: string;
  order_id: string;
  uploaded_by: string;
  r2_key: string;
  file_name: string;
  content_type: string;
  size_bytes: number;
  note: string;
  created_at: string;
}

export interface OrderMessage {
  id: string;
  order_id: string;
  sender_id: string;
  body: string;
  is_system: boolean;
  created_at: string;
}

export interface OrderDetail {
  id: string;
  service_id: string;
  buyer_id: string;
  seller_id: string;
  status: OrderStatus;
  base_price_iqd: number;
  extras_price_iqd: number;
  total_price_iqd: number;
  platform_fee_percent: number;
  platform_fee_iqd: number;
  seller_net_iqd: number;
  fx_iqd_per_usd: number;
  delivery_days: number;
  requirements: string | null;
  due_at: string | null;
  delivered_at: string | null;
  auto_release_at: string | null;
  completed_at: string | null;
  created_at: string;
  service?: {
    id: string;
    title: string;
    governorate: string;
  };
  buyer?: {
    full_name: string;
  };
  seller?: {
    full_name: string;
    is_kyc_verified: boolean;
  };
}

export const DELIVERABLE_MAX_BYTES = 25 * 1024 * 1024; // 25 MB

// shortcut: preview-only order shown when Supabase env vars are not configured.
export const PREVIEW_ORDER: OrderDetail = {
  id: "preview-order-1",
  service_id: "preview-1",
  buyer_id: "buyer-preview",
  seller_id: "seller-preview",
  status: "awaiting_requirements",
  base_price_iqd: 25000,
  extras_price_iqd: 15000,
  total_price_iqd: 40000,
  platform_fee_percent: 15,
  platform_fee_iqd: 6000,
  seller_net_iqd: 34000,
  fx_iqd_per_usd: 1550,
  delivery_days: 3,
  requirements: null,
  due_at: null,
  delivered_at: null,
  auto_release_at: null,
  completed_at: null,
  created_at: "2026-12-25T11:00:00Z",
  service: {
    id: "preview-1",
    title: "تصميم هوية بصرية وشعار احترافي للمتاجر والشركات العراقية",
    governorate: "بغداد",
  },
  buyer: { full_name: "علي الركابي" },
  seller: { full_name: "زينب العبيدي", is_kyc_verified: true },
};

export const PREVIEW_MESSAGES: OrderMessage[] = [
  {
    id: "msg-1",
    order_id: "preview-order-1",
    sender_id: "system",
    body: "تم حجز 40,000 د.ع بأمان في الضمان المالي. يرجى إرسال متطلبات الطلب لبدء التنفيذ.",
    is_system: true,
    created_at: "2026-12-25T11:00:05Z",
  },
  {
    id: "msg-2",
    order_id: "preview-order-1",
    sender_id: "seller-preview",
    body: "أهلاً بك! بمجرد إرسال تفاصيل المشروع والألوان المفضلة سأبدأ التنفيذ فوراً.",
    is_system: false,
    created_at: "2026-12-25T11:02:00Z",
  },
];

export const PREVIEW_DELIVERABLES: OrderDeliverable[] = [];
