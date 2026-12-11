import React, { useEffect, useMemo, useState } from 'react';
import { BookMarked, Pencil, Plus, Trash2 } from 'lucide-react';
import type {
  AttendanceSession,
  Classroom,
  ClassScheduleSlot,
  TeachingPlanItem,
} from '../types/school';
import { TODAY_DATE } from '../data/seedData';
import type { UpsertTeachingPlanPayload } from '../context/SchoolStoreContext';
import { formatDateVi, getSessionLabel } from '../utils/academics';
import {
  formatTimeRange,
  getScheduledSessionOptions,
  getVnDayLabel,
  makeScheduledSessionKey,
  parseScheduledSessionKey,
} from '../utils/schedules';
import {
  getClassTeachingPlans,
  validateTeachingPlanInput,
} from '../utils/teachingPlans';

interface AdminTeachingPlanEditorProps {
  classroom: Classroom | undefined;
  schedules: ClassScheduleSlot[];
  teachingPlans: TeachingPlanItem[];
  onSavePlan: (
    payload: UpsertTeachingPlanPayload,
  ) => Promise<{ ok: boolean; error?: string }>;
  onDeletePlan: (planId: string) => Promise<void>;
  onClose: () => void;
}

export function AdminTeachingPlanEditor({
  classroom,
  schedules,
  teachingPlans,
  onSavePlan,
  onDeletePlan,
  onClose,
}: AdminTeachingPlanEditorProps) {
  const classId = classroom?.id ?? '';
  const schoolId = classroom?.schoolId ?? '';

  const classPlans = useMemo(
    () => getClassTeachingPlans(teachingPlans, classId),
    [teachingPlans, classId],
  );

  const sessionOptions = useMemo(
    () =>
      classId
        ? getScheduledSessionOptions(schedules, classId, TODAY_DATE, 35, 65)
        : [],
    [schedules, classId],
  );

  const defaultTextbook = classPlans[0]?.textbook ?? 'Global Success 10';
  const defaultSessionOption = useMemo(() => {
    const firstUnplannedUpcoming = sessionOptions.find(
      (opt) =>
        opt.date >= TODAY_DATE &&
        !classPlans.some(
          (p) => p.date === opt.date && p.session === opt.session,
        ),
    );
    return (
      firstUnplannedUpcoming ??
      sessionOptions.find((opt) => opt.date >= TODAY_DATE) ??
      sessionOptions[0] ??
      null
    );
  }, [sessionOptions, classPlans]);

  const [selectedSessionKey, setSelectedSessionKey] = useState<string>(
    defaultSessionOption?.key ?? '',
  );
  const [weekLabel, setWeekLabel] = useState<string>('');
  const [textbook, setTextbook] = useState<string>(defaultTextbook);
  const [lessonTitle, setLessonTitle] = useState<string>('');
  const [pageRange, setPageRange] = useState<string>('');
  const [objectives, setObjectives] = useState<string>('');
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  // Sync defaults when class changes
  useEffect(() => {
    setSelectedSessionKey(defaultSessionOption?.key ?? '');
    setTextbook(defaultTextbook);
    setWeekLabel('');
    setLessonTitle('');
    setPageRange('');
    setObjectives('');
    setFormError(null);
  }, [classId, defaultSessionOption?.key, defaultTextbook]);

  const handleLoadPlanIntoForm = (plan: TeachingPlanItem) => {
    setSelectedSessionKey(makeScheduledSessionKey(plan.date, plan.session));
    setWeekLabel(plan.weekLabel);
    setTextbook(plan.textbook);
    setLessonTitle(plan.lessonTitle);
    setPageRange(plan.pageRange);
    setObjectives(plan.objectives);
    setFormError(null);
  };

  const handleSessionChange = (key: string) => {
    setSelectedSessionKey(key);
    setFormError(null);
    const parsed = parseScheduledSessionKey(key);
    if (!parsed) return;
    const matched = classPlans.find(
      (p) => p.date === parsed.date && p.session === parsed.session,
    );
    if (matched) {
      setWeekLabel(matched.weekLabel);
      setTextbook(matched.textbook);
      setLessonTitle(matched.lessonTitle);
      setPageRange(matched.pageRange);
      setObjectives(matched.objectives);
    } else {
      setWeekLabel('');
      setLessonTitle('');
      setPageRange('');
      setObjectives('');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!classroom) return;
    const parsed = parseScheduledSessionKey(selectedSessionKey);
    if (!parsed) {
      setFormError('Vui lòng chọn buổi học đúng theo thời khóa biểu của lớp.');
      return;
    }

    const check = validateTeachingPlanInput({
      classId,
      date: parsed.date,
      session: parsed.session as AttendanceSession,
      weekLabel,
      textbook,
      lessonTitle,
      pageRange,
      objectives,
    });
    if (!check.valid) {
      setFormError(check.error ?? 'Thông tin Teaching Plan chưa hợp lệ.');
      return;
    }

    setIsSaving(true);
    setFormError(null);
    try {
      const res = await onSavePlan({
        schoolId,
        classId,
        date: parsed.date,
        session: parsed.session,
        weekLabel,
        textbook,
        lessonTitle,
        pageRange,
        objectives,
      });
      if (!res.ok) {
        setFormError(res.error ?? 'Không thể lưu Teaching Plan.');
      } else {
        setWeekLabel('');
        setLessonTitle('');
        setPageRange('');
        setObjectives('');
      }
    } finally {
      setIsSaving(false);
    }
  };

  if (!classroom) return null;

  return (
    <div className="space-y-4">
      {/* Existing fixed Teaching Plan items */}
      <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-slate-700 inline-flex items-center gap-1.5">
            <BookMarked className="w-3.5 h-3.5 text-blue-800" />
            Lộ trình Teaching Plan cố định của lớp {classroom.name} ({classPlans.length} buổi)
          </span>
        </div>

        {classPlans.length === 0 ? (
          <p className="text-xs text-slate-500">
            Lớp {classroom.name} chưa có mục Teaching Plan nào. Hãy chọn buổi học theo TKB bên dưới để cố định bài học và số trang.
          </p>
        ) : (
          <div className="divide-y divide-slate-200/70 max-h-52 overflow-y-auto pr-1">
            {classPlans.map((plan) => (
              <div
                key={plan.id}
                className="py-2 first:pt-0 last:pb-0 flex items-start justify-between gap-3 text-xs"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className="font-semibold text-slate-900">{plan.weekLabel}</span>
                    <span className="font-mono text-slate-500">
                      {formatDateVi(plan.date)} · {getSessionLabel(plan.session)}
                    </span>
                    <span className="font-mono font-semibold text-blue-800">
                      {plan.pageRange}
                    </span>
                  </div>
                  <div className="font-medium text-slate-800">{plan.lessonTitle}</div>
                  {plan.objectives && (
                    <div className="text-[11px] text-slate-500 line-clamp-1">
                      {plan.objectives}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    aria-label={`Sửa Teaching Plan ${plan.weekLabel}`}
                    onClick={() => handleLoadPlanIntoForm(plan)}
                    className="min-w-[32px] min-h-[32px] rounded-lg text-blue-800 hover:bg-blue-50 inline-flex items-center justify-center"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Xóa Teaching Plan ${plan.weekLabel}`}
                    onClick={() => onDeletePlan(plan.id)}
                    className="min-w-[32px] min-h-[32px] rounded-lg text-rose-700 hover:bg-rose-50 inline-flex items-center justify-center"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add / Edit Teaching Plan Form */}
      {sessionOptions.length === 0 ? (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-3.5 text-xs text-amber-900">
          Lớp <strong>{classroom.name}</strong> chưa có ca học nào trong thời khóa biểu. Hãy chuyển sang tab <strong>Thời khóa biểu</strong> để thêm lịch học trước khi gắn Teaching Plan.
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-3.5 border-t border-slate-200 pt-4">
          <div className="text-sm font-semibold text-slate-900">
            Cố định / Cập nhật Teaching Plan cho buổi học
          </div>

          <div>
            <label htmlFor="tp-session-select" className="block text-xs font-medium text-slate-700 mb-1">
              Buổi học theo thời khóa biểu lớp {classroom.name}
            </label>
            <select
              id="tp-session-select"
              value={selectedSessionKey}
              onChange={(e) => handleSessionChange(e.target.value)}
              className="w-full min-h-[42px] px-3 py-2 border border-slate-200 rounded-xl text-xs sm:text-sm bg-white"
            >
              {sessionOptions.map((opt) => {
                const existing = classPlans.find(
                  (p) => p.date === opt.date && p.session === opt.session,
                );
                return (
                  <option key={opt.key} value={opt.key}>
                    {getVnDayLabel(opt.dayOfWeek)}, {formatDateVi(opt.date)} · {getSessionLabel(opt.session)} ({formatTimeRange(opt.slot.startTime, opt.slot.endTime)} · {opt.slot.periodsCount} tiết)
                    {existing ? ` — Đã có: ${existing.weekLabel}` : ''}
                  </option>
                );
              })}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="tp-week-label" className="block text-xs font-medium text-slate-700 mb-1">
                Tuần học
              </label>
              <input
                id="tp-week-label"
                type="text"
                value={weekLabel}
                onChange={(e) => setWeekLabel(e.target.value)}
                placeholder="Ví dụ: Tuần 17"
                className="w-full min-h-[42px] px-3 py-2 border border-slate-200 rounded-xl text-sm"
              />
            </div>
            <div>
              <label htmlFor="tp-textbook" className="block text-xs font-medium text-slate-700 mb-1">
                Giáo trình
              </label>
              <input
                id="tp-textbook"
                type="text"
                value={textbook}
                onChange={(e) => setTextbook(e.target.value)}
                placeholder="Global Success 10"
                className="w-full min-h-[42px] px-3 py-2 border border-slate-200 rounded-xl text-sm"
              />
            </div>
            <div>
              <label htmlFor="tp-page-range" className="block text-xs font-medium text-slate-700 mb-1">
                Số trang sách
              </label>
              <input
                id="tp-page-range"
                type="text"
                value={pageRange}
                onChange={(e) => setPageRange(e.target.value)}
                placeholder="Trang 63–65"
                className="w-full min-h-[42px] px-3 py-2 border border-slate-200 rounded-xl text-sm font-mono"
              />
            </div>
          </div>

          <div>
            <label htmlFor="tp-lesson-title" className="block text-xs font-medium text-slate-700 mb-1">
              Tên bài học / Unit
            </label>
            <input
              id="tp-lesson-title"
              type="text"
              value={lessonTitle}
              onChange={(e) => setLessonTitle(e.target.value)}
              placeholder="Ví dụ: Unit 6: Gender Equality — Speaking & Listening"
              className="w-full min-h-[42px] px-3.5 py-2 border border-slate-200 rounded-xl text-sm"
            />
          </div>

          <div>
            <label htmlFor="tp-objectives" className="block text-xs font-medium text-slate-700 mb-1">
              Trọng tâm &amp; lưu ý điều chỉnh tốc độ giảng dạy
            </label>
            <textarea
              id="tp-objectives"
              rows={2}
              value={objectives}
              onChange={(e) => setObjectives(e.target.value)}
              placeholder="Ví dụ: Hoàn thành bài tập 1–3 trang 64; giữ 10 phút cuối ôn từ vựng cho buổi Speaking tuần sau."
              className="w-full px-3.5 py-2 border border-slate-200 rounded-xl text-sm"
            />
          </div>

          {formError && <p className="text-xs text-rose-700">{formError}</p>}

          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Đóng
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="min-h-[42px] px-5 py-2 rounded-xl bg-blue-800 hover:bg-blue-900 text-white text-sm font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
            >
              <Plus className="w-4 h-4" />
              <span>{isSaving ? 'Đang lưu...' : 'Lưu Teaching Plan buổi này'}</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
