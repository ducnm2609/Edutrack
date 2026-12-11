import type {
  AttendanceSession,
  Classroom,
  ClassScheduleSlot,
  LessonExcelRow,
  LessonSessionLog,
  School,
  VnDayOfWeek,
} from '../types/school';
import { DATE_PATTERN } from './academics';

export const VN_DAY_LABELS: Record<VnDayOfWeek, string> = {
  1: 'Thứ 2',
  2: 'Thứ 3',
  3: 'Thứ 4',
  4: 'Thứ 5',
  5: 'Thứ 6',
  6: 'Thứ 7',
  7: 'Chủ nhật',
};

export const VN_DAY_SHORT_LABELS: Record<VnDayOfWeek, string> = {
  1: 'T2',
  2: 'T3',
  3: 'T4',
  4: 'T5',
  5: 'T6',
  6: 'T7',
  7: 'CN',
};

export const EXCEL_REPORT_HEADERS = [
  'STT',
  'Tiết học số bao nhiêu',
  'Tên trường',
  'Tên lớp',
  'Nội dung bài học',
  'Nhận xét chung',
] as const;

/**
 * Converts a YYYY-MM-DD date string to Vietnamese day-of-week (1=Thứ 2 .. 7=Chủ nhật)
 * using UTC date arithmetic so timezone offsets never shift the day.
 */
export function getVnDayOfWeek(dateStr: string): VnDayOfWeek | null {
  if (!DATE_PATTERN.test(dateStr)) return null;
  const [y, m, d] = dateStr.split('-').map(Number);
  const utcDay = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0=Sun..6=Sat
  return (utcDay === 0 ? 7 : utcDay) as VnDayOfWeek;
}

export function getVnDayLabel(day: VnDayOfWeek): string {
  return VN_DAY_LABELS[day];
}

export function formatTimeRange(startTime: string, endTime: string): string {
  return `${startTime}–${endTime}`;
}

export function formatPeriodLabel(periodStart: number, periodsCount: number): string {
  const safeCount = Math.max(1, Math.round(periodsCount));
  if (safeCount === 1) {
    return `Tiết ${periodStart}`;
  }
  const periodEnd = periodStart + safeCount - 1;
  return `Tiết ${periodStart} - ${periodEnd}`;
}

export function findMatchingScheduleSlot(
  schedules: ClassScheduleSlot[],
  classId: string,
  dateStr: string,
  session: AttendanceSession,
): ClassScheduleSlot | undefined {
  const dayOfWeek = getVnDayOfWeek(dateStr);
  if (!dayOfWeek) return undefined;
  return schedules.find(
    (slot) =>
      slot.classId === classId &&
      slot.dayOfWeek === dayOfWeek &&
      slot.session === session,
  );
}

export function getClassScheduleSlots(
  schedules: ClassScheduleSlot[],
  classId: string,
): ClassScheduleSlot[] {
  return schedules
    .filter((s) => s.classId === classId)
    .sort((a, b) => {
      if (a.dayOfWeek !== b.dayOfWeek) return a.dayOfWeek - b.dayOfWeek;
      if (a.session !== b.session) return a.session === 'morning' ? -1 : 1;
      return a.startTime.localeCompare(b.startTime);
    });
}

function compareLogChronology(a: LessonSessionLog, b: LessonSessionLog): number {
  if (a.date !== b.date) return a.date.localeCompare(b.date);
  if (a.session !== b.session) return a.session === 'morning' ? -1 : 1;
  return a.startTime.localeCompare(b.startTime);
}

/**
 * Computes cumulative period numbers per class across all its recorded lesson sessions.
 * Example:
 * - Class 10A1 (2 periods every Monday): Mon W1 -> Tiết 1 - 2, Mon W2 -> Tiết 3 - 4
 * - Class 10A2 (1 period Mon + 1 period Tue): Mon W1 -> Tiết 1, Tue W1 -> Tiết 2, Mon W2 -> Tiết 3
 */
export function computeClassPeriodRanges(
  logs: LessonSessionLog[],
): Map<string, { periodStart: number; periodEnd: number; periodLabel: string }> {
  const result = new Map<
    string,
    { periodStart: number; periodEnd: number; periodLabel: string }
  >();

  const byClass = new Map<string, LessonSessionLog[]>();
  for (const log of logs) {
    const list = byClass.get(log.classId) ?? [];
    list.push(log);
    byClass.set(log.classId, list);
  }

  for (const [, classLogs] of byClass.entries()) {
    const sorted = [...classLogs].sort(compareLogChronology);
    let cursor = 1;
    for (const log of sorted) {
      const count = Math.max(1, Math.round(log.periodsCount || 1));
      const periodStart = cursor;
      const periodEnd = cursor + count - 1;
      result.set(log.id, {
        periodStart,
        periodEnd,
        periodLabel: formatPeriodLabel(periodStart, count),
      });
      cursor += count;
    }
  }

  return result;
}

