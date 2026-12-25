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
      className="group flex flex-col rounded-[1.75rem] border border-[var(--border)] bg-[var(--surface-glass)] p-1.5 transition hover:border-[var(--accent-ring)] hover:shadow-md"
    >
      <div className="flex flex-1 flex-col overflow-hidden rounded-[1.4rem] border border-[var(--border-subtle)] bg-[var(--surface)]">
        <div
          className="relative aspect-[16/10] w-full overflow-hidden"
          style={{ background: "var(--surface-banner)" }}
        >
          {service.thumbnail_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={service.thumbnail_url}
              alt={service.title}
              className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-2.5">
              <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] ring-1 ring-[var(--accent-ring)]">
                <CategoryIcon
                  name={service.category?.icon ?? "Briefcase"}
                  className="h-6 w-6"
                />
              </span>
              <span className="text-xs font-medium text-[var(--text-muted)]">
                {service.category?.name_ar ?? "خدمة رقمية"}
              </span>
            </div>
          )}
          <span className="absolute start-3 top-3 inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface)]/90 px-2.5 py-1 text-xs font-medium text-[var(--text)] backdrop-blur-sm">
            <MapPin className="h-3 w-3 text-[var(--accent)]" aria-hidden="true" />
            {service.governorate}
          </span>
        </div>

        <div className="flex flex-1 flex-col p-5">
          <div className="mb-2.5 flex items-center justify-between gap-2 text-xs">
            <span className="truncate font-semibold text-[var(--accent)]">
              {service.category?.name_ar ?? "خدمات"}
            </span>
            <span className="inline-flex shrink-0 items-center gap-1">
              <Star
                className="h-3.5 w-3.5 fill-[var(--accent)] text-[var(--accent)]"
                aria-hidden="true"
              />
              <span className="font-semibold text-[var(--text)]">
                {Number(service.rating_avg || 0).toFixed(1)}
              </span>
              <span className="text-[var(--text-muted)]">
                ({service.rating_count})
              </span>
            </span>
          </div>

          <h3 className="line-clamp-2 text-[0.95rem] font-bold leading-6 text-[var(--text)] transition group-hover:text-[var(--accent)]">
            {service.title}
          </h3>

          <div className="mt-3.5 flex items-center gap-2 text-xs text-[var(--text-muted)]">
            <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--surface-elevated)] font-bold text-[var(--text)]">
              {(service.seller?.full_name ?? "ب").slice(0, 1)}
            </span>
            <span className="truncate text-[var(--text-soft)]">
              {service.seller?.full_name ?? "بائع موثوق"}
            </span>
            {service.seller?.is_kyc_verified && (
              <BadgeCheck
                className="h-4 w-4 shrink-0 text-[var(--accent)]"
                aria-label="هوية موثقة"
              />
            )}
          </div>

          <div className="mt-auto mt-4 flex items-center justify-between border-t border-[var(--border-subtle)] pt-3.5">
            <span className="inline-flex items-center gap-1 text-xs text-[var(--text-muted)]">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              {service.delivery_days} يوم
            </span>
            <span className="text-sm font-bold text-[var(--text)]">
              <span className="me-1 text-xs font-normal text-[var(--text-muted)]">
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
