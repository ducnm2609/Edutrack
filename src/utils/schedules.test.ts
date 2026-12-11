import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildLessonExcelRows,
  computeClassPeriodRanges,
  EXCEL_REPORT_HEADERS,
  findMatchingScheduleSlot,
  formatPeriodLabel,
  getQuickPickScheduledSessions,
  getScheduledSessionOptions,
  getVnDayOfWeek,
  makeScheduledSessionKey,
  parseScheduledSessionKey,
  pickDefaultScheduledSession,
  predictPeriodLabelForSession,
  validateScheduleSlotInput,
} from './schedules';
import type { Classroom, ClassScheduleSlot, LessonSessionLog, School } from '../types/school';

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
];

const mockClasses: Classroom[] = [
  {
    id: 'cls_10a1',
    schoolId: 'sch_cva',
    name: '10A1',
    gradeLevel: 'Khối 10',
    homeroomTeacherUid: 't1',
    homeroomTeacherName: 'Mr. David Thompson (UK)',
    academicYear: '2026-2027',
    studentCount: 6,
    createdBy: 'admin',
    createdAt: '',
    updatedAt: '',
  },
  {
    id: 'cls_10a2',
    schoolId: 'sch_cva',
    name: '10A2',
    gradeLevel: 'Khối 10 · Tiếng Anh GVNN',
    homeroomTeacherUid: 't2',
    homeroomTeacherName: 'Ms. Sarah Jenkins (AU)',
    academicYear: '2026-2027',
    studentCount: 4,
    createdBy: 'admin',
    createdAt: '',
    updatedAt: '',
  },
];

const mockSchedules: ClassScheduleSlot[] = [
  {
    id: 's1',
    schoolId: 'sch_cva',
    classId: 'cls_10a1',
    dayOfWeek: 1, // Thứ 2
    session: 'morning',
    startTime: '08:00',
    endTime: '10:00',
    periodsCount: 2,
    subject: 'Tiếng Anh Giao tiếp & Phản xạ (GVNN)',
    createdBy: 'admin',
    createdAt: '',
    updatedAt: '',
  },
  {
    id: 's2',
    schoolId: 'sch_cva',
    classId: 'cls_10a2',
    dayOfWeek: 1, // Thứ 2
    session: 'morning',
    startTime: '08:00',
    endTime: '09:00',
    periodsCount: 1,
    subject: 'Tiếng Anh Speaking & Listening (GVNN)',
    createdBy: 'admin',
    createdAt: '',
    updatedAt: '',
  },
  {
    id: 's3',
    schoolId: 'sch_cva',
    classId: 'cls_10a2',
    dayOfWeek: 2, // Thứ 3
    session: 'morning',
    startTime: '08:00',
    endTime: '09:00',
    periodsCount: 1,
    subject: 'Tiếng Anh Pronunciation & Debate (GVNN)',
    createdBy: 'admin',
    createdAt: '',
    updatedAt: '',
  },
];

const mockLogs: LessonSessionLog[] = [
  // 10A1: 2 periods each Monday
  {
    id: 'log_10a1_w1',
    schoolId: 'sch_cva',
    classId: 'cls_10a1',
    date: '2026-11-30', // Mon
    session: 'morning',
    periodsCount: 2,
    startTime: '08:00',
    endTime: '10:00',
    lessonContent: 'Unit 1: Daily Routines & Present Simple Q&A (Mr. David Thompson)',
    generalComment: 'Students spoke confidently in pair interviews.',
    recordedBy: 't1',
    homeroomTeacherUid: 't1',
    createdAt: '',
    updatedAt: '',
  },
  {
    id: 'log_10a1_w2',
    schoolId: 'sch_cva',
    classId: 'cls_10a1',
    date: '2026-12-07', // Mon
    session: 'morning',
    periodsCount: 2,
    startTime: '08:00',
    endTime: '10:00',
    lessonContent: 'Unit 2: Travel Roleplay & Pronunciation /θ/ - /ð/',
    generalComment: 'Strong participation during speaking games.',
    recordedBy: 't1',
    homeroomTeacherUid: 't1',
    createdAt: '',
    updatedAt: '',
  },
  // 10A2: 1 period Mon + 1 period Tue
  {
    id: 'log_10a2_w1_mon',
    schoolId: 'sch_cva',
    classId: 'cls_10a2',
    date: '2026-11-30', // Mon
    session: 'morning',
    periodsCount: 1,
    startTime: '08:00',
    endTime: '09:00',
    lessonContent: 'Unit 1: Introductions & Natural Intonation (Ms. Sarah Jenkins)',
    generalComment: 'Focused well on listening warm-up.',
    recordedBy: 't2',
    homeroomTeacherUid: 't2',
    createdAt: '',
    updatedAt: '',
  },
  {
    id: 'log_10a2_w1_tue',
    schoolId: 'sch_cva',
    classId: 'cls_10a2',
    date: '2026-12-01', // Tue
    session: 'morning',
    periodsCount: 1,
    startTime: '08:00',
    endTime: '09:00',
    lessonContent: 'Unit 1 (Part 2): Small-Talk Roleplay & Linking Sounds',
    generalComment: 'Needs extra practice on final consonant endings.',
    recordedBy: 't2',
    homeroomTeacherUid: 't2',
    createdAt: '',
    updatedAt: '',
  },
  {
    id: 'log_10a2_w2_mon',
    schoolId: 'sch_cva',
    classId: 'cls_10a2',
    date: '2026-12-07', // Mon
    session: 'morning',
    periodsCount: 1,
    startTime: '08:00',
    endTime: '09:00',
    lessonContent: 'Unit 2: Storytelling with Past Continuous & Speaking Drills',
    generalComment: 'Enthusiastic group presentations.',
    recordedBy: 't2',
    homeroomTeacherUid: 't2',
    createdAt: '',
    updatedAt: '',
  },
];