/**
 * Predicts the period label for a class on a given date + session (either existing log or next in sequence).
 */
export function predictPeriodLabelForSession(
  logs: LessonSessionLog[],
  classId: string,
  dateStr: string,
  session: AttendanceSession,
  periodsCount: number,
): string {
  const classLogs = logs.filter((l) => l.classId === classId);
  const existing = classLogs.find(
    (l) => l.date === dateStr && l.session === session,
  );
  if (existing) {
    const ranges = computeClassPeriodRanges(
      classLogs.map((l) =>
        l.id === existing.id ? { ...l, periodsCount } : l,
      ),
    );
    return ranges.get(existing.id)?.periodLabel ?? formatPeriodLabel(1, periodsCount);
  }

  const synthetic: LessonSessionLog = {
    id: '__preview__',
    schoolId: '',
    classId,
    date: dateStr,
    session,
    periodsCount,
    startTime: session === 'morning' ? '08:00' : '14:00',
    endTime: session === 'morning' ? '09:00' : '15:00',
    lessonContent: '',
    generalComment: '',
    recordedBy: '',
    homeroomTeacherUid: '',
    createdAt: '',
    updatedAt: '',
  };
  const ranges = computeClassPeriodRanges([...classLogs, synthetic]);
  return ranges.get('__preview__')?.periodLabel ?? formatPeriodLabel(1, periodsCount);
}

export interface ScheduledSessionOption {
  key: string;
  date: string;
  session: AttendanceSession;
  dayOfWeek: VnDayOfWeek;
  slot: ClassScheduleSlot;
}

export function makeScheduledSessionKey(
  date: string,
  session: AttendanceSession,
): string {
  return `${date}|${session}`;
}

export function parseScheduledSessionKey(
  key: string,
): { date: string; session: AttendanceSession } | null {
  const parts = key.split('|');
  if (parts.length !== 2) return null;
  const [date, session] = parts;
  if (!DATE_PATTERN.test(date)) return null;
  if (session !== 'morning' && session !== 'afternoon') return null;
  return { date, session };
}

/**
 * Generates recent & upcoming scheduled dates for quick teacher selection based on the class timetable.
 */
export function getScheduledDatesAround(
  schedules: ClassScheduleSlot[],
  classId: string,
  anchorDate: string,
  daysBefore = 14,
  daysAfter = 7,
): Array<{ date: string; dayOfWeek: VnDayOfWeek; slot: ClassScheduleSlot }> {
  const classSlots = getClassScheduleSlots(schedules, classId);
  if (classSlots.length === 0 || !DATE_PATTERN.test(anchorDate)) return [];

  const [y, m, d] = anchorDate.split('-').map(Number);
  const baseMs = Date.UTC(y, m - 1, d);
  const results: Array<{ date: string; dayOfWeek: VnDayOfWeek; slot: ClassScheduleSlot }> = [];

  for (let offset = -daysBefore; offset <= daysAfter; offset += 1) {
    const dt = new Date(baseMs + offset * 86400000);
    const yyyy = dt.getUTCFullYear();
    const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(dt.getUTCDate()).padStart(2, '0');
    const dateStr = `${yyyy}-${mm}-${dd}`;
    const dow = getVnDayOfWeek(dateStr);
    if (!dow) continue;
    for (const slot of classSlots) {
      if (slot.dayOfWeek === dow) {
        results.push({ date: dateStr, dayOfWeek: dow, slot });
      }
    }
  }
  return results;
}

/**
 * Generates deduplicated scheduled (date, session) options strictly matching a class timetable.
 * Guarantees no off-schedule date or session can appear in the attendance dropdown.
 */
export function getScheduledSessionOptions(
  schedules: ClassScheduleSlot[],
  classId: string,
  anchorDate: string,
  daysBefore = 35,
  daysAfter = 35,
): ScheduledSessionOption[] {
  const raw = getScheduledDatesAround(
    schedules,
    classId,
    anchorDate,
    daysBefore,
    daysAfter,
  );
  const seen = new Set<string>();
  const options: ScheduledSessionOption[] = [];
  for (const item of raw) {
    const key = makeScheduledSessionKey(item.date, item.slot.session);
    if (seen.has(key)) continue;
    seen.add(key);
    options.push({
      key,
      date: item.date,
      session: item.slot.session,
      dayOfWeek: item.dayOfWeek,
      slot: item.slot,
    });
  }
  return options;
}

