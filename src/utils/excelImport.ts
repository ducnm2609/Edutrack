import type {
  AttendanceSession,
  Classroom,
  School,
  Student,
  VnDayOfWeek,
} from '../types/school';
import { formatDateVi } from './academics';
import { formatTimeRange, getVnDayLabel } from './schedules';

export const CLASS_IMPORT_HEADERS = [
  'Mã trường',
  'Mã lớp',
  'Tên lớp',
  'Ngày bắt đầu',
  'Ngày kết thúc',
  'Thời khóa biểu',
] as const;

export const STUDENT_IMPORT_HEADERS = [
  'Mã trường',
  'Mã lớp',
  'Tên học sinh',
  'Ngày sinh',
  'Tên phụ huynh',
  'Số điện thoại liên hệ',
  'Email liên hệ',
] as const;

export interface ParsedScheduleSlotInput {
  dayOfWeek: VnDayOfWeek;
  session: AttendanceSession;
  startTime: string;
  endTime: string;
  periodsCount: number;
  subject: string;
}

export type ImportRowStatus = 'valid' | 'duplicate' | 'invalid';

export interface ClassImportRowResult {
  rowNumber: number;
  status: ImportRowStatus;
  schoolCode: string;
  schoolId?: string;
  schoolName?: string;
  classCode: string;
  className: string;
  startDate: string;
  endDate: string;
  scheduleRaw: string;
  parsedSlots: ParsedScheduleSlotInput[];
  errors: string[];
  duplicateReason?: string;
}

export interface ClassImportPreview {
  rows: ClassImportRowResult[];
  validRows: ClassImportRowResult[];
  duplicateRows: ClassImportRowResult[];
  invalidRows: ClassImportRowResult[];
  fileError?: string;
}

export interface StudentImportRowResult {
  rowNumber: number;
  status: ImportRowStatus;
  schoolCode: string;
  schoolId?: string;
  schoolName?: string;
  classCode: string;
  classId?: string;
  className?: string;
  fullName: string;
  dateOfBirth: string;
  gender: 'Nam' | 'Nữ';
  parentName: string;
  parentPhone: string;
  parentEmail: string;
  errors: string[];
  duplicateReason?: string;
}

export interface StudentImportPreview {
  rows: StudentImportRowResult[];
  validRows: StudentImportRowResult[];
  duplicateRows: StudentImportRowResult[];
  invalidRows: StudentImportRowResult[];
  fileError?: string;
}

const CODE_PATTERN = /^[A-Z0-9_-]{2,32}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Strips Vietnamese diacritics and punctuation to match Excel headers flexibly
 * (e.g., "Thời khoá biểu" === "Thời khóa biểu" === "thoi khoa bieu").
 */
