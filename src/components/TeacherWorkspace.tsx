import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  BookOpen,
  CalendarClock,
  CheckCheck,
  ClipboardCheck,
  FileSpreadsheet,
  LayoutDashboard,
  Lock,
  Save,
  Send,
  X,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useSchoolStore } from '../context/SchoolStoreContext';
import { TODAY_DATE } from '../data/seedData';
import type {
  AnnouncementCategory,
  AttendanceSession,
  AttendanceStatus,
  Semester,
} from '../types/school';
import {
  calculateSubjectAverage,
  clampScore,
  classifyAcademicRank,
  formatDateVi,
  summarizeAttendance,
} from '../utils/academics';
import { resolveClassGradeCategories } from '../utils/gradeCategories';
import {
  getLocalizedAcademicRank,
  getLocalizedAttendanceStatus,
  getLocalizedDayLabel,
  getLocalizedSessionLabel,
  getLocalizedShortDayLabel,
} from '../utils/i18n';
import {
  findMatchingScheduleSlot,
  formatTimeRange,
  getClassScheduleSlots,
  getQuickPickScheduledSessions,
  getScheduledSessionOptions,
  makeScheduledSessionKey,
  parseScheduledSessionKey,
  pickDefaultScheduledSession,
  predictPeriodLabelForSession,
} from '../utils/schedules';
import {
  DEFAULT_TEACHER_PERMISSIONS,
  getTeacherScopedClasses,
} from '../utils/permissions';
import { AppShell, type NavItem } from './AppShell';
import { ExcelReportExporter } from './ExcelReportExporter';
import { TeachingPlanPanel } from './TeachingPlanPanel';

export type TeacherSubTab = 'overview' | 'attendance' | 'gradebook' | 'notices';

export interface TeacherWorkspaceProps {
  embeddedAdminMode?: boolean;
  initialClassId?: string;
  initialSubTab?: TeacherSubTab;
}

interface DraftGrade {
  oralScore: number;
  quiz15Score: number;
  test45Score: number;
  examScore: number;
  teacherComment: string;
}

