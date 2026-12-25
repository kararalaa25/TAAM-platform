import { Check } from "lucide-react";
import { ORDER_STATUS_LABELS } from "@/lib/constants";
import type { OrderStatus } from "@/lib/orders";

const STEPS: { key: OrderStatus; label: string }[] = [
  { key: "awaiting_requirements", label: "المتطلبات" },
  { key: "in_progress", label: "التنفيذ" },
  { key: "delivered", label: "التسليم" },
  { key: "completed", label: "مكتمل" },
];

function getStepIndex(status: OrderStatus): number {
  if (status === "revision") return 1;
  const idx = STEPS.findIndex((s) => s.key === status);
  return idx === -1 ? 1 : idx;
}

export function OrderTimeline({ status }: { status: OrderStatus }) {
  const currentIdx = getStepIndex(status);
  const isSpecial =
    status === "revision" || status === "disputed" || status === "cancelled";

  return (
    <div className="rounded-3xl border border-white/10 bg-[#171717] p-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-white">مراحل تنفيذ الطلب</h2>
        <span
          className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-bold ${
            status === "completed"
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
              : status === "cancelled" || status === "disputed"
                ? "border-red-500/30 bg-red-500/10 text-red-300"
                : "border-[#ec6b2f]/30 bg-[#ec6b2f]/10 text-[#fdba74]"
          }`}
        >
          {ORDER_STATUS_LABELS[status] ?? status}
        </span>
      </div>

      <ol className="grid grid-cols-4 gap-2">
        {STEPS.map((step, idx) => {
          const done = !isSpecial && idx < currentIdx;
          const active =
            status === "completed" ? true : !isSpecial && idx === currentIdx;
          const reached = done || (status === "revision" && idx <= 1) || (status !== "cancelled" && idx < currentIdx);

          return (
            <li key={step.key} className="flex flex-col items-center text-center">
              <div className="flex w-full items-center">
                <div
                  className={`h-0.5 flex-1 ${
                    idx === 0
                      ? "bg-transparent"
                      : reached || active
                        ? "bg-[#ec6b2f]"
                        : "bg-white/10"
                  }`}
                />
                <span
                  className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-xs font-bold ${
                    done || status === "completed"
                      ? "border-[#ec6b2f] bg-[#ec6b2f] text-white"
                      : active
                        ? "border-[#ec6b2f] bg-[#ec6b2f]/15 text-[#ec6b2f]"
                        : "border-white/15 bg-white/[0.03] text-[#a1a1a1]"
                  }`}
                >
                  {done || status === "completed" ? (
                    <Check className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    idx + 1
                  )}
                </span>
                <div
                  className={`h-0.5 flex-1 ${
                    idx === STEPS.length - 1
                      ? "bg-transparent"
                      : reached
                        ? "bg-[#ec6b2f]"
                        : "bg-white/10"
                  }`}
                />
              </div>
              <span
                className={`mt-2 text-xs font-medium ${
                  active || done || status === "completed"
                    ? "text-white"
                    : "text-[#a1a1a1]"
                }`}
              >
                {step.label}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
