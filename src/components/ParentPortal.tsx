import React, { useEffect, useMemo, useState } from 'react';
import { SubjectScoreChart } from './AnalyticsCharts';
import {
  Bell,
  BookOpen,
  CalendarCheck2,
  CalendarPlus,
  LayoutDashboard,
  X,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useSchoolStore } from '../context/SchoolStoreContext';
import { TODAY_DATE } from '../data/seedData';
import type { AttendanceSession, Semester } from '../types/school';
import {
  classifyAcademicRank,
  formatDateVi,
  getAttendanceStatusLabel,
  getSessionLabel,
  summarizeAttendance,
} from '../utils/academics';
import {
  calculateWeightedCategoryGpa,
  filterGradesForClassCategories,
  resolveClassGradeCategories,
} from '../utils/gradeCategories';
import {
  getLocalizedAcademicRank,
  getLocalizedAttendanceStatus,
  getLocalizedDayLabel,
  getLocalizedSessionLabel,
} from '../utils/i18n';
import {
  formatTimeRange,
  getClassScheduleSlots,
} from '../utils/schedules';
import { AppShell, type NavItem } from './AppShell';

export function ParentPortal() {
  const {
    currentUser,
    schools,
    classes,
    students,
    gradeCategories,
    attendance,
    grades,
    announcements,
    schedules,
    submitAbsenceRequest,
  } = useSchoolStore();
  const { lang, t } = useLanguage();

  const parentNav = useMemo<NavItem[]>(
    () => [
      { id: 'overview', label: t('parent.nav.overview'), shortLabel: t('parent.nav.overviewShort'), icon: LayoutDashboard },
      { id: 'attendance', label: t('parent.nav.attendance'), shortLabel: t('parent.nav.attendanceShort'), icon: CalendarCheck2 },
      { id: 'grades', label: t('parent.nav.grades'), shortLabel: t('parent.nav.gradesShort'), icon: BookOpen },
      { id: 'notices', label: t('parent.nav.notices'), shortLabel: t('parent.nav.noticesShort'), icon: Bell },
    ],
    [t],
  );

  const pageTitles = useMemo<Record<string, string>>(
    () => ({
      overview: t('parent.title.overview'),
      attendance: t('parent.title.attendance'),
      grades: t('parent.title.grades'),
      notices: t('parent.title.notices'),
    }),
    [t],
  );

  const [activeTab, setActiveTab] = useState<string>('overview');
  const [selectedSemester, setSelectedSemester] = useState<Semester>('HK1');
  const [showAbsenceModal, setShowAbsenceModal] = useState(false);

  // Absence request form
  const [absenceForm, setAbsenceForm] = useState({
    date: '2026-12-09',
    session: 'morning' as AttendanceSession,
    reason: '',
  });
  const [absenceError, setAbsenceError] = useState<string | null>(null);

  // Linked children for current parent
  const myChildren = useMemo(() => {
    if (!currentUser) return [];
    const linked = students.filter(
      (s) =>
        s.parentUid === currentUser.uid ||
        currentUser.linkedStudentIds?.includes(s.id),
    );
    return linked.length > 0 ? linked : students.slice(0, 1);
  }, [currentUser, students]);

  const [selectedChildId, setSelectedChildId] = useState<string>(myChildren[0]?.id ?? 'stu_001');

  useEffect(() => {
    if (myChildren.length > 0 && !myChildren.some((c) => c.id === selectedChildId)) {
      setSelectedChildId(myChildren[0].id);
    }
  }, [myChildren, selectedChildId]);

  const child = myChildren.find((c) => c.id === selectedChildId) ?? myChildren[0];
  const childSchool = schools.find((s) => s.id === child?.schoolId);
  const childClass = classes.find((c) => c.id === child?.classId);
  const childSchedules = useMemo(
    () => (child ? getClassScheduleSlots(schedules, child.classId) : []),
    [schedules, child],
  );

  const childAttendance = useMemo(
    () =>
      attendance
        .filter((a) => a.studentId === child?.id)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [attendance, child?.id],
  );

  const attSummary = useMemo(
    () => summarizeAttendance(childAttendance),
    [childAttendance],
  );

  const todayRecord = useMemo(
    () => childAttendance.find((a) => a.date === TODAY_DATE),
    [childAttendance],
  );

  const childClassCategories = useMemo(
    () => resolveClassGradeCategories(childClass, gradeCategories),
    [childClass, gradeCategories],
  );

  const rawChildGrades = useMemo(
    () =>
      grades.filter(
        (g) => g.studentId === child?.id && g.semester === selectedSemester,
      ),
    [grades, child?.id, selectedSemester],
  );

  const childGrades = useMemo(
    () => filterGradesForClassCategories(rawChildGrades, childClassCategories),
    [rawChildGrades, childClassCategories],
  );

  const semesterGpa = useMemo(
    () => calculateWeightedCategoryGpa(rawChildGrades, childClassCategories),
    [rawChildGrades, childClassCategories],
  );
  const academicRank = useMemo(
    () =>
      classifyAcademicRank(
        semesterGpa,
        childGrades.map((g) => g.averageScore),
      ),
    [semesterGpa, childGrades],
  );

  const chartData = useMemo(
    () =>
      childGrades.map((g) => ({
        subject: g.subject,
        averageScore: g.averageScore,
        examScore: g.examScore,
      })),
    [childGrades],
  );

  const relevantAnnouncements = useMemo(
    () =>
      announcements.filter(
        (a) =>
          (a.targetRole === 'all' || a.targetRole === 'parent') &&
          (!a.classId || a.classId === child?.classId),
      ),
    [announcements, child?.classId],
  );

  const handleAbsenceSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!child) return;
    if (absenceForm.reason.trim().length < 5) {
      setAbsenceError('Vui lòng nhập lý do xin nghỉ phép (tối thiểu 5 ký tự).');
      return;
    }
    await submitAbsenceRequest(
      child.id,
      absenceForm.date,
      absenceForm.session,
      absenceForm.reason,
    );
    setAbsenceForm({ date: '2026-12-09', session: 'morning', reason: '' });
    setAbsenceError(null);
    setShowAbsenceModal(false);
  };

  const primaryAction = (
    <button
      type="button"
      onClick={() => setShowAbsenceModal(true)}
      className="min-h-[38px] sm:min-h-[40px] px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-lg bg-blue-800 hover:bg-blue-900 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
    >
      <CalendarPlus className="w-4 h-4" />
      <span>{t('parent.cta.requestAbsence')}</span>
    </button>
  );

  if (!child) {
    return (
      <AppShell
        navItems={parentNav}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        pageTitle={t('shell.portalPrefix', { role: t('role.parent') })}
      >
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-600">
          Tài khoản chưa được liên kết với hồ sơ học sinh nào. Vui lòng liên hệ điều phối viên chương trình Tiếng Anh.
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell
      navItems={parentNav}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      pageTitle={pageTitles[activeTab] ?? t('parent.title.overview')}
      primaryAction={primaryAction}
    >
      {/* Child Selector Strip */}
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="text-sm font-semibold text-slate-900">
            {child.fullName} · {t('common.classPrefix', { name: child.className })}
          </div>
          <div className="text-xs text-slate-500">
            <span className="font-mono">{child.studentCode}</span> · {childSchool?.name ?? 'THPT Chu Văn An'} · {t('role.teacher')}: {childClass?.homeroomTeacherName ?? '—'}
          </div>
          {childSchedules.length > 0 && (
            <div className="text-xs text-blue-800 pt-0.5">
              {childSchedules
                .map(
                  (slot) =>
                    `${getLocalizedDayLabel(slot.dayOfWeek, lang)} ${getLocalizedSessionLabel(slot.session, lang).toLowerCase()} ${formatTimeRange(slot.startTime, slot.endTime)} (${t('common.periodsCount', { count: slot.periodsCount })})`,
                )
                .join(' · ')}
            </div>
          )}
        </div>

        {myChildren.length > 1 && (
          <div
            role="group"
            aria-label="Chọn học sinh theo dõi"
            className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-xl w-fit"
          >
            {myChildren.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedChildId(c.id)}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  c.id === child.id
                    ? 'bg-white text-blue-800 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {c.fullName.split(' ').slice(-2).join(' ')} ({c.className})
              </button>
            ))}
          </div>
        )}
      </div>

      {/* TAB 1: OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* 4 Summary Metrics */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
              <div className="text-xs font-medium text-slate-500">
                {t('parent.kpi.todayStatus')} ({formatDateVi(TODAY_DATE).slice(0, 5)})
              </div>
              <div
                className={`font-display text-lg sm:text-xl font-bold mt-2 ${
                  todayRecord?.status === 'absent'
                    ? 'text-rose-700'
                    : todayRecord?.status === 'late'
                      ? 'text-amber-700'
                      : todayRecord?.status === 'excused'
                        ? 'text-blue-700'
                        : 'text-emerald-700'
                }`}
              >
                {getLocalizedAttendanceStatus(todayRecord?.status ?? 'present', lang)}
              </div>
              <div className="text-xs text-slate-500 mt-1 truncate">
                {todayRecord?.note || getLocalizedSessionLabel('morning', lang)}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
              <div className="text-xs font-medium text-slate-500">{t('parent.kpi.attendanceRate')}</div>
              <div className="font-mono tabular-nums text-2xl sm:text-3xl font-bold text-slate-900 mt-2">
                {attSummary.attendanceRate.toFixed(1)}%
              </div>
              <div className="text-xs text-slate-500 mt-1">
                {t('teacher.kpi.lateExcusedSub', {
                  late: attSummary.late,
                  excused: attSummary.excused + attSummary.absent,
                })}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
              <div className="text-xs font-medium text-slate-500">
                {t('parent.kpi.gpa', { semester: selectedSemester })}
              </div>
              <div className="font-mono tabular-nums text-2xl sm:text-3xl font-bold text-blue-800 mt-2">
                {semesterGpa.toFixed(2)}
              </div>
              <div className="text-xs text-slate-500 mt-1">
                {t('teacher.categoriesCount', { count: childClassCategories.length })} ·{' '}
                {t('common.classPrefix', { name: child.className })}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
              <div className="text-xs font-medium text-slate-500">{t('parent.kpi.conduct')}</div>
              <div className="font-display text-xl sm:text-2xl font-bold text-emerald-700 mt-2">
                {getLocalizedAcademicRank(academicRank, lang)}
              </div>
              <div className="text-xs text-slate-500 mt-1">
                {child.conduct}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Recent Grades Snapshot */}
            <section className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Kết quả {childClassCategories.length} đầu điểm Tiếng Anh — Lớp {child.className}
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('grades')}
                  className="text-xs font-semibold text-blue-800 hover:underline"
                >
                  Xem bảng điểm chi tiết
                </button>
              </div>
              <div className="divide-y divide-slate-100">
                {childGrades.map((g) => (
                  <div key={g.id} className="py-3 flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900">{g.subject}</div>
                      <div className="text-xs text-slate-500 mt-0.5 line-clamp-1">
                        {g.teacherComment || 'Chưa có nhận xét bổ sung'}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-mono tabular-nums text-sm font-bold text-blue-800">
                        {g.averageScore.toFixed(1)}
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono">
                        Thi: {g.examScore.toFixed(1)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Recent Notices & Attendance */}
            <section className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Thông báo mới từ trường
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('notices')}
                  className="text-xs font-semibold text-blue-800 hover:underline"
                >
                  Xem tất cả
                </button>
              </div>
              <div className="divide-y divide-slate-100">
                {relevantAnnouncements.slice(0, 3).map((ann) => (
                  <article key={ann.id} className="py-3 first:pt-0 space-y-1">
                    <div className="text-xs text-slate-500">
                      {ann.category} · {formatDateVi(ann.createdAt.slice(0, 10))}
                    </div>
                    <h3 className="text-sm font-semibold text-slate-900">{ann.title}</h3>
                    <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                      {ann.content}
                    </p>
                  </article>
                ))}
              </div>
            </section>
          </div>
        </div>
      )}

      {/* TAB 2: ATTENDANCE HISTORY */}
      {activeTab === 'attendance' && (
        <div className="space-y-5">
          <div className="grid grid-cols-4 gap-2 sm:gap-4 text-center">
            <div className="bg-white border border-slate-200 rounded-xl py-3 px-2">
              <div className="font-mono tabular-nums text-lg sm:text-xl font-bold text-emerald-700">
                {attSummary.present}
              </div>
              <div className="text-[11px] sm:text-xs text-slate-500">Có mặt</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl py-3 px-2">
              <div className="font-mono tabular-nums text-lg sm:text-xl font-bold text-amber-600">
                {attSummary.late}
              </div>
              <div className="text-[11px] sm:text-xs text-slate-500">Đi muộn</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl py-3 px-2">
              <div className="font-mono tabular-nums text-lg sm:text-xl font-bold text-blue-700">
                {attSummary.excused}
              </div>
              <div className="text-[11px] sm:text-xs text-slate-500">Có phép</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl py-3 px-2">
              <div className="font-mono tabular-nums text-lg sm:text-xl font-bold text-rose-700">
                {attSummary.absent}
              </div>
              <div className="text-[11px] sm:text-xs text-slate-500">Vắng KP</div>
            </div>
          </div>

          <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-slate-900">
                Nhật ký điểm danh của em {child.fullName}
              </h2>
              <span className="font-mono tabular-nums text-xs text-slate-500">
                {childAttendance.length} buổi
              </span>
            </div>

            <div className="divide-y divide-slate-100">
              {childAttendance.map((rec) => {
                const statusCls =
                  rec.status === 'present'
                    ? 'text-emerald-700'
                    : rec.status === 'late'
                      ? 'text-amber-700'
                      : rec.status === 'excused'
                        ? 'text-blue-700'
                        : 'text-rose-700';
                return (
                  <div
                    key={rec.id}
                    className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div>
                      <div className="text-sm font-semibold text-slate-900 font-mono tabular-nums">
                        {formatDateVi(rec.date)}{' '}
                        <span className="font-sans font-normal text-slate-500">
                          · {getSessionLabel(rec.session)}
                        </span>
                      </div>
                      <div className="text-xs text-slate-600 mt-0.5">
                        {rec.note || 'Đi học đầy đủ, đúng giờ.'}
                      </div>
                    </div>
                    <span className={`text-xs font-semibold shrink-0 ${statusCls}`}>
                      {getAttendanceStatusLabel(rec.status)}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* TAB 3: ACADEMIC TRANSCRIPT */}
      {activeTab === 'grades' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center p-1 bg-slate-100 rounded-xl w-fit">
              {(['HK1', 'HK2'] as Semester[]).map((sem) => (
                <button
                  key={sem}
                  type="button"
                  onClick={() => setSelectedSemester(sem)}
                  className={`min-h-[38px] px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    selectedSemester === sem
                      ? 'bg-white text-blue-800 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {sem === 'HK1' ? 'Học kỳ 1' : 'Học kỳ 2'}
                </button>
              ))}
            </div>

            <div className="text-sm text-slate-600 font-mono tabular-nums">
              ĐTB Chung: <span className="font-bold text-blue-800">{semesterGpa.toFixed(2)}</span> · Học lực:{' '}
              <span className="font-sans font-semibold text-slate-900">{academicRank}</span>
            </div>
          </div>

          {childGrades.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-2">
              <p className="text-sm font-medium text-slate-800">
                Chưa có bảng điểm cho {selectedSemester === 'HK1' ? 'Học kỳ 1' : 'Học kỳ 2'}
              </p>
              <p className="text-xs text-slate-500">
                Điểm số sẽ hiển thị ngay khi giáo viên nước ngoài hoàn tất cập nhật.
              </p>
            </div>
          ) : (
            <>
              {/* Score Chart */}
              <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                  <h2 className="font-display text-base font-semibold text-slate-900">
                    Biểu đồ kết quả {childClassCategories.length} đầu điểm Tiếng Anh ({selectedSemester})
                  </h2>
                  <span className="text-xs text-slate-500">
                    {childClassCategories.map((c) => `${c.name} (hs ${c.weight})`).join(' · ')}
                  </span>
                </div>
                <div className="pt-2">
                  <SubjectScoreChart data={chartData} />
                </div>
              </section>

              {/* Desktop Transcript Table */}
              <div className="hidden md:block bg-white border border-slate-200 rounded-2xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 bg-slate-50/70">
                        <th className="py-3 px-4">Đầu điểm Tiếng Anh</th>
                        <th className="py-3 px-3 text-right">Miệng</th>
                        <th className="py-3 px-3 text-right">15 phút</th>
                        <th className="py-3 px-3 text-right">1 tiết</th>
                        <th className="py-3 px-3 text-right">Cuối kỳ</th>
                        <th className="py-3 px-4 text-right">ĐTB kỹ năng</th>
                        <th className="py-3 px-4">Nhận xét GV nước ngoài</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {childGrades.map((g) => (
                        <tr key={g.id} className="hover:bg-slate-50/70">
                          <td className="py-3.5 px-4 font-semibold text-slate-900">{g.subject}</td>
                          <td className="py-3.5 px-3 text-right font-mono tabular-nums text-slate-700">
                            {g.oralScore.toFixed(1)}
                          </td>
                          <td className="py-3.5 px-3 text-right font-mono tabular-nums text-slate-700">
                            {g.quiz15Score.toFixed(1)}
                          </td>
                          <td className="py-3.5 px-3 text-right font-mono tabular-nums text-slate-700">
                            {g.test45Score.toFixed(1)}
                          </td>
                          <td className="py-3.5 px-3 text-right font-mono tabular-nums text-slate-700">
                            {g.examScore.toFixed(1)}
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono tabular-nums font-bold text-blue-800">
                            {g.averageScore.toFixed(1)}
                          </td>
                          <td className="py-3.5 px-4 text-xs text-slate-600 max-w-xs">
                            {g.teacherComment || '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Mobile Subject Cards */}
              <div className="md:hidden bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
                {childGrades.map((g) => (
                  <div key={g.id} className="p-4 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-slate-900">{g.subject}</span>
                      <span className="font-mono tabular-nums text-base font-bold text-blue-800">
                        ĐTB {g.averageScore.toFixed(1)}
                      </span>
                    </div>
                    <div className="grid grid-cols-4 gap-2 text-center bg-slate-50 rounded-xl py-2 px-2 font-mono tabular-nums text-xs">
                      <div>
                        <div className="text-[10px] text-slate-500 font-sans">Miệng</div>
                        <div className="font-semibold text-slate-800">{g.oralScore.toFixed(1)}</div>
                      </div>
                      <div>
                        <div className="text-[10px] text-slate-500 font-sans">15 phút</div>
                        <div className="font-semibold text-slate-800">{g.quiz15Score.toFixed(1)}</div>
                      </div>
                      <div>
                        <div className="text-[10px] text-slate-500 font-sans">1 tiết</div>
                        <div className="font-semibold text-slate-800">{g.test45Score.toFixed(1)}</div>
                      </div>
                      <div>
                        <div className="text-[10px] text-slate-500 font-sans">Cuối kỳ</div>
                        <div className="font-semibold text-slate-800">{g.examScore.toFixed(1)}</div>
                      </div>
                    </div>
                    {g.teacherComment && (
                      <p className="text-xs text-slate-600 leading-relaxed">{g.teacherComment}</p>
                    )}
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 4: SCHOOL NOTICES */}
      {activeTab === 'notices' && (
        <section className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
          {relevantAnnouncements.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              Hiện chưa có thông báo mới từ nhà trường.
            </div>
          ) : (
            relevantAnnouncements.map((ann) => (
              <article key={ann.id} className="p-5 space-y-2">
                <div className="text-xs text-slate-500">
                  {ann.category} · {ann.authorName} · {formatDateVi(ann.createdAt.slice(0, 10))}
                </div>
                <h2 className="font-display text-base font-semibold text-slate-900">
                  {ann.title}
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed">{ann.content}</p>
              </article>
            ))
          )}
        </section>
      )}

      {/* MODAL: ABSENCE REQUEST */}
      {showAbsenceModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setShowAbsenceModal(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="absence-request-title"
            className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1.5 bg-slate-200 rounded-full mx-auto mb-4 sm:hidden" />
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2
                  id="absence-request-title"
                  className="font-display text-lg font-bold text-slate-900"
                >
                  Gửi đơn xin nghỉ phép
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Học sinh: {child.fullName} · Lớp {child.className}
                </p>
              </div>
              <button
                type="button"
                aria-label="Đóng đơn xin nghỉ phép"
                onClick={() => setShowAbsenceModal(false)}
                className="min-w-[40px] min-h-[40px] rounded-xl text-slate-400 hover:bg-slate-100 flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAbsenceSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="abs-date" className="block text-sm font-medium text-slate-700 mb-1">
                    Ngày xin nghỉ
                  </label>
                  <input
                    id="abs-date"
                    type="date"
                    value={absenceForm.date}
                    onChange={(e) => setAbsenceForm((p) => ({ ...p, date: e.target.value }))}
                    className="w-full min-h-[44px] px-3 py-2 border border-slate-200 rounded-xl text-sm font-mono"
                  />
                </div>
                <div>
                  <label htmlFor="abs-session" className="block text-sm font-medium text-slate-700 mb-1">
                    Buổi học
                  </label>
                  <select
                    id="abs-session"
                    value={absenceForm.session}
                    onChange={(e) =>
                      setAbsenceForm((p) => ({
                        ...p,
                        session: e.target.value as AttendanceSession,
                      }))
                    }
                    className="w-full min-h-[44px] px-3 py-2 border border-slate-200 rounded-xl text-sm bg-white"
                  >
                    <option value="morning">Buổi sáng</option>
                    <option value="afternoon">Buổi chiều</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="abs-reason" className="block text-sm font-medium text-slate-700 mb-1">
                  Lý do xin nghỉ
                </label>
                <textarea
                  id="abs-reason"
                  rows={3}
                  value={absenceForm.reason}
                  onChange={(e) => {
                    setAbsenceForm((p) => ({ ...p, reason: e.target.value }));
                    setAbsenceError(null);
                  }}
                  placeholder="Ví dụ: Gia đình xin phép cho cháu nghỉ đi khám bệnh định kỳ..."
                  className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm"
                />
                {absenceError && <p className="text-xs text-rose-700 mt-1">{absenceError}</p>}
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAbsenceModal(false)}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-blue-800 hover:bg-blue-900 text-white text-sm font-semibold"
                >
                  Gửi đơn nghỉ phép
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
