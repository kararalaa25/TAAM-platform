"use client";

import Link from "next/link";
import { BadgeCheck, Clock, MapPin, Star } from "lucide-react";
import type { ServiceItem } from "@/lib/types";
import { useCurrency } from "./CurrencyProvider";
import { CategoryIcon } from "./CategoryIcon";

export function ServiceCard({ service }: { service: ServiceItem }) {
  const { format } = useCurrency();

  return (
    <Link
      href={`/services/${service.id}`}
      className="group flex flex-col rounded-[1.75rem] border border-white/10 bg-white/[0.02] p-1.5 transition hover:border-[#ec6b2f]/40"
    >
      <div className="flex flex-1 flex-col overflow-hidden rounded-[1.4rem] border border-white/[0.07] bg-[#171717]">
        <div className="relative aspect-[16/10] w-full overflow-hidden bg-gradient-to-br from-[#231914] via-[#1c1a19] to-[#111111]">
          {service.thumbnail_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={service.thumbnail_url}
              alt={service.title}
              className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-2.5">
              <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-[#ec6b2f]/15 text-[#ec6b2f] ring-1 ring-[#ec6b2f]/25">
                <CategoryIcon
                  name={service.category?.icon ?? "Briefcase"}
                  className="h-6 w-6"
                />
              </span>
              <span className="text-xs font-medium text-[#a1a1a1]">
                {service.category?.name_ar ?? "خدمة رقمية"}
              </span>
            </div>
          )}
          <span className="absolute start-3 top-3 inline-flex items-center gap-1 rounded-full border border-white/10 bg-[#0a0a0a]/80 px-2.5 py-1 text-xs font-medium text-white backdrop-blur-sm">
            <MapPin className="h-3 w-3 text-[#ec6b2f]" aria-hidden="true" />
            {service.governorate}
          </span>
        </div>

        <div className="flex flex-1 flex-col p-5">
          <div className="mb-2.5 flex items-center justify-between gap-2 text-xs">
            <span className="truncate font-medium text-[#ec6b2f]">
              {service.category?.name_ar ?? "خدمات"}
            </span>
            <span className="inline-flex shrink-0 items-center gap-1">
              <Star className="h-3.5 w-3.5 fill-[#ec6b2f] text-[#ec6b2f]" aria-hidden="true" />
              <span className="font-semibold text-white">
                {Number(service.rating_avg || 0).toFixed(1)}
              </span>
              <span className="text-[#a1a1a1]">({service.rating_count})</span>
            </span>
          </div>

          <h3 className="line-clamp-2 text-[0.95rem] font-bold leading-6 text-white transition group-hover:text-[#ec6b2f]">
            {service.title}
          </h3>

          <div className="mt-3.5 flex items-center gap-2 text-xs text-[#a1a1a1]">
            <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/10 font-bold text-white">
              {(service.seller?.full_name ?? "ب").slice(0, 1)}
            </span>
            <span className="truncate text-[#d4d4d4]">
              {service.seller?.full_name ?? "بائع موثوق"}
            </span>
            {service.seller?.is_kyc_verified && (
              <BadgeCheck
                className="h-4 w-4 shrink-0 text-[#ec6b2f]"
                aria-label="هوية موثقة"
              />
            )}
          </div>

          <div className="mt-auto flex items-center justify-between border-t border-white/[0.08] pt-3.5 mt-4">
            <span className="inline-flex items-center gap-1 text-xs text-[#a1a1a1]">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              {service.delivery_days} يوم
            </span>
            <span className="text-sm font-bold text-white">
              <span className="me-1 text-xs font-normal text-[#a1a1a1]">
                تبدأ من
              </span>
              {format(service.price_iqd)}
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
}
