"use client";

import type { CountBucket } from "@/types/reports.types";

interface BreakdownCardProps {
  title: string;
  buckets: CountBucket[];
  total: number;
}

export function BreakdownCard({ title, buckets, total }: BreakdownCardProps) {
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-xs">
      <h3 className="text-sm font-bold text-gray-900">{title}</h3>
      {buckets.length === 0 ? (
        <p className="mt-4 text-xs text-gray-400">
          No data for current filters.
        </p>
      ) : (
        <div className="mt-4 space-y-3">
          {buckets.map((bucket) => {
            const pct = total > 0 ? Math.round((bucket.count / total) * 100) : 0;
            return (
              <div key={bucket.label}>
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-gray-700">
                    {bucket.label}
                  </span>
                  <span className="font-semibold text-gray-900">
                    {bucket.count}{" "}
                    <span className="font-normal text-gray-400">({pct}%)</span>
                  </span>
                </div>
                <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-gray-100">
                  <div
                    className="h-full rounded-full bg-[#14532D] transition-all"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