test('getVnDayOfWeek maps YYYY-MM-DD dates to Vietnamese weekday numbers accurately', () => {
  // 2026-12-07 is Monday (Thứ 2 = 1), 2026-12-08 is Tuesday (Thứ 3 = 2), 2026-12-06 is Sunday (7)
  assert.equal(getVnDayOfWeek('2026-12-07'), 1);
  assert.equal(getVnDayOfWeek('2026-12-08'), 2);
  assert.equal(getVnDayOfWeek('2026-12-06'), 7);
  assert.equal(getVnDayOfWeek('invalid'), null);
});

test('findMatchingScheduleSlot matches 2-period Mon for 10A1 and 1-period Mon/Tue for 10A2', () => {
  const slot10a1Mon = findMatchingScheduleSlot(mockSchedules, 'cls_10a1', '2026-12-07', 'morning');
  assert.equal(slot10a1Mon?.periodsCount, 2);
  assert.equal(slot10a1Mon?.startTime, '08:00');
  assert.equal(slot10a1Mon?.endTime, '10:00');

  // 10A1 has no class on Tuesday morning
  const slot10a1Tue = findMatchingScheduleSlot(mockSchedules, 'cls_10a1', '2026-12-08', 'morning');
  assert.equal(slot10a1Tue, undefined);

  // 10A2 has 1 period on Tuesday morning
  const slot10a2Tue = findMatchingScheduleSlot(mockSchedules, 'cls_10a2', '2026-12-08', 'morning');
  assert.equal(slot10a2Tue?.periodsCount, 1);
});

test('computeClassPeriodRanges numbers cumulative periods independently for 2-period vs 1-period classes', () => {
  const ranges = computeClassPeriodRanges(mockLogs);
  assert.equal(ranges.get('log_10a1_w1')?.periodLabel, 'Tiết 1 - 2');
  assert.equal(ranges.get('log_10a1_w2')?.periodLabel, 'Tiết 3 - 4');

  assert.equal(ranges.get('log_10a2_w1_mon')?.periodLabel, 'Tiết 1');
  assert.equal(ranges.get('log_10a2_w1_tue')?.periodLabel, 'Tiết 2');
  assert.equal(ranges.get('log_10a2_w2_mon')?.periodLabel, 'Tiết 3');

  // Predicting next new session for 10A2 on Tue 2026-12-08 (1 period) -> Tiết 4
  assert.equal(
    predictPeriodLabelForSession(mockLogs, 'cls_10a2', '2026-12-08', 'morning', 1),
    'Tiết 4',
  );
  assert.equal(formatPeriodLabel(5, 2), 'Tiết 5 - 6');
});

