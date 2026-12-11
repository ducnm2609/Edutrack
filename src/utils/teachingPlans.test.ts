import test from 'node:test';
import assert from 'node:assert/strict';
import type { TeachingPlanItem } from '../types/school';
import {
  findTeachingPlanForSession,
  formatTeachingPlanForLessonInput,
  getClassTeachingPlans,
  getTeachingPlanContext,
  makeTeachingPlanId,
  validateTeachingPlanInput,
} from './teachingPlans';

const SAMPLE_PLANS: TeachingPlanItem[] = [
  {
    id: 'tp_2026-12-14_morning_cls_10a1',
    schoolId: 'sch_cva',
    classId: 'cls_10a1',
    date: '2026-12-14',
    session: 'morning',
    weekLabel: 'Tuần 15',
    textbook: 'Global Success 10',
    lessonTitle: 'Unit 5: Future Technology — Listening',
    pageRange: 'Trang 57–59',
    objectives: 'Nghe hiểu Audio 5.2–5.4 và chữa bài trang 58.',
    createdBy: 'demo_admin_01',
    createdAt: '2026-08-25T08:00:00Z',
    updatedAt: '2026-08-25T08:00:00Z',
  },
  {
    id: 'tp_2026-11-30_morning_cls_10a1',
    schoolId: 'sch_cva',
    classId: 'cls_10a1',
    date: '2026-11-30',
    session: 'morning',
    weekLabel: 'Tuần 13',
    textbook: 'Global Success 10',
    lessonTitle: 'Unit 4: Travel & Culture — Speaking',
    pageRange: 'Trang 44–46',
    objectives: 'Đóng vai sân bay theo cặp.',
    createdBy: 'demo_admin_01',
    createdAt: '2026-08-25T08:00:00Z',
    updatedAt: '2026-08-25T08:00:00Z',
  },
  {
    id: 'tp_2026-12-07_morning_cls_10a1',
    schoolId: 'sch_cva',
    classId: 'cls_10a1',
    date: '2026-12-07',
    session: 'morning',
    weekLabel: 'Tuần 14',
    textbook: 'Global Success 10',
    lessonTitle: 'Unit 5: Future Technology — Speaking',
    pageRange: 'Trang 54–56',
    objectives: 'Thuyết trình nhóm về AI.',
    createdBy: 'demo_admin_01',
    createdAt: '2026-08-25T08:00:00Z',
    updatedAt: '2026-08-25T08:00:00Z',
  },
  {
    id: 'tp_2026-12-07_afternoon_cls_10a1',
    schoolId: 'sch_cva',
    classId: 'cls_10a1',
    date: '2026-12-07',
    session: 'afternoon',
    weekLabel: 'Tuần 14 (Chiều)',
    textbook: 'Global Success 10',
    lessonTitle: 'Speaking Extra Lab',
    pageRange: 'Trang 56',
    objectives: 'Luyện phát âm bổ sung.',
    createdBy: 'demo_admin_01',
    createdAt: '2026-08-25T08:00:00Z',
    updatedAt: '2026-08-25T08:00:00Z',
  },
  {
    id: 'tp_2026-12-07_morning_cls_10a2',
    schoolId: 'sch_cva',
    classId: 'cls_10a2',
    date: '2026-12-07',
    session: 'morning',
    weekLabel: 'Tuần 14',
    textbook: 'Global Success 10',
    lessonTitle: 'Unit 5: Environment',
    pageRange: 'Trang 52–53',
    objectives: 'Tranh biện ngắn.',
    createdBy: 'demo_admin_01',
    createdAt: '2026-08-25T08:00:00Z',
    updatedAt: '2026-08-25T08:00:00Z',
  },
];

test('getClassTeachingPlans sorts strictly chronologically including morning before afternoon', () => {
  const sorted = getClassTeachingPlans(SAMPLE_PLANS, 'cls_10a1');
  assert.deepEqual(
    sorted.map((p) => `${p.date}:${p.session}`),
    [
      '2026-11-30:morning',
      '2026-12-07:morning',
      '2026-12-07:afternoon',
      '2026-12-14:morning',
    ],
  );
});

test('getTeachingPlanContext returns exact current, previous, and next session plans for pacing', () => {
  const ctx = getTeachingPlanContext(SAMPLE_PLANS, 'cls_10a1', '2026-12-07', 'morning');
  assert.equal(ctx.currentPlan?.weekLabel, 'Tuần 14');
  assert.equal(ctx.currentPlan?.pageRange, 'Trang 54–56');
  assert.equal(ctx.previousPlan?.weekLabel, 'Tuần 13');
  assert.equal(ctx.nextPlan?.date, '2026-12-07');
  assert.equal(ctx.nextPlan?.session, 'afternoon');
  assert.equal(ctx.upcomingPlans.length, 2);

  // When on an unconfigured future date between plans, previous & next still resolve cleanly
  const gapCtx = getTeachingPlanContext(SAMPLE_PLANS, 'cls_10a1', '2026-12-10', 'morning');
  assert.equal(gapCtx.currentPlan, null);
  assert.equal(gapCtx.previousPlan?.date, '2026-12-07');
  assert.equal(gapCtx.nextPlan?.date, '2026-12-14');
  assert.equal(gapCtx.nextPlan?.pageRange, 'Trang 57–59');
});

test('findTeachingPlanForSession and formatTeachingPlanForLessonInput produce clean lesson strings', () => {
  const found = findTeachingPlanForSession(SAMPLE_PLANS, 'cls_10a1', '2026-12-14', 'morning');
  assert.ok(found);
  assert.equal(
    formatTeachingPlanForLessonInput(found),
    'Unit 5: Future Technology — Listening (Global Success 10, Trang 57–59) — Nghe hiểu Audio 5.2–5.4 và chữa bài trang 58.',
  );
  assert.equal(
    makeTeachingPlanId('cls_10a1', '2026-12-14', 'morning'),
    'tp_2026-12-14_morning_cls_10a1',
  );
});

test('validateTeachingPlanInput enforces blueprint bounds and rejects malformed fields', () => {
  assert.equal(
    validateTeachingPlanInput({
      classId: 'cls_10a1',
      date: '2026-12-28',
      session: 'morning',
      weekLabel: 'Tuần 17',
      textbook: 'Global Success 10',
      lessonTitle: 'Unit 6: Gender Equality — Speaking',
      pageRange: 'Trang 66–68',
      objectives: 'Thảo luận nhóm và trình bày quan điểm.',
    }).valid,
    true,
  );

  assert.equal(
    validateTeachingPlanInput({
      classId: 'cls_10a1',
      date: '28/12/2026',
      session: 'morning',
      weekLabel: 'Tuần 17',
      textbook: 'Global Success 10',
      lessonTitle: 'Unit 6',
      pageRange: 'Trang 66',
      objectives: '',
    }).valid,
    false,
  );

  assert.equal(
    validateTeachingPlanInput({
      classId: 'cls_10a1',
      date: '2026-12-28',
      session: 'morning',
      weekLabel: 'Tuần 17',
      textbook: 'Global Success 10',
      lessonTitle: 'Unit 6',
      pageRange: '',
      objectives: '',
    }).valid,
    false,
  );
});
