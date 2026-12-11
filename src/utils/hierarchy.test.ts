import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildClassSummariesForSchool,
  buildSchoolSummaries,
  buildStudentRowsForClass,
  resolveHierarchySelection,
} from './hierarchy';
import {
  buildInitialAttendance,
  buildInitialGrades,
  INITIAL_CLASSES,
  INITIAL_SCHEDULES,
  INITIAL_SCHOOLS,
  INITIAL_STUDENTS,
} from '../data/seedData';

const INITIAL_ATTENDANCE = buildInitialAttendance();
const INITIAL_GRADES = buildInitialGrades();

test('resolveHierarchySelection validates School -> Class -> Student levels and falls back safely', () => {
  // Root level
  const root = resolveHierarchySelection(
    { level: 'schools', schoolId: null, classId: null },
    INITIAL_SCHOOLS,
    INITIAL_CLASSES,
  );
  assert.equal(root.level, 'schools');
  assert.equal(root.activeSchool, null);
  assert.equal(root.activeClass, null);

  // Valid school -> classes level
  const clsLevel = resolveHierarchySelection(
    { level: 'classes', schoolId: 'sch_cva', classId: null },
    INITIAL_SCHOOLS,
    INITIAL_CLASSES,
  );
  assert.equal(clsLevel.level, 'classes');
  assert.equal(clsLevel.activeSchool?.id, 'sch_cva');
  assert.equal(clsLevel.activeClass, null);

  // Valid school + class -> students level
  const stuLevel = resolveHierarchySelection(
    { level: 'students', schoolId: 'sch_cva', classId: 'cls_10a1' },
    INITIAL_SCHOOLS,
    INITIAL_CLASSES,
  );
  assert.equal(stuLevel.level, 'students');
  assert.equal(stuLevel.activeSchool?.id, 'sch_cva');
  assert.equal(stuLevel.activeClass?.id, 'cls_10a1');

  // Mismatched class belonging to a different school falls back to classes level
  const mismatched = resolveHierarchySelection(
    { level: 'students', schoolId: 'sch_cva', classId: 'cls_8b1' },
    INITIAL_SCHOOLS,
    INITIAL_CLASSES,
  );
  assert.equal(mismatched.level, 'classes');
  assert.equal(mismatched.activeSchool?.id, 'sch_cva');
  assert.equal(mismatched.activeClass, null);

  // Non-existent school falls back to schools level
  const unknownSchool = resolveHierarchySelection(
    { level: 'students', schoolId: 'sch_missing', classId: 'cls_10a1' },
    INITIAL_SCHOOLS,
    INITIAL_CLASSES,
  );
  assert.equal(unknownSchool.level, 'schools');
  assert.equal(unknownSchool.activeSchool, null);
});

test('buildSchoolSummaries rolls up classes, students, and weekly English periods per school', () => {
  const summaries = buildSchoolSummaries(
    INITIAL_SCHOOLS,
    INITIAL_CLASSES,
    INITIAL_STUDENTS,
    INITIAL_SCHEDULES,
  );
  assert.equal(summaries.length, 3);

  const cva = summaries.find((s) => s.school.id === 'sch_cva');
  assert.ok(cva);
  assert.equal(cva.classCount, 2);
  assert.equal(cva.studentCount, 10);
  // 10A1 has 2 periods/week + 10A2 has 2 periods/week = 4
  assert.equal(cva.weeklyPeriods, 4);
});

test('buildClassSummariesForSchool and buildStudentRowsForClass scope data strictly to selected branch', () => {
  const cvaClasses = buildClassSummariesForSchool(
    'sch_cva',
    INITIAL_CLASSES,
    INITIAL_STUDENTS,
    INITIAL_ATTENDANCE,
    INITIAL_GRADES,
    INITIAL_SCHEDULES,
  );
  assert.equal(cvaClasses.length, 2);
  const c10a1 = cvaClasses.find((c) => c.classroom.id === 'cls_10a1');
  assert.ok(c10a1);
  assert.equal(c10a1.studentCount, 6);
  assert.equal(c10a1.weeklyPeriods, 2);
  assert.ok(c10a1.averageGpa > 0);

  const students10a1 = buildStudentRowsForClass(
    'cls_10a1',
    INITIAL_STUDENTS,
    INITIAL_ATTENDANCE,
    INITIAL_GRADES,
  );
  assert.equal(students10a1.length, 6);
  assert.ok(students10a1.every((row) => row.student.classId === 'cls_10a1'));
});