test('buildLessonExcelRows outputs exact 6-column structure and preserves cumulative period numbers across date windows', () => {
  assert.deepEqual([...EXCEL_REPORT_HEADERS], [
    'STT',
    'Tiết học số bao nhiêu',
    'Tên trường',
    'Tên lớp',
    'Nội dung bài học',
    'Nhận xét chung',
  ]);

  // Filter to week 2 only (2026-12-07..2026-12-08) across both classes 10A1 and 10A2
  const rows = buildLessonExcelRows({
    logs: mockLogs,
    schools: mockSchools,
    classes: mockClasses,
    selectedClassIds: ['cls_10a1', 'cls_10a2'],
    fromDate: '2026-12-07',
    toDate: '2026-12-08',
  });

  assert.equal(rows.length, 2);
  assert.equal(rows[0].stt, 1);
  assert.equal(rows[0].className, '10A1');
  assert.equal(rows[0].periodLabel, 'Tiết 3 - 4');
  assert.equal(rows[0].schoolName, 'Trường THPT Chu Văn An');

  assert.equal(rows[1].stt, 2);
  assert.equal(rows[1].className, '10A2');
  assert.equal(rows[1].periodLabel, 'Tiết 3');
});

test('validateScheduleSlotInput rejects invalid time order or out-of-range periods', () => {
  assert.equal(
    validateScheduleSlotInput({
      classId: 'cls_10a1',
      dayOfWeek: 1,
      startTime: '10:00',
      endTime: '08:00',
      periodsCount: 2,
      subject: 'Tiếng Anh Giao tiếp (GVNN)',
    }).valid,
    false,
  );
  assert.equal(
    validateScheduleSlotInput({
      classId: 'cls_10a1',
      dayOfWeek: 1,
      startTime: '08:00',
      endTime: '10:00',
      periodsCount: 2,
      subject: 'Tiếng Anh Giao tiếp (GVNN)',
    }).valid,
    true,
  );
});

test('getScheduledSessionOptions returns strictly timetable-matching dates and sessions only', () => {
  // 10A1 only has Monday (dayOfWeek = 1) morning
  const opts10a1 = getScheduledSessionOptions(mockSchedules, 'cls_10a1', '2026-12-08', 21, 21);
  assert.ok(opts10a1.length >= 6);
  for (const opt of opts10a1) {
    assert.equal(opt.dayOfWeek, 1);
    assert.equal(opt.session, 'morning');
    assert.equal(opt.key, makeScheduledSessionKey(opt.date, 'morning'));
    assert.equal(getVnDayOfWeek(opt.date), 1);
  }
  // Tuesday 2026-12-08 MUST NOT appear for 10A1
  assert.equal(opts10a1.some((opt) => opt.date === '2026-12-08'), false);

  // 10A2 has Monday (1) and Tuesday (2) morning only
  const opts10a2 = getScheduledSessionOptions(mockSchedules, 'cls_10a2', '2026-12-08', 14, 14);
  assert.ok(opts10a2.length >= 8);
  for (const opt of opts10a2) {
    assert.ok(opt.dayOfWeek === 1 || opt.dayOfWeek === 2);
    assert.equal(opt.session, 'morning');
  }
  // Wednesday 2026-12-09 MUST NOT appear for 10A2
  assert.equal(opts10a2.some((opt) => opt.date === '2026-12-09'), false);

  // Unscheduled class returns empty list
  assert.deepEqual(getScheduledSessionOptions(mockSchedules, 'cls_unscheduled', '2026-12-08'), []);
});

test('pickDefaultScheduledSession and getQuickPickScheduledSessions center around anchorDate', () => {
  const opts10a1 = getScheduledSessionOptions(mockSchedules, 'cls_10a1', '2026-12-08', 35, 35);
  const picked = pickDefaultScheduledSession(opts10a1, '2026-12-08');
  assert.equal(picked?.date, '2026-12-07'); // Most recent Monday on or before Tue Dec 8
  assert.equal(picked?.session, 'morning');

  const quickPicks = getQuickPickScheduledSessions(opts10a1, '2026-12-08', 5);
  assert.equal(quickPicks.length, 5);
  // Last quick pick is 1 upcoming Monday (2026-12-14), preceded by 4 past/today Mondays ending on 2026-12-07
  assert.equal(quickPicks[quickPicks.length - 1].date, '2026-12-14');
  assert.equal(quickPicks[quickPicks.length - 2].date, '2026-12-07');

  assert.equal(pickDefaultScheduledSession([], '2026-12-08'), null);
});

test('parseScheduledSessionKey parses valid keys and rejects malformed values', () => {
  assert.deepEqual(parseScheduledSessionKey('2026-12-07|morning'), {
    date: '2026-12-07',
    session: 'morning',
  });
  assert.deepEqual(parseScheduledSessionKey('2026-12-04|afternoon'), {
    date: '2026-12-04',
    session: 'afternoon',
  });
  assert.equal(parseScheduledSessionKey('2026-12-07'), null);
  assert.equal(parseScheduledSessionKey('2026-12-07|evening'), null);
  assert.equal(parseScheduledSessionKey('invalid|morning'), null);
});

