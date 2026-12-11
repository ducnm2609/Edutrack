import test from 'node:test';
import assert from 'node:assert/strict';
import type { Classroom, GradeCategory, GradeRecord } from '../types/school';
import {
  calculateWeightedCategoryGpa,
  filterGradesForClassCategories,
  normalizeClassGradeCategoryIds,
  resolveClassGradeCategories,
  resolvePresetCategoryIds,
  validateGradeCategoryInput,
} from './gradeCategories';

const SAMPLE_CATEGORIES: GradeCategory[] = [
  {
    id: 'cat_listening',
    name: 'Nghe (Listening)',
    code: 'LISTENING',
    weight: 1,
    description: 'Kỹ năng nghe hiểu',
    status: 'active',
    createdBy: 'admin_1',
    createdAt: '2026-08-01T00:00:00Z',
    updatedAt: '2026-08-01T00:00:00Z',
  },
  {
    id: 'cat_speaking',
    name: 'Nói (Speaking)',
    code: 'SPEAKING',
    weight: 2,
    description: 'Kỹ năng nói & phản xạ',
    status: 'active',
    createdBy: 'admin_1',
    createdAt: '2026-08-01T00:00:00Z',
    updatedAt: '2026-08-01T00:00:00Z',
  },
  {
    id: 'cat_reading',
    name: 'Đọc hiểu (Reading)',
    code: 'READING',
    weight: 1,
    description: 'Kỹ năng đọc hiểu',
    status: 'active',
    createdBy: 'admin_1',
    createdAt: '2026-08-01T00:00:00Z',
    updatedAt: '2026-08-01T00:00:00Z',
  },
  {
    id: 'cat_writing',
    name: 'Viết (Writing)',
    code: 'WRITING',
    weight: 1,
    description: 'Kỹ năng viết luận',
    status: 'active',
    createdBy: 'admin_1',
    createdAt: '2026-08-01T00:00:00Z',
    updatedAt: '2026-08-01T00:00:00Z',
  },
  {
    id: 'cat_old',
    name: 'Ngữ pháp cũ',
    code: 'OLD_GRAMMAR',
    weight: 1,
    description: 'Đã lưu trữ',
    status: 'archived',
    createdBy: 'admin_1',
    createdAt: '2026-08-01T00:00:00Z',
    updatedAt: '2026-08-01T00:00:00Z',
  },
];

function makeClass(id: string, gradeCategoryIds?: string[]): Classroom {
  return {
    id,
    schoolId: 'sch_1',
    name: id,
    gradeLevel: 'Khối 10',
    homeroomTeacherUid: 't_1',
    homeroomTeacherName: 'Mr. David',
    academicYear: '2026-2027',
    studentCount: 10,
    gradeCategoryIds,
    createdBy: 'admin_1',
    createdAt: '2026-08-01T00:00:00Z',
    updatedAt: '2026-08-01T00:00:00Z',
  };
}

function makeGrade(subject: string, averageScore: number): GradeRecord {
  return {
    id: `g_${subject}`,
    schoolId: 'sch_1',
    classId: 'cls_1',
    studentId: 'stu_1',
    studentCode: 'HS001',
    studentName: 'Học sinh A',
    subject,
    semester: 'HK1',
    academicYear: '2026-2027',
    oralScore: averageScore,
    quiz15Score: averageScore,
    test45Score: averageScore,
    examScore: averageScore,
    averageScore,
    teacherComment: '',
    teacherUid: 't_1',
    parentUid: 'p_1',
    createdAt: '2026-12-01T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
  };
}

test('validateGradeCategoryInput enforces unique name/code and valid weight bounds', () => {
  const dupName = validateGradeCategoryInput(
    { name: 'Nghe (Listening)', code: 'NEW_CODE', weight: 1, description: '' },
    SAMPLE_CATEGORIES,
  );
  assert.equal(dupName.valid, false);
  assert.ok(dupName.errors.name);

  const dupCode = validateGradeCategoryInput(
    { name: 'Thuyết trình', code: 'listening', weight: 1, description: '' },
    SAMPLE_CATEGORIES,
  );
  assert.equal(dupCode.valid, false);
  assert.ok(dupCode.errors.code);

  const badWeight = validateGradeCategoryInput(
    { name: 'Thuyết trình', code: 'PRESENTATION', weight: 6, description: '' },
    SAMPLE_CATEGORIES,
  );
  assert.equal(badWeight.valid, false);
  assert.ok(badWeight.errors.weight);

  const valid = validateGradeCategoryInput(
    { name: 'Thuyết trình (Presentation)', code: 'PRESENTATION', weight: 2, description: 'Bài nói trước lớp' },
    SAMPLE_CATEGORIES,
  );
  assert.equal(valid.valid, true);
});

test('resolveClassGradeCategories distinguishes 4-skill class from 2-skill Reading & Listening class and drops archived categories', () => {
  const classFourSkills = makeClass('10A1', [
    'cat_listening',
    'cat_speaking',
    'cat_reading',
    'cat_writing',
  ]);
  const classTwoSkills = makeClass('10A2', ['cat_reading', 'cat_listening', 'cat_old']);

  const resolved4 = resolveClassGradeCategories(classFourSkills, SAMPLE_CATEGORIES);
  assert.deepEqual(
    resolved4.map((c) => c.code),
    ['LISTENING', 'SPEAKING', 'READING', 'WRITING'],
  );

  const resolved2 = resolveClassGradeCategories(classTwoSkills, SAMPLE_CATEGORIES);
  assert.deepEqual(
    resolved2.map((c) => c.code),
    ['READING', 'LISTENING'],
  );
});

test('filterGradesForClassCategories and calculateWeightedCategoryGpa scope strictly to assigned class categories', () => {
  const allStudentGrades = [
    makeGrade('Nghe (Listening)', 8.0),
    makeGrade('Nói (Speaking)', 9.5),
    makeGrade('Đọc hiểu (Reading)', 7.0),
    makeGrade('Viết (Writing)', 6.0),
  ];

  // 2-skill class (Reading weight 1 + Listening weight 1) -> avg = (7 + 8)/2 = 7.5
  const twoSkills = resolveClassGradeCategories(
    makeClass('10A2', ['cat_reading', 'cat_listening']),
    SAMPLE_CATEGORIES,
  );
  const filtered2 = filterGradesForClassCategories(allStudentGrades, twoSkills);
  assert.deepEqual(
    filtered2.map((g) => g.subject),
    ['Đọc hiểu (Reading)', 'Nghe (Listening)'],
  );
  assert.equal(calculateWeightedCategoryGpa(allStudentGrades, twoSkills), 7.5);

  // Listening (weight 1, score 8) + Speaking (weight 2, score 9.5) -> (8*1 + 9.5*2) / 3 = 9.0
  const weightedCats = resolveClassGradeCategories(
    makeClass('8B1', ['cat_listening', 'cat_speaking']),
    SAMPLE_CATEGORIES,
  );
  assert.equal(calculateWeightedCategoryGpa(allStudentGrades, weightedCats), 9.0);
});

test('normalizeClassGradeCategoryIds and presets produce deduplicated active IDs', () => {
  const clean = normalizeClassGradeCategoryIds(
    ['cat_reading', 'cat_reading', 'cat_old', 'cat_listening', 'missing_id'],
    SAMPLE_CATEGORIES,
  );
  assert.deepEqual(clean, ['cat_reading', 'cat_listening']);

  const readingListeningPreset = resolvePresetCategoryIds('reading_listening', SAMPLE_CATEGORIES);
  assert.deepEqual(readingListeningPreset, ['cat_reading', 'cat_listening']);
});
