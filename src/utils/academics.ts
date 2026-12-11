import type {
  AcademicRank,
  AttendanceRecord,
  AttendanceStatus,
  GradeRecord,
} from '../types/school';

export const ID_PATTERN = /^[a-zA-Z0-9_-]{1,128}$/;
export const CODE_PATTERN = /^[A-Z0-9_-]{2,32}$/;
export const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function isValidBlueprintId(id: string): boolean {
  return ID_PATTERN.test(id);
}

export function isValidCode(code: string): boolean {
  return CODE_PATTERN.test(code.trim().toUpperCase());
}

export function isValidDateStr(dateStr: string): boolean {
  return DATE_PATTERN.test(dateStr);
}

export function clampScore(value: number): number {
  if (!Number.isFinite(value)) return 0;
  const bounded = Math.min(10, Math.max(0, value));
  return Math.round(bounded * 10) / 10;
}

export function isValidScoreValue(value: number): boolean {
  return Number.isFinite(value) && value >= 0 && value <= 10;
}

/**
 * Standard Vietnamese weighted subject average:
 * Oral (1x) + 15-min quiz (1x) + 45-min test (2x) + Semester exam (3x), divided by 7.
 */
export function calculateSubjectAverage(scores: {
  oralScore: number;
  quiz15Score: number;
  test45Score: number;
  examScore: number;
}): number {
  const oral = clampScore(scores.oralScore);
  const quiz15 = clampScore(scores.quiz15Score);
  const test45 = clampScore(scores.test45Score);
  const exam = clampScore(scores.examScore);
  const weighted = (oral + quiz15 + test45 * 2 + exam * 3) / 7;
  return Math.round(weighted * 10) / 10;
}

export function calculateSemesterGpa(
  grades: Pick<GradeRecord, 'averageScore'>[],
): number {
  if (grades.length === 0) return 0;
  const sum = grades.reduce((acc, g) => acc + clampScore(g.averageScore), 0);
  return Math.round((sum / grades.length) * 100) / 100;
}

export function classifyAcademicRank(
  gpa: number,
  subjectAverages?: number[],
): AcademicRank {
  const lowest =
    subjectAverages && subjectAverages.length > 0
      ? Math.min(...subjectAverages)
      : gpa;

  if (gpa >= 8.0 && lowest >= 6.5) return 'Giỏi';
  if (gpa >= 6.5 && lowest >= 5.0) return 'Khá';
  if (gpa >= 5.0 && lowest >= 3.5) return 'Trung bình';
  return 'Yếu';
}

export interface AttendanceSummary {
  total: number;
  present: number;
  late: number;
  excused: number;
  absent: number;
  attendanceRate: number;
}

export function summarizeAttendance(
  records: Pick<AttendanceRecord, 'status'>[],
): AttendanceSummary {
  const counts: Record<AttendanceStatus, number> = {
    present: 0,
    late: 0,
    excused: 0,
    absent: 0,
  };

  for (const r of records) {
    counts[r.status] += 1;
  }

  const total = records.length;
  const attended = counts.present + counts.late;
  const attendanceRate =
    total === 0 ? 100 : Math.round((attended / total) * 1000) / 10;

  return {
    total,
    present: counts.present,
    late: counts.late,
    excused: counts.excused,
    absent: counts.absent,
    attendanceRate,
  };
}

export function getAttendanceStatusLabel(status: AttendanceStatus): string {
  switch (status) {
    case 'present':
      return 'Có mặt';
    case 'late':
      return 'Đi muộn';
    case 'excused':
      return 'Nghỉ có phép';
    case 'absent':
      return 'Vắng không phép';
  }
}

export function getSessionLabel(session: 'morning' | 'afternoon'): string {
  return session === 'morning' ? 'Buổi sáng' : 'Buổi chiều';
}

export function formatDateVi(dateStr: string): string {
  if (!DATE_PATTERN.test(dateStr)) return dateStr;
  const [y, m, d] = dateStr.split('-');
  return `${d}/${m}/${y}`;
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'ET';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export interface ValidationResult {
  valid: boolean;
  errors: Record<string, string>;
}

export function validateSchoolInput(input: {
  name: string;
  code: string;
  address: string;
  principalName: string;
  academicYear: string;
}): ValidationResult {
  const errors: Record<string, string> = {};
  const name = input.name.trim();
  const code = input.code.trim().toUpperCase();
  const address = input.address.trim();
  const principalName = input.principalName.trim();
  const academicYear = input.academicYear.trim();

  if (name.length < 2 || name.length > 160) {
    errors.name = 'Tên trường phải từ 2 đến 160 ký tự.';
  }
  if (!CODE_PATTERN.test(code)) {
    errors.code = 'Mã trường chỉ gồm chữ in hoa, số, gạch ngang (2–32 ký tự).';
  }
  if (address.length < 2 || address.length > 240) {
    errors.address = 'Vui lòng nhập địa chỉ hợp lệ (2–240 ký tự).';
  }
  if (principalName.length < 2 || principalName.length > 120) {
    errors.principalName = 'Vui lòng nhập họ tên Hiệu trưởng (2–120 ký tự).';
  }
  if (academicYear.length < 4 || academicYear.length > 20) {
    errors.academicYear = 'Năm học không hợp lệ (ví dụ: 2026-2027).';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function validateStudentInput(input: {
  studentCode: string;
  fullName: string;
  schoolId: string;
  classId: string;
  dateOfBirth: string;
  parentName: string;
}): ValidationResult {
  const errors: Record<string, string> = {};
  if (!CODE_PATTERN.test(input.studentCode.trim().toUpperCase())) {
    errors.studentCode = 'Mã học sinh chỉ gồm chữ in hoa, số, dấu gạch ngang.';
  }
  if (input.fullName.trim().length < 2 || input.fullName.trim().length > 120) {
    errors.fullName = 'Họ tên học sinh phải từ 2 đến 120 ký tự.';
  }
  if (!input.schoolId) {
    errors.schoolId = 'Vui lòng chọn trường học.';
  }
  if (!input.classId) {
    errors.classId = 'Vui lòng chọn lớp học.';
  }
  if (!DATE_PATTERN.test(input.dateOfBirth)) {
    errors.dateOfBirth = 'Ngày sinh không đúng định dạng YYYY-MM-DD.';
  }
  if (input.parentName.trim().length < 2 || input.parentName.trim().length > 120) {
    errors.parentName = 'Vui lòng nhập họ tên phụ huynh.';
  }
  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

function escapeCsvCell(cell: string | number): string {
  const str = String(cell ?? '');
  const safe = /^[=+\-@]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function buildReportCsv(
  headers: string[],
  rows: Array<Array<string | number>>,
): string {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ];
  return `\uFEFF${lines.join('\n')}`;
}
