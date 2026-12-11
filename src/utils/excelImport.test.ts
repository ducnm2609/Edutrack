import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildClassImportTemplateRows,
  buildStudentImportTemplateRows,
  generateUniqueStudentCodes,
  parseClassImportRows,
  parseExcelDate,
  parseScheduleExpression,
  parseStudentImportRows,
} from './excelImport';
import type { Classroom, School, Student } from '../types/school';

const mockSchools: School[] = [
  {
    id: 'sch_cva',
    name: 'Trường THPT Chu Văn An',
    code: 'THPT-CVA',
    level: 'THPT',
    address: 'Hà Nội',
    principalName: 'Lê Mai Anh',
    academicYear: '2026-2027',
    status: 'active',
    createdBy: 'admin',
    createdAt: '',
    updatedAt: '',
  },
  {
    id: 'sch_ntt',
    name: 'Trường THCS Nguyễn Trường Tộ',
    code: 'THCS-NTT',
    level: 'THCS',
    address: 'Hà Nội',
    principalName: 'Phạm Hoàng Long',
    academicYear: '2026-2027',
    status: 'active',
    createdBy: 'admin',
    createdAt: '',
    updatedAt: '',
  },
];

const mockClasses: Classroom[] = [
  {
    id: 'cls_10a1',
    code: 'CVA-10A1',
    schoolId: 'sch_cva',
    name: '10A1',
    gradeLevel: 'Khối 10 · Tiếng Anh GVNN',
    homeroomTeacherUid: 't1',
    homeroomTeacherName: 'Mr. David Thompson (UK)',
    academicYear: '2026-2027',
    startDate: '2026-09-05',
    endDate: '2027-05-25',
    studentCount: 1,
    createdBy: 'admin',
    createdAt: '',
    updatedAt: '',
  },
];

const mockStudents: Student[] = [
  {
    id: 'stu_001',
    studentCode: 'HS2026-001',
    fullName: 'Phùng Gia Huy',
    schoolId: 'sch_cva',
    classId: 'cls_10a1',
    className: '10A1',
    dateOfBirth: '2011-04-12',
    gender: 'Nam',
    parentUid: 'p1',
    parentName: 'Ông Phùng Văn Hùng',
    parentPhone: '0936774120',
    parentEmail: 'hung.phung@gmail.com',
    homeroomTeacherUid: 't1',
    conduct: 'Tốt',
    status: 'active',
    createdBy: 'admin',
    createdAt: '',
    updatedAt: '',
  },
];

test('parseExcelDate parses ISO, Vietnamese DD/MM/YYYY, Date objects, and Excel serials while rejecting invalid dates', () => {
  assert.equal(parseExcelDate('2026-09-05'), '2026-09-05');
  assert.equal(parseExcelDate('05/09/2026'), '2026-09-05');
  assert.equal(parseExcelDate('5-9-2026'), '2026-09-05');
  assert.equal(parseExcelDate(new Date(Date.UTC(2026, 8, 5))), '2026-09-05');
  // 2026-09-05 as Excel serial (days since 1899-12-30)
  const expectedSerial = Math.round(
    (Date.UTC(2026, 8, 5) - Date.UTC(1899, 11, 30)) / 86400000,
  );
  assert.equal(parseExcelDate(expectedSerial), '2026-09-05');

  // Invalid calendar dates
  assert.equal(parseExcelDate('31/02/2026'), null);
  assert.equal(parseExcelDate('not-a-date'), null);
  assert.equal(parseExcelDate(''), null);
});

test('parseScheduleExpression parses single and multi-slot Vietnamese timetables and rejects malformed ranges', () => {
  const res1 = parseScheduleExpression('Thứ 2 08:00-10:00 (2 tiết)');
  assert.equal(res1.error, undefined);
  assert.equal(res1.slots.length, 1);
  assert.equal(res1.slots[0].dayOfWeek, 1);
  assert.equal(res1.slots[0].session, 'morning');
  assert.equal(res1.slots[0].periodsCount, 2);

  const res2 = parseScheduleExpression('T2 8h00-9h00 (1 tiết); T6 14:00-15:00');
  assert.equal(res2.error, undefined);
  assert.equal(res2.slots.length, 2);
  assert.equal(res2.slots[0].dayOfWeek, 1);
  assert.equal(res2.slots[0].startTime, '08:00');
  assert.equal(res2.slots[0].periodsCount, 1);
  assert.equal(res2.slots[1].dayOfWeek, 5);
  assert.equal(res2.slots[1].session, 'afternoon');
  assert.equal(res2.slots[1].periodsCount, 1);

  const badTime = parseScheduleExpression('Thứ 2 10:00-08:00 (2 tiết)');
  assert.ok(badTime.error);

  const badDay = parseScheduleExpression('Monday 08:00-10:00');
  assert.ok(badDay.error);
});

