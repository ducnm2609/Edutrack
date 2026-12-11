import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyTeacherAccessUpdate,
  assignSingleClassToTeacher,
  DEFAULT_TEACHER_PERMISSIONS,
  getTeacherScopedClasses,
  normalizeTeacherAssignments,
  UNASSIGNED_TEACHER_LABEL,
  UNASSIGNED_TEACHER_UID,
  validateTeacherInput,
} from './permissions';
import { INITIAL_CLASSES, INITIAL_STUDENTS } from '../data/seedData';
import type { TeacherProfile } from '../types/school';

const mockTeachers: TeacherProfile[] = [
  {
    uid: 'demo_teacher_01',
    displayName: 'Mr. David Thompson',
    email: 'david.thompson@edutrack.edu.vn',
    phone: '0912 345 678',
    nationality: 'UK',
    status: 'active',
    assignedSchoolIds: ['sch_cva'],
    assignedClassIds: ['cls_10a1'],
    permissions: { ...DEFAULT_TEACHER_PERMISSIONS },
    createdAt: '2026-08-15T08:00:00Z',
    updatedAt: '2026-12-01T08:00:00Z',
  },
  {
    uid: 'demo_teacher_02',
    displayName: 'Ms. Sarah Jenkins',
    email: 'sarah.jenkins@edutrack.edu.vn',
    phone: '0987 221 904',
    nationality: 'AU',
    status: 'active',
    assignedSchoolIds: ['sch_cva'],
    assignedClassIds: ['cls_10a2'],
    permissions: { ...DEFAULT_TEACHER_PERMISSIONS },
    createdAt: '2026-08-15T08:00:00Z',
    updatedAt: '2026-12-01T08:00:00Z',
  },
];

test('normalizeTeacherAssignments drops classes whose school is not assigned', () => {
  const result = normalizeTeacherAssignments(
    ['sch_cva'],
    ['cls_10a1', 'cls_8b1', 'cls_10a1'],
    INITIAL_CLASSES,
  );
  assert.deepEqual(result.assignedSchoolIds, ['sch_cva']);
  assert.deepEqual(result.assignedClassIds, ['cls_10a1']);
});

test('applyTeacherAccessUpdate reassigns classes across schools, strips prior owner, and cascades to students', () => {
  const res = applyTeacherAccessUpdate(
    mockTeachers,
    INITIAL_CLASSES,
    INITIAL_STUDENTS,
    {
      teacherUid: 'demo_teacher_01',
      assignedSchoolIds: ['sch_cva', 'sch_ntt'],
      assignedClassIds: ['cls_10a2', 'cls_8b1'], // takes 10A2 from Sarah, drops 10A1, adds 8B1
      permissions: {
        canTakeAttendance: true,
        canGradeSkills: false,
        canExportExcel: true,
        canSendAnnouncements: false,
      },
      status: 'active',
      nowIso: '2026-12-09T10:00:00Z',
    },
  );

  const david = res.teachers.find((t) => t.uid === 'demo_teacher_01');
  const sarah = res.teachers.find((t) => t.uid === 'demo_teacher_02');
  assert.deepEqual(david?.assignedSchoolIds, ['sch_cva', 'sch_ntt']);
  assert.deepEqual(david?.assignedClassIds, ['cls_10a2', 'cls_8b1']);
  assert.equal(david?.permissions.canGradeSkills, false);
  // Sarah no longer has cls_10a2
  assert.deepEqual(sarah?.assignedClassIds, []);

  // Classes updated cleanly
  const cls10a1 = res.classes.find((c) => c.id === 'cls_10a1');
  const cls10a2 = res.classes.find((c) => c.id === 'cls_10a2');
  const cls8b1 = res.classes.find((c) => c.id === 'cls_8b1');
  assert.equal(cls10a1?.homeroomTeacherUid, UNASSIGNED_TEACHER_UID);
  assert.equal(cls10a1?.homeroomTeacherName, UNASSIGNED_TEACHER_LABEL);
  assert.equal(cls10a2?.homeroomTeacherUid, 'demo_teacher_01');
  assert.equal(cls10a2?.homeroomTeacherName, 'Mr. David Thompson (UK)');
  assert.equal(cls8b1?.homeroomTeacherUid, 'demo_teacher_01');

  // Students in 10A2 cascaded to demo_teacher_01
  const stu10a2 = res.students.filter((s) => s.classId === 'cls_10a2');
  assert.ok(stu10a2.length > 0);
  assert.ok(stu10a2.every((s) => s.homeroomTeacherUid === 'demo_teacher_01'));
});

test('assignSingleClassToTeacher adds school automatically and removes previous teacher ownership', () => {
  const res = assignSingleClassToTeacher(
    mockTeachers,
    INITIAL_CLASSES,
    INITIAL_STUDENTS,
    'cls_8b1',
    'demo_teacher_02',
    '2026-12-09T11:00:00Z',
  );

  const sarah = res.teachers.find((t) => t.uid === 'demo_teacher_02');
  assert.ok(sarah?.assignedSchoolIds.includes('sch_ntt'));
  assert.ok(sarah?.assignedClassIds.includes('cls_8b1'));

  const cls8b1 = res.classes.find((c) => c.id === 'cls_8b1');
  assert.equal(cls8b1?.homeroomTeacherUid, 'demo_teacher_02');
  assert.equal(cls8b1?.homeroomTeacherName, 'Ms. Sarah Jenkins (AU)');
});

test('getTeacherScopedClasses blocks inactive teachers and returns strictly assigned classes', () => {
  const activeScoped = getTeacherScopedClasses(mockTeachers[0], INITIAL_CLASSES);
  assert.deepEqual(
    activeScoped.map((c) => c.id),
    ['cls_10a1'],
  );

  const lockedScoped = getTeacherScopedClasses(
    { ...mockTeachers[0], status: 'inactive' },
    INITIAL_CLASSES,
  );
  assert.equal(lockedScoped.length, 0);
});

test('validateTeacherInput rejects invalid email or empty name', () => {
  assert.equal(
    validateTeacherInput({ displayName: 'A', email: 'bad-email', nationality: '' }).valid,
    false,
  );
  assert.equal(
    validateTeacherInput({
      displayName: 'Mr. James Miller',
      email: 'james.miller@edutrack.edu.vn',
      nationality: 'UK',
    }).valid,
    true,
  );
});
