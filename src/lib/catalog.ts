import {
  DEFAULT_CATEGORIES,
  PREVIEW_REVIEWS,
  PREVIEW_SERVICES,
} from "./mock-data";
import {
  createServerSupabaseClient,
  isSupabaseServerConfigured,
} from "./supabase/server";
import type { Category, ServiceItem, ServiceReview } from "./types";

export interface CatalogFilters {
  q?: string;
  category?: string;
  governorate?: string;
  maxPrice?: number;
  maxDays?: number;
}

export async function getCategories(): Promise<Category[]> {
  if (!isSupabaseServerConfigured()) {
    return DEFAULT_CATEGORIES;
  }

  try {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase
      .from("categories")
      .select("id, slug, name_ar, icon, sort_order")
      .eq("is_active", true)
      .order("sort_order", { ascending: true });

    if (error || !data || data.length === 0) return DEFAULT_CATEGORIES;
    return data as Category[];
  } catch {
    return DEFAULT_CATEGORIES;
  }
}

export async function getServices(
  filters: CatalogFilters = {}
): Promise<{ services: ServiceItem[]; isPreview: boolean }> {
  const applyLocalFilters = (items: ServiceItem[]) =>
    items.filter((item) => {
      if (filters.q) {
        const needle = filters.q.trim().toLowerCase();
        if (
          !item.title.toLowerCase().includes(needle) &&
          !item.description.toLowerCase().includes(needle)
        ) {
          return false;
        }
      }
      if (filters.category && item.category?.slug !== filters.category) {
        return false;
      }
      if (filters.governorate && item.governorate !== filters.governorate) {
        return false;
      }
      if (filters.maxPrice && item.price_iqd > filters.maxPrice) {
        return false;
      }
      if (filters.maxDays && item.delivery_days > filters.maxDays) {
        return false;
      }
      return true;
    });

  if (!isSupabaseServerConfigured()) {
    return { services: applyLocalFilters(PREVIEW_SERVICES), isPreview: true };
  }

  try {
    const supabase = await createServerSupabaseClient();
    let query = supabase
      .from("services")
      .select(
        `
        id, seller_id, category_id, title, description, buyer_instructions,
        price_iqd, delivery_days, governorate, thumbnail_url, gallery_urls,
        extras, is_featured, orders_count, rating_avg, rating_count,
        category:categories(id, slug, name_ar, icon, sort_order),
        seller:profiles(id, full_name, username, bio, avatar_url, governorate, is_kyc_verified, rating_avg, rating_count, completed_orders_count)
      `
      )
      .eq("status", "active")
      .order("is_featured", { ascending: false })
      .order("orders_count", { ascending: false });

    if (filters.governorate) {
      query = query.eq("governorate", filters.governorate);
    }
    if (filters.maxPrice) {
      query = query.lte("price_iqd", filters.maxPrice);
    }
    if (filters.maxDays) {
      query = query.lte("delivery_days", filters.maxDays);
    }
    if (filters.q) {
      query = query.ilike("title", `%${filters.q.trim()}%`);
    }

    const { data, error } = await query;
    if (error || !data) {
      return { services: applyLocalFilters(PREVIEW_SERVICES), isPreview: true };
    }

    const normalized = (data as unknown as ServiceItem[]).filter((item) => {
      if (filters.category && item.category?.slug !== filters.category) {
        return false;
      }
      return true;
    });

    return { services: normalized, isPreview: false };
  } catch {
    return { services: applyLocalFilters(PREVIEW_SERVICES), isPreview: true };
  }
}

export async function getServiceById(id: string): Promise<{
  service: ServiceItem | null;
  reviews: ServiceReview[];
  isPreview: boolean;
}> {
  if (!isSupabaseServerConfigured() || id.startsWith("preview-")) {
    const found = PREVIEW_SERVICES.find((s) => s.id === id) ?? null;
    return {
      service: found,
      reviews: found ? PREVIEW_REVIEWS : [],
      isPreview: true,
    };
  }

  try {
    const supabase = await createServerSupabaseClient();
    const { data: service, error } = await supabase
      .from("services")
      .select(
        `
        id, seller_id, category_id, title, description, buyer_instructions,
        price_iqd, delivery_days, governorate, thumbnail_url, gallery_urls,
        extras, is_featured, orders_count, rating_avg, rating_count,
        category:categories(id, slug, name_ar, icon, sort_order),
        seller:profiles(id, full_name, username, bio, avatar_url, governorate, is_kyc_verified, rating_avg, rating_count, completed_orders_count)
      `
      )
      .eq("id", id)
      .eq("status", "active")
      .single();

    if (error || !service) {
      return { service: null, reviews: [], isPreview: false };
    }

    const { data: reviews } = await supabase
      .from("reviews")
      .select(
        `
        id, quality_score, communication_score, ontime_score,
        rating_avg, comment, seller_reply, created_at,
        buyer:profiles!reviews_buyer_id_fkey(full_name, governorate)
      `
      )
      .eq("service_id", id)
      .order("created_at", { ascending: false })
      .limit(20);

    return {
      service: service as unknown as ServiceItem,
      reviews: (reviews ?? []) as unknown as ServiceReview[],
      isPreview: false,
    };
  } catch {
    return { service: null, reviews: [], isPreview: false };
  }
}
