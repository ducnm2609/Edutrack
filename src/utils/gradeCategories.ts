import type { Classroom, GradeCategory, GradeRecord } from '../types/school';

export const MAX_GRADE_CATEGORIES_PER_CLASS = 20;

export const GRADE_CATEGORY_PRESETS: Array<{
  id: string;
  label: string;
  codes: string[];
}> = [
  {
    id: 'four_skills',
    label: 'Đủ 4 kỹ năng (Nghe, Nói, Đọc, Viết)',
    codes: ['LISTENING', 'SPEAKING', 'READING', 'WRITING'],
  },
  {
    id: 'reading_listening',
    label: '2 kỹ năng (Đọc & Nghe)',
    codes: ['READING', 'LISTENING'],
  },
  {
    id: 'listening_speaking',
    label: '2 kỹ năng Giao tiếp (Nghe & Nói)',
    codes: ['LISTENING', 'SPEAKING'],
  },
  {
    id: 'all_active',
    label: 'Chọn tất cả đầu điểm đang mở',
    codes: [],
  },
];

export interface GradeCategoryValidationResult {
  valid: boolean;
  errors: Record<string, string>;
}

export function normalizeCategoryCode(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '_')
    .replace(/[^A-Z0-9_-]/g, '');
}

export function validateGradeCategoryInput(
  input: {
    name: string;
    code: string;
    weight: number;
    description: string;
  },
  existingCategories: GradeCategory[],
  editingId?: string,
): GradeCategoryValidationResult {
  const errors: Record<string, string> = {};
  const trimmedName = input.name.trim();
  const normalizedCode = normalizeCategoryCode(input.code);

  if (trimmedName.length < 2 || trimmedName.length > 64) {
    errors.name = 'Tên đầu điểm phải từ 2 đến 64 ký tự.';
  } else if (
    existingCategories.some(
      (c) =>
        c.id !== editingId &&
        c.name.trim().toLowerCase() === trimmedName.toLowerCase(),
    )
  ) {
    errors.name = 'Tên đầu điểm này đã tồn tại trong danh mục.';
  }

  if (!/^[A-Z0-9_-]{2,32}$/.test(normalizedCode)) {
    errors.code = 'Mã đầu điểm gồm 2–32 ký tự viết hoa, số, dấu gạch ngang hoặc gạch dưới.';
  } else if (
    existingCategories.some(
      (c) => c.id !== editingId && c.code.toUpperCase() === normalizedCode,
    )
  ) {
    errors.code = 'Mã đầu điểm này đã được sử dụng.';
  }

  if (!Number.isFinite(input.weight) || input.weight < 1 || input.weight > 5) {
    errors.weight = 'Hệ số đầu điểm phải từ 1 đến 5.';
  }

  if (input.description.trim().length > 240) {
    errors.description = 'Mô tả không vượt quá 240 ký tự.';
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

/**
 * Resolves the active ordered grade categories configured for a given class.
 * If the class explicitly defines `gradeCategoryIds`, strictly returns those matching active categories.
 * If a legacy class omits `gradeCategoryIds`, falls back to all active categories.
 */
export function resolveClassGradeCategories(
  classroom: Classroom | undefined,
  allCategories: GradeCategory[],
): GradeCategory[] {
  const activeMap = new Map(
    allCategories
      .filter((c) => c.status === 'active')
      .map((c) => [c.id, c] as const),
  );

  if (!classroom || !Array.isArray(classroom.gradeCategoryIds)) {
    return Array.from(activeMap.values());
  }

  const resolved: GradeCategory[] = [];
  const seen = new Set<string>();
  for (const id of classroom.gradeCategoryIds) {
    if (seen.has(id)) continue;
    const cat = activeMap.get(id);
    if (cat) {
      resolved.push(cat);
      seen.add(id);
    }
  }
  return resolved;
}

/**
 * Filters a student's grade records to strictly match the active grade categories
 * assigned to their class (preserving category display order).
 */
export function filterGradesForClassCategories(
  studentGrades: GradeRecord[],
  classCategories: GradeCategory[],
): GradeRecord[] {
  if (classCategories.length === 0) return [];
  const allowedNames = new Map<string, number>();
  classCategories.forEach((cat, idx) => {
    allowedNames.set(cat.name.trim().toLowerCase(), idx);
  });

  return studentGrades
    .filter((g) => allowedNames.has(g.subject.trim().toLowerCase()))
    .sort((a, b) => {
      const idxA = allowedNames.get(a.subject.trim().toLowerCase()) ?? 999;
      const idxB = allowedNames.get(b.subject.trim().toLowerCase()) ?? 999;
      return idxA - idxB;
    });
}

/**
 * Calculates a student's weighted GPA strictly across the configured grade categories
 * of their class (respecting each category's weight).
 */
export function calculateWeightedCategoryGpa(
  studentGrades: GradeRecord[],
  classCategories: GradeCategory[],
): number {
  const scoped = filterGradesForClassCategories(studentGrades, classCategories);
  if (scoped.length === 0) return 0;

  const weightByName = new Map(
    classCategories.map((c) => [c.name.trim().toLowerCase(), Math.max(1, c.weight)]),
  );

  let weightedSum = 0;
  let totalWeight = 0;
  for (const rec of scoped) {
    const w = weightByName.get(rec.subject.trim().toLowerCase()) ?? 1;
    weightedSum += rec.averageScore * w;
    totalWeight += w;
  }

  if (totalWeight === 0) return 0;
  return Math.round((weightedSum / totalWeight) * 100) / 100;
}

/**
 * Sanitizes a proposed list of category IDs for a class: keeps only valid active IDs,
 * deduplicates, and caps at MAX_GRADE_CATEGORIES_PER_CLASS.
 */
export function normalizeClassGradeCategoryIds(
  requestedIds: string[],
  allCategories: GradeCategory[],
): string[] {
  const activeIds = new Set(
    allCategories.filter((c) => c.status === 'active').map((c) => c.id),
  );
  const clean: string[] = [];
  for (const id of requestedIds) {
    if (activeIds.has(id) && !clean.includes(id)) {
      clean.push(id);
      if (clean.length >= MAX_GRADE_CATEGORIES_PER_CLASS) break;
    }
  }
  return clean;
}

export function resolvePresetCategoryIds(
  presetId: string,
  allCategories: GradeCategory[],
): string[] {
  const active = allCategories.filter((c) => c.status === 'active');
  if (presetId === 'all_active') {
    return active.slice(0, MAX_GRADE_CATEGORIES_PER_CLASS).map((c) => c.id);
  }
  const preset = GRADE_CATEGORY_PRESETS.find((p) => p.id === presetId);
  if (!preset) return [];
  const byCode = new Map(active.map((c) => [c.code.toUpperCase(), c.id]));
  return preset.codes
    .map((code) => byCode.get(code))
    .filter((id): id is string => Boolean(id));
}