/**
 * Picks the most recent scheduled session on or before anchorDate, falling back to the earliest upcoming slot.
 */
export function pickDefaultScheduledSession(
  options: ScheduledSessionOption[],
  anchorDate: string,
): ScheduledSessionOption | null {
  if (options.length === 0) return null;
  const pastOrToday = options.filter((opt) => opt.date <= anchorDate);
  return pastOrToday[pastOrToday.length - 1] ?? options[0];
}

/**
 * Selects up to maxCount nearby scheduled sessions around anchorDate for the quick-pick strip.
 */
export function getQuickPickScheduledSessions(
  options: ScheduledSessionOption[],
  anchorDate: string,
  maxCount = 5,
): ScheduledSessionOption[] {
  if (options.length <= maxCount) return options;
  const pastOrToday = options.filter((opt) => opt.date <= anchorDate);
  const upcoming = options.filter((opt) => opt.date > anchorDate);
  const upcomingCount = Math.min(1, upcoming.length);
  const pastCount = maxCount - upcomingCount;
  const pickedPast = pastOrToday.slice(-pastCount);
  const remaining = maxCount - pickedPast.length;
  const pickedUpcoming = upcoming.slice(0, remaining);
  return [...pickedPast, ...pickedUpcoming];
}

/**
 * Builds the exact 6-column Excel export dataset for one or multiple classes within [fromDate, toDate].
 * Cumulative period numbers are computed across all logs for each class so selecting a sub-range
 * preserves accurate lesson numbers (e.g., Tiết 3 - 4).
 */
export function buildLessonExcelRows(params: {
  logs: LessonSessionLog[];
  schools: School[];
  classes: Classroom[];
  selectedClassIds: string[];
  fromDate: string;
  toDate: string;
}): LessonExcelRow[] {
  const { logs, schools, classes, selectedClassIds, fromDate, toDate } = params;
  if (selectedClassIds.length === 0) return [];

  const classSet = new Set(selectedClassIds);
  const schoolById = new Map(schools.map((s) => [s.id, s]));
  const classById = new Map(classes.map((c) => [c.id, c]));

  // Compute cumulative period ranges over ALL logs per class before applying date window filter
  const periodMap = computeClassPeriodRanges(logs);

  const filtered = logs
    .filter((log) => {
      if (!classSet.has(log.classId)) return false;
      if (fromDate && log.date < fromDate) return false;
      if (toDate && log.date > toDate) return false;
      return true;
    })
    .sort((a, b) => {
      const clsA = classById.get(a.classId)?.name ?? a.classId;
      const clsB = classById.get(b.classId)?.name ?? b.classId;
      if (clsA !== clsB) return clsA.localeCompare(clsB, 'vi');
      return compareLogChronology(a, b);
    });

  return filtered.map((log, index) => {
    const sch = schoolById.get(log.schoolId);
    const cls = classById.get(log.classId);
    const periodInfo = periodMap.get(log.id);
    return {
      stt: index + 1,
      periodLabel: periodInfo?.periodLabel ?? formatPeriodLabel(1, log.periodsCount),
      schoolName: sch?.name ?? '',
      className: cls?.name ?? log.classId,
      lessonContent: log.lessonContent,
      generalComment: log.generalComment,
      date: log.date,
      session: log.session,
      classId: log.classId,
    };
  });
}

export interface ScheduleValidationResult {
  valid: boolean;
  error?: string;
}

const TIME_PATTERN = /^\d{2}:\d{2}$/;

export function validateScheduleSlotInput(input: {
  classId: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  periodsCount: number;
  subject: string;
}): ScheduleValidationResult {
  if (!input.classId) {
    return { valid: false, error: 'Vui lòng chọn lớp học.' };
  }
  if (input.dayOfWeek < 1 || input.dayOfWeek > 7) {
    return { valid: false, error: 'Thứ học không hợp lệ.' };
  }
  if (!TIME_PATTERN.test(input.startTime) || !TIME_PATTERN.test(input.endTime)) {
    return { valid: false, error: 'Giờ bắt đầu và kết thúc phải có định dạng HH:mm.' };
  }
  if (input.startTime >= input.endTime) {
    return { valid: false, error: 'Giờ kết thúc phải sau giờ bắt đầu.' };
  }
  if (!Number.isInteger(input.periodsCount) || input.periodsCount < 1 || input.periodsCount > 6) {
    return { valid: false, error: 'Số tiết học phải là số nguyên từ 1 đến 6.' };
  }
  if (input.subject.trim().length < 2 || input.subject.trim().length > 80) {
    return { valid: false, error: 'Tên học phần / chủ đề Tiếng Anh phải từ 2 đến 80 ký tự.' };
  }
  return { valid: true };
}
