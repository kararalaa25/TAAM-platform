"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { DEFAULT_CATEGORIES } from "@/lib/mock-data";
import { CATEGORY_SUBCATEGORIES } from "@/lib/subcategories";
import { CategoryIcon } from "./CategoryIcon";

export function CategoriesMenu() {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  return (
    <div ref={containerRef} className="relative hidden lg:block">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="inline-flex h-9 items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface-glass)] px-3.5 text-sm font-medium text-[var(--text)] transition hover:border-[var(--accent-ring)] hover:text-[var(--accent)]"
      >
        التصنيفات
        <ChevronDown
          className={`h-4 w-4 transition ${open ? "rotate-180" : ""}`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div className="fixed inset-x-4 top-18 z-50 mx-auto max-w-5xl rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-2xl">
          <div className="grid grid-cols-4 gap-x-6 gap-y-6">
            {DEFAULT_CATEGORIES.map((cat) => {
              const subs = CATEGORY_SUBCATEGORIES[cat.slug] ?? [];
              return (
                <div key={cat.slug} className="space-y-2">
                  <Link
                    href={`/services?category=${cat.slug}`}
                    onClick={() => setOpen(false)}
                    className="flex items-center gap-2 text-sm font-bold text-[var(--text)] transition hover:text-[var(--accent)]"
                  >
                    <CategoryIcon
                      name={cat.icon}
                      className="h-4 w-4 text-[var(--accent)]"
                    />
                    {cat.name_ar}
                  </Link>
                  <ul className="space-y-1.5 ps-6">
                    {subs.map((sub) => (
                      <li key={sub}>
                        <Link
                          href={`/services?category=${cat.slug}&q=${encodeURIComponent(sub)}`}
                          onClick={() => setOpen(false)}
                          className="block text-xs text-[var(--text-muted)] transition hover:text-[var(--accent)]"
                        >
                          {sub}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