export function normalizeHeaderKey(header: string): string {
  return header
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function normalizeCompareText(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toLowerCase();
}

function cellToString(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    const yyyy = value.getUTCFullYear();
    const mm = String(value.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(value.getUTCDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }
  return String(value).trim();
}

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (year < 1950 || year > 2100) return false;
  if (month < 1 || month > 12) return false;
  if (day < 1 || day > 31) return false;
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

/**
 * Parses Excel dates (ISO YYYY-MM-DD, Vietnamese DD/MM/YYYY or DD-MM-YYYY, Date object, or Excel serial number)
 * into canonical YYYY-MM-DD format.
 */
export function parseExcelDate(value: unknown): string | null {
  if (value === null || value === undefined || value === '') return null;

  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    const y = value.getUTCFullYear();
    const m = value.getUTCMonth() + 1;
    const d = value.getUTCDate();
    if (!isValidCalendarDate(y, m, d)) return null;
    return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  }

  if (typeof value === 'number' && Number.isFinite(value) && value > 20000 && value < 80000) {
    // Excel serial date (epoch 1899-12-30 in UTC)
    const utcMs = Date.UTC(1899, 11, 30) + Math.round(value) * 86400000;
    const dt = new Date(utcMs);
    const y = dt.getUTCFullYear();
    const m = dt.getUTCMonth() + 1;
    const d = dt.getUTCDate();
    if (!isValidCalendarDate(y, m, d)) return null;
    return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  }

  const raw = String(value).trim();
  if (!raw) return null;

  // Numeric string representing Excel serial date
  if (/^\d{5}(\.\d+)?$/.test(raw)) {
    return parseExcelDate(Number(raw));
  }

  // ISO: YYYY-MM-DD or YYYY/MM/DD
  const isoMatch = raw.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (isoMatch) {
    const y = Number(isoMatch[1]);
    const m = Number(isoMatch[2]);
    const d = Number(isoMatch[3]);
    if (!isValidCalendarDate(y, m, d)) return null;
    return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  }

  // Vietnamese: DD/MM/YYYY or DD-MM-YYYY or DD.MM.YYYY
  const vnMatch = raw.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  if (vnMatch) {
    const d = Number(vnMatch[1]);
    const m = Number(vnMatch[2]);
    const y = Number(vnMatch[3]);
    if (!isValidCalendarDate(y, m, d)) return null;
    return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  }

  return null;
}

/**
 * Parses Vietnamese timetable strings from Excel into structured schedule slots.
 * Supported examples:
 * - "Thứ 2 08:00-10:00 (2 tiết)"
 * - "T2 08:00-09:00 (1 tiết); T3 08:00-09:00 (1 tiết)"
 * - "Thứ 4 09:00-11:00; Thứ 6 14:00-15:00"
 * - "Thứ 2 sáng 8h00-10h00 (2t)"
 * - "Chủ nhật 14:00-16:00 (2 tiết)"
 */
export function parseScheduleExpression(raw: string): {
  slots: ParsedScheduleSlotInput[];
  error?: string;
} {
  const cleaned = raw.trim();
  if (!cleaned) {
    return { slots: [], error: 'Thiếu thông tin thời khóa biểu.' };
  }

  const segments = cleaned
    .split(/[;|\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  if (segments.length === 0) {
    return { slots: [], error: 'Thiếu thông tin thời khóa biểu.' };
  }

  const slots: ParsedScheduleSlotInput[] = [];
  const seenDaySession = new Set<string>();

  for (const segment of segments) {
    const normalized = normalizeHeaderKey(segment);

    // 1. Parse Vietnamese day of week
    let dayOfWeek: VnDayOfWeek | null = null;
    if (/\b(chu nhat|cn)\b/.test(normalized)) {
      dayOfWeek = 7;
    } else {
      const dayMatch = normalized.match(/\b(?:thu\s*|t)([2-7])\b/);
      if (dayMatch) {
        const vnNum = Number(dayMatch[1]);
        // Thứ 2 -> 1 .. Thứ 7 -> 6
        dayOfWeek = (vnNum - 1) as VnDayOfWeek;
      }
    }

    if (!dayOfWeek) {
      return {
        slots: [],
        error: `Không nhận diện được thứ học trong "${segment}" (ví dụ đúng: Thứ 2 08:00-10:00 (2 tiết)).`,
      };
    }

    // 2. Parse time range HH:mm-HH:mm or 8h00-10h00
    const timeMatch = segment.match(
      /(\d{1,2})\s*[:hH]\s*(\d{2})\s*[-–—]\s*(\d{1,2})\s*[:hH]\s*(\d{2})/,
    );
    if (!timeMatch) {
      return {
        slots: [],
        error: `Thiếu hoặc sai khung giờ trong "${segment}" (định dạng HH:mm-HH:mm, ví dụ 08:00-10:00).`,
      };
    }

    const startH = Number(timeMatch[1]);
    const startM = Number(timeMatch[2]);
    const endH = Number(timeMatch[3]);
    const endM = Number(timeMatch[4]);

    if (
      startH > 23 ||
      startM > 59 ||
      endH > 23 ||
      endM > 59
    ) {
      return {
        slots: [],
        error: `Giờ học không hợp lệ trong "${segment}".`,
      };
    }

    const startTotal = startH * 60 + startM;
    const endTotal = endH * 60 + endM;
    if (startTotal >= endTotal) {
      return {
        slots: [],
        error: `Giờ kết thúc phải sau giờ bắt đầu trong "${segment}".`,
      };
    }

    const startTime = `${String(startH).padStart(2, '0')}:${String(startM).padStart(2, '0')}`;
    const endTime = `${String(endH).padStart(2, '0')}:${String(endM).padStart(2, '0')}`;

    // 3. Session
    let session: AttendanceSession = startH < 12 ? 'morning' : 'afternoon';
    if (/\bchieu\b/.test(normalized)) {
      session = 'afternoon';
    } else if (/\bsang\b/.test(normalized)) {
      session = 'morning';
    }

    // 4. Periods count
    const periodMatch = normalized.match(/\b(\d+)\s*(?:tiet|t)\b/);
    let periodsCount: number;
    if (periodMatch) {
      periodsCount = Number(periodMatch[1]);
      if (!Number.isInteger(periodsCount) || periodsCount < 1 || periodsCount > 6) {
        return {
          slots: [],
          error: `Số tiết học phải từ 1 đến 6 trong "${segment}".`,
        };
      }
    } else {
      const diffMins = endTotal - startTotal;
      periodsCount = Math.max(1, Math.min(6, Math.round(diffMins / 60)));
    }

    const dedupeKey = `${dayOfWeek}_${session}`;
    if (seenDaySession.has(dedupeKey)) {
      return {
        slots: [],
        error: `Trùng buổi học ${getVnDayLabel(dayOfWeek)} (${session === 'morning' ? 'Sáng' : 'Chiều'}) trong cùng một lớp.`,
      };
    }
    seenDaySession.add(dedupeKey);

    slots.push({
      dayOfWeek,
      session,
      startTime,
      endTime,
      periodsCount,
      subject: 'Tiếng Anh GVNN',
    });
  }

  return { slots };
}

export function formatParsedSlotsSummary(slots: ParsedScheduleSlotInput[]): string {
  return slots
    .map(
      (s) =>
        `${getVnDayLabel(s.dayOfWeek)} ${formatTimeRange(s.startTime, s.endTime)} (${s.periodsCount} tiết)`,
    )
    .join('; ');
}

function pickField(
  row: Record<string, unknown>,
  aliases: string[],
): unknown {
  const entries = Object.entries(row);
  for (const [key, val] of entries) {
    const norm = normalizeHeaderKey(key);
    if (aliases.includes(norm)) {
      return val;
    }
  }
  return undefined;
}

function rowHasAnyContent(row: Record<string, unknown>): boolean {
  return Object.values(row).some((val) => cellToString(val) !== '');
}

const CLASS_FIELD_ALIASES = {
  schoolCode: ['ma truong', 'school code', 'schoolcode', 'truong'],
  classCode: ['ma lop', 'class code', 'classcode'],
  className: ['ten lop', 'lop', 'class name', 'classname'],
  startDate: ['ngay bat dau', 'bat dau', 'start date', 'startdate'],
  endDate: ['ngay ket thuc', 'ket thuc', 'end date', 'enddate'],
  schedule: ['thoi khoa bieu', 'tkb', 'lich hoc', 'schedule'],
};

/**
 * Parses and validates Excel rows for importing classes into schools.
 * Separates rows into valid (ready to import), duplicate (triggers warning popup), and invalid (skipped).
 */
export function parseClassImportRows(
  rawRows: Array<Record<string, unknown>>,
  schools: School[],
  existingClasses: Classroom[],
): ClassImportPreview {
  const nonEmptyRows = rawRows
    .map((row, idx) => ({ row, rowNumber: idx + 2 }))
    .filter(({ row }) => rowHasAnyContent(row));

  if (nonEmptyRows.length === 0) {
    return {
      rows: [],
      validRows: [],
      duplicateRows: [],
      invalidRows: [],
      fileError: 'File Excel chưa có dữ liệu lớp học nào. Hãy điền dữ liệu theo file mẫu và tải lại.',
    };
  }

  // Check if at least some expected class headers exist in the first row
  const headerKeys = Object.keys(nonEmptyRows[0].row).map(normalizeHeaderKey);
  const hasSchoolHeader = headerKeys.some((k) => CLASS_FIELD_ALIASES.schoolCode.includes(k));
  const hasClassNameHeader = headerKeys.some((k) => CLASS_FIELD_ALIASES.className.includes(k));
  if (!hasSchoolHeader && !hasClassNameHeader) {
    return {
      rows: [],
      validRows: [],
      duplicateRows: [],
      invalidRows: [],
      fileError:
        'Không tìm thấy đúng cột mẫu (Mã trường, Mã lớp, Tên lớp, Ngày bắt đầu, Ngày kết thúc, Thời khóa biểu). Vui lòng tải file Excel mẫu.',
    };
  }

  const schoolByCode = new Map<string, School>();
  for (const sch of schools) {
    schoolByCode.set(sch.code.trim().toUpperCase(), sch);
  }

  const existingNameMap = new Map<string, Classroom>();
  const existingCodeMap = new Map<string, Classroom>();
  for (const cls of existingClasses) {
    existingNameMap.set(
      `${cls.schoolId}|${normalizeCompareText(cls.name)}`,
      cls,
    );
    if (cls.code) {
      existingCodeMap.set(
        `${cls.schoolId}|${cls.code.trim().toUpperCase()}`,
        cls,
      );
    }
  }

  const seenInFileNames = new Map<string, number>();
  const seenInFileCodes = new Map<string, number>();

  const rows: ClassImportRowResult[] = [];

  for (const { row, rowNumber } of nonEmptyRows) {
    const schoolCode = cellToString(pickField(row, CLASS_FIELD_ALIASES.schoolCode)).toUpperCase();
    const classCode = cellToString(pickField(row, CLASS_FIELD_ALIASES.classCode)).toUpperCase();
    const className = cellToString(pickField(row, CLASS_FIELD_ALIASES.className));
    const startRaw = pickField(row, CLASS_FIELD_ALIASES.startDate);
    const endRaw = pickField(row, CLASS_FIELD_ALIASES.endDate);
    const scheduleRaw = cellToString(pickField(row, CLASS_FIELD_ALIASES.schedule));

    const errors: string[] = [];

    const matchedSchool = schoolCode ? schoolByCode.get(schoolCode) : undefined;
    if (!schoolCode) {
      errors.push('Thiếu mã trường.');
    } else if (!matchedSchool) {
      errors.push(`Không tìm thấy trường với mã "${schoolCode}".`);
    }

    if (!classCode) {
      errors.push('Thiếu mã lớp.');
    } else if (!CODE_PATTERN.test(classCode)) {
      errors.push('Mã lớp chỉ gồm chữ in hoa, số, "-" hoặc "_" (2–32 ký tự).');
    }

    if (!className) {
      errors.push('Thiếu tên lớp.');
    } else if (className.length > 64) {
      errors.push('Tên lớp tối đa 64 ký tự.');
    }

    const parsedStart = parseExcelDate(startRaw);
    const parsedEnd = parseExcelDate(endRaw);
    if (!parsedStart) {
      errors.push('Ngày bắt đầu không hợp lệ (dùng DD/MM/YYYY hoặc YYYY-MM-DD).');
    }
    if (!parsedEnd) {
      errors.push('Ngày kết thúc không hợp lệ (dùng DD/MM/YYYY hoặc YYYY-MM-DD).');
    }
    if (parsedStart && parsedEnd && parsedEnd <= parsedStart) {
      errors.push('Ngày kết thúc phải sau ngày bắt đầu.');
    }

    const scheduleResult = parseScheduleExpression(scheduleRaw);
    if (scheduleResult.error) {
      errors.push(scheduleResult.error);
    }

    if (errors.length > 0) {
      rows.push({
        rowNumber,
        status: 'invalid',
        schoolCode,
        schoolId: matchedSchool?.id,
        schoolName: matchedSchool?.name,
        classCode,
        className,
        startDate: parsedStart ?? cellToString(startRaw),
        endDate: parsedEnd ?? cellToString(endRaw),
        scheduleRaw,
        parsedSlots: [],
        errors,
      });
      continue;
    }

    // Check duplicates against existing classes and earlier valid rows in the same Excel file
    const schoolId = matchedSchool!.id;
    const nameKey = `${schoolId}|${normalizeCompareText(className)}`;
    const codeKey = `${schoolId}|${classCode}`;

    let duplicateReason: string | undefined;
    const dupExistingName = existingNameMap.get(nameKey);
    const dupExistingCode = existingCodeMap.get(codeKey);
    const dupFileNameRow = seenInFileNames.get(nameKey);
    const dupFileCodeRow = seenInFileCodes.get(codeKey);

    if (dupExistingName) {
      duplicateReason = `Trùng tên lớp "${className}" đã tồn tại tại ${matchedSchool!.name}.`;
    } else if (dupExistingCode) {
      duplicateReason = `Trùng mã lớp "${classCode}" (lớp ${dupExistingCode.name}) đã tồn tại tại ${matchedSchool!.name}.`;
    } else if (dupFileNameRow !== undefined) {
      duplicateReason = `Trùng tên lớp "${className}" với dòng ${dupFileNameRow} trong cùng file Excel.`;
    } else if (dupFileCodeRow !== undefined) {
      duplicateReason = `Trùng mã lớp "${classCode}" với dòng ${dupFileCodeRow} trong cùng file Excel.`;
    }

    if (duplicateReason) {
      rows.push({
        rowNumber,
        status: 'duplicate',
        schoolCode,
        schoolId,
        schoolName: matchedSchool!.name,
        classCode,
        className,
        startDate: parsedStart!,
        endDate: parsedEnd!,
        scheduleRaw,
        parsedSlots: scheduleResult.slots,
        errors: [],
        duplicateReason,
      });
      continue;
    }

    seenInFileNames.set(nameKey, rowNumber);
    seenInFileCodes.set(codeKey, rowNumber);

    rows.push({
      rowNumber,
      status: 'valid',
      schoolCode,
      schoolId,
      schoolName: matchedSchool!.name,
      classCode,
      className,
      startDate: parsedStart!,
      endDate: parsedEnd!,
      scheduleRaw,
      parsedSlots: scheduleResult.slots,
      errors: [],
    });
  }

  return {
    rows,
    validRows: rows.filter((r) => r.status === 'valid'),
    duplicateRows: rows.filter((r) => r.status === 'duplicate'),
    invalidRows: rows.filter((r) => r.status === 'invalid'),
  };
}

const STUDENT_FIELD_ALIASES = {
  schoolCode: ['ma truong', 'school code', 'schoolcode', 'truong'],
  classCode: ['ma lop', 'ten lop', 'lop', 'class code', 'classcode'],
  fullName: ['ten hoc sinh', 'ho va ten', 'ho ten', 'hoc sinh', 'student name', 'fullname'],
  dateOfBirth: ['ngay sinh', 'dob', 'date of birth', 'sinh ngay'],
  gender: ['gioi tinh', 'gender'],
  parentName: ['ten phu huynh', 'phu huynh', 'ho ten phu huynh', 'parent name', 'parentname'],
  parentPhone: [
    'so dien thoai lien he',
    'so dien thoai',
    'sdt lien he',
    'sdt',
    'dien thoai',
    'dien thoai lien he',
    'phone',
    'parent phone',
  ],
  parentEmail: [
    'email lien he',
    'email',
    'email phu huynh',
    'parent email',
  ],
};

function normalizePhone(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ');
}

function isValidPhone(raw: string): boolean {
  const digits = raw.replace(/[^0-9]/g, '');
  return digits.length >= 9 && digits.length <= 15 && raw.length <= 30;
}

/**
 * Parses and validates Excel rows for importing students into existing classes.
 * Separates rows into valid (ready to import), duplicate (triggers warning popup), and invalid (skipped).
 */
export function parseStudentImportRows(
  rawRows: Array<Record<string, unknown>>,
  schools: School[],
  classes: Classroom[],
  existingStudents: Student[],
): StudentImportPreview {
  const nonEmptyRows = rawRows
    .map((row, idx) => ({ row, rowNumber: idx + 2 }))
    .filter(({ row }) => rowHasAnyContent(row));

  if (nonEmptyRows.length === 0) {
    return {
      rows: [],
      validRows: [],
      duplicateRows: [],
      invalidRows: [],
      fileError: 'File Excel chưa có dữ liệu học sinh nào. Hãy điền dữ liệu theo file mẫu và tải lại.',
    };
  }

  const headerKeys = Object.keys(nonEmptyRows[0].row).map(normalizeHeaderKey);
  const hasStudentNameHeader = headerKeys.some((k) =>
    STUDENT_FIELD_ALIASES.fullName.includes(k),
  );
  const hasClassHeader = headerKeys.some((k) =>
    STUDENT_FIELD_ALIASES.classCode.includes(k),
  );
  if (!hasStudentNameHeader && !hasClassHeader) {
    return {
      rows: [],
      validRows: [],
      duplicateRows: [],
      invalidRows: [],
      fileError:
        'Không tìm thấy đúng cột mẫu (Mã trường, Mã lớp, Tên học sinh, Ngày sinh, Tên phụ huynh, Số điện thoại liên hệ, Email liên hệ). Vui lòng tải file Excel mẫu.',
    };
  }

  const schoolByCode = new Map<string, School>();
  for (const sch of schools) {
    schoolByCode.set(sch.code.trim().toUpperCase(), sch);
  }

  // Match class inside school by Classroom.code OR Classroom.name (case-insensitive)
  const classLookup = new Map<string, Classroom>();
  for (const cls of classes) {
    if (cls.code) {
      classLookup.set(`${cls.schoolId}|${cls.code.trim().toUpperCase()}`, cls);
    }
    classLookup.set(`${cls.schoolId}|${cls.name.trim().toUpperCase()}`, cls);
  }

  const existingStudentByClassAndName = new Map<string, Student>();
  for (const stu of existingStudents) {
    existingStudentByClassAndName.set(
      `${stu.classId}|${normalizeCompareText(stu.fullName)}`,
      stu,
    );
  }

  const seenInFile = new Map<string, number>();
  const rows: StudentImportRowResult[] = [];

  for (const { row, rowNumber } of nonEmptyRows) {
    const schoolCode = cellToString(pickField(row, STUDENT_FIELD_ALIASES.schoolCode)).toUpperCase();
    const classCode = cellToString(pickField(row, STUDENT_FIELD_ALIASES.classCode)).toUpperCase();
    const fullName = cellToString(pickField(row, STUDENT_FIELD_ALIASES.fullName));
    const dobRaw = pickField(row, STUDENT_FIELD_ALIASES.dateOfBirth);
    const genderRaw = normalizeHeaderKey(cellToString(pickField(row, STUDENT_FIELD_ALIASES.gender)));
    const parentName = cellToString(pickField(row, STUDENT_FIELD_ALIASES.parentName));
    const parentPhone = normalizePhone(cellToString(pickField(row, STUDENT_FIELD_ALIASES.parentPhone)));
    const parentEmail = cellToString(pickField(row, STUDENT_FIELD_ALIASES.parentEmail)).toLowerCase();

    const gender: 'Nam' | 'Nữ' =
      genderRaw === 'nu' || genderRaw === 'f' || genderRaw === 'female' ? 'Nữ' : 'Nam';

    const errors: string[] = [];

    const matchedSchool = schoolCode ? schoolByCode.get(schoolCode) : undefined;
    if (!schoolCode) {
      errors.push('Thiếu mã trường.');
    } else if (!matchedSchool) {
      errors.push(`Không tìm thấy trường với mã "${schoolCode}".`);
    }

    const matchedClass =
      matchedSchool && classCode
        ? classLookup.get(`${matchedSchool.id}|${classCode}`)
        : undefined;
    if (!classCode) {
      errors.push('Thiếu mã lớp.');
    } else if (matchedSchool && !matchedClass) {
      errors.push(`Không tìm thấy lớp "${classCode}" thuộc trường ${matchedSchool.name}.`);
    }

    if (!fullName || fullName.length < 2) {
      errors.push('Tên học sinh phải có tối thiểu 2 ký tự.');
    } else if (fullName.length > 120) {
      errors.push('Tên học sinh tối đa 120 ký tự.');
    }

    const parsedDob = parseExcelDate(dobRaw);
    if (!parsedDob) {
      errors.push('Ngày sinh không hợp lệ (dùng DD/MM/YYYY hoặc YYYY-MM-DD).');
    }

    if (!parentName || parentName.length < 2) {
      errors.push('Tên phụ huynh phải có tối thiểu 2 ký tự.');
    } else if (parentName.length > 120) {
      errors.push('Tên phụ huynh tối đa 120 ký tự.');
    }

    if (!parentPhone) {
      errors.push('Thiếu số điện thoại liên hệ.');
    } else if (!isValidPhone(parentPhone)) {
      errors.push('Số điện thoại liên hệ không hợp lệ (cần 9–15 chữ số).');
    }

    if (!parentEmail) {
      errors.push('Thiếu email liên hệ.');
    } else if (!EMAIL_PATTERN.test(parentEmail) || parentEmail.length > 200) {
      errors.push('Email liên hệ không đúng định dạng.');
    }

    if (errors.length > 0) {
      rows.push({
        rowNumber,
        status: 'invalid',
        schoolCode,
        schoolId: matchedSchool?.id,
        schoolName: matchedSchool?.name,
        classCode,
        classId: matchedClass?.id,
        className: matchedClass?.name,
        fullName,
        dateOfBirth: parsedDob ?? cellToString(dobRaw),
        gender,
        parentName,
        parentPhone,
        parentEmail,
        errors,
      });
      continue;
    }

    // Duplicate detection within target class (existing roster + earlier valid rows in same file)
    const dedupeKey = `${matchedClass!.id}|${normalizeCompareText(fullName)}`;
    const dupExisting = existingStudentByClassAndName.get(dedupeKey);
    const dupFileRow = seenInFile.get(dedupeKey);

    let duplicateReason: string | undefined;
    if (dupExisting) {
      duplicateReason = `Trùng học sinh "${fullName}" đã có trong lớp ${matchedClass!.name} (${dupExisting.studentCode}, sinh ngày ${formatDateVi(dupExisting.dateOfBirth)}).`;
    } else if (dupFileRow !== undefined) {
      duplicateReason = `Trùng học sinh "${fullName}" trong lớp ${matchedClass!.name} với dòng ${dupFileRow} trong cùng file Excel.`;
    }

    if (duplicateReason) {
      rows.push({
        rowNumber,
        status: 'duplicate',
        schoolCode,
        schoolId: matchedSchool!.id,
        schoolName: matchedSchool!.name,
        classCode,
        classId: matchedClass!.id,
        className: matchedClass!.name,
        fullName,
        dateOfBirth: parsedDob!,
        gender,
        parentName,
        parentPhone,
        parentEmail,
        errors: [],
        duplicateReason,
      });
      continue;
    }

    seenInFile.set(dedupeKey, rowNumber);

    rows.push({
      rowNumber,
      status: 'valid',
      schoolCode,
      schoolId: matchedSchool!.id,
      schoolName: matchedSchool!.name,
      classCode,
      className: matchedClass!.name,
      classId: matchedClass!.id,
      fullName,
      dateOfBirth: parsedDob!,
      gender,
      parentName,
      parentPhone,
      parentEmail,
      errors: [],
    });
  }

  return {
    rows,
    validRows: rows.filter((r) => r.status === 'valid'),
    duplicateRows: rows.filter((r) => r.status === 'duplicate'),
    invalidRows: rows.filter((r) => r.status === 'invalid'),
  };
}

/**
 * Generates next sequential unique student codes (e.g., HS2026-015, HS2026-016...) avoiding collisions.
 */
export function generateUniqueStudentCodes(
  existingStudents: Student[],
  count: number,
  prefix = 'HS2026-',
): string[] {
  const used = new Set(existingStudents.map((s) => s.studentCode.toUpperCase()));
  let maxNum = 0;
  for (const s of existingStudents) {
    const match = s.studentCode.match(/(\d+)$/);
    if (match) {
      maxNum = Math.max(maxNum, Number(match[1]));
    }
  }

  const generated: string[] = [];
  let cursor = maxNum + 1;
  while (generated.length < count) {
    const candidate = `${prefix}${String(cursor).padStart(3, '0')}`;
    if (!used.has(candidate.toUpperCase())) {
      used.add(candidate.toUpperCase());
      generated.push(candidate);
    }
    cursor += 1;
  }
  return generated;
}

/**
 * Builds sample Excel rows for the downloadable Class Import template.
 */
export function buildClassImportTemplateRows(
  schools: School[],
  preferredSchoolId?: string,
): Array<Array<string>> {
  const targetSchool =
    schools.find((s) => s.id === preferredSchoolId) ?? schools[0];
  const schoolCode = targetSchool?.code ?? 'THPT-CVA';
  const codePrefix = schoolCode.split('-').pop() ?? 'CLS';

  return [
    [...CLASS_IMPORT_HEADERS],
    [
      schoolCode,
      `${codePrefix}-11A1`,
      '11A1',
      '05/09/2026',
      '25/05/2027',
      'Thứ 2 08:00-10:00 (2 tiết)',
    ],
    [
      schoolCode,
      `${codePrefix}-11A2`,
      '11A2',
      '05/09/2026',
      '25/05/2027',
      'Thứ 3 08:00-09:00 (1 tiết); Thứ 5 14:00-15:00 (1 tiết)',
    ],
  ];
}

/**
 * Builds sample Excel rows for the downloadable Student Import template.
 */
export function buildStudentImportTemplateRows(
  schools: School[],
  classes: Classroom[],
  preferredSchoolId?: string,
  preferredClassId?: string,
): Array<Array<string>> {
  const targetClass =
    classes.find((c) => c.id === preferredClassId) ??
    classes.find((c) => c.schoolId === preferredSchoolId) ??
    classes[0];
  const targetSchool =
    schools.find((s) => s.id === (targetClass?.schoolId ?? preferredSchoolId)) ??
    schools[0];

  const schoolCode = targetSchool?.code ?? 'THPT-CVA';
  const classCode = targetClass?.code ?? targetClass?.name ?? 'CVA-10A1';

  return [
    [...STUDENT_IMPORT_HEADERS],
    [
      schoolCode,
      classCode,
      'Nguyễn Thảo Vy',
      '14/05/2011',
      'Bà Nguyễn Thị Hằng',
      '0912345678',
      'hang.nguyen@gmail.com',
    ],
    [
      schoolCode,
      classCode,
      'Trần Minh Quân',
      '22/08/2011',
      'Ông Trần Quốc Bảo',
      '0987654321',
      'bao.tran@gmail.com',
    ],
  ];
}