export function TeacherWorkspace({
  embeddedAdminMode = false,
  initialClassId,
  initialSubTab,
}: TeacherWorkspaceProps = {}) {
  const {
    currentUser,
    schools,
    classes,
    students,
    teachers,
    gradeCategories,
    attendance,
    grades,
    announcements,
    schedules,
    lessonLogs,
    teachingPlans,
    saveBatchAttendance,
    upsertGrade,
    addAnnouncement,
  } = useSchoolStore();
  const { lang, t } = useLanguage();

  const teacherNav = useMemo<NavItem[]>(
    () => [
      { id: 'overview', label: t('teacher.nav.overview'), shortLabel: t('teacher.nav.overviewShort'), icon: LayoutDashboard },
      { id: 'attendance', label: t('teacher.nav.attendance'), shortLabel: t('teacher.nav.attendanceShort'), icon: ClipboardCheck },
      { id: 'gradebook', label: t('teacher.nav.gradebook'), shortLabel: t('teacher.nav.gradebookShort'), icon: BookOpen },
      { id: 'notices', label: t('teacher.nav.notices'), shortLabel: t('teacher.nav.noticesShort'), icon: Bell },
    ],
    [t],
  );

  const pageTitles = useMemo<Record<string, string>>(
    () => ({
      overview: t('teacher.title.overview'),
      attendance: t('teacher.title.attendance'),
      gradebook: t('teacher.title.gradebook'),
      notices: t('teacher.title.notices'),
    }),
    [t],
  );

  const attendanceOptions = useMemo<
    Array<{ value: AttendanceStatus; label: string; activeClass: string }>
  >(
    () => [
      { value: 'present', label: t('teacher.att.status.present'), activeClass: 'bg-emerald-700 text-white border-emerald-700' },
      { value: 'late', label: t('teacher.att.status.late'), activeClass: 'bg-amber-600 text-white border-amber-600' },
      { value: 'excused', label: t('teacher.att.status.excused'), activeClass: 'bg-blue-700 text-white border-blue-700' },
      { value: 'absent', label: t('teacher.att.status.absent'), activeClass: 'bg-rose-700 text-white border-rose-700' },
    ],
    [t],
  );

  const isAdminSuperAccess = embeddedAdminMode || currentUser?.role === 'admin';

  const [activeTab, setActiveTab] = useState<string>(initialSubTab ?? (embeddedAdminMode ? 'attendance' : 'overview'));
  const [showExcelModal, setShowExcelModal] = useState<boolean>(false);
  const [adminSchoolFilter, setAdminSchoolFilter] = useState<string>('all');

  const currentTeacherProfile = useMemo(
    () => (isAdminSuperAccess ? null : teachers.find((t) => t.uid === currentUser?.uid) ?? null),
    [isAdminSuperAccess, teachers, currentUser?.uid],
  );

  const permissions = useMemo(
    () =>
      isAdminSuperAccess
        ? {
            canTakeAttendance: true,
            canGradeSkills: true,
            canExportExcel: true,
            canSendAnnouncements: true,
          }
        : currentTeacherProfile?.permissions ??
          currentUser?.permissions ??
          DEFAULT_TEACHER_PERMISSIONS,
    [isAdminSuperAccess, currentTeacherProfile, currentUser],
  );

  const isTeacherInactive = !isAdminSuperAccess && currentTeacherProfile?.status === 'inactive';

  // Admin sees ALL classes (optionally filtered by school); Teacher sees strictly assigned classes
  const allAccessibleClasses = useMemo(() => {
    if (!currentUser) return [];
    if (isAdminSuperAccess) {
      return classes;
    }
    if (currentTeacherProfile) {
      return getTeacherScopedClasses(currentTeacherProfile, classes);
    }
    return classes.filter(
      (c) =>
        c.homeroomTeacherUid === currentUser.uid ||
        currentUser.assignedClassIds?.includes(c.id),
    );
  }, [classes, currentUser, currentTeacherProfile, isAdminSuperAccess]);

  const myClasses = useMemo(() => {
    if (!isAdminSuperAccess || adminSchoolFilter === 'all') {
      return allAccessibleClasses;
    }
    return allAccessibleClasses.filter((c) => c.schoolId === adminSchoolFilter);
  }, [allAccessibleClasses, adminSchoolFilter, isAdminSuperAccess]);

  const hasMultiSchoolAssignments = useMemo(
    () => new Set(myClasses.map((c) => c.schoolId)).size > 1,
    [myClasses],
  );

  const [selectedClassId, setSelectedClassId] = useState<string>(
    initialClassId ?? myClasses[0]?.id ?? '',
  );

  useEffect(() => {
    if (initialSubTab) {
      setActiveTab(initialSubTab);
    }
  }, [initialSubTab]);

  useEffect(() => {
    if (initialClassId && allAccessibleClasses.some((c) => c.id === initialClassId)) {
      const target = allAccessibleClasses.find((c) => c.id === initialClassId);
      if (isAdminSuperAccess && adminSchoolFilter !== 'all' && target && target.schoolId !== adminSchoolFilter) {
        setAdminSchoolFilter('all');
      }
      setSelectedClassId(initialClassId);
    }
  }, [initialClassId, allAccessibleClasses, isAdminSuperAccess, adminSchoolFilter]);

  useEffect(() => {
    if (myClasses.length > 0 && !myClasses.some((c) => c.id === selectedClassId)) {
      setSelectedClassId(myClasses[0].id);
    } else if (myClasses.length === 0 && selectedClassId !== '') {
      setSelectedClassId('');
    }
  }, [myClasses, selectedClassId]);

  const activeClass = myClasses.find((c) => c.id === selectedClassId) ?? myClasses[0];
  const activeSchool = schools.find((s) => s.id === activeClass?.schoolId);

  const classGradeCategories = useMemo(
    () => resolveClassGradeCategories(activeClass, gradeCategories),
    [activeClass, gradeCategories],
  );

  const classStudents = useMemo(
    () => students.filter((s) => s.classId === activeClass?.id),
    [students, activeClass?.id],
  );

  // Active class timetable & scheduled dates around TODAY_DATE
  const activeClassSchedules = useMemo(
    () => (activeClass ? getClassScheduleSlots(schedules, activeClass.id) : []),
    [schedules, activeClass],
  );

  const scheduledDateOptions = useMemo(
    () =>
      activeClass
        ? getScheduledSessionOptions(schedules, activeClass.id, TODAY_DATE, 35, 35)
        : [],
    [schedules, activeClass],
  );

  const quickPickDateOptions = useMemo(
    () => getQuickPickScheduledSessions(scheduledDateOptions, TODAY_DATE, 5),
    [scheduledDateOptions],
  );

  // Attendance Roll Call & Session Lesson Log state (strictly constrained to class timetable)
  const [attDate, setAttDate] = useState<string>('');
  const [attSession, setAttSession] = useState<AttendanceSession>('morning');
  const [draftAttendance, setDraftAttendance] = useState<
    Record<string, { status: AttendanceStatus; note: string }>
  >({});
  const [lessonContentDraft, setLessonContentDraft] = useState<string>('');
  const [generalCommentDraft, setGeneralCommentDraft] = useState<string>('');
  const [sessionPeriodsCount, setSessionPeriodsCount] = useState<number>(1);

  // Keep selected date/session strictly inside the active class's scheduled timetable options
  useEffect(() => {
    if (!activeClass) return;
    const currentKey = makeScheduledSessionKey(attDate, attSession);
    const stillValid = scheduledDateOptions.some((opt) => opt.key === currentKey);
    if (stillValid) return;

    const chosen = pickDefaultScheduledSession(scheduledDateOptions, TODAY_DATE);
    if (chosen) {
      setAttDate(chosen.date);
      setAttSession(chosen.session);
    } else {
      setAttDate('');
      setAttSession('morning');
    }
  }, [activeClass?.id, scheduledDateOptions]); // eslint-disable-line react-hooks/exhaustive-deps

  const matchedSlot = useMemo(
    () =>
      activeClass && attDate
        ? findMatchingScheduleSlot(schedules, activeClass.id, attDate, attSession)
        : undefined,
    [schedules, activeClass, attDate, attSession],
  );

  const canEditScheduledAttendance = permissions.canTakeAttendance && Boolean(matchedSlot);
  const selectedSessionKey = matchedSlot ? makeScheduledSessionKey(attDate, attSession) : '';

  const existingLessonLog = useMemo(
    () =>
      activeClass
        ? lessonLogs.find(
            (l) =>
              l.classId === activeClass.id &&
              l.date === attDate &&
              l.session === attSession,
          )
        : undefined,
    [lessonLogs, activeClass, attDate, attSession],
  );

  // Hydrate draft attendance + lesson log whenever class/date/session or stored records change
  useEffect(() => {
    const nextDraft: Record<string, { status: AttendanceStatus; note: string }> = {};
    for (const stu of classStudents) {
      const existing = attendance.find(
        (a) =>
          a.studentId === stu.id &&
          a.date === attDate &&
          a.session === attSession,
      );
      nextDraft[stu.id] = {
        status: existing?.status ?? 'present',
        note: existing?.note ?? '',
      };
    }
    setDraftAttendance(nextDraft);
  }, [classStudents, attendance, attDate, attSession]);

  useEffect(() => {
    setLessonContentDraft(existingLessonLog?.lessonContent ?? '');
    setGeneralCommentDraft(existingLessonLog?.generalComment ?? '');
    setSessionPeriodsCount(
      existingLessonLog?.periodsCount ?? matchedSlot?.periodsCount ?? 1,
    );
  }, [existingLessonLog, matchedSlot]);

  const currentPeriodLabel = useMemo(() => {
    if (!activeClass) return 'Tiết 1';
    return predictPeriodLabelForSession(
      lessonLogs,
      activeClass.id,
      attDate,
      attSession,
      sessionPeriodsCount,
    );
  }, [lessonLogs, activeClass, attDate, attSession, sessionPeriodsCount]);

  const draftSummary = useMemo(() => {
    const list = classStudents.map((s) => ({
      status: draftAttendance[s.id]?.status ?? 'present',
    }));
    return summarizeAttendance(list);
  }, [classStudents, draftAttendance]);

  const handleMarkAllPresent = () => {
    const next: Record<string, { status: AttendanceStatus; note: string }> = {};
    for (const stu of classStudents) {
      next[stu.id] = { status: 'present', note: '' };
    }
    setDraftAttendance(next);
  };

  const handleSaveAttendance = async () => {
    if (!activeClass || !permissions.canTakeAttendance || !matchedSlot || !attDate) return;
    const items = classStudents.map((stu) => ({
      studentId: stu.id,
      status: draftAttendance[stu.id]?.status ?? 'present',
      note: draftAttendance[stu.id]?.note ?? '',
    }));
    const startTime = matchedSlot.startTime;
    const endTime = matchedSlot.endTime;

    await saveBatchAttendance(activeClass.id, attDate, attSession, items, {
      periodsCount: sessionPeriodsCount,
      startTime,
      endTime,
      lessonContent: lessonContentDraft,
      generalComment: generalCommentDraft,
    });
  };

  // Gradebook state (dynamically scoped to the active class's configured GradeCategories)
  const [selectedSubject, setSelectedSubject] = useState<string>(
    classGradeCategories[0]?.name ?? '',
  );
  const [selectedSemester, setSelectedSemester] = useState<Semester>('HK1');
  const [gradeDrafts, setGradeDrafts] = useState<Record<string, DraftGrade>>({});

  useEffect(() => {
    if (classGradeCategories.length === 0) {
      if (selectedSubject !== '') setSelectedSubject('');
      return;
    }
    if (!classGradeCategories.some((cat) => cat.name === selectedSubject)) {
      setSelectedSubject(classGradeCategories[0].name);
    }
  }, [classGradeCategories, selectedSubject]);

  const activeGradeCategory = useMemo(
    () => classGradeCategories.find((cat) => cat.name === selectedSubject) ?? classGradeCategories[0],
    [classGradeCategories, selectedSubject],
  );

  useEffect(() => {
    const next: Record<string, DraftGrade> = {};
    for (const stu of classStudents) {
      const rec = grades.find(
        (g) =>
          g.studentId === stu.id &&
          g.subject === selectedSubject &&
          g.semester === selectedSemester,
      );
      next[stu.id] = {
        oralScore: rec?.oralScore ?? 8.0,
        quiz15Score: rec?.quiz15Score ?? 8.0,
        test45Score: rec?.test45Score ?? 8.0,
        examScore: rec?.examScore ?? 8.0,
        teacherComment: rec?.teacherComment ?? '',
      };
    }
    setGradeDrafts(next);
  }, [classStudents, grades, selectedSubject, selectedSemester]);

  const updateGradeField = (
    studentId: string,
    field: keyof DraftGrade,
    value: string | number,
  ) => {
    setGradeDrafts((prev) => {
      const current = prev[studentId] ?? {
        oralScore: 8,
        quiz15Score: 8,
        test45Score: 8,
        examScore: 8,
        teacherComment: '',
      };
      if (field === 'teacherComment') {
        return { ...prev, [studentId]: { ...current, teacherComment: String(value) } };
      }
      const parsed = Number(value);
      return {
        ...prev,
        [studentId]: {
          ...current,
          [field]: Number.isFinite(parsed) ? clampScore(parsed) : 0,
        },
      };
    });
  };

  const handleSaveStudentGrade = async (studentId: string) => {
    if (!permissions.canGradeSkills) return;
    const draft = gradeDrafts[studentId];
    if (!draft) return;
    await upsertGrade({
      studentId,
      subject: selectedSubject,
      semester: selectedSemester,
      oralScore: draft.oralScore,
      quiz15Score: draft.quiz15Score,
      test45Score: draft.test45Score,
      examScore: draft.examScore,
      teacherComment: draft.teacherComment,
    });
  };

  // Announcement composer state
  const [noticeForm, setNoticeForm] = useState({
    title: '',
    category: 'Thông báo chung' as AnnouncementCategory,
    targetRole: 'parent' as 'all' | 'teacher' | 'parent',
    content: '',
  });
  const [noticeError, setNoticeError] = useState<string | null>(null);

  const handlePublishNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!permissions.canSendAnnouncements) return;
    if (noticeForm.title.trim().length < 3 || noticeForm.content.trim().length < 5) {
      setNoticeError('Tiêu đề phải tối thiểu 3 ký tự và nội dung tối thiểu 5 ký tự.');
      return;
    }
    if (!activeClass) return;
    await addAnnouncement({
      schoolId: activeClass.schoolId,
      classId: activeClass.id,
      title: noticeForm.title,
      content: noticeForm.content,
      category: noticeForm.category,
      targetRole: noticeForm.targetRole,
    });
    setNoticeForm({
      title: '',
      category: 'Thông báo chung',
      targetRole: 'parent',
      content: '',
    });
    setNoticeError(null);
  };

  const todayClassAtt = useMemo(
    () =>
      attendance.filter(
        (a) => a.classId === activeClass?.id && a.date === TODAY_DATE,
      ),
    [attendance, activeClass?.id],
  );
  const todayClassSummary = useMemo(
    () => summarizeAttendance(todayClassAtt),
    [todayClassAtt],
  );

  const primaryAction =
    !activeClass || isTeacherInactive
      ? undefined
      : activeTab === 'attendance' && permissions.canTakeAttendance ? (
          <button
            type="button"
            disabled={!matchedSlot}
            onClick={handleSaveAttendance}
            className="min-h-[38px] sm:min-h-[40px] px-2.5 sm:px-4 py-1.5 sm:py-2 rounded-lg bg-blue-800 hover:bg-blue-900 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Save className="w-4 h-4" />
            <span>{t('teacher.cta.saveAttendance')}</span>
          </button>
        ) : activeTab === 'overview' && permissions.canTakeAttendance ? (
          <button
            type="button"
            onClick={() => setActiveTab('attendance')}
            className="min-h-[38px] sm:min-h-[40px] px-2.5 sm:px-4 py-1.5 sm:py-2 rounded-lg bg-blue-800 hover:bg-blue-900 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            <ClipboardCheck className="w-4 h-4" />
            <span>{t('teacher.nav.attendanceShort')}</span>
          </button>
        ) : undefined;

  const emptyOrLockedState = (
    <section className="bg-white border border-slate-200 rounded-2xl p-8 sm:p-10 max-w-2xl mx-auto text-center space-y-3">
      <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-600 flex items-center justify-center mx-auto">
        <Lock className="w-6 h-6" />
      </div>
      <h2 className="font-display text-lg font-bold text-slate-900">
        {isTeacherInactive
          ? 'Tài khoản giáo viên hiện đang tạm khóa'
          : 'Chưa có trường và lớp Tiếng Anh nào trong phạm vi'}
      </h2>
      <p className="text-sm text-slate-600 leading-relaxed">
        {isTeacherInactive
          ? 'Quản trị viên đã tạm khóa quyền truy cập của tài khoản này. Vui lòng liên hệ Quản trị viên để kích hoạt lại.'
          : isAdminSuperAccess
            ? 'Trường đang lọc chưa có lớp Tiếng Anh nào. Hãy chọn trường khác hoặc mở lớp mới tại mục Trường · Lớp · HS.'
            : 'Quản trị viên chưa phân công trường liên kết và lớp học cho hồ sơ của bạn. Hãy mở cổng Quản trị viên → Phân quyền GV để chỉ định trường và lớp.'}
      </p>
    </section>
  );

  if (isTeacherInactive || !activeClass) {
    if (embeddedAdminMode) {
      return (
        <div className="space-y-4">
          {isAdminSuperAccess && (
            <div className="flex items-center justify-between gap-3">
              <div className="text-xs text-slate-600">
                Toàn quyền Quản trị viên · Truy cập tất cả nghiệp vụ giáo viên
              </div>
              <select
                aria-label="Lọc lớp theo trường trong nghiệp vụ giáo viên"
                value={adminSchoolFilter}
                onChange={(e) => setAdminSchoolFilter(e.target.value)}
                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-medium text-slate-800"
              >
                <option value="all">{t('common.allSchools', { count: schools.length })}</option>
                {schools.map((sch) => (
                  <option key={sch.id} value={sch.id}>
                    {sch.name}
                  </option>
                ))}
              </select>
            </div>
          )}
          {emptyOrLockedState}
        </div>
      );
    }

    return (
      <AppShell
        navItems={teacherNav}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        pageTitle={pageTitles[activeTab] ?? t('teacher.title.overview')}
      >
        {emptyOrLockedState}
      </AppShell>
    );
  }

  const workspaceBody = (
    <>
      {/* Embedded Admin Sub-Navigation Bar + School Scope */}
      {embeddedAdminMode && (
        <div className="mb-5 bg-white border border-slate-200 rounded-2xl p-3.5 sm:p-4 space-y-3">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <div className="text-xs font-semibold text-blue-800">
                {t('teacher.adminBannerTitle')}
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                {t('teacher.adminBannerDesc')}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <select
                aria-label="Filter school in teacher operations"
                value={adminSchoolFilter}
                onChange={(e) => setAdminSchoolFilter(e.target.value)}
                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-slate-800"
              >
                <option value="all">{t('common.allSchools', { count: schools.length })}</option>
                {schools.map((sch) => (
                  <option key={sch.id} value={sch.id}>
                    {sch.name}
                  </option>
                ))}
              </select>
              {primaryAction}
            </div>
          </div>

          <div
            role="tablist"
            aria-label={t('teacher.nav.overview')}
            className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 bg-slate-100 rounded-xl"
          >
            {teacherNav.map((item) => {
              const Icon = item.icon;
              const selected = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveTab(item.id)}
                  className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                    selected
                      ? 'bg-white text-blue-800 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Class Switcher Bar */}
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="text-sm text-slate-600">
          <span className="font-semibold text-slate-900">
            {activeSchool?.name ?? t('common.linkedSchool')}
          </span>
          <span className="mx-2 text-slate-300" aria-hidden="true">·</span>
          <span>
            {t('common.classPrefix', { name: activeClass.name })} (
            {t('common.studentsCount', { count: classStudents.length })})
          </span>
          <span className="mx-2 text-slate-300" aria-hidden="true">·</span>
          <span className="text-xs font-medium text-blue-800">
            {t('teacher.categoriesCount', { count: classGradeCategories.length })}
          </span>
        </div>

        {myClasses.length > 1 && (
          <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-xl w-fit">
            {myClasses.map((cls) => {
              const clsSchool = schools.find((s) => s.id === cls.schoolId);
              return (
                <button
                  key={cls.id}
                  type="button"
                  onClick={() => setSelectedClassId(cls.id)}
                  className={`min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    cls.id === activeClass.id
                      ? 'bg-white text-blue-800 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t('common.classPrefix', { name: cls.name })}
                  {hasMultiSchoolAssignments && clsSchool ? ` · ${clsSchool.code}` : ''}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* TAB 1: TEACHER OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
              <div className="text-xs font-medium text-slate-500">
                {t('teacher.kpi.classSize', { name: activeClass?.name ?? '' })}
              </div>
              <div className="font-mono tabular-nums text-2xl sm:text-3xl font-bold text-slate-900 mt-2">
                {classStudents.length}
              </div>
              <div className="text-xs text-slate-500 mt-1">{t('teacher.kpi.classSizeSub')}</div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
              <div className="text-xs font-medium text-slate-500">{t('teacher.kpi.presentToday')}</div>
              <div className="font-mono tabular-nums text-2xl sm:text-3xl font-bold text-emerald-700 mt-2">
                {todayClassSummary.present}/{classStudents.length}
              </div>
              <div className="text-xs text-slate-500 mt-1">
                {t('teacher.kpi.rateSub', { rate: todayClassSummary.attendanceRate.toFixed(1) })}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
              <div className="text-xs font-medium text-slate-500">{t('teacher.kpi.lateExcused')}</div>
              <div className="font-mono tabular-nums text-2xl sm:text-3xl font-bold text-amber-700 mt-2">
                {todayClassSummary.late + todayClassSummary.excused}
              </div>
              <div className="text-xs text-slate-500 mt-1">
                {t('teacher.kpi.lateExcusedSub', {
                  late: todayClassSummary.late,
                  excused: todayClassSummary.excused,
                })}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
              <div className="text-xs font-medium text-slate-500">{t('teacher.kpi.absentToday')}</div>
              <div className="font-mono tabular-nums text-2xl sm:text-3xl font-bold text-rose-700 mt-2">
                {todayClassSummary.absent}
              </div>
              <div className="text-xs text-slate-500 mt-1">{t('teacher.kpi.absentSub')}</div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <section className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-semibold text-slate-900">
                  {t('teacher.overview.studentListTitle', { name: activeClass?.name ?? '' })}
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('gradebook')}
                  className="text-xs font-semibold text-blue-800 hover:underline"
                >
                  {t('teacher.overview.openGradebook')}
                </button>
              </div>
              <div className="divide-y divide-slate-100">
                {classStudents.map((stu) => {
                  const recToday = todayClassAtt.find((a) => a.studentId === stu.id);
                  const statusValue: AttendanceStatus = recToday?.status ?? 'present';
                  const statusText = getLocalizedAttendanceStatus(statusValue, lang);
                  const statusCls =
                    statusValue === 'absent'
                      ? 'text-rose-700'
                      : statusValue === 'late'
                        ? 'text-amber-700'
                        : statusValue === 'excused'
                          ? 'text-blue-700'
                          : 'text-emerald-700';

                  return (
                    <div key={stu.id} className="py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900 truncate">
                          {stu.fullName}
                        </div>
                        <div className="text-xs text-slate-500">
                          <span className="font-mono">{stu.studentCode}</span> · {t('common.parentShort')}: {stu.parentName}
                        </div>
                      </div>
                      <span className={`text-xs font-semibold shrink-0 ${statusCls}`}>
                        {statusText}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-semibold text-slate-900">
                  {t('teacher.overview.latestNotices')}
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('notices')}
                  className="text-xs font-semibold text-blue-800 hover:underline"
                >
                  {t('teacher.overview.composeNotice')}
                </button>
              </div>
              <div className="divide-y divide-slate-100">
                {announcements.slice(0, 4).map((ann) => (
                  <article key={ann.id} className="py-3 space-y-1">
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

      {/* TAB 2: ATTENDANCE ROLL CALL + CLASS TIMETABLE & LESSON LOG */}
      {activeTab === 'attendance' && (
        <div className="space-y-5">
          {/* Class Timetable Overview Strip */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs font-semibold text-blue-800">
                  <CalendarClock className="w-4 h-4 shrink-0" />
                  <span>{t('teacher.att.timetableHeading', { name: activeClass?.name ?? '' })}</span>
                </div>
                {activeClassSchedules.length === 0 ? (
                  <p className="text-xs text-amber-800">
                    {t('teacher.att.noScheduleWarning')}
                  </p>
                ) : (
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-700">
                    {activeClassSchedules.map((slot) => (
                      <span key={slot.id}>
                        <span className="font-semibold text-slate-900">
                          {getLocalizedDayLabel(slot.dayOfWeek, lang)}
                        </span>{' '}
                        {getLocalizedSessionLabel(slot.session, lang).toLowerCase()}{' '}
                        <span className="font-mono tabular-nums text-slate-800">
                          {formatTimeRange(slot.startTime, slot.endTime)}
                        </span>{' '}
                        (
                        <span className="font-semibold text-blue-800">
                          {t('common.periodsCount', { count: slot.periodsCount })}
                        </span>{' '}
                        · {slot.subject})
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {permissions.canExportExcel ? (
                <button
                  type="button"
                  onClick={() => setShowExcelModal(true)}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  <span>{t('teacher.cta.exportExcel')}</span>
                </button>
              ) : (
                <div className="text-xs text-slate-500 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0">
                  <Lock className="w-3.5 h-3.5 text-slate-400" />
                  <span>{t('teacher.cta.noExportPermission')}</span>
                </div>
              )}
            </div>

            {/* Quick-pick scheduled class sessions */}
            {quickPickDateOptions.length > 0 && (
              <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center gap-2">
                <span className="text-xs text-slate-500 mr-1">{t('teacher.att.quickPickLabel')}</span>
                {quickPickDateOptions.map((opt) => {
                  const isCurrent = opt.key === selectedSessionKey;
                  const hasLog = lessonLogs.some(
                    (l) =>
                      l.classId === activeClass?.id &&
                      l.date === opt.date &&
                      l.session === opt.session,
                  );
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => {
                        setAttDate(opt.date);
                        setAttSession(opt.session);
                      }}
                      className={`min-h-[36px] px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap ${
                        isCurrent
                          ? 'bg-blue-800 text-white border-blue-800'
                          : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {getLocalizedShortDayLabel(opt.dayOfWeek, lang)} · {formatDateVi(opt.date).slice(0, 5)} ({opt.slot.periodsCount}
                      {lang === 'en' ? 'p' : 't'})
                      {hasLog && !isCurrent ? ' ✓' : ''}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Controls Strip */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3 min-w-0 flex-1">
              <div className="w-full sm:w-auto min-w-0">
                <label htmlFor="att-date" className="sr-only">
                  {t('teacher.att.quickPickLabel')}
                </label>
                <select
                  id="att-date"
                  value={selectedSessionKey}
                  disabled={scheduledDateOptions.length === 0}
                  onChange={(e) => {
                    const parsed = parseScheduledSessionKey(e.target.value);
                    if (!parsed) return;
                    const validOpt = scheduledDateOptions.find(
                      (opt) => opt.date === parsed.date && opt.session === parsed.session,
                    );
                    if (!validOpt) return;
                    setAttDate(validOpt.date);
                    setAttSession(validOpt.session);
                  }}
                  className="w-full sm:w-auto max-w-full min-h-[42px] px-3 py-2 border border-slate-200 rounded-xl text-sm font-medium bg-slate-50 text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700 disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {scheduledDateOptions.length === 0 ? (
                    <option value="">{t('teacher.att.noScheduleOption')}</option>
                  ) : (
                    scheduledDateOptions.map((opt) => {
                      const hasLog = lessonLogs.some(
                        (l) =>
                          l.classId === activeClass?.id &&
                          l.date === opt.date &&
                          l.session === opt.session,
                      );
                      const todayTag = opt.date === TODAY_DATE ? t('teacher.att.todayTag') : '';
                      const savedTag = hasLog ? ' ✓' : '';
                      return (
                        <option key={opt.key} value={opt.key}>
                          {getLocalizedDayLabel(opt.dayOfWeek, lang)}, {formatDateVi(opt.date)} ·{' '}
                          {getLocalizedSessionLabel(opt.session, lang)} (
                          {formatTimeRange(opt.slot.startTime, opt.slot.endTime)} ·{' '}
                          {t('common.periodsCount', { count: opt.slot.periodsCount })}){todayTag}
                          {savedTag}
                        </option>
                      );
                    })
                  )}
                </select>
              </div>

              <div className="text-xs text-slate-600">
                {matchedSlot ? (
                  <span>
                    <span className="font-semibold text-emerald-700">
                      {t('teacher.att.onScheduleBadge')}
                    </span>
                    <span className="mx-1.5 text-slate-300" aria-hidden="true">·</span>
                    <span>{getLocalizedSessionLabel(matchedSlot.session, lang)}</span>
                    <span className="mx-1.5 text-slate-300" aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {formatTimeRange(matchedSlot.startTime, matchedSlot.endTime)}
                    </span>
                    <span className="mx-1.5 text-slate-300" aria-hidden="true">·</span>
                    <span className="font-semibold text-blue-800">{currentPeriodLabel}</span>
                  </span>
                ) : (
                  <span className="font-medium text-amber-800">
                    {t('teacher.att.offScheduleWarning')}
                  </span>
                )}
              </div>
            </div>

            <button
              type="button"
              disabled={!canEditScheduledAttendance}
              onClick={handleMarkAllPresent}
              className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <CheckCheck className="w-4 h-4 text-emerald-700" />
              {t('teacher.cta.markAllPresent')}
            </button>
          </div>

          {!matchedSlot && (
            <div
              role="status"
              className="bg-amber-50 border border-amber-200 rounded-2xl px-4 py-3 text-xs sm:text-sm text-amber-900 flex items-center gap-2.5"
            >
              <CalendarClock className="w-4 h-4 text-amber-700 shrink-0" />
              <span>{t('teacher.att.noScheduleWarning')}</span>
            </div>
          )}

          {!permissions.canTakeAttendance && (
            <div
              role="status"
              className="bg-amber-50 border border-amber-200 rounded-2xl px-4 py-3 text-xs sm:text-sm text-amber-900 flex items-center gap-2.5"
            >
              <Lock className="w-4 h-4 text-amber-700 shrink-0" />
              <span>
                Tài khoản chỉ có quyền <strong>xem</strong> sổ điểm danh. Quản trị viên chưa cấp quyền chỉnh sửa điểm danh &amp; nhật ký bài học.
              </span>
            </div>
          )}

          {/* Live Counters */}
          <div className="grid grid-cols-4 gap-2 sm:gap-4 text-center">
            <div className="bg-white border border-slate-200 rounded-xl py-3 px-2">
              <div className="font-mono tabular-nums text-lg sm:text-xl font-bold text-emerald-700">
                {draftSummary.present}
              </div>
              <div className="text-[11px] sm:text-xs text-slate-500">
                {t('teacher.att.counter.present')}
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl py-3 px-2">
              <div className="font-mono tabular-nums text-lg sm:text-xl font-bold text-amber-600">
                {draftSummary.late}
              </div>
              <div className="text-[11px] sm:text-xs text-slate-500">
                {t('teacher.att.counter.late')}
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl py-3 px-2">
              <div className="font-mono tabular-nums text-lg sm:text-xl font-bold text-blue-700">
                {draftSummary.excused}
              </div>
              <div className="text-[11px] sm:text-xs text-slate-500">
                {t('teacher.att.counter.excused')}
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl py-3 px-2">
              <div className="font-mono tabular-nums text-lg sm:text-xl font-bold text-rose-700">
                {draftSummary.absent}
              </div>
              <div className="text-[11px] sm:text-xs text-slate-500">
                {t('teacher.att.counter.absent')}
              </div>
            </div>
          </div>

          {/* Roll Call Rows */}
          <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
            {classStudents.map((stu, idx) => {
              const entry = draftAttendance[stu.id] ?? { status: 'present' as AttendanceStatus, note: '' };
              return (
                <div key={stu.id} className="p-4 sm:px-5 space-y-3">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900">
                        <span className="font-mono text-xs text-slate-400 mr-2">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        {stu.fullName}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5 pl-6">
                        <span className="font-mono">{stu.studentCode}</span> · {t('common.parentShort')}: {stu.parentName}
                      </div>
                    </div>

                    {/* 4-state touch-friendly segmented buttons */}
                    <div
                      role="group"
                      aria-label={`Attendance status for ${stu.fullName}`}
                      className="grid grid-cols-4 gap-1.5 sm:w-auto"
                    >
                      {attendanceOptions.map((opt) => {
                        const selected = entry.status === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            disabled={!canEditScheduledAttendance}
                            aria-pressed={selected}
                            onClick={() =>
                              setDraftAttendance((prev) => ({
                                ...prev,
                                [stu.id]: { ...entry, status: opt.value },
                              }))
                            }
                            className={`min-h-[44px] px-2 sm:px-3.5 py-2 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap disabled:opacity-60 disabled:cursor-not-allowed ${
                              selected
                                ? opt.activeClass
                                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Note Input (always available when not present, or if note exists) */}
                  {(entry.status !== 'present' || entry.note) && (
                    <div className="lg:pl-6">
                      <input
                        type="text"
                        disabled={!canEditScheduledAttendance}
                        aria-label={`Attendance note for ${stu.fullName}`}
                        value={entry.note}
                        onChange={(e) =>
                          setDraftAttendance((prev) => ({
                            ...prev,
                            [stu.id]: { ...entry, note: e.target.value },
                          }))
                        }
                        placeholder={t('teacher.att.notePlaceholder')}
                        className="w-full min-h-[40px] px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700 disabled:opacity-60"
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Lesson Content & Class General Comment Section */}
          <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900">
                  {t('teacher.att.lessonSectionTitle', { name: activeClass?.name ?? '' })}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {t('teacher.att.lessonSectionSub')}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <label
                  htmlFor="session-periods-count"
                  className="text-xs font-medium text-slate-600 whitespace-nowrap"
                >
                  {t('teacher.att.periodsThisSession')}
                </label>
                <select
                  id="session-periods-count"
                  disabled={!canEditScheduledAttendance}
                  value={sessionPeriodsCount}
                  onChange={(e) => setSessionPeriodsCount(Number(e.target.value))}
                  className="min-h-[38px] px-2.5 py-1.5 border border-slate-200 rounded-xl text-xs tabular-nums font-semibold bg-slate-50 text-slate-900 disabled:opacity-60"
                >
                  {[1, 2, 3, 4, 5, 6].map((n) => (
                    <option key={n} value={n}>
                      {t('common.periodsCount', { count: n })}
                    </option>
                  ))}
                </select>
                <span className="text-xs font-semibold text-blue-800 whitespace-nowrap">
                  ({currentPeriodLabel})
                </span>
              </div>
            </div>

            <TeachingPlanPanel
              classId={activeClass.id}
              className={activeClass.name}
              selectedDate={attDate}
              selectedSession={attSession}
              teachingPlans={teachingPlans}
              lessonLogs={lessonLogs}
              scheduledDateOptions={scheduledDateOptions}
              canEditLessonContent={canEditScheduledAttendance}
              onApplyPlanToLessonContent={(formatted) => setLessonContentDraft(formatted)}
              onSelectSession={(nextDate, nextSess) => {
                setAttDate(nextDate);
                setAttSession(nextSess);
              }}
            />

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="lesson-content"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  {t('teacher.att.lessonContentLabel')}
                </label>
                <textarea
                  id="lesson-content"
                  rows={3}
                  disabled={!canEditScheduledAttendance}
                  value={lessonContentDraft}
                  onChange={(e) => setLessonContentDraft(e.target.value)}
                  placeholder={t('teacher.att.lessonContentPlaceholder')}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700 disabled:opacity-60"
                />
              </div>

              <div>
                <label
                  htmlFor="class-general-comment"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  {t('teacher.att.generalCommentLabel')}
                </label>
                <textarea
                  id="class-general-comment"
                  rows={3}
                  disabled={!canEditScheduledAttendance}
                  value={generalCommentDraft}
                  onChange={(e) => setGeneralCommentDraft(e.target.value)}
                  placeholder={t('teacher.att.generalCommentPlaceholder')}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700 disabled:opacity-60"
                />
              </div>
            </div>
          </section>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-3">
            <button
              type="button"
              disabled={!canEditScheduledAttendance}
              onClick={handleSaveAttendance}
              className="w-full sm:w-auto min-h-[48px] px-6 py-3 rounded-xl bg-blue-800 hover:bg-blue-900 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Save className="w-4 h-4" />
              {matchedSlot && attDate
                ? t('teacher.cta.saveAttendanceAndLog', { date: formatDateVi(attDate) })
                : t('teacher.att.noScheduleOption')}
            </button>
          </div>
        </div>
      )}

      {/* TAB 3: GRADEBOOK */}
      {activeTab === 'gradebook' && (
        <div className="space-y-5">
          {/* Class-Configured Grade Categories Summary & Filters */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-2">
                  <label htmlFor="grade-subject" className="text-xs font-medium text-slate-600 whitespace-nowrap">
                    Đầu điểm lớp {activeClass.name}:
                  </label>
                  <select
                    id="grade-subject"
                    value={selectedSubject}
                    disabled={classGradeCategories.length === 0}
                    onChange={(e) => setSelectedSubject(e.target.value)}
                    className="min-h-[42px] px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium text-slate-900 disabled:opacity-60"
                  >
                    {classGradeCategories.map((cat) => (
                      <option key={cat.id} value={cat.name}>
                        {cat.name} (hs {cat.weight})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center p-1 bg-slate-100 rounded-xl">
                  {(['HK1', 'HK2'] as Semester[]).map((sem) => (
                    <button
                      key={sem}
                      type="button"
                      onClick={() => setSelectedSemester(sem)}
                      className={`min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                        selectedSemester === sem
                          ? 'bg-white text-blue-800 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {sem === 'HK1' ? 'Học kỳ 1' : 'Học kỳ 2'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="text-xs text-slate-500">
                Thành phần: Miệng (1) · 15p (1) · 1 tiết (2) · Cuối kỳ (3)
              </div>
            </div>

            <div className="pt-2.5 border-t border-slate-100 text-xs text-slate-600 flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="font-semibold text-slate-800">
                  Cấu hình lớp {activeClass.name} ({classGradeCategories.length} đầu điểm):
                </span>{' '}
                {classGradeCategories.length > 0
                  ? classGradeCategories.map((c) => c.name).join(' · ')
                  : 'Chưa gán đầu điểm nào.'}
              </div>
              {activeGradeCategory && (
                <span className="font-mono text-blue-800 font-semibold">
                  {activeGradeCategory.code} · Hệ số đầu điểm x{activeGradeCategory.weight}
                </span>
              )}
            </div>
          </div>

          {!permissions.canGradeSkills && (
            <div
              role="status"
              className="bg-amber-50 border border-amber-200 rounded-2xl px-4 py-3 text-xs sm:text-sm text-amber-900 flex items-center gap-2.5"
            >
              <Lock className="w-4 h-4 text-amber-700 shrink-0" />
              <span>
                Tài khoản chỉ có quyền <strong>xem</strong> sổ điểm học sinh. Quản trị viên chưa cấp quyền chấm điểm &amp; cập nhật nhận xét.
              </span>
            </div>
          )}

          {classGradeCategories.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-2">
              <p className="text-sm font-semibold text-slate-900">
                Lớp {activeClass.name} chưa có đầu điểm nào đang áp dụng
              </p>
              <p className="text-xs text-slate-500">
                Quản trị viên cần vào mục Danh mục đầu điểm để gán các đầu điểm cho lớp này.
              </p>
            </div>
          ) : (
          <div className="space-y-3">
            {classStudents.map((stu) => {
              const draft = gradeDrafts[stu.id] ?? {
                oralScore: 8,
                quiz15Score: 8,
                test45Score: 8,
                examScore: 8,
                teacherComment: '',
              };
              const liveAvg = calculateSubjectAverage(draft);
              const liveRank = classifyAcademicRank(liveAvg);

              return (
                <div
                  key={stu.id}
                  className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold text-slate-900">{stu.fullName}</div>
                      <div className="text-xs text-slate-500">
                        <span className="font-mono">{stu.studentCode}</span> · {selectedSubject} · {selectedSemester}
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="text-right">
                        <div className="text-[11px] text-slate-500">ĐTB kỹ năng</div>
                        <div className="font-mono tabular-nums text-lg font-bold text-blue-800">
                          {liveAvg.toFixed(1)}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-[11px] text-slate-500">Xếp loại</div>
                        <div className="text-sm font-semibold text-slate-900">
                          {getLocalizedAcademicRank(liveRank, lang)}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* 4 Weighted Score Inputs */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div>
                      <label
                        htmlFor={`oral-${stu.id}`}
                        className="block text-xs font-medium text-slate-600 mb-1"
                      >
                        Miệng (hs 1)
                      </label>
                      <input
                        id={`oral-${stu.id}`}
                        type="number"
                        step="0.1"
                        min="0"
                        max="10"
                        disabled={!permissions.canGradeSkills}
                        value={draft.oralScore}
                        onChange={(e) => updateGradeField(stu.id, 'oralScore', e.target.value)}
                        className="w-full min-h-[42px] px-3 py-2 border border-slate-200 rounded-xl text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700 disabled:bg-slate-50 disabled:opacity-60"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor={`q15-${stu.id}`}
                        className="block text-xs font-medium text-slate-600 mb-1"
                      >
                        15 phút (hs 1)
                      </label>
                      <input
                        id={`q15-${stu.id}`}
                        type="number"
                        step="0.1"
                        min="0"
                        max="10"
                        disabled={!permissions.canGradeSkills}
                        value={draft.quiz15Score}
                        onChange={(e) => updateGradeField(stu.id, 'quiz15Score', e.target.value)}
                        className="w-full min-h-[42px] px-3 py-2 border border-slate-200 rounded-xl text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700 disabled:bg-slate-50 disabled:opacity-60"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor={`t45-${stu.id}`}
                        className="block text-xs font-medium text-slate-600 mb-1"
                      >
                        1 tiết (hs 2)
                      </label>
                      <input
                        id={`t45-${stu.id}`}
                        type="number"
                        step="0.1"
                        min="0"
                        max="10"
                        disabled={!permissions.canGradeSkills}
                        value={draft.test45Score}
                        onChange={(e) => updateGradeField(stu.id, 'test45Score', e.target.value)}
                        className="w-full min-h-[42px] px-3 py-2 border border-slate-200 rounded-xl text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700 disabled:bg-slate-50 disabled:opacity-60"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor={`exam-${stu.id}`}
                        className="block text-xs font-medium text-slate-600 mb-1"
                      >
                        Cuối kỳ (hs 3)
                      </label>
                      <input
                        id={`exam-${stu.id}`}
                        type="number"
                        step="0.1"
                        min="0"
                        max="10"
                        disabled={!permissions.canGradeSkills}
                        value={draft.examScore}
                        onChange={(e) => updateGradeField(stu.id, 'examScore', e.target.value)}
                        className="w-full min-h-[42px] px-3 py-2 border border-slate-200 rounded-xl text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700 disabled:bg-slate-50 disabled:opacity-60"
                      />
                    </div>
                  </div>

                  {/* Comment + Save button */}
                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <input
                      type="text"
                      disabled={!permissions.canGradeSkills}
                      aria-label={`Nhận xét giáo viên cho ${stu.fullName}`}
                      value={draft.teacherComment}
                      onChange={(e) =>
                        updateGradeField(stu.id, 'teacherComment', e.target.value)
                      }
                      placeholder="Nhập nhận xét về tiến độ học tập..."
                      className="flex-1 min-h-[42px] px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-700/20 disabled:opacity-60"
                    />
                    <button
                      type="button"
                      disabled={!permissions.canGradeSkills}
                      onClick={() => handleSaveStudentGrade(stu.id)}
                      className="min-h-[42px] px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors disabled:opacity-45 disabled:cursor-not-allowed"
                    >
                      <Save className="w-4 h-4" />
                      Lưu điểm {stu.fullName.split(' ').slice(-1)[0]}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
          )}
        </div>
      )}

      {/* TAB 4: CLASS ANNOUNCEMENTS */}
      {activeTab === 'notices' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <section className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 h-fit">
            <h2 className="font-display text-base font-semibold text-slate-900 mb-4">
              Soạn thông báo mới cho lớp {activeClass.name}
            </h2>
            {!permissions.canSendAnnouncements && (
              <div
                role="status"
                className="mb-4 bg-amber-50 border border-amber-200 rounded-xl px-3.5 py-2.5 text-xs text-amber-900 flex items-start gap-2"
              >
                <Lock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <span>
                  Quản trị viên chưa cấp quyền gửi thông báo tới phụ huynh cho tài khoản này.
                </span>
              </div>
            )}
            <form onSubmit={handlePublishNotice} className="space-y-4">
              <div>
                <label htmlFor="notice-title" className="block text-sm font-medium text-slate-700 mb-1">
                  Tiêu đề thông báo
                </label>
                <input
                  id="notice-title"
                  type="text"
                  disabled={!permissions.canSendAnnouncements}
                  value={noticeForm.title}
                  onChange={(e) => setNoticeForm((p) => ({ ...p, title: e.target.value }))}
                  placeholder="Ví dụ: Lịch kiểm tra Speaking 1-1 với giáo viên nước ngoài"
                  className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 rounded-xl text-sm disabled:bg-slate-50 disabled:opacity-60"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="notice-cat" className="block text-sm font-medium text-slate-700 mb-1">
                    Chủ đề
                  </label>
                  <select
                    id="notice-cat"
                    disabled={!permissions.canSendAnnouncements}
                    value={noticeForm.category}
                    onChange={(e) =>
                      setNoticeForm((p) => ({
                        ...p,
                        category: e.target.value as AnnouncementCategory,
                      }))
                    }
                    className="w-full min-h-[44px] px-3 py-2 border border-slate-200 rounded-xl text-sm bg-white disabled:bg-slate-50 disabled:opacity-60"
                  >
                    <option value="Thông báo chung">Thông báo chung</option>
                    <option value="Lịch thi">Lịch thi</option>
                    <option value="Họp phụ huynh">Họp phụ huynh</option>
                    <option value="Điểm danh">Điểm danh</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="notice-target" className="block text-sm font-medium text-slate-700 mb-1">
                    Người nhận
                  </label>
                  <select
                    id="notice-target"
                    disabled={!permissions.canSendAnnouncements}
                    value={noticeForm.targetRole}
                    onChange={(e) =>
                      setNoticeForm((p) => ({
                        ...p,
                        targetRole: e.target.value as 'all' | 'teacher' | 'parent',
                      }))
                    }
                    className="w-full min-h-[44px] px-3 py-2 border border-slate-200 rounded-xl text-sm bg-white disabled:bg-slate-50 disabled:opacity-60"
                  >
                    <option value="parent">Phụ huynh lớp</option>
                    <option value="all">Tất cả</option>
                    <option value="teacher">Giáo viên</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="notice-content" className="block text-sm font-medium text-slate-700 mb-1">
                  Nội dung chi tiết
                </label>
                <textarea
                  id="notice-content"
                  rows={4}
                  disabled={!permissions.canSendAnnouncements}
                  value={noticeForm.content}
                  onChange={(e) => setNoticeForm((p) => ({ ...p, content: e.target.value }))}
                  placeholder="Nhập nội dung cần trao đổi với phụ huynh và học sinh..."
                  className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm disabled:bg-slate-50 disabled:opacity-60"
                />
              </div>

              {noticeError && <p className="text-xs text-rose-700">{noticeError}</p>}

              <button
                type="submit"
                disabled={!permissions.canSendAnnouncements}
                className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-blue-800 hover:bg-blue-900 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <Send className="w-4 h-4" />
                Đăng thông báo
              </button>
            </form>
          </section>

          <section className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Thông báo đã gửi ({announcements.length})
            </h2>
            <div className="divide-y divide-slate-100">
              {announcements.map((ann) => (
                <article key={ann.id} className="py-4 first:pt-0 space-y-1.5">
                  <div className="text-xs text-slate-500">
                    {ann.category} · {ann.authorName} · {formatDateVi(ann.createdAt.slice(0, 10))}
                  </div>
                  <h3 className="text-sm font-semibold text-slate-900">{ann.title}</h3>
                  <p className="text-sm text-slate-600 leading-relaxed">{ann.content}</p>
                </article>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* MODAL: TEACHER EXCEL REPORT EXPORT */}
      {showExcelModal && permissions.canExportExcel && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setShowExcelModal(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="teacher-excel-title"
            className="w-full sm:max-w-5xl bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 p-4 sm:p-6 max-h-[92vh] overflow-y-auto space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3">
              <h2 id="teacher-excel-title" className="font-display text-lg font-bold text-slate-900">
                Xuất báo cáo Excel theo lớp &amp; khoảng thời gian
              </h2>
              <button
                type="button"
                aria-label="Đóng hộp thoại xuất báo cáo Excel"
                onClick={() => setShowExcelModal(false)}
                className="min-w-[40px] min-h-[40px] rounded-xl text-slate-400 hover:bg-slate-100 flex items-center justify-center shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <ExcelReportExporter
              schools={schools}
              classes={allAccessibleClasses}
              lessonLogs={lessonLogs}
              defaultClassIds={activeClass ? [activeClass.id] : undefined}
              title={
                isAdminSuperAccess
                  ? 'Báo cáo nhật ký bài học toàn hệ thống'
                  : 'Báo cáo nhật ký bài học các lớp phụ trách'
              }
              subtitle="Chọn xuất riêng 1 lớp hoặc gộp nhiều lớp trong khoảng thời gian tùy chọn."
              compact
            />
          </div>
        </div>
      )}
    </>
  );

  if (embeddedAdminMode) {
    return workspaceBody;
  }

  return (
    <AppShell
      navItems={teacherNav}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      pageTitle={pageTitles[activeTab] ?? t('teacher.title.overview')}
      primaryAction={primaryAction}
    >
      {workspaceBody}
    </AppShell>
  );
}
