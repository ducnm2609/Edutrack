import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildReportCsv,
  calculateSemesterGpa,
  calculateSubjectAverage,
  clampScore,
  classifyAcademicRank,
  formatDateVi,
  summarizeAttendance,
  validateSchoolInput,
  validateStudentInput,
} from './academics';

test('calculateSubjectAverage computes Vietnamese 1-1-2-3 weighted average accurately', () => {
  // (9 + 8 + 8.5*2 + 9*3) / 7 = (9 + 8 + 17 + 27) / 7 = 61 / 7 = 8.714... -> 8.7
  assert.equal(
    calculateSubjectAverage({
      oralScore: 9,
      quiz15Score: 8,
      test45Score: 8.5,
      examScore: 9,
    }),
    8.7,
  );
  // Clamps out-of-range values
  assert.equal(
    calculateSubjectAverage({
      oralScore: 15,
      quiz15Score: -3,
      test45Score: 10,
      examScore: 10,
    }),
    8.6,
  );
});

test('clampScore bounds scores strictly to [0, 10]', () => {
  assert.equal(clampScore(12.4), 10);
  assert.equal(clampScore(-1.5), 0);
  assert.equal(clampScore(7.86), 7.9);
  assert.equal(clampScore(Number.NaN), 0);
});

test('calculateSemesterGpa and classifyAcademicRank enforce Vietnamese floor rules', () => {
  const gpa = calculateSemesterGpa([
    { averageScore: 9.0 },
    { averageScore: 8.5 },
    { averageScore: 8.2 },
  ]);
  assert.equal(gpa, 8.57);
  assert.equal(classifyAcademicRank(8.57, [9.0, 8.5, 8.2]), 'Giỏi');
  // High GPA >= 8.0, but one subject below 6.5 drops rank to Khá
  assert.equal(classifyAcademicRank(8.1, [9.5, 9.0, 5.8]), 'Khá');
  // GPA 6.8 with one subject 4.5 drops rank to Trung bình
  assert.equal(classifyAcademicRank(6.8, [8.0, 7.9, 4.5]), 'Trung bình');
  // GPA below 5.0 -> Yếu
  assert.equal(classifyAcademicRank(4.6, [5.0, 4.2]), 'Yếu');
});

test('summarizeAttendance counts statuses and computes attendanceRate', () => {
  const summary = summarizeAttendance([
    { status: 'present' },
    { status: 'present' },
    { status: 'late' },
    { status: 'excused' },
    { status: 'absent' },
  ]);
  assert.equal(summary.total, 5);
  assert.equal(summary.present, 2);
  assert.equal(summary.late, 1);
  assert.equal(summary.excused, 1);
  assert.equal(summary.absent, 1);
  // (present + late) / total = 3 / 5 = 60.0%
  assert.equal(summary.attendanceRate, 60);
});

test('validateSchoolInput and validateStudentInput reject empty or malformed fields', () => {
  const badSchool = validateSchoolInput({
    name: 'A',
    code: 'invalid code!',
    address: '',
    principalName: '',
    academicYear: '26',
  });
  assert.equal(badSchool.valid, false);
  assert.ok(badSchool.errors.name);
  assert.ok(badSchool.errors.code);

  const okSchool = validateSchoolInput({
    name: 'Trường THCS Lê Quý Đôn',
    code: 'THCS-LQD',
    address: '24 Nguyễn Văn Huyên, Cầu Giấy',
    principalName: 'ThS. Nguyễn Văn An',
    academicYear: '2026-2027',
  });
  assert.equal(okSchool.valid, true);

  const badStu = validateStudentInput({
    studentCode: 'bad code',
    fullName: 'A',
    schoolId: '',
    classId: '',
    dateOfBirth: '12/05/2011',
    parentName: '',
  });
  assert.equal(badStu.valid, false);
  assert.ok(badStu.errors.studentCode);
  assert.ok(badStu.errors.dateOfBirth);
});

test('formatDateVi and buildReportCsv sanitize formula injection and format Vietnamese dates', () => {
  assert.equal(formatDateVi('2026-12-08'), '08/12/2026');
  const csv = buildReportCsv(['Tên', 'Ghi chú'], [['=CMD()', 'Có dấu, phẩy']]);
  assert.ok(csv.startsWith('\uFEFF'));
  assert.match(csv, /'=CMD\(\)/);
  assert.match(csv, /"Có dấu, phẩy"/);
});
