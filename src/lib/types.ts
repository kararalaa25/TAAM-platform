export interface Category {
  id: number;
  slug: string;
  name_ar: string;
  icon: string;
  sort_order: number;
}

export interface ServiceExtra {
  id: string;
  title: string;
  price_iqd: number;
  extra_days: number;
}

export interface SellerProfile {
  id: string;
  full_name: string;
  username: string | null;
  bio: string;
  avatar_url: string | null;
  governorate: string;
  is_kyc_verified: boolean;
  rating_avg: number;
  rating_count: number;
  completed_orders_count: number;
}

export interface ServiceItem {
  id: string;
  seller_id: string;
  category_id: number;
  title: string;
  description: string;
  buyer_instructions: string;
  price_iqd: number;
  delivery_days: number;
  governorate: string;
  thumbnail_url: string | null;
  gallery_urls: string[];
  extras: ServiceExtra[];
  is_featured: boolean;
  orders_count: number;
  rating_avg: number;
  rating_count: number;
  category?: Category;
  seller?: SellerProfile;
}

export interface ServiceReview {
  id: string;
  quality_score: number;
  communication_score: number;
  ontime_score: number;
  rating_avg: number;
  comment: string;
  seller_reply: string | null;
  created_at: string;
  buyer?: {
    full_name: string;
    governorate: string;
  };
}
