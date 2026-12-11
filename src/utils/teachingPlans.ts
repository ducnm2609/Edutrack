import type { AttendanceSession, TeachingPlanItem } from '../types/school';
import { DATE_PATTERN } from './academics';

export interface TeachingPlanContext {
  currentPlan: TeachingPlanItem | null;
  previousPlan: TeachingPlanItem | null;
  nextPlan: TeachingPlanItem | null;
  upcomingPlans: TeachingPlanItem[];
  allPlans: TeachingPlanItem[];
}

export interface TeachingPlanValidationInput {
  classId: string;
  date: string;
  session: AttendanceSession;
  weekLabel: string;
  textbook: string;
  lessonTitle: string;
  pageRange: string;
  objectives: string;
}

export interface TeachingPlanValidationResult {
  valid: boolean;
  error?: string;
}

export function makeTeachingPlanId(
  classId: string,
  date: string,
  session: AttendanceSession,
): string {
  const safeClass = classId.replace(/[^a-zA-Z0-9_-]/g, '_');
  return `tp_${date}_${session}_${safeClass}`.slice(0, 128);
}

function comparePlanChronology(a: TeachingPlanItem, b: TeachingPlanItem): number {
  if (a.date !== b.date) return a.date.localeCompare(b.date);
  if (a.session !== b.session) return a.session === 'morning' ? -1 : 1;
  return a.id.localeCompare(b.id);
}

function compareSessionOrder(
  dateA: string,
  sessionA: AttendanceSession,
  dateB: string,
  sessionB: AttendanceSession,
): number {
  if (dateA !== dateB) return dateA.localeCompare(dateB);
  if (sessionA === sessionB) return 0;
  return sessionA === 'morning' ? -1 : 1;
}

export function getClassTeachingPlans(
  plans: TeachingPlanItem[],
  classId: string,
): TeachingPlanItem[] {
  if (!classId) return [];
  return plans
    .filter((p) => p.classId === classId)
    .sort(comparePlanChronology);
}

export function findTeachingPlanForSession(
  plans: TeachingPlanItem[],
  classId: string,
  date: string,
  session: AttendanceSession,
): TeachingPlanItem | null {
  if (!classId || !DATE_PATTERN.test(date)) return null;
  return (
    plans.find(
      (p) => p.classId === classId && p.date === date && p.session === session,
    ) ?? null
  );
}

/**
 * Resolves the fixed Teaching Plan context around the teacher's active scheduled session:
 * - currentPlan: exact fixed plan for (currentDate, currentSession)
 * - previousPlan: latest fixed plan chronologically before (currentDate, currentSession)
 * - nextPlan: earliest fixed plan chronologically after (currentDate, currentSession)
 * - upcomingPlans: up to 3 upcoming fixed plans after the current session for pacing reference
 */
export function getTeachingPlanContext(
  plans: TeachingPlanItem[],
  classId: string,
  currentDate: string,
  currentSession: AttendanceSession,
): TeachingPlanContext {
  const allPlans = getClassTeachingPlans(plans, classId);
  if (allPlans.length === 0 || !DATE_PATTERN.test(currentDate)) {
    return {
      currentPlan: null,
      previousPlan: null,
      nextPlan: null,
      upcomingPlans: [],
      allPlans,
    };
  }

  let currentPlan: TeachingPlanItem | null = null;
  let previousPlan: TeachingPlanItem | null = null;
  const upcomingPlans: TeachingPlanItem[] = [];

  for (const plan of allPlans) {
    const cmp = compareSessionOrder(
      plan.date,
      plan.session,
      currentDate,
      currentSession,
    );
    if (cmp === 0) {
      currentPlan = plan;
    } else if (cmp < 0) {
      previousPlan = plan;
    } else {
      upcomingPlans.push(plan);
    }
  }

  return {
    currentPlan,
    previousPlan,
    nextPlan: upcomingPlans[0] ?? null,
    upcomingPlans: upcomingPlans.slice(0, 3),
    allPlans,
  };
}

/**
 * Formats a TeachingPlanItem into a concise, ready-to-save lesson content string
 * so teachers can apply the plan in 1 click and adjust based on actual pace.
 */
export function formatTeachingPlanForLessonInput(plan: TeachingPlanItem): string {
  const header = `${plan.lessonTitle.trim()} (${plan.textbook.trim()}, ${plan.pageRange.trim()})`;
  const obj = plan.objectives.trim();
  if (!obj) return header;
  return `${header} — ${obj}`.slice(0, 1000);
}

/**
 * Validates TeachingPlanItem input synchronized verbatim with firebase-blueprint.json bounds.
 */
export function validateTeachingPlanInput(
  input: TeachingPlanValidationInput,
): TeachingPlanValidationResult {
  if (!input.classId.trim()) {
    return { valid: false, error: 'Vui lòng chọn lớp học.' };
  }
  if (!DATE_PATTERN.test(input.date)) {
    return { valid: false, error: 'Ngày buổi học phải theo định dạng YYYY-MM-DD.' };
  }
  if (input.session !== 'morning' && input.session !== 'afternoon') {
    return { valid: false, error: 'Buổi học không hợp lệ.' };
  }
  const weekLabel = input.weekLabel.trim();
  if (weekLabel.length < 2 || weekLabel.length > 32) {
    return { valid: false, error: 'Nhãn tuần học phải từ 2 đến 32 ký tự (ví dụ: Tuần 14).' };
  }
  const textbook = input.textbook.trim();
  if (textbook.length < 2 || textbook.length > 80) {
    return { valid: false, error: 'Tên giáo trình phải từ 2 đến 80 ký tự.' };
  }
  const lessonTitle = input.lessonTitle.trim();
  if (lessonTitle.length < 2 || lessonTitle.length > 160) {
    return { valid: false, error: 'Tên bài học / Unit phải từ 2 đến 160 ký tự.' };
  }
  const pageRange = input.pageRange.trim();
  if (pageRange.length < 1 || pageRange.length > 40) {
    return { valid: false, error: 'Số trang sách phải từ 1 đến 40 ký tự (ví dụ: Trang 54–56).' };
  }
  if (input.objectives.trim().length > 500) {
    return { valid: false, error: 'Mục tiêu & ghi chú tiến độ tối đa 500 ký tự.' };
  }
  return { valid: true };
}
