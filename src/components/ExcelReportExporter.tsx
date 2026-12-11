import React, { useEffect, useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import { Check, FileSpreadsheet } from 'lucide-react';
import type { Classroom, LessonSessionLog, School } from '../types/school';
import { formatDateVi, getSessionLabel } from '../utils/academics';
import { buildLessonExcelRows, EXCEL_REPORT_HEADERS } from '../utils/schedules';

interface ExcelReportExporterProps {
  schools: School[];
  classes: Classroom[];
  lessonLogs: LessonSessionLog[];
  defaultClassIds?: string[];
  title?: string;
  subtitle?: string;
  compact?: boolean;
}

export function ExcelReportExporter({
  schools,
  classes,
  lessonLogs,
  defaultClassIds,
  title = 'Xuất báo cáo giảng dạy Tiếng Anh GVNN (Excel .xlsx)',
  subtitle = 'Chọn một lớp hoặc nhiều lớp cùng khoảng thời gian để xuất bảng nhật ký buổi học Tiếng Anh theo mẫu chuẩn.',
  compact = false,
}: ExcelReportExporterProps) {
  const [scopeMode, setScopeMode] = useState<'single' | 'multiple'>(
    defaultClassIds && defaultClassIds.length === 1 ? 'single' : 'multiple',
  );
  const [singleClassId, setSingleClassId] = useState<string>(
    defaultClassIds?.[0] ?? classes[0]?.id ?? '',
  );
  const [multiClassIds, setMultiClassIds] = useState<string[]>(() =>
    defaultClassIds && defaultClassIds.length > 0
      ? defaultClassIds
      : classes.map((c) => c.id),
  );
  const [schoolFilter, setSchoolFilter] = useState<string>('all');
  const [fromDate, setFromDate] = useState<string>('2026-11-25');
  const [toDate, setToDate] = useState<string>('2026-12-31');
  const [exportFeedback, setExportFeedback] = useState<string | null>(null);

  // Keep selections synced if classes prop changes
  useEffect(() => {
    const validIds = new Set(classes.map((c) => c.id));
    if (classes.length > 0 && !validIds.has(singleClassId)) {
      setSingleClassId(classes[0].id);
    }
    setMultiClassIds((prev) => {
      const kept = prev.filter((id) => validIds.has(id));
      return kept.length > 0 ? kept : classes.map((c) => c.id);
    });
  }, [classes, singleClassId]);

  const distinctSchools = useMemo(() => {
    const ids = new Set(classes.map((c) => c.schoolId));
    return schools.filter((s) => ids.has(s.id));
  }, [classes, schools]);

  const visibleMultiClasses = useMemo(
    () =>
      schoolFilter === 'all'
        ? classes
        : classes.filter((c) => c.schoolId === schoolFilter),
    [classes, schoolFilter],
  );

  const effectiveClassIds = useMemo(() => {
    if (scopeMode === 'single') {
      return singleClassId ? [singleClassId] : [];
    }
    const visibleSet = new Set(visibleMultiClasses.map((c) => c.id));
    return multiClassIds.filter((id) => visibleSet.has(id));
  }, [scopeMode, singleClassId, multiClassIds, visibleMultiClasses]);

  const rows = useMemo(
    () =>
      buildLessonExcelRows({
        logs: lessonLogs,
        schools,
        classes,
        selectedClassIds: effectiveClassIds,
        fromDate,
        toDate,
      }),
    [lessonLogs, schools, classes, effectiveClassIds, fromDate, toDate],
  );

  const toggleClassSelection = (classId: string) => {
    setExportFeedback(null);
    setMultiClassIds((prev) =>
      prev.includes(classId) ? prev.filter((id) => id !== classId) : [...prev, classId],
    );
  };

  const handleSelectAllVisible = () => {
    setExportFeedback(null);
    const next = new Set(multiClassIds);
    for (const c of visibleMultiClasses) {
      next.add(c.id);
    }
    setMultiClassIds(Array.from(next));
  };

  const handleClearVisible = () => {
    setExportFeedback(null);
    const visibleSet = new Set(visibleMultiClasses.map((c) => c.id));
    setMultiClassIds((prev) => prev.filter((id) => !visibleSet.has(id)));
  };

  const handleExportExcel = () => {
    if (rows.length === 0) return;

    const sheetData: Array<Array<string | number>> = [
      [...EXCEL_REPORT_HEADERS],
      ...rows.map((r) => [
        r.stt,
        r.periodLabel,
        r.schoolName,
        r.className,
        r.lessonContent,
        r.generalComment,
      ]),
    ];

    const worksheet = XLSX.utils.aoa_to_sheet(sheetData);
    worksheet['!cols'] = [
      { wch: 6 },
      { wch: 22 },
      { wch: 32 },
      { wch: 12 },
      { wch: 48 },
      { wch: 48 },
    ];

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'BaoCaoGiangDay');

    const scopeSuffix =
      scopeMode === 'single'
        ? (classes.find((c) => c.id === singleClassId)?.name ?? 'lop').replace(/\s+/g, '')
        : `${effectiveClassIds.length}lop`;
    const filename = `bao-cao-giang-day-${scopeSuffix}-${fromDate}_${toDate}.xlsx`;

    XLSX.writeFile(workbook, filename);
    setExportFeedback(
      `Đã xuất báo cáo Excel "${filename}" (${rows.length} buổi học).`,
    );
  };

  return (
    <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
      <div className={`${compact ? 'p-4' : 'px-5 py-4'} border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3`}>
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900">
            {title}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
        </div>

        <button
          type="button"
          onClick={handleExportExcel}
          disabled={rows.length === 0}
          className="min-h-[42px] px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:bg-slate-200 disabled:text-slate-500 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-colors"
        >
          <FileSpreadsheet className="w-4 h-4" />
          <span>Xuất Excel (.xlsx)</span>
        </button>
      </div>

      {/* Filter Controls */}
      <div className={`${compact ? 'p-4' : 'p-5'} bg-slate-50/70 border-b border-slate-200 space-y-4`}>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
          {/* Scope Mode */}
          <div className="lg:col-span-4">
            <span className="block text-xs font-medium text-slate-600 mb-1.5">
              Phạm vi xuất báo cáo
            </span>
            <div className="inline-flex items-center p-1 bg-slate-200/70 rounded-xl w-full sm:w-auto">
              <button
                type="button"
                onClick={() => {
                  setScopeMode('single');
                  setExportFeedback(null);
                }}
                className={`flex-1 sm:flex-initial min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  scopeMode === 'single'
                    ? 'bg-white text-blue-800 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Từng lớp
              </button>
              <button
                type="button"
                onClick={() => {
                  setScopeMode('multiple');
                  setExportFeedback(null);
                }}
                className={`flex-1 sm:flex-initial min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  scopeMode === 'multiple'
                    ? 'bg-white text-blue-800 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Nhiều lớp ({effectiveClassIds.length})
              </button>
            </div>
          </div>

          {/* Date Range */}
          <div className="lg:col-span-4">
            <label
              htmlFor="excel-from-date"
              className="block text-xs font-medium text-slate-600 mb-1.5"
            >
              Từ ngày
            </label>
            <input
              id="excel-from-date"
              type="date"
              value={fromDate}
              onChange={(e) => {
                setFromDate(e.target.value);
                setExportFeedback(null);
              }}
              className="w-full min-h-[42px] px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-700/20"
            />
          </div>

          <div className="lg:col-span-4">
            <label
              htmlFor="excel-to-date"
              className="block text-xs font-medium text-slate-600 mb-1.5"
            >
              Đến ngày
            </label>
            <input
              id="excel-to-date"
              type="date"
              value={toDate}
              onChange={(e) => {
                setToDate(e.target.value);
                setExportFeedback(null);
              }}
              className="w-full min-h-[42px] px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-700/20"
            />
          </div>
        </div>

        {/* Single-Class Picker or Multi-Class Checkbox Picker */}
        {scopeMode === 'single' ? (
          <div className="max-w-md">
            <label
              htmlFor="excel-single-class"
              className="block text-xs font-medium text-slate-600 mb-1.5"
            >
              Chọn lớp học cần xuất
            </label>
            <select
              id="excel-single-class"
              value={singleClassId}
              onChange={(e) => {
                setSingleClassId(e.target.value);
                setExportFeedback(null);
              }}
              className="w-full min-h-[42px] px-3.5 py-2 bg-white border border-slate-200 rounded-xl text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-700/20"
            >
              {classes.map((cls) => {
                const sch = schools.find((s) => s.id === cls.schoolId);
                return (
                  <option key={cls.id} value={cls.id}>
                    Lớp {cls.name} — {sch?.name ?? ''}
                  </option>
                );
              })}
            </select>
          </div>
        ) : (
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-slate-600">
                  Chọn các lớp đưa vào báo cáo:
                </span>
                {distinctSchools.length > 1 && (
                  <select
                    aria-label="Lọc trường cho báo cáo Excel"
                    value={schoolFilter}
                    onChange={(e) => setSchoolFilter(e.target.value)}
                    className="min-h-[34px] px-2.5 py-1 bg-white border border-slate-200 rounded-lg text-xs text-slate-700"
                  >
                    <option value="all">Tất cả trường ({distinctSchools.length})</option>
                    {distinctSchools.map((sch) => (
                      <option key={sch.id} value={sch.id}>
                        {sch.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="flex items-center gap-3 text-xs">
                <button
                  type="button"
                  onClick={handleSelectAllVisible}
                  className="font-semibold text-blue-800 hover:underline"
                >
                  Chọn tất cả
                </button>
                <span className="text-slate-300" aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={handleClearVisible}
                  className="font-medium text-slate-500 hover:text-slate-800 hover:underline"
                >
                  Bỏ chọn
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
              {visibleMultiClasses.map((cls) => {
                const checked = multiClassIds.includes(cls.id);
                const sch = schools.find((s) => s.id === cls.schoolId);
                return (
                  <label
                    key={cls.id}
                    className={`min-h-[44px] px-3 py-2 rounded-xl border cursor-pointer flex items-center gap-2.5 transition-colors ${
                      checked
                        ? 'bg-blue-50/70 border-blue-700/40 text-slate-900'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleClassSelection(cls.id)}
                      className="w-4 h-4 accent-blue-800 rounded shrink-0"
                    />
                    <span className="min-w-0">
                      <span className="block text-xs font-semibold text-slate-900 truncate">
                        Lớp {cls.name}
                      </span>
                      <span className="block text-[11px] text-slate-500 truncate">
                        {sch?.name ?? '—'}
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>
          </div>
        )}

        {exportFeedback && (
          <div
            role="status"
            className="flex items-center gap-2 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl px-3.5 py-2.5"
          >
            <Check className="w-4 h-4 shrink-0 text-emerald-700" />
            <span>{exportFeedback}</span>
          </div>
        )}
      </div>

      {/* Preview Table matching exact Excel columns */}
      <div className="px-5 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
        <span>
          Xem trước mẫu Excel (<span className="font-mono tabular-nums font-semibold text-slate-800">{rows.length}</span> buổi học phù hợp)
        </span>
        <span>
          Khoảng thời gian: {fromDate ? formatDateVi(fromDate) : '—'} – {toDate ? formatDateVi(toDate) : '—'}
        </span>
      </div>

      {rows.length === 0 ? (
        <div className="p-8 text-center space-y-1.5">
          <p className="text-sm font-medium text-slate-700">
            Chưa có nhật ký buổi học nào khớp bộ lọc đã chọn
          </p>
          <p className="text-xs text-slate-500">
            Hãy mở rộng khoảng thời gian hoặc chọn thêm lớp học có ghi nhận điểm danh &amp; nội dung bài học.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 bg-slate-50/70">
                <th className="py-3 px-4 w-12 text-center">STT</th>
                <th className="py-3 px-4 whitespace-nowrap">Tiết học số bao nhiêu</th>
                <th className="py-3 px-4 whitespace-nowrap">Tên trường</th>
                <th className="py-3 px-4 whitespace-nowrap">Tên lớp</th>
                <th className="py-3 px-4 min-w-[240px]">Nội dung bài học</th>
                <th className="py-3 px-4 min-w-[240px]">Nhận xét chung</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {rows.map((row) => (
                <tr key={`${row.classId}_${row.date}_${row.session}_${row.stt}`} className="hover:bg-slate-50/60 align-top">
                  <td className="py-3 px-4 text-center font-mono tabular-nums text-xs text-slate-500">
                    {row.stt}
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <div className="font-semibold text-blue-800">{row.periodLabel}</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      {formatDateVi(row.date)} · {getSessionLabel(row.session)}
                    </div>
                  </td>
                  <td className="py-3 px-4 text-slate-700 whitespace-nowrap">{row.schoolName}</td>
                  <td className="py-3 px-4 font-semibold text-slate-900 whitespace-nowrap">{row.className}</td>
                  <td className="py-3 px-4 text-slate-800 leading-relaxed">
                    {row.lessonContent || <span className="text-slate-400 italic">Chưa ghi nội dung</span>}
                  </td>
                  <td className="py-3 px-4 text-slate-600 leading-relaxed">
                    {row.generalComment || <span className="text-slate-400 italic">Chưa có nhận xét</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
