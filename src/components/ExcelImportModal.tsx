import React, { useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import type { Classroom, School, Student } from '../types/school';
import { formatDateVi } from '../utils/academics';
import {
  buildClassImportTemplateRows,
  buildStudentImportTemplateRows,
  CLASS_IMPORT_HEADERS,
  formatParsedSlotsSummary,
  parseClassImportRows,
  parseStudentImportRows,
  STUDENT_IMPORT_HEADERS,
  type ClassImportPreview,
  type ClassImportRowResult,
  type StudentImportPreview,
  type StudentImportRowResult,
} from '../utils/excelImport';

export type ExcelImportMode = 'classes' | 'students';

interface ExcelImportModalProps {
  mode: ExcelImportMode;
  schools: School[];
  classes: Classroom[];
  students: Student[];
  preferredSchoolId?: string;
  preferredClassId?: string;
  onClose: () => void;
  onImportClasses: (
    rows: ClassImportRowResult[],
  ) => Promise<{ importedClasses: number; importedSlots: number }>;
  onImportStudents: (
    rows: StudentImportRowResult[],
  ) => Promise<{ importedStudents: number }>;
}

export function ExcelImportModal({
  mode,
  schools,
  classes,
  students,
  preferredSchoolId,
  preferredClassId,
  onClose,
  onImportClasses,
  onImportStudents,
}: ExcelImportModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [fileName, setFileName] = useState<string>('');
  const [readError, setReadError] = useState<string | null>(null);
  const [classPreview, setClassPreview] = useState<ClassImportPreview | null>(null);
  const [studentPreview, setStudentPreview] = useState<StudentImportPreview | null>(null);
  const [showDuplicatePopup, setShowDuplicatePopup] = useState<boolean>(false);
  const [isImporting, setIsImporting] = useState<boolean>(false);

  const isClassesMode = mode === 'classes';
  const activePreview = isClassesMode ? classPreview : studentPreview;
  const validCount = activePreview?.validRows.length ?? 0;
  const duplicateCount = activePreview?.duplicateRows.length ?? 0;
  const invalidCount = activePreview?.invalidRows.length ?? 0;
  const totalCount = activePreview?.rows.length ?? 0;

  const preferredSchool = schools.find((s) => s.id === preferredSchoolId);
  const preferredClass = classes.find((c) => c.id === preferredClassId);

  const handleDownloadTemplate = () => {
    const aoa = isClassesMode
      ? buildClassImportTemplateRows(schools, preferredSchoolId)
      : buildStudentImportTemplateRows(
          schools,
          classes,
          preferredSchoolId,
          preferredClassId,
        );
    const worksheet = XLSX.utils.aoa_to_sheet(aoa);
    worksheet['!cols'] = isClassesMode
      ? [
          { wch: 16 },
          { wch: 16 },
          { wch: 14 },
          { wch: 16 },
          { wch: 16 },
          { wch: 46 },
        ]
      : [
          { wch: 16 },
          { wch: 16 },
          { wch: 24 },
          { wch: 15 },
          { wch: 24 },
          { wch: 20 },
          { wch: 28 },
        ];
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(
      workbook,
      worksheet,
      isClassesMode ? 'Mau_Import_Lop' : 'Mau_Import_HocSinh',
    );
    XLSX.writeFile(
      workbook,
      isClassesMode ? 'Mau_Import_DanhSach_Lop.xlsx' : 'Mau_Import_DanhSach_HocSinh.xlsx',
    );
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    setReadError(null);
    setShowDuplicatePopup(false);

    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: 'array', cellDates: false });
      const firstSheetName = workbook.SheetNames[0];
      if (!firstSheetName) {
        setReadError('File Excel không có trang tính (sheet) nào.');
        setClassPreview(null);
        setStudentPreview(null);
        return;
      }

      const sheet = workbook.Sheets[firstSheetName];
      const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
        defval: '',
        raw: true,
      });

      if (isClassesMode) {
        const parsed = parseClassImportRows(rawRows, schools, classes);
        setClassPreview(parsed);
        setStudentPreview(null);
      } else {
        const parsed = parseStudentImportRows(rawRows, schools, classes, students);
        setStudentPreview(parsed);
        setClassPreview(null);
      }
    } catch {
      setReadError(
        'Không thể đọc file Excel. Vui lòng chọn đúng định dạng .xlsx, .xls hoặc .csv hợp lệ.',
      );
      setClassPreview(null);
      setStudentPreview(null);
    } finally {
      // Allow re-uploading the same filename after user edits it
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const executeImport = async () => {
    if (!activePreview || validCount === 0) return;
    setIsImporting(true);
    try {
      if (isClassesMode && classPreview) {
        await onImportClasses(classPreview.validRows);
      } else if (!isClassesMode && studentPreview) {
        await onImportStudents(studentPreview.validRows);
      }
      setShowDuplicatePopup(false);
      onClose();
    } finally {
      setIsImporting(false);
    }
  };

  const handleConfirmImportClick = async () => {
    if (!activePreview || activePreview.fileError) return;
    // Show duplicate warning popup whenever any duplicate row is detected
    if (duplicateCount > 0) {
      setShowDuplicatePopup(true);
      return;
    }
    if (validCount > 0) {
      await executeImport();
    }
  };

  const handleResetFile = () => {
    setFileName('');
    setReadError(null);
    setClassPreview(null);
    setStudentPreview(null);
    setShowDuplicatePopup(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="excel-import-title"
    >
      <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden shadow-xl">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-start justify-between gap-3 shrink-0">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2
                id="excel-import-title"
                className="font-display text-base sm:text-lg font-bold text-slate-900"
              >
                {isClassesMode
                  ? 'Import danh sách lớp vào trường từ Excel'
                  : 'Import danh sách học sinh vào lớp từ Excel'}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {isClassesMode
                  ? 'Cột bắt buộc: Mã trường, Mã lớp, Tên lớp, Ngày bắt đầu, Ngày kết thúc, Thời khóa biểu.'
                  : 'Cột bắt buộc: Mã trường, Mã lớp, Tên học sinh, Ngày sinh, Tên phụ huynh, Số điện thoại liên hệ, Email liên hệ.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cửa sổ import Excel"
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          {/* Upload & Template Bar */}
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1 text-xs text-slate-600">
                <div className="font-semibold text-slate-800">
                  Bước 1: Tải file Excel mẫu và điền danh sách
                </div>
                {isClassesMode ? (
                  <p>
                    Định dạng thời khóa biểu:{' '}
                    <span className="font-mono text-slate-800">
                      Thứ 2 08:00-10:00 (2 tiết)
                    </span>{' '}
                    hoặc nhiều buổi cách nhau bằng dấu{' '}
                    <span className="font-mono text-slate-800">;</span> (ví dụ:{' '}
                    <span className="font-mono text-slate-800">
                      T2 08:00-09:00 (1 tiết); T3 08:00-09:00 (1 tiết)
                    </span>
                    ).
                    {preferredSchool && (
                      <>
                        {' '}
                        Mã trường hiện tại:{' '}
                        <strong className="font-mono text-blue-800">
                          {preferredSchool.code}
                        </strong>
                        .
                      </>
                    )}
                  </p>
                ) : (
                  <p>
                    Hệ thống tự khớp lớp theo <strong>Mã lớp</strong> (hoặc Tên lớp) trong đúng{' '}
                    <strong>Mã trường</strong>.
                    {preferredSchool && preferredClass && (
                      <>
                        {' '}
                        Gợi ý lớp hiện tại:{' '}
                        <strong className="font-mono text-blue-800">
                          {preferredSchool.code}
                        </strong>{' '}
                        /{' '}
                        <strong className="font-mono text-blue-800">
                          {preferredClass.code ?? preferredClass.name}
                        </strong>
                        .
                      </>
                    )}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={handleDownloadTemplate}
                className="min-h-[40px] px-3.5 py-2 rounded-xl border border-emerald-200 bg-white hover:bg-emerald-50 text-emerald-800 text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
              >
                <Download className="w-4 h-4" />
                <span>Tải file Excel mẫu</span>
              </button>
            </div>

            {/* File Input Trigger */}
            <div className="pt-3 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <input
                  ref={fileInputRef}
                  id="excel-import-file-input"
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={handleFileChange}
                  className="sr-only"
                />
                <label
                  htmlFor="excel-import-file-input"
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-blue-800 hover:bg-blue-900 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap transition-colors"
                >
                  <Upload className="w-4 h-4" />
                  <span>{fileName ? 'Chọn file Excel khác' : 'Chọn file Excel (.xlsx)'}</span>
                </label>
                <div className="text-xs text-slate-600 truncate">
                  {fileName ? (
                    <span>
                      Đã chọn: <strong className="text-slate-900">{fileName}</strong>
                    </span>
                  ) : (
                    <span>Chấp nhận tệp .xlsx, .xls hoặc .csv</span>
                  )}
                </div>
              </div>

              {fileName && (
                <button
                  type="button"
                  onClick={handleResetFile}
                  className="text-xs font-medium text-slate-500 hover:text-slate-800 self-start sm:self-auto whitespace-nowrap"
                >
                  Xóa file đã chọn
                </button>
              )}
            </div>
          </div>

          {/* Expected Columns Quick Reference */}
          {!activePreview && !readError && (
            <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2.5">
              <div className="text-xs font-semibold text-slate-800">
                Cấu trúc cột trong file Excel ({isClassesMode ? '6 cột' : '7 cột'})
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border border-slate-200 text-slate-700">
                      {(isClassesMode ? CLASS_IMPORT_HEADERS : STUDENT_IMPORT_HEADERS).map(
                        (col) => (
                          <th key={col} className="py-2 px-3 font-semibold whitespace-nowrap">
                            {col}
                          </th>
                        ),
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-x border-b border-slate-200 text-slate-600 font-mono">
                      {(isClassesMode
                        ? buildClassImportTemplateRows(schools, preferredSchoolId)[1]
                        : buildStudentImportTemplateRows(
                            schools,
                            classes,
                            preferredSchoolId,
                            preferredClassId,
                          )[1]
                      ).map((val, idx) => (
                        <td key={idx} className="py-2 px-3 whitespace-nowrap">
                          {val}
                        </td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              </div>
              <p className="text-xs text-slate-500">
                Khi import, hệ thống sẽ tự động nhận những dòng có thông số hợp lệ, bỏ qua dòng thiếu/sai định dạng và hiển thị popup cảnh báo nếu phát hiện trùng lặp.
              </p>
            </div>
          )}

          {/* File Read / Header Error */}
          {(readError || activePreview?.fileError) && (
            <div
              role="alert"
              className="bg-rose-50 border border-rose-200 rounded-2xl p-4 flex items-start gap-2.5 text-sm text-rose-800"
            >
              <XCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <span>{readError ?? activePreview?.fileError}</span>
            </div>
          )}

          {/* Validation Summary & Preview Table */}
          {activePreview && !activePreview.fileError && (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-3">
                <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-3">
                  <div className="text-xs font-medium text-emerald-800 flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Hợp lệ (sẽ import)</span>
                  </div>
                  <div className="font-mono tabular-nums text-xl font-bold text-emerald-900 mt-1">
                    {validCount}
                  </div>
                </div>

                <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-3">
                  <div className="text-xs font-medium text-amber-800 flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>Trùng lặp (cảnh báo)</span>
                  </div>
                  <div className="font-mono tabular-nums text-xl font-bold text-amber-900 mt-1">
                    {duplicateCount}
                  </div>
                </div>

                <div className="bg-rose-50/70 border border-rose-200 rounded-xl p-3">
                  <div className="text-xs font-medium text-rose-800 flex items-center gap-1.5">
                    <XCircle className="w-3.5 h-3.5" />
                    <span>Sai thông số (bỏ qua)</span>
                  </div>
                  <div className="font-mono tabular-nums text-xl font-bold text-rose-900 mt-1">
                    {invalidCount}
                  </div>
                </div>
              </div>

              {duplicateCount > 0 && (
                <div
                  role="status"
                  className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 text-xs sm:text-sm text-amber-900 flex items-center gap-2"
                >
                  <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
                  <span>
                    Phát hiện <strong>{duplicateCount}</strong> dòng trùng lặp trong file Excel. Nhấn nút Import bên dưới để xem popup cảnh báo chi tiết trước khi xác nhận.
                  </span>
                </div>
              )}

              {/* Preview Table */}
              <div className="border border-slate-200 rounded-2xl overflow-hidden">
                <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs text-slate-600">
                  <span className="font-semibold text-slate-800">
                    Xem trước dữ liệu kiểm tra ({totalCount} dòng)
                  </span>
                  <span>Chỉ những dòng đạt trạng thái Hợp lệ mới được lưu vào hệ thống</span>
                </div>
                <div className="overflow-x-auto max-h-[300px] overflow-y-auto">
                  {isClassesMode && classPreview ? (
                    <table className="w-full text-left border-collapse text-xs">
                      <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-slate-600">
                        <tr>
                          <th className="py-2.5 px-3">Dòng</th>
                          <th className="py-2.5 px-3">Trạng thái</th>
                          <th className="py-2.5 px-3">Mã trường</th>
                          <th className="py-2.5 px-3">Mã lớp</th>
                          <th className="py-2.5 px-3">Tên lớp</th>
                          <th className="py-2.5 px-3">Thời gian</th>
                          <th className="py-2.5 px-3">Thời khóa biểu / Ghi chú</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {classPreview.rows.map((row) => (
                          <tr
                            key={row.rowNumber}
                            className={
                              row.status === 'duplicate'
                                ? 'bg-amber-50/40'
                                : row.status === 'invalid'
                                  ? 'bg-rose-50/40'
                                  : 'bg-white'
                            }
                          >
                            <td className="py-2.5 px-3 font-mono text-slate-500">
                              #{row.rowNumber}
                            </td>
                            <td className="py-2.5 px-3 whitespace-nowrap font-semibold">
                              {row.status === 'valid' ? (
                                <span className="text-emerald-700">Hợp lệ</span>
                              ) : row.status === 'duplicate' ? (
                                <span className="text-amber-700">Trùng lặp</span>
                              ) : (
                                <span className="text-rose-700">Sai thông số</span>
                              )}
                            </td>
                            <td className="py-2.5 px-3 font-mono text-slate-800 whitespace-nowrap">
                              {row.schoolCode || '—'}
                            </td>
                            <td className="py-2.5 px-3 font-mono text-slate-800 whitespace-nowrap">
                              {row.classCode || '—'}
                            </td>
                            <td className="py-2.5 px-3 font-semibold text-slate-900 whitespace-nowrap">
                              {row.className || '—'}
                            </td>
                            <td className="py-2.5 px-3 font-mono text-slate-700 whitespace-nowrap">
                              {row.startDate ? formatDateVi(row.startDate) : '—'} –{' '}
                              {row.endDate ? formatDateVi(row.endDate) : '—'}
                            </td>
                            <td className="py-2.5 px-3 min-w-[220px]">
                              {row.status === 'valid' ? (
                                <span className="text-slate-700">
                                  {formatParsedSlotsSummary(row.parsedSlots)}
                                </span>
                              ) : row.status === 'duplicate' ? (
                                <span className="text-amber-800 font-medium">
                                  {row.duplicateReason}
                                </span>
                              ) : (
                                <span className="text-rose-700">
                                  {row.errors.join(' ')}
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ) : studentPreview ? (
                    <table className="w-full text-left border-collapse text-xs">
                      <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-slate-600">
                        <tr>
                          <th className="py-2.5 px-3">Dòng</th>
                          <th className="py-2.5 px-3">Trạng thái</th>
                          <th className="py-2.5 px-3">Trường / Lớp</th>
                          <th className="py-2.5 px-3">Tên học sinh</th>
                          <th className="py-2.5 px-3">Ngày sinh</th>
                          <th className="py-2.5 px-3">Phụ huynh &amp; Liên hệ</th>
                          <th className="py-2.5 px-3">Ghi chú kiểm tra</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {studentPreview.rows.map((row) => (
                          <tr
                            key={row.rowNumber}
                            className={
                              row.status === 'duplicate'
                                ? 'bg-amber-50/40'
                                : row.status === 'invalid'
                                  ? 'bg-rose-50/40'
                                  : 'bg-white'
                            }
                          >
                            <td className="py-2.5 px-3 font-mono text-slate-500">
                              #{row.rowNumber}
                            </td>
                            <td className="py-2.5 px-3 whitespace-nowrap font-semibold">
                              {row.status === 'valid' ? (
                                <span className="text-emerald-700">Hợp lệ</span>
                              ) : row.status === 'duplicate' ? (
                                <span className="text-amber-700">Trùng lặp</span>
                              ) : (
                                <span className="text-rose-700">Sai thông số</span>
                              )}
                            </td>
                            <td className="py-2.5 px-3 whitespace-nowrap">
                              <div className="font-mono text-slate-800">{row.schoolCode || '—'}</div>
                              <div className="text-slate-500">{row.className ? `Lớp ${row.className}` : row.classCode || '—'}</div>
                            </td>
                            <td className="py-2.5 px-3 font-semibold text-slate-900 whitespace-nowrap">
                              {row.fullName || '—'}
                            </td>
                            <td className="py-2.5 px-3 font-mono text-slate-700 whitespace-nowrap">
                              {row.dateOfBirth ? formatDateVi(row.dateOfBirth) : '—'}
                            </td>
                            <td className="py-2.5 px-3">
                              <div className="text-slate-800 font-medium">{row.parentName || '—'}</div>
                              <div className="text-slate-500 font-mono">
                                {row.parentPhone || '—'} · {row.parentEmail || '—'}
                              </div>
                            </td>
                            <td className="py-2.5 px-3 min-w-[200px]">
                              {row.status === 'valid' ? (
                                <span className="text-emerald-700">Sẵn sàng thêm vào lớp</span>
                              ) : row.status === 'duplicate' ? (
                                <span className="text-amber-800 font-medium">
                                  {row.duplicateReason}
                                </span>
                              ) : (
                                <span className="text-rose-700">
                                  {row.errors.join(' ')}
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ) : null}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-4 border-t border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
          <div className="text-xs text-slate-500">
            {activePreview && !activePreview.fileError ? (
              <span>
                Tổng <strong>{totalCount}</strong> dòng: <strong className="text-emerald-700">{validCount}</strong> hợp lệ
                {duplicateCount > 0 && (
                  <>
                    {' '}
                    · <strong className="text-amber-700">{duplicateCount}</strong> trùng lặp
                  </>
                )}
                {invalidCount > 0 && (
                  <>
                    {' '}
                    · <strong className="text-rose-700">{invalidCount}</strong> sai thông số
                  </>
                )}
              </span>
            ) : (
              <span>Vui lòng chọn file Excel để kiểm tra dữ liệu trước khi import.</span>
            )}
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Đóng
            </button>
            <button
              type="button"
              disabled={
                isImporting ||
                !activePreview ||
                Boolean(activePreview.fileError) ||
                (validCount === 0 && duplicateCount === 0)
              }
              onClick={handleConfirmImportClick}
              className="min-h-[42px] px-5 py-2 rounded-xl bg-blue-800 hover:bg-blue-900 text-white text-sm font-semibold inline-flex items-center gap-1.5 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Upload className="w-4 h-4" />
              <span>
                {isImporting
                  ? 'Đang import...'
                  : validCount > 0
                    ? `Import ${validCount} ${isClassesMode ? 'lớp' : 'học sinh'} hợp lệ`
                    : `Xem cảnh báo (${duplicateCount} dòng trùng)`}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* DUPLICATE WARNING POPUP */}
      {showDuplicatePopup && activePreview && (
        <div
          className="fixed inset-0 z-[60] bg-slate-900/60 flex items-center justify-center p-4"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="duplicate-warning-title"
          aria-describedby="duplicate-warning-desc"
        >
          <div className="bg-white border border-amber-200 rounded-2xl w-full max-w-xl shadow-2xl overflow-hidden">
            <div className="px-5 py-4 bg-amber-50 border-b border-amber-200 flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3
                  id="duplicate-warning-title"
                  className="font-display text-base font-bold text-amber-950"
                >
                  {isClassesMode
                    ? 'Cảnh báo trùng tên / mã lớp khi import'
                    : 'Cảnh báo trùng học sinh khi import'}
                </h3>
                <p id="duplicate-warning-desc" className="text-xs text-amber-900 mt-1 leading-relaxed">
                  Phát hiện <strong>{duplicateCount}</strong>{' '}
                  {isClassesMode
                    ? 'lớp bị trùng tên hoặc trùng mã lớp đã tồn tại (hoặc lặp lại trong file).'
                    : 'học sinh bị trùng tên trong lớp đích (hoặc lặp lại trong file).'}{' '}
                  {validCount > 0
                    ? `Bạn có muốn bỏ qua các dòng trùng này và tiếp tục import ${validCount} ${isClassesMode ? 'lớp' : 'học sinh'} hợp lệ không?`
                    : 'Không có dòng mới hợp lệ nào để import. Vui lòng kiểm tra và chỉnh sửa lại file Excel.'}
                </p>
              </div>
            </div>

            <div className="p-4 max-h-60 overflow-y-auto divide-y divide-slate-100">
              {isClassesMode && classPreview
                ? classPreview.duplicateRows.map((dup) => (
                    <div key={dup.rowNumber} className="py-2.5 text-xs space-y-0.5">
                      <div className="font-semibold text-slate-900">
                        Dòng #{dup.rowNumber}: Lớp {dup.className} ({dup.classCode}) · {dup.schoolCode}
                      </div>
                      <div className="text-amber-800">{dup.duplicateReason}</div>
                    </div>
                  ))
                : studentPreview?.duplicateRows.map((dup) => (
                    <div key={dup.rowNumber} className="py-2.5 text-xs space-y-0.5">
                      <div className="font-semibold text-slate-900">
                        Dòng #{dup.rowNumber}: {dup.fullName} · Lớp {dup.className ?? dup.classCode} ({dup.schoolCode})
                      </div>
                      <div className="text-amber-800">{dup.duplicateReason}</div>
                    </div>
                  ))}
            </div>

            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowDuplicatePopup(false)}
                className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm font-medium text-slate-700 hover:bg-slate-50 sm:whitespace-nowrap"
              >
                {validCount > 0 ? 'Hủy để kiểm tra lại file' : 'Đã hiểu, đóng cảnh báo'}
              </button>
              {validCount > 0 && (
                <button
                  type="button"
                  disabled={isImporting}
                  onClick={executeImport}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs sm:text-sm font-semibold transition-colors disabled:opacity-50 sm:whitespace-nowrap"
                >
                  {isImporting
                    ? 'Đang import...'
                    : `Bỏ qua dòng trùng & Import ${validCount} ${isClassesMode ? 'lớp' : 'học sinh'}`}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
