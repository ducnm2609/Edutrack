import React, { useState } from 'react';

export interface AttendanceTrendPoint {
  label: string;
  present: number;
  late: number;
  absent: number;
}

export function AttendanceTrendChart({ data }: { data: AttendanceTrendPoint[] }) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (data.length === 0) {
    return (
      <div className="h-56 flex items-center justify-center text-sm text-slate-500">
        Chưa có dữ liệu điểm danh.
      </div>
    );
  }

  const maxVal = Math.max(
    1,
    ...data.map((d) => Math.max(d.present, d.late, d.absent)),
  );
  const ceiling = Math.ceil(maxVal / 2) * 2;

  return (
    <div className="space-y-3">
      {/* Legend */}
      <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-blue-800 inline-block" aria-hidden="true" />
          Có mặt
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-amber-500 inline-block" aria-hidden="true" />
          Đi muộn
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-rose-600 inline-block" aria-hidden="true" />
          Vắng (có/không phép)
        </span>
      </div>

      {/* Chart Area */}
      <div className="relative pt-2">
        <div className="h-52 flex items-end justify-between gap-2 sm:gap-4 border-b border-slate-200 pb-1 relative">
          {/* Horizontal gridlines */}
          <div className="absolute inset-0 pointer-events-none flex flex-col justify-between pb-1">
            {[ceiling, Math.round(ceiling * 0.5), 0].map((tick) => (
              <div key={tick} className="flex items-center gap-2 w-full">
                <span className="w-6 text-[11px] font-mono tabular-nums text-slate-400 text-right shrink-0">
                  {tick}
                </span>
                <div className="flex-1 border-t border-dashed border-slate-100" />
              </div>
            ))}
          </div>

          {/* Bars */}
          <div className="relative z-10 flex-1 pl-8 h-full flex items-end justify-around gap-2">
            {data.map((pt, idx) => {
              const pH = Math.max(pt.present > 0 ? 6 : 0, (pt.present / ceiling) * 100);
              const lH = Math.max(pt.late > 0 ? 6 : 0, (pt.late / ceiling) * 100);
              const aH = Math.max(pt.absent > 0 ? 6 : 0, (pt.absent / ceiling) * 100);
              const isHovered = hoveredIdx === idx;

              return (
                <div
                  key={pt.label}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  className="flex-1 h-full flex flex-col justify-end items-center relative group"
                >
                  {isHovered && (
                    <div className="absolute -top-2 left-1/2 -translate-x-1/2 -translate-y-full z-20 bg-slate-900 text-white text-[11px] rounded-lg px-2.5 py-1.5 whitespace-nowrap shadow-md font-mono tabular-nums">
                      {pt.label}: {pt.present} đúng giờ · {pt.late} muộn · {pt.absent} vắng
                    </div>
                  )}
                  <div className="w-full max-w-[54px] h-full flex items-end justify-center gap-1">
                    <div
                      style={{ height: `${pH}%` }}
                      className="flex-1 bg-blue-800 rounded-t-sm transition-opacity group-hover:opacity-90"
                      title={`Có mặt: ${pt.present}`}
                    />
                    <div
                      style={{ height: `${lH}%` }}
                      className="flex-1 bg-amber-500 rounded-t-sm transition-opacity group-hover:opacity-90"
                      title={`Đi muộn: ${pt.late}`}
                    />
                    <div
                      style={{ height: `${aH}%` }}
                      className="flex-1 bg-rose-600 rounded-t-sm transition-opacity group-hover:opacity-90"
                      title={`Vắng: ${pt.absent}`}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* X-Axis Labels */}
        <div className="pl-8 pt-2 flex items-center justify-around gap-2">
          {data.map((pt) => (
            <div
              key={pt.label}
              className="flex-1 text-center text-xs font-mono tabular-nums text-slate-500"
            >
              {pt.label}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export interface RankDistributionPoint {
  tier: string;
  count: number;
  colorClass: string;
}

export function RankDistributionChart({
  data,
  total,
}: {
  data: RankDistributionPoint[];
  total: number;
}) {
  return (
    <div className="space-y-4 pt-2">
      {data.map((item) => {
        const pct = total > 0 ? Math.round((item.count / total) * 1000) / 10 : 0;
        return (
          <div key={item.tier} className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-800">{item.tier}</span>
              <span className="font-mono tabular-nums text-slate-600">
                <strong className="text-slate-900">{item.count}</strong> HS ({pct.toFixed(1)}%)
              </span>
            </div>
            <div className="h-3 w-full bg-slate-100 rounded-full overflow-hidden">
              <div
                style={{ width: `${Math.max(item.count > 0 ? 4 : 0, pct)}%` }}
                className={`h-full rounded-full ${item.colorClass}`}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export interface SubjectScorePoint {
  subject: string;
  averageScore: number;
  examScore: number;
}

export function SubjectScoreChart({ data }: { data: SubjectScorePoint[] }) {
  if (data.length === 0) return null;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4 text-xs text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-blue-800 inline-block" aria-hidden="true" />
          ĐTB kỹ năng
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-slate-400 inline-block" aria-hidden="true" />
          Điểm thi cuối kỳ
        </span>
      </div>

      <div className="space-y-3.5">
        {data.map((item) => (
          <div key={item.subject} className="grid grid-cols-12 items-center gap-3">
            <div className="col-span-4 sm:col-span-3 text-xs font-medium text-slate-800 truncate">
              {item.subject}
            </div>
            <div className="col-span-6 sm:col-span-7 space-y-1">
              <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden">
                <div
                  style={{ width: `${Math.min(100, item.averageScore * 10)}%` }}
                  className="h-full bg-blue-800 rounded-full"
                />
              </div>
              <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                <div
                  style={{ width: `${Math.min(100, item.examScore * 10)}%` }}
                  className="h-full bg-slate-400 rounded-full"
                />
              </div>
            </div>
            <div className="col-span-2 text-right font-mono tabular-nums text-xs">
              <div className="font-bold text-blue-800">{item.averageScore.toFixed(1)}</div>
              <div className="text-[11px] text-slate-500">{item.examScore.toFixed(1)}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