test('parseClassImportRows classifies valid, duplicate (existing & in-file), and invalid rows accurately', () => {
  const preview = parseClassImportRows(
    [
      // Row 2: Valid class for THPT-CVA
      {
        'Mã trường': 'THPT-CVA',
        'Mã lớp': 'CVA-11A1',
        'Tên lớp': '11A1',
        'Ngày bắt đầu': '05/09/2026',
        'Ngày kết thúc': '25/05/2027',
        'Thời khoá biểu': 'Thứ 2 08:00-10:00 (2 tiết)',
      },
      // Row 3: Duplicate existing class name (10A1 already in THPT-CVA)
      {
        'Mã trường': 'THPT-CVA',
        'Mã lớp': 'CVA-10A1-NEW',
        'Tên lớp': '10A1',
        'Ngày bắt đầu': '05/09/2026',
        'Ngày kết thúc': '25/05/2027',
        'Thời khoá biểu': 'Thứ 3 08:00-09:00 (1 tiết)',
      },
      // Row 4: Duplicate in-file class name (11A1 repeated)
      {
        'Mã trường': 'THPT-CVA',
        'Mã lớp': 'CVA-11A1-B',
        'Tên lớp': '11A1',
        'Ngày bắt đầu': '05/09/2026',
        'Ngày kết thúc': '25/05/2027',
        'Thời khoá biểu': 'Thứ 4 08:00-09:00 (1 tiết)',
      },
      // Row 5: Invalid (endDate before startDate + unknown school)
      {
        'Mã trường': 'UNKNOWN-SCH',
        'Mã lớp': 'BAD-01',
        'Tên lớp': '12A1',
        'Ngày bắt đầu': '25/05/2027',
        'Ngày kết thúc': '05/09/2026',
        'Thời khoá biểu': 'Thứ 5 08:00-10:00',
      },
      // Row 6: Valid class for THCS-NTT with 2 slots
      {
        'Mã trường': 'THCS-NTT',
        'Mã lớp': 'NTT-9A1',
        'Tên lớp': '9A1',
        'Ngày bắt đầu': '2026-09-05',
        'Ngày kết thúc': '2027-05-25',
        'Thời khóa biểu': 'T3 08:00-09:00 (1 tiết); T5 14:00-15:00 (1 tiết)',
      },
    ],
    mockSchools,
    mockClasses,
  );

  assert.equal(preview.fileError, undefined);
  assert.equal(preview.validRows.length, 2);
  assert.equal(preview.validRows[0].className, '11A1');
  assert.equal(preview.validRows[1].className, '9A1');
  assert.equal(preview.validRows[1].parsedSlots.length, 2);

  assert.equal(preview.duplicateRows.length, 2);
  assert.match(preview.duplicateRows[0].duplicateReason ?? '', /10A1/);
  assert.match(preview.duplicateRows[1].duplicateReason ?? '', /dòng 2/i);

  assert.equal(preview.invalidRows.length, 1);
  assert.ok(preview.invalidRows[0].errors.length >= 2);
});

test('parseStudentImportRows matches classes by code or name, validates contact info, and flags duplicates', () => {
  const preview = parseStudentImportRows(
    [
      // Row 2: Valid student matched by class code CVA-10A1
      {
        'Mã trường': 'THPT-CVA',
        'Mã lớp': 'CVA-10A1',
        'Tên học sinh': 'Nguyễn Thảo Vy',
        'Ngày sinh': '14/05/2011',
        'Tên phụ huynh': 'Bà Nguyễn Thị Hằng',
        'Số điện thoại liên hệ': '0912345678',
        'Email liên hệ': 'hang.nguyen@gmail.com',
      },
      // Row 3: Duplicate existing student in 10A1 (matched by class name "10A1")
      {
        'Mã trường': 'THPT-CVA',
        'Mã lớp': '10A1',
        'Tên học sinh': 'Phùng Gia Huy',
        'Ngày sinh': '12/04/2011',
        'Tên phụ huynh': 'Ông Phùng Văn Hùng',
        'Số điện thoại liên hệ': '0936774120',
        'Email liên hệ': 'hung.phung@gmail.com',
      },
      // Row 4: Duplicate in-file student
      {
        'Mã trường': 'THPT-CVA',
        'Mã lớp': 'CVA-10A1',
        'Tên học sinh': 'Nguyễn Thảo Vy',
        'Ngày sinh': '14/05/2011',
        'Tên phụ huynh': 'Bà Nguyễn Thị Hằng',
        'Số điện thoại liên hệ': '0912345678',
        'Email liên hệ': 'hang.nguyen@gmail.com',
      },
      // Row 5: Invalid phone & email
      {
        'Mã trường': 'THPT-CVA',
        'Mã lớp': 'CVA-10A1',
        'Tên học sinh': 'Lê Minh Khôi',
        'Ngày sinh': '10/10/2011',
        'Tên phụ huynh': 'Ông Lê Văn Nam',
        'Số điện thoại liên hệ': '1234',
        'Email liên hệ': 'khong-phai-email',
      },
    ],
    mockSchools,
    mockClasses,
    mockStudents,
  );

  assert.equal(preview.fileError, undefined);
  assert.equal(preview.validRows.length, 1);
  assert.equal(preview.validRows[0].fullName, 'Nguyễn Thảo Vy');
  assert.equal(preview.validRows[0].classId, 'cls_10a1');
  assert.equal(preview.validRows[0].dateOfBirth, '2011-05-14');

  assert.equal(preview.duplicateRows.length, 2);
  assert.match(preview.duplicateRows[0].duplicateReason ?? '', /Phùng Gia Huy/);
  assert.match(preview.duplicateRows[1].duplicateReason ?? '', /dòng 2/i);

  assert.equal(preview.invalidRows.length, 1);
  assert.ok(preview.invalidRows[0].errors.length >= 2);
});

test('generateUniqueStudentCodes and template builders produce valid, collision-free data', () => {
  const codes = generateUniqueStudentCodes(mockStudents, 3);
  assert.deepEqual(codes, ['HS2026-002', 'HS2026-003', 'HS2026-004']);

  const classTemplate = buildClassImportTemplateRows(mockSchools, 'sch_cva');
  assert.equal(classTemplate[0].length, 6);
  assert.equal(classTemplate[1][0], 'THPT-CVA');

  const studentTemplate = buildStudentImportTemplateRows(
    mockSchools,
    mockClasses,
    'sch_cva',
    'cls_10a1',
  );
  assert.equal(studentTemplate[0].length, 7);
  assert.equal(studentTemplate[1][0], 'THPT-CVA');
  assert.equal(studentTemplate[1][1], 'CVA-10A1');
});
