import React, { useMemo, useState } from 'react';
import {
  AttendanceTrendChart,
  RankDistributionChart,
} from './AnalyticsCharts';
import {
  AlertCircle,
  BarChart3,
  Building2,
  Check,
  ClipboardCheck,
  CloudUpload,
  Download,
  FileSpreadsheet,
  LayoutDashboard,
  ListChecks,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  UserCog,
  X,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useSchoolStore } from '../context/SchoolStoreContext';
import { TODAY_DATE } from '../data/seedData';
import type {
  AttendanceSession,
  ConductLevel,
  SchoolLevel,
  VnDayOfWeek,
} from '../types/school';
import {
  buildReportCsv,
  classifyAcademicRank,
  formatDateVi,
  getSessionLabel,
  summarizeAttendance,
  validateSchoolInput,
  validateStudentInput,
} from '../utils/academics';
import {
  calculateWeightedCategoryGpa,
  filterGradesForClassCategories,
  GRADE_CATEGORY_PRESETS,
  resolveClassGradeCategories,
  resolvePresetCategoryIds,
} from '../utils/gradeCategories';
import {
  getLocalizedAttendanceStatus,
  getLocalizedDayLabel,
  getLocalizedSessionLabel,
} from '../utils/i18n';
import {
  formatTimeRange,
  getClassScheduleSlots,
  getVnDayLabel,
  validateScheduleSlotInput,
  VN_DAY_LABELS,
} from '../utils/schedules';
import {
  resolveHierarchySelection,
  type HierarchyState,
} from '../utils/hierarchy';
import {
  formatTeacherDisplayName,
  UNASSIGNED_TEACHER_LABEL,
  UNASSIGNED_TEACHER_UID,
} from '../utils/permissions';
import { AccountManager } from './AccountManager';
import { AppShell, type NavItem } from './AppShell';
import { AdminTeachingPlanEditor } from './AdminTeachingPlanEditor';
import { ExcelImportModal, type ExcelImportMode } from './ExcelImportModal';
import { ExcelReportExporter } from './ExcelReportExporter';
import { GradeCategoryManager } from './GradeCategoryManager';
import { SchoolHierarchyManager } from './SchoolHierarchyManager';
import { TeacherAccessManager } from './TeacherAccessManager';
import { TeacherWorkspace, type TeacherSubTab } from './TeacherWorkspace';

export function AdminDashboard() {
  const {
    currentUser,
    hasServerAuthSession,
    userAccounts,
    isLoadingAccounts,
    schools,
    classes,
    students,
    teachers,
    gradeCategories,
    attendance,
    grades,
    schedules,
    lessonLogs,
    teachingPlans,
    cloudSynced,
    seedCloudSampleData,
    createUserAccount,
    toggleUserAccountStatus,
    resetUserAccountPassword,
    deleteUserAccount,
    addSchool,
    toggleSchoolStatus,
    addClassroom,
    addStudent,
    importClassesFromExcel,
    importStudentsFromExcel,
    addTeacher,
    updateTeacherAccess,
    assignClassTeacher,
    addGradeCategory,
    updateGradeCategory,
    deleteGradeCategory,
    updateClassGradeCategories,
    addScheduleSlot,
    deleteScheduleSlot,
    upsertTeachingPlan,
    deleteTeachingPlan,
  } = useSchoolStore();
  const { lang, t } = useLanguage();

  const adminNav = useMemo<NavItem[]>(
    () => [
      { id: 'overview', label: t('admin.nav.overview'), shortLabel: t('admin.nav.overviewShort'), icon: LayoutDashboard },
      { id: 'schools', label: t('admin.nav.schools'), shortLabel: t('admin.nav.schoolsShort'), icon: Building2 },
      { id: 'teacher_ops', label: t('admin.nav.teacherOps'), shortLabel: t('admin.nav.teacherOpsShort'), icon: ClipboardCheck },
      { id: 'grade_categories', label: t('admin.nav.gradeCategories'), shortLabel: t('admin.nav.gradeCategoriesShort'), icon: ListChecks },
      { id: 'teachers', label: t('admin.nav.teachers'), shortLabel: t('admin.nav.teachersShort'), icon: ShieldCheck },
      { id: 'accounts', label: t('admin.nav.accounts'), shortLabel: t('admin.nav.accountsShort'), icon: UserCog },
      { id: 'reports', label: t('admin.nav.reports'), shortLabel: t('admin.nav.reportsShort'), icon: BarChart3 },
    ],
    [t],
  );

  const pageTitles = useMemo<Record<string, string>>(
    () => ({
      overview: t('admin.title.overview'),
      schools: t('admin.title.schools'),
      teacher_ops: t('admin.title.teacherOps'),
      grade_categories: t('admin.title.gradeCategories'),
      teachers: t('admin.title.teachers'),
      accounts: t('admin.title.accounts'),
      reports: t('admin.title.reports'),
    }),
    [t],
  );

  const [activeTab, setActiveTab] = useState<string>('overview');
  const [selectedSchoolId, setSelectedSchoolId] = useState<string>('all');
  const [schoolsViewMode, setSchoolsViewMode] = useState<'hierarchy' | 'directory'>('hierarchy');
  const [adminTeacherClassId, setAdminTeacherClassId] = useState<string | undefined>(undefined);
  const [adminTeacherSubTab, setAdminTeacherSubTab] = useState<TeacherSubTab>('attendance');
  const [hierarchyState, setHierarchyState] = useState<HierarchyState>({
    level: 'schools',
    schoolId: null,
    classId: null,
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedClassFilter, setSelectedClassFilter] = useState<string>('all');

  const resolvedHierarchy = useMemo(
    () => resolveHierarchySelection(hierarchyState, schools, classes),
    [hierarchyState, schools, classes],
  );

  // Modals
  const [showSchoolModal, setShowSchoolModal] = useState(false);
  const [showClassModal, setShowClassModal] = useState(false);
  const [showStudentModal, setShowStudentModal] = useState(false);
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [scheduleModalTab, setScheduleModalTab] = useState<'timetable' | 'teaching_plan'>('timetable');
  const [showAddTeacherModal, setShowAddTeacherModal] = useState(false);
  const [showCreateAccountModal, setShowCreateAccountModal] = useState(false);
  const [showCreateCategoryModal, setShowCreateCategoryModal] = useState(false);
  const [excelImportState, setExcelImportState] = useState<{
    mode: ExcelImportMode;
    schoolId?: string;
    classId?: string;
  } | null>(null);

  const openAdminTeacherOps = (classId?: string, subTab: TeacherSubTab = 'attendance') => {
    if (classId) {
      setAdminTeacherClassId(classId);
    }
    setAdminTeacherSubTab(subTab);
    setActiveTab('teacher_ops');
  };

  // Schedule form state
  const [scheduleForm, setScheduleForm] = useState<{
    classId: string;
    dayOfWeek: VnDayOfWeek;
    session: AttendanceSession;
    startTime: string;
    endTime: string;
    periodsCount: number;
    subject: string;
  }>({
    classId: classes[0]?.id ?? '',
    dayOfWeek: 1,
    session: 'morning',
    startTime: '08:00',
    endTime: '10:00',
    periodsCount: 2,
    subject: 'Tiếng Anh Giao tiếp & Phản xạ (GVNN)',
  });
  const [scheduleFormError, setScheduleFormError] = useState<string | null>(null);

  // Add School form state
  const [schoolForm, setSchoolForm] = useState({
    name: '',
    code: '',
    level: 'THPT' as SchoolLevel,
    address: '',
    principalName: '',
    academicYear: '2026-2027',
  });
  const [schoolFormErrors, setSchoolFormErrors] = useState<Record<string, string>>({});

  const defaultFourSkillCategoryIds = useMemo(() => {
    const preset = GRADE_CATEGORY_PRESETS[0];
    const resolved = preset ? resolvePresetCategoryIds(preset.id, gradeCategories) : [];
    return resolved.length > 0
      ? resolved
      : gradeCategories.filter((c) => c.status === 'active').map((c) => c.id);
  }, [gradeCategories]);

  // Add Class form state
  const [classForm, setClassForm] = useState({
    schoolId: schools[0]?.id ?? '',
    name: '',
    gradeLevel: 'Khối 10 · Tiếng Anh GVNN',
    homeroomTeacherUid:
      teachers.find((t) => t.status === 'active')?.uid ?? UNASSIGNED_TEACHER_UID,
    academicYear: '2026-2027',
    gradeCategoryIds: defaultFourSkillCategoryIds,
  });
  const [classFormError, setClassFormError] = useState<string | null>(null);

  // Add Student form state
  const [studentForm, setStudentForm] = useState({
    studentCode: '',
    fullName: '',
    schoolId: schools[0]?.id ?? '',
    classId: classes[0]?.id ?? '',
    dateOfBirth: '2011-05-15',
    gender: 'Nam' as 'Nam' | 'Nữ',
    parentName: '',
    conduct: 'Tốt' as ConductLevel,
  });
  const [studentFormErrors, setStudentFormErrors] = useState<Record<string, string>>({});

  // Filtered datasets
  const scopedClasses = useMemo(
    () =>
      selectedSchoolId === 'all'
        ? classes
        : classes.filter((c) => c.schoolId === selectedSchoolId),
    [classes, selectedSchoolId],
  );

  const scopedStudents = useMemo(
    () =>
      selectedSchoolId === 'all'
        ? students
        : students.filter((s) => s.schoolId === selectedSchoolId),
    [students, selectedSchoolId],
  );

  const scopedAttendance = useMemo(
    () =>
      selectedSchoolId === 'all'
        ? attendance
        : attendance.filter((a) => a.schoolId === selectedSchoolId),
    [attendance, selectedSchoolId],
  );

  const todayAttendance = useMemo(
    () => scopedAttendance.filter((a) => a.date === TODAY_DATE),
    [scopedAttendance],
  );

  const todaySummary = useMemo(
    () => summarizeAttendance(todayAttendance),
    [todayAttendance],
  );

  const studentMetrics = useMemo(() => {
    const classMap = new Map(classes.map((c) => [c.id, c]));
    const map = new Map<
      string,
      { gpa: number; rank: string; attendanceRate: number; absences: number }
    >();
    for (const stu of students) {
      const stuClass = classMap.get(stu.classId);
      const classCats = resolveClassGradeCategories(stuClass, gradeCategories);
      const rawGrades = grades.filter((g) => g.studentId === stu.id && g.semester === 'HK1');
      const scopedGrades = filterGradesForClassCategories(rawGrades, classCats);
      const gpa = calculateWeightedCategoryGpa(rawGrades, classCats);
      const rank = classifyAcademicRank(
        gpa,
        scopedGrades.map((g) => g.averageScore),
      );
      const stuAtt = attendance.filter((a) => a.studentId === stu.id);
      const attSummary = summarizeAttendance(stuAtt);
      map.set(stu.id, {
        gpa,
        rank,
        attendanceRate: attSummary.attendanceRate,
        absences: attSummary.absent + attSummary.excused,
      });
    }
    return map;
  }, [attendance, classes, gradeCategories, grades, students]);

  const goodRankPercent = useMemo(() => {
    if (scopedStudents.length === 0) return 0;
    const count = scopedStudents.filter((s) => {
      const m = studentMetrics.get(s.id);
      return m?.rank === 'Giỏi' || m?.rank === 'Khá';
    }).length;
    return Math.round((count / scopedStudents.length) * 1000) / 10;
  }, [scopedStudents, studentMetrics]);

  // Chart 1: Attendance trend by date
  const attendanceTrendData = useMemo(() => {
    const byDate = new Map<string, { present: number; late: number; absent: number }>();
    for (const rec of scopedAttendance) {
      const entry = byDate.get(rec.date) ?? { present: 0, late: 0, absent: 0 };
      if (rec.status === 'present') entry.present += 1;
      else if (rec.status === 'late') entry.late += 1;
      else entry.absent += 1;
      byDate.set(rec.date, entry);
    }
    return Array.from(byDate.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-6)
      .map(([date, counts]) => ({
        label: formatDateVi(date).slice(0, 5),
        present: counts.present,
        late: counts.late,
        absent: counts.absent,
      }));
  }, [scopedAttendance]);

  // Chart 2: Academic rank distribution
  const rankDistributionData = useMemo(() => {
    const counts = { Giỏi: 0, Khá: 0, 'Trung bình': 0, Yếu: 0 };
    for (const s of scopedStudents) {
      const rank = studentMetrics.get(s.id)?.rank as keyof typeof counts | undefined;
      if (rank && rank in counts) counts[rank] += 1;
    }
    return [
      { tier: 'Giỏi', count: counts.Giỏi, colorClass: 'bg-emerald-700' },
      { tier: 'Khá', count: counts.Khá, colorClass: 'bg-blue-800' },
      { tier: 'Trung bình', count: counts['Trung bình'], colorClass: 'bg-amber-500' },
      { tier: 'Yếu', count: counts.Yếu, colorClass: 'bg-rose-600' },
    ];
  }, [scopedStudents, studentMetrics]);

  const todayAlerts = useMemo(
    () => todayAttendance.filter((a) => a.status !== 'present'),
    [todayAttendance],
  );

  // Student directory filter
  const filteredDirectory = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return scopedStudents.filter((s) => {
      if (selectedClassFilter !== 'all' && s.classId !== selectedClassFilter) return false;
      if (!q) return true;
      return (
        s.fullName.toLowerCase().includes(q) ||
        s.studentCode.toLowerCase().includes(q) ||
        s.className.toLowerCase().includes(q) ||
        s.parentName.toLowerCase().includes(q)
      );
    });
  }, [scopedStudents, searchQuery, selectedClassFilter]);

  const handleCreateSchool = async (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateSchoolInput(schoolForm);
    if (!validation.valid) {
      setSchoolFormErrors(validation.errors);
      return;
    }
    await addSchool(schoolForm);
    setSchoolForm({
      name: '',
      code: '',
      level: 'THPT',
      address: '',
      principalName: '',
      academicYear: '2026-2027',
    });
    setSchoolFormErrors({});
    setShowSchoolModal(false);
  };

  const handleCreateClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!classForm.schoolId || classForm.name.trim().length < 1) {
      setClassFormError('Vui lòng chọn trường liên kết và nhập tên lớp Tiếng Anh.');
      return;
    }
    if (classForm.gradeCategoryIds.length === 0) {
      setClassFormError('Vui lòng chọn ít nhất 1 đầu điểm áp dụng cho lớp.');
      return;
    }
    const chosenTeacher = teachers.find((t) => t.uid === classForm.homeroomTeacherUid);
    await addClassroom({
      schoolId: classForm.schoolId,
      name: classForm.name,
      gradeLevel: classForm.gradeLevel,
      homeroomTeacherUid: chosenTeacher ? chosenTeacher.uid : UNASSIGNED_TEACHER_UID,
      homeroomTeacherName: chosenTeacher
        ? formatTeacherDisplayName(chosenTeacher)
        : UNASSIGNED_TEACHER_LABEL,
      academicYear: classForm.academicYear,
      gradeCategoryIds: classForm.gradeCategoryIds,
    });
    setClassForm({
      schoolId: schools[0]?.id ?? '',
      name: '',
      gradeLevel: 'Khối 10 · Tiếng Anh GVNN',
      homeroomTeacherUid:
        teachers.find((t) => t.status === 'active')?.uid ?? UNASSIGNED_TEACHER_UID,
      academicYear: '2026-2027',
      gradeCategoryIds: defaultFourSkillCategoryIds,
    });
    setClassFormError(null);
    setShowClassModal(false);
  };

  const handleCreateStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateStudentInput(studentForm);
    if (!validation.valid) {
      setStudentFormErrors(validation.errors);
      return;
    }
    await addStudent(studentForm);
    setStudentForm({
      studentCode: '',
      fullName: '',
      schoolId: schools[0]?.id ?? '',
      classId: classes[0]?.id ?? '',
      dateOfBirth: '2011-05-15',
      gender: 'Nam',
      parentName: '',
      conduct: 'Tốt',
    });
    setStudentFormErrors({});
    setShowStudentModal(false);
  };

  const openScheduleModalForClass = (classId?: string) => {
    const targetClassId = classId ?? scopedClasses[0]?.id ?? classes[0]?.id ?? '';
    setScheduleForm({
      classId: targetClassId,
      dayOfWeek: 1,
      session: 'morning',
      startTime: '08:00',
      endTime: '10:00',
      periodsCount: 2,
      subject: 'Tiếng Anh Giao tiếp & Phản xạ (GVNN)',
    });
    setScheduleFormError(null);
    setShowScheduleModal(true);
  };

  const handleCreateScheduleSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateScheduleSlotInput(scheduleForm);
    if (!validation.valid) {
      setScheduleFormError(validation.error ?? 'Thông tin lịch học không hợp lệ.');
      return;
    }
    const targetCls = classes.find((c) => c.id === scheduleForm.classId);
    if (!targetCls) {
      setScheduleFormError('Không tìm thấy lớp học đã chọn.');
      return;
    }
    await addScheduleSlot({
      schoolId: targetCls.schoolId,
      classId: targetCls.id,
      dayOfWeek: scheduleForm.dayOfWeek,
      session: scheduleForm.session,
      startTime: scheduleForm.startTime,
      endTime: scheduleForm.endTime,
      periodsCount: scheduleForm.periodsCount,
      subject: scheduleForm.subject,
    });
    setScheduleFormError(null);
  };

  const handleExportCsv = () => {
    const headers = [
      'Mã học sinh',
      'Họ và tên',
      'Trường học',
      'Lớp',
      'Phụ huynh',
      'ĐTB Học kỳ 1',
      'Học lực',
      'Hạnh kiểm',
      'Tỷ lệ chuyên cần (%)',
    ];
    const rows = scopedStudents.map((s) => {
      const sch = schools.find((item) => item.id === s.schoolId);
      const m = studentMetrics.get(s.id);
      return [
        s.studentCode,
        s.fullName,
        sch?.name ?? '',
        s.className,
        s.parentName,
        m?.gpa ?? 0,
        m?.rank ?? 'Chưa xếp loại',
        s.conduct,
        m?.attendanceRate ?? 100,
      ];
    });
    const csv = buildReportCsv(headers, rows);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `baocao-edutrack-${TODAY_DATE}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const openAddClassForSchool = (schoolId: string) => {
    const preferredTeacher =
      teachers.find((t) => t.status === 'active' && t.assignedSchoolIds.includes(schoolId)) ??
      teachers.find((t) => t.status === 'active');
    setClassForm((prev) => ({
      ...prev,
      schoolId,
      name: '',
      homeroomTeacherUid: preferredTeacher?.uid ?? UNASSIGNED_TEACHER_UID,
      gradeCategoryIds: defaultFourSkillCategoryIds,
    }));
    setClassFormError(null);
    setShowClassModal(true);
  };

  const openAddStudentForClass = (schoolId: string, classId: string) => {
    setStudentForm((prev) => ({
      ...prev,
      studentCode: '',
      fullName: '',
      parentName: '',
      schoolId,
      classId,
    }));
    setStudentFormErrors({});
    setShowStudentModal(true);
  };

  const dynamicPageTitle =
    activeTab === 'schools'
      ? schoolsViewMode === 'directory'
        ? t('admin.tab.directory', { count: students.length })
        : resolvedHierarchy.level === 'students' && resolvedHierarchy.activeClass
          ? `${t('common.classPrefix', { name: resolvedHierarchy.activeClass.name })} — ${t('admin.nav.schools')}`
          : resolvedHierarchy.level === 'classes' && resolvedHierarchy.activeSchool
            ? `${resolvedHierarchy.activeSchool.name} — ${t('admin.nav.schools')}`
            : pageTitles.schools
      : pageTitles[activeTab] ?? t('admin.title.overview');

  const primaryAction =
    activeTab === 'schools' ? (
      schoolsViewMode === 'directory' ? (
        <button
          type="button"
          onClick={() => {
            const defaultSchool = selectedSchoolId === 'all' ? schools[0]?.id ?? '' : selectedSchoolId;
            const firstClass = classes.find((c) => c.schoolId === defaultSchool)?.id ?? classes[0]?.id ?? '';
            openAddStudentForClass(defaultSchool, firstClass);
          }}
          className="min-h-[38px] sm:min-h-[40px] px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-lg bg-blue-800 hover:bg-blue-900 text-white text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>{t('admin.cta.addStudent')}</span>
        </button>
      ) : resolvedHierarchy.level === 'students' &&
        resolvedHierarchy.activeSchool &&
        resolvedHierarchy.activeClass ? (
        <button
          type="button"
          onClick={() =>
            openAddStudentForClass(
              resolvedHierarchy.activeSchool!.id,
              resolvedHierarchy.activeClass!.id,
            )
          }
          className="min-h-[38px] sm:min-h-[40px] px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-lg bg-blue-800 hover:bg-blue-900 text-white text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>{t('admin.cta.addStudent')}</span>
        </button>
      ) : resolvedHierarchy.level === 'classes' && resolvedHierarchy.activeSchool ? (
        <button
          type="button"
          onClick={() => openAddClassForSchool(resolvedHierarchy.activeSchool!.id)}
          className="min-h-[38px] sm:min-h-[40px] px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-lg bg-blue-800 hover:bg-blue-900 text-white text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>{t('admin.cta.addClass')}</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setShowSchoolModal(true)}
          className="min-h-[38px] sm:min-h-[40px] px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-lg bg-blue-800 hover:bg-blue-900 text-white text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>{t('admin.cta.addSchool')}</span>
        </button>
      )
    ) : activeTab === 'grade_categories' ? (
      <button
        type="button"
        onClick={() => setShowCreateCategoryModal(true)}
        className="min-h-[38px] sm:min-h-[40px] px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-lg bg-blue-800 hover:bg-blue-900 text-white text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
      >
        <Plus className="w-4 h-4" />
        <span>{t('admin.cta.addCategory')}</span>
      </button>
    ) : activeTab === 'teachers' ? (
      <button
        type="button"
        onClick={() => setShowAddTeacherModal(true)}
        className="min-h-[38px] sm:min-h-[40px] px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-lg bg-blue-800 hover:bg-blue-900 text-white text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
      >
        <Plus className="w-4 h-4" />
        <span>{t('admin.cta.addTeacher')}</span>
      </button>
    ) : activeTab === 'accounts' ? (
      <button
        type="button"
        disabled={!hasServerAuthSession}
        onClick={() => setShowCreateAccountModal(true)}
        className="min-h-[38px] sm:min-h-[40px] px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-lg bg-blue-800 hover:bg-blue-900 text-white text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors disabled:opacity-50"
      >
        <Plus className="w-4 h-4" />
        <span>{t('admin.cta.createAccount')}</span>
      </button>
    ) : activeTab === 'reports' ? (
      <button
        type="button"
        onClick={handleExportCsv}
        className="min-h-[38px] sm:min-h-[40px] px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-lg bg-blue-800 hover:bg-blue-900 text-white text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
      >
        <Download className="w-4 h-4" />
        <span>{t('admin.cta.exportCsv')}</span>
      </button>
    ) : activeTab === 'overview' && cloudSynced ? (
      <button
        type="button"
        onClick={seedCloudSampleData}
        className="min-h-[38px] sm:min-h-[40px] px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
      >
        <CloudUpload className="w-4 h-4 text-blue-700" />
        <span className="hidden sm:inline">Firestore Sync</span>
      </button>
    ) : undefined;

  return (
    <AppShell
      navItems={adminNav}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      pageTitle={dynamicPageTitle}
      primaryAction={primaryAction}
    >
      {/* School Scope Filter Bar (shown on Overview & Reports) */}
      {(activeTab === 'overview' || activeTab === 'reports') && (
        <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-sm text-slate-500">
            2026–2027 · {formatDateVi(TODAY_DATE)}
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor="admin-school-filter" className="text-xs font-medium text-slate-600 whitespace-nowrap">
              {t('admin.kpi.schools')}:
            </label>
            <select
              id="admin-school-filter"
              value={selectedSchoolId}
              onChange={(e) => {
                setSelectedSchoolId(e.target.value);
                setSelectedClassFilter('all');
              }}
              className="min-h-[40px] px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-700/20"
            >
              <option value="all">{t('common.allSchools', { count: schools.length })}</option>
              {schools.map((sch) => (
                <option key={sch.id} value={sch.id}>
                  {sch.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      {/* TAB 1: OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* 4 KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
              <div className="text-xs font-medium text-slate-500">{t('admin.kpi.schools')}</div>
              <div className="font-mono tabular-nums text-2xl sm:text-3xl font-bold text-slate-900 mt-2">
                {schools.filter((s) => s.status === 'active').length}
              </div>
              <div className="text-xs text-slate-500 mt-1">
                {t('admin.kpi.schoolsSub', {
                  active: schools.filter((s) => s.status === 'active').length,
                })}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
              <div className="text-xs font-medium text-slate-500">{t('admin.kpi.students')}</div>
              <div className="font-mono tabular-nums text-2xl sm:text-3xl font-bold text-slate-900 mt-2">
                {scopedStudents.length}
              </div>
              <div className="text-xs text-slate-500 mt-1">
                {t('admin.kpi.studentsSub', { count: scopedClasses.length })}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
              <div className="text-xs font-medium text-slate-500">{t('admin.kpi.attendance')}</div>
              <div className="font-mono tabular-nums text-2xl sm:text-3xl font-bold text-emerald-700 mt-2">
                {todaySummary.attendanceRate.toFixed(1)}%
              </div>
              <div className="text-xs text-slate-500 mt-1">
                {t('admin.kpi.attendanceSub', {
                  present: todaySummary.present,
                  late: todaySummary.late,
                })}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
              <div className="text-xs font-medium text-slate-500">{t('admin.kpi.absent')}</div>
              <div className="font-mono tabular-nums text-2xl sm:text-3xl font-bold text-blue-800 mt-2">
                {todaySummary.absent + todaySummary.excused}
              </div>
              <div className="text-xs text-slate-500 mt-1">
                {t('admin.kpi.absentSub', {
                  excused: todaySummary.excused,
                  absent: todaySummary.absent,
                })}
              </div>
            </div>
          </div>

          {/* Charts Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <section className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5">
              <div className="mb-4">
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Xu hướng điểm danh 6 ngày gần nhất
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Số lượt học sinh đi học đúng giờ, đi muộn và vắng mặt theo ngày
                </p>
              </div>
              <AttendanceTrendChart data={attendanceTrendData} />
            </section>

            <section className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5">
              <div className="mb-4">
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Phân bố xếp loại Tiếng Anh HK1
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Tổng hợp điểm theo bộ đầu điểm riêng được cấu hình cho từng lớp học
                </p>
              </div>
              <RankDistributionChart
                data={rankDistributionData}
                total={scopedStudents.length}
              />
            </section>
          </div>

          {/* Today's Attendance Alerts */}
          <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Cảnh báo điểm danh hôm nay ({formatDateVi(TODAY_DATE)})
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Các trường hợp đi muộn, nghỉ có phép hoặc vắng không phép cần lưu ý
                </p>
              </div>
              <span className="font-mono tabular-nums text-xs font-medium text-slate-500">
                {todayAlerts.length} ghi nhận
              </span>
            </div>

            {todayAlerts.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                Tất cả học sinh trong phạm vi đã có mặt đầy đủ hôm nay.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {todayAlerts.map((item) => {
                  const cls = classes.find((c) => c.id === item.classId);
                  const statusColor =
                    item.status === 'absent'
                      ? 'text-rose-700'
                      : item.status === 'late'
                        ? 'text-amber-700'
                        : 'text-blue-700';
                  return (
                    <div
                      key={item.id}
                      className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900">
                          {item.studentName}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          <span className="font-mono">{item.studentCode}</span> · Lớp {cls?.name ?? '—'} · {item.note || 'Không có ghi chú'}
                        </div>
                      </div>
                      <div className={`text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 ${statusColor}`}>
                        <AlertCircle className="w-3.5 h-3.5" />
                        <span>{getLocalizedAttendanceStatus(item.status, lang)}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 2: HIERARCHICAL SCHOOLS -> CLASSES -> STUDENTS (+ Global Student Lookup Toggle) */}
      {activeTab === 'schools' && (
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div
              role="tablist"
              aria-label={t('admin.title.schools')}
              className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl w-fit"
            >
              <button
                type="button"
                role="tab"
                aria-selected={schoolsViewMode === 'hierarchy'}
                onClick={() => setSchoolsViewMode('hierarchy')}
                className={`min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  schoolsViewMode === 'hierarchy'
                    ? 'bg-white text-blue-800 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t('admin.tab.hierarchy')}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={schoolsViewMode === 'directory'}
                onClick={() => setSchoolsViewMode('directory')}
                className={`min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  schoolsViewMode === 'directory'
                    ? 'bg-white text-blue-800 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t('admin.tab.directory', { count: students.length })}
              </button>
            </div>

            {schoolsViewMode === 'directory' && (
              <select
                aria-label="Filter students by school"
                value={selectedSchoolId}
                onChange={(e) => {
                  setSelectedSchoolId(e.target.value);
                  setSelectedClassFilter('all');
                }}
                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs sm:text-sm text-slate-800"
              >
                <option value="all">{t('common.allSchools', { count: schools.length })}</option>
                {schools.map((sch) => (
                  <option key={sch.id} value={sch.id}>
                    {sch.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          {schoolsViewMode === 'hierarchy' ? (
            <SchoolHierarchyManager
              schools={schools}
              classes={classes}
              students={students}
              teachers={teachers}
              gradeCategories={gradeCategories}
              attendance={attendance}
              grades={grades}
              schedules={schedules}
              level={resolvedHierarchy.level}
              activeSchool={resolvedHierarchy.activeSchool}
              activeClass={resolvedHierarchy.activeClass}
              onSelectRoot={() =>
                setHierarchyState({ level: 'schools', schoolId: null, classId: null })
              }
              onSelectSchool={(schoolId) =>
                setHierarchyState({ level: 'classes', schoolId, classId: null })
              }
              onSelectClass={(schoolId, classId) =>
                setHierarchyState({ level: 'students', schoolId, classId })
              }
              onToggleSchoolStatus={toggleSchoolStatus}
              onAssignClassTeacher={assignClassTeacher}
              onOpenAddSchool={() => setShowSchoolModal(true)}
              onOpenAddClass={openAddClassForSchool}
              onOpenAddStudent={openAddStudentForClass}
              onOpenScheduleModal={openScheduleModalForClass}
              onOpenTeacherOpsForClass={(classId, subTab) =>
                openAdminTeacherOps(classId, subTab ?? 'attendance')
              }
              onOpenImportClasses={(schoolId) =>
                setExcelImportState({ mode: 'classes', schoolId })
              }
              onOpenImportStudents={(schoolId, classId) =>
                setExcelImportState({ mode: 'students', schoolId, classId })
              }
            />
          ) : (
            <div className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm theo tên học sinh, mã HS (HS2026-001), lớp hoặc tên phụ huynh..."
                aria-label="Tìm kiếm học sinh"
                className="w-full min-h-[44px] pl-10 pr-4 py-2 bg-white border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
              />
            </div>
            <select
              aria-label="Lọc theo lớp"
              value={selectedClassFilter}
              onChange={(e) => setSelectedClassFilter(e.target.value)}
              className="min-h-[44px] px-3.5 py-2 bg-white border border-slate-200 rounded-xl text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-700/20"
            >
              <option value="all">Tất cả lớp ({scopedClasses.length})</option>
              {scopedClasses.map((c) => (
                <option key={c.id} value={c.id}>
                  Lớp {c.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() =>
                setExcelImportState({
                  mode: 'students',
                  schoolId: selectedSchoolId === 'all' ? undefined : selectedSchoolId,
                  classId: selectedClassFilter === 'all' ? undefined : selectedClassFilter,
                })
              }
              className="min-h-[44px] px-3.5 py-2 rounded-xl border border-emerald-200 bg-emerald-50/70 hover:bg-emerald-100/70 text-emerald-800 text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Import học sinh (Excel)</span>
            </button>
          </div>

          {filteredDirectory.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-2">
              <p className="text-sm font-medium text-slate-800">Không tìm thấy học sinh phù hợp</p>
              <p className="text-xs text-slate-500">
                Thử đổi từ khóa tìm kiếm hoặc chọn phạm vi trường/lớp khác.
              </p>
            </div>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden md:block bg-white border border-slate-200 rounded-2xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 bg-slate-50/70">
                        <th className="py-3 px-4">Mã HS</th>
                        <th className="py-3 px-4">Họ và tên</th>
                        <th className="py-3 px-4">Lớp</th>
                        <th className="py-3 px-4">Phụ huynh</th>
                        <th className="py-3 px-4 text-right">ĐTB HK1</th>
                        <th className="py-3 px-4">Học lực</th>
                        <th className="py-3 px-4 text-right">Chuyên cần</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {filteredDirectory.map((stu) => {
                        const m = studentMetrics.get(stu.id);
                        return (
                          <tr key={stu.id} className="hover:bg-slate-50/70">
                            <td className="py-3.5 px-4 font-mono text-xs text-slate-600">
                              {stu.studentCode}
                            </td>
                            <td className="py-3.5 px-4 font-semibold text-slate-900">
                              {stu.fullName}
                            </td>
                            <td className="py-3.5 px-4 text-slate-700">{stu.className}</td>
                            <td className="py-3.5 px-4 text-slate-600">
                              <div>{stu.parentName}</div>
                              {(stu.parentPhone || stu.parentEmail) && (
                                <div className="text-[11px] font-mono text-slate-500 mt-0.5">
                                  {[stu.parentPhone, stu.parentEmail].filter(Boolean).join(' · ')}
                                </div>
                              )}
                            </td>
                            <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                              {(m?.gpa ?? 0).toFixed(2)}
                            </td>
                            <td className="py-3.5 px-4">
                              <span
                                className={
                                  m?.rank === 'Giỏi'
                                    ? 'text-emerald-700 font-medium'
                                    : m?.rank === 'Khá'
                                      ? 'text-blue-800 font-medium'
                                      : m?.rank === 'Yếu'
                                        ? 'text-rose-700 font-medium'
                                        : 'text-slate-700'
                                }
                              >
                                {m?.rank ?? '—'}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700">
                              {(m?.attendanceRate ?? 100).toFixed(1)}%
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Mobile List Cards */}
              <div className="md:hidden bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
                {filteredDirectory.map((stu) => {
                  const m = studentMetrics.get(stu.id);
                  return (
                    <div key={stu.id} className="p-4 space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-sm font-semibold text-slate-900">
                            {stu.fullName}
                          </div>
                          <div className="text-xs text-slate-500">
                            <span className="font-mono">{stu.studentCode}</span> · Lớp {stu.className} · {stu.parentName}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="font-mono tabular-nums text-sm font-bold text-slate-900">
                            {(m?.gpa ?? 0).toFixed(2)}
                          </div>
                          <div className="text-xs text-blue-800 font-medium">{m?.rank ?? '—'}</div>
                        </div>
                      </div>
                      <div className="text-xs text-slate-500 font-mono tabular-nums">
                        Chuyên cần: {(m?.attendanceRate ?? 100).toFixed(1)}% · Hạnh kiểm: {stu.conduct}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: ADMIN FULL ACCESS TO ALL TEACHER OPERATIONS */}
      {activeTab === 'teacher_ops' && (
        <TeacherWorkspace
          embeddedAdminMode
          initialClassId={adminTeacherClassId}
          initialSubTab={adminTeacherSubTab}
        />
      )}

      {/* TAB 4: GRADE CATEGORIES CATALOG & PER-CLASS ASSIGNMENT */}
      {activeTab === 'grade_categories' && (
        <GradeCategoryManager
          schools={schools}
          classes={classes}
          gradeCategories={gradeCategories}
          showCreateModal={showCreateCategoryModal}
          onOpenCreateModal={() => setShowCreateCategoryModal(true)}
          onCloseCreateModal={() => setShowCreateCategoryModal(false)}
          onAddGradeCategory={addGradeCategory}
          onUpdateGradeCategory={updateGradeCategory}
          onDeleteGradeCategory={deleteGradeCategory}
          onUpdateClassGradeCategories={updateClassGradeCategories}
          onOpenClassGradebook={(classId) => openAdminTeacherOps(classId, 'gradebook')}
        />
      )}

      {/* TAB 5: TEACHER PERMISSIONS & SCHOOL/CLASS ASSIGNMENT */}
      {activeTab === 'teachers' && (
        <TeacherAccessManager
          schools={schools}
          classes={classes}
          students={students}
          teachers={teachers}
          showAddTeacherModal={showAddTeacherModal}
          onOpenAddTeacherModal={() => setShowAddTeacherModal(true)}
          onCloseAddTeacherModal={() => setShowAddTeacherModal(false)}
          onAddTeacher={addTeacher}
          onUpdateTeacherAccess={updateTeacherAccess}
          onOpenTeacherOps={() => openAdminTeacherOps(undefined, 'attendance')}
        />
      )}

      {/* TAB 6: ADMIN-ONLY USER ACCOUNTS MANAGEMENT */}
      {activeTab === 'accounts' && (
        <AccountManager
          currentUserId={currentUser?.uid ?? ''}
          hasServerAuthSession={hasServerAuthSession}
          accounts={userAccounts}
          isLoading={isLoadingAccounts}
          teachers={teachers}
          students={students}
          showCreateModal={showCreateAccountModal}
          onOpenCreateModal={() => setShowCreateAccountModal(true)}
          onCloseCreateModal={() => setShowCreateAccountModal(false)}
          onCreateAccount={createUserAccount}
          onToggleStatus={toggleUserAccountStatus}
          onResetPassword={resetUserAccountPassword}
          onDeleteAccount={deleteUserAccount}
        />
      )}

      {/* TAB 7: REPORTS */}
      {activeTab === 'reports' && (
        <div className="space-y-6">
          <ExcelReportExporter
            schools={schools}
            classes={scopedClasses}
            lessonLogs={lessonLogs}
            title="Xuất báo cáo buổi học & nhật ký giảng dạy (Excel .xlsx)"
            subtitle="Hỗ trợ xuất từng lớp hoặc nhiều lớp cùng lúc theo khoảng thời gian chọn — gồm đầy đủ 6 cột chuẩn."
          />

          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Bảng tổng hợp hiệu quả theo lớp học
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Tổng hợp sĩ số, tỷ lệ đi học và điểm trung bình học kỳ I của từng lớp
                </p>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 bg-slate-50/70">
                    <th className="py-3 px-4">Lớp</th>
                    <th className="py-3 px-4">Trường</th>
                    <th className="py-3 px-4 text-right">Sĩ số</th>
                    <th className="py-3 px-4 text-right">Chuyên cần TB</th>
                    <th className="py-3 px-4 text-right">ĐTB Chung HK1</th>
                    <th className="py-3 px-4 text-right">HS Giỏi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {scopedClasses.map((cls) => {
                    const sch = schools.find((s) => s.id === cls.schoolId);
                    const clsStudents = students.filter((s) => s.classId === cls.id);
                    const clsAtt = attendance.filter((a) => a.classId === cls.id);
                    const attSummary = summarizeAttendance(clsAtt);
                    const gpas = clsStudents.map((s) => studentMetrics.get(s.id)?.gpa ?? 0);
                    const avgGpa =
                      gpas.length > 0
                        ? gpas.reduce((acc, v) => acc + v, 0) / gpas.length
                        : 0;
                    const excellentCount = clsStudents.filter(
                      (s) => studentMetrics.get(s.id)?.rank === 'Giỏi',
                    ).length;

                    return (
                      <tr key={cls.id} className="hover:bg-slate-50/70">
                        <td className="py-3.5 px-4 font-semibold text-slate-900">{cls.name}</td>
                        <td className="py-3.5 px-4 text-slate-600">{sch?.name ?? '—'}</td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700">
                          {clsStudents.length}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-emerald-700 font-medium">
                          {attSummary.attendanceRate.toFixed(1)}%
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                          {avgGpa.toFixed(2)}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-blue-800 font-medium">
                          {excellentCount}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: ADD SCHOOL */}
      {showSchoolModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setShowSchoolModal(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="add-school-title"
            className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 p-6 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-5">
              <h2 id="add-school-title" className="font-display text-lg font-bold text-slate-900">
                Thêm trường học mới
              </h2>
              <button
                type="button"
                aria-label="Đóng hộp thoại thêm trường"
                onClick={() => setShowSchoolModal(false)}
                className="min-w-[40px] min-h-[40px] rounded-xl text-slate-400 hover:bg-slate-100 flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateSchool} className="space-y-4" noValidate>
              <div>
                <label htmlFor="school-name" className="block text-sm font-medium text-slate-700 mb-1">
                  Tên trường học
                </label>
                <input
                  id="school-name"
                  type="text"
                  value={schoolForm.name}
                  onChange={(e) => setSchoolForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="Ví dụ: Trường THCS Lê Quý Đôn"
                  className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
                />
                {schoolFormErrors.name && (
                  <p className="text-xs text-rose-700 mt-1">{schoolFormErrors.name}</p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="school-code" className="block text-sm font-medium text-slate-700 mb-1">
                    Mã trường
                  </label>
                  <input
                    id="school-code"
                    type="text"
                    value={schoolForm.code}
                    onChange={(e) => setSchoolForm((p) => ({ ...p, code: e.target.value.toUpperCase() }))}
                    placeholder="THCS-LQD"
                    className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 rounded-xl text-sm font-mono uppercase focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
                  />
                  {schoolFormErrors.code && (
                    <p className="text-xs text-rose-700 mt-1">{schoolFormErrors.code}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="school-level" className="block text-sm font-medium text-slate-700 mb-1">
                    Cấp học
                  </label>
                  <select
                    id="school-level"
                    value={schoolForm.level}
                    onChange={(e) => setSchoolForm((p) => ({ ...p, level: e.target.value as SchoolLevel }))}
                    className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-700/20"
                  >
                    <option value="Tiểu học">Tiểu học</option>
                    <option value="THCS">THCS</option>
                    <option value="THPT">THPT</option>
                    <option value="Liên cấp">Liên cấp</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="school-address" className="block text-sm font-medium text-slate-700 mb-1">
                  Địa chỉ
                </label>
                <input
                  id="school-address"
                  type="text"
                  value={schoolForm.address}
                  onChange={(e) => setSchoolForm((p) => ({ ...p, address: e.target.value }))}
                  placeholder="Số 24 Nguyễn Văn Huyên, Cầu Giấy, Hà Nội"
                  className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
                />
                {schoolFormErrors.address && (
                  <p className="text-xs text-rose-700 mt-1">{schoolFormErrors.address}</p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="school-principal" className="block text-sm font-medium text-slate-700 mb-1">
                    Hiệu trưởng
                  </label>
                  <input
                    id="school-principal"
                    type="text"
                    value={schoolForm.principalName}
                    onChange={(e) => setSchoolForm((p) => ({ ...p, principalName: e.target.value }))}
                    placeholder="ThS. Nguyễn Văn An"
                    className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
                  />
                  {schoolFormErrors.principalName && (
                    <p className="text-xs text-rose-700 mt-1">{schoolFormErrors.principalName}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="school-year" className="block text-sm font-medium text-slate-700 mb-1">
                    Năm học
                  </label>
                  <input
                    id="school-year"
                    type="text"
                    value={schoolForm.academicYear}
                    onChange={(e) => setSchoolForm((p) => ({ ...p, academicYear: e.target.value }))}
                    className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 rounded-xl text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
                  />
                  {schoolFormErrors.academicYear && (
                    <p className="text-xs text-rose-700 mt-1">{schoolFormErrors.academicYear}</p>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowSchoolModal(false)}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-blue-800 hover:bg-blue-900 text-white text-sm font-semibold"
                >
                  Lưu trường học
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: ADD CLASS */}
      {showClassModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setShowClassModal(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="add-class-title"
            className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 p-6 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-5">
              <h2 id="add-class-title" className="font-display text-lg font-bold text-slate-900">
                Mở lớp học mới
              </h2>
              <button
                type="button"
                aria-label="Đóng hộp thoại mở lớp"
                onClick={() => setShowClassModal(false)}
                className="min-w-[40px] min-h-[40px] rounded-xl text-slate-400 hover:bg-slate-100 flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateClass} className="space-y-4">
              <div>
                <label htmlFor="class-school" className="block text-sm font-medium text-slate-700 mb-1">
                  Thuộc trường
                </label>
                <select
                  id="class-school"
                  value={classForm.schoolId}
                  onChange={(e) => setClassForm((p) => ({ ...p, schoolId: e.target.value }))}
                  className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 rounded-xl text-sm bg-white"
                >
                  {schools.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="class-name" className="block text-sm font-medium text-slate-700 mb-1">
                    Tên lớp
                  </label>
                  <input
                    id="class-name"
                    type="text"
                    value={classForm.name}
                    onChange={(e) => setClassForm((p) => ({ ...p, name: e.target.value }))}
                    placeholder="11A1"
                    className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="class-grade" className="block text-sm font-medium text-slate-700 mb-1">
                    Khối
                  </label>
                  <input
                    id="class-grade"
                    type="text"
                    value={classForm.gradeLevel}
                    onChange={(e) => setClassForm((p) => ({ ...p, gradeLevel: e.target.value }))}
                    placeholder="Khối 11"
                    className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 rounded-xl text-sm"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="class-teacher" className="block text-sm font-medium text-slate-700 mb-1">
                  Chỉ định giáo viên nước ngoài phụ trách
                </label>
                <select
                  id="class-teacher"
                  value={classForm.homeroomTeacherUid}
                  onChange={(e) =>
                    setClassForm((p) => ({ ...p, homeroomTeacherUid: e.target.value }))
                  }
                  className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-700/20"
                >
                  <option value={UNASSIGNED_TEACHER_UID}>
                    {UNASSIGNED_TEACHER_LABEL} (chỉ định sau)
                  </option>
                  {teachers
                    .filter((t) => t.status === 'active')
                    .map((teacher) => (
                      <option key={teacher.uid} value={teacher.uid}>
                        {formatTeacherDisplayName(teacher)}
                        {teacher.assignedSchoolIds.includes(classForm.schoolId)
                          ? ' · Đang dạy tại trường này'
                          : ''}
                      </option>
                    ))}
                </select>
                <p className="text-xs text-slate-500 mt-1">
                  Khi chọn giáo viên, trường và lớp mới sẽ tự động gắn vào phân quyền của giáo viên đó.
                </p>
              </div>

              {/* Initial Per-Class Grade Categories */}
              <div className="space-y-2 pt-2 border-t border-slate-100">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium text-slate-700">
                    Đầu điểm áp dụng cho lớp ({classForm.gradeCategoryIds.length})
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {GRADE_CATEGORY_PRESETS.slice(0, 3).map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() =>
                        setClassForm((p) => ({
                          ...p,
                          gradeCategoryIds: resolvePresetCategoryIds(preset.id, gradeCategories),
                        }))
                      }
                      className="min-h-[32px] px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-blue-50 text-[11px] font-medium text-slate-700 hover:text-blue-900"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {gradeCategories
                    .filter((c) => c.status === 'active')
                    .map((cat) => {
                      const checked = classForm.gradeCategoryIds.includes(cat.id);
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          aria-pressed={checked}
                          onClick={() =>
                            setClassForm((p) => ({
                              ...p,
                              gradeCategoryIds: checked
                                ? p.gradeCategoryIds.filter((id) => id !== cat.id)
                                : [...p.gradeCategoryIds, cat.id],
                            }))
                          }
                          className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-left flex items-center gap-2 text-xs transition-colors ${
                            checked
                              ? 'border-blue-700 bg-blue-50/70 text-slate-900 font-semibold'
                              : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          <span
                            className={`w-4 h-4 rounded flex items-center justify-center shrink-0 border ${
                              checked
                                ? 'bg-blue-800 border-blue-800 text-white'
                                : 'border-slate-300 bg-white'
                            }`}
                          >
                            {checked && <Check className="w-3 h-3" />}
                          </span>
                          <span className="truncate">{cat.name}</span>
                        </button>
                      );
                    })}
                </div>
              </div>

              {classFormError && (
                <p className="text-xs text-rose-700">{classFormError}</p>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowClassModal(false)}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-blue-800 hover:bg-blue-900 text-white text-sm font-semibold"
                >
                  Tạo lớp học
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: ADD STUDENT */}
      {showStudentModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setShowStudentModal(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="add-student-title"
            className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 p-6 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-5">
              <h2 id="add-student-title" className="font-display text-lg font-bold text-slate-900">
                Thêm hồ sơ học sinh
              </h2>
              <button
                type="button"
                aria-label="Đóng hộp thoại thêm học sinh"
                onClick={() => setShowStudentModal(false)}
                className="min-w-[40px] min-h-[40px] rounded-xl text-slate-400 hover:bg-slate-100 flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateStudent} className="space-y-4" noValidate>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="stu-code" className="block text-sm font-medium text-slate-700 mb-1">
                    Mã học sinh
                  </label>
                  <input
                    id="stu-code"
                    type="text"
                    value={studentForm.studentCode}
                    onChange={(e) =>
                      setStudentForm((p) => ({ ...p, studentCode: e.target.value.toUpperCase() }))
                    }
                    placeholder="HS2026-015"
                    className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 rounded-xl text-sm font-mono uppercase"
                  />
                  {studentFormErrors.studentCode && (
                    <p className="text-xs text-rose-700 mt-1">{studentFormErrors.studentCode}</p>
                  )}
                </div>
                <div>
                  <label htmlFor="stu-name" className="block text-sm font-medium text-slate-700 mb-1">
                    Họ và tên
                  </label>
                  <input
                    id="stu-name"
                    type="text"
                    value={studentForm.fullName}
                    onChange={(e) => setStudentForm((p) => ({ ...p, fullName: e.target.value }))}
                    placeholder="Nguyễn Quang Minh"
                    className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 rounded-xl text-sm"
                  />
                  {studentFormErrors.fullName && (
                    <p className="text-xs text-rose-700 mt-1">{studentFormErrors.fullName}</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="stu-school" className="block text-sm font-medium text-slate-700 mb-1">
                    Trường học
                  </label>
                  <select
                    id="stu-school"
                    value={studentForm.schoolId}
                    onChange={(e) => {
                      const nextSchoolId = e.target.value;
                      const firstCls = classes.find((c) => c.schoolId === nextSchoolId)?.id ?? '';
                      setStudentForm((p) => ({ ...p, schoolId: nextSchoolId, classId: firstCls }));
                    }}
                    className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 rounded-xl text-sm bg-white"
                  >
                    {schools.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="stu-class" className="block text-sm font-medium text-slate-700 mb-1">
                    Lớp học
                  </label>
                  <select
                    id="stu-class"
                    value={studentForm.classId}
                    onChange={(e) => setStudentForm((p) => ({ ...p, classId: e.target.value }))}
                    className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 rounded-xl text-sm bg-white"
                  >
                    {classes
                      .filter((c) => c.schoolId === studentForm.schoolId)
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          Lớp {c.name} ({c.gradeLevel})
                        </option>
                      ))}
                  </select>
                  {studentFormErrors.classId && (
                    <p className="text-xs text-rose-700 mt-1">{studentFormErrors.classId}</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="stu-dob" className="block text-sm font-medium text-slate-700 mb-1">
                    Ngày sinh
                  </label>
                  <input
                    id="stu-dob"
                    type="date"
                    value={studentForm.dateOfBirth}
                    onChange={(e) => setStudentForm((p) => ({ ...p, dateOfBirth: e.target.value }))}
                    className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 rounded-xl text-sm font-mono"
                  />
                </div>
                <div>
                  <label htmlFor="stu-gender" className="block text-sm font-medium text-slate-700 mb-1">
                    Giới tính
                  </label>
                  <select
                    id="stu-gender"
                    value={studentForm.gender}
                    onChange={(e) =>
                      setStudentForm((p) => ({ ...p, gender: e.target.value as 'Nam' | 'Nữ' }))
                    }
                    className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 rounded-xl text-sm bg-white"
                  >
                    <option value="Nam">Nam</option>
                    <option value="Nữ">Nữ</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="stu-parent" className="block text-sm font-medium text-slate-700 mb-1">
                  Họ tên phụ huynh liên hệ
                </label>
                <input
                  id="stu-parent"
                  type="text"
                  value={studentForm.parentName}
                  onChange={(e) => setStudentForm((p) => ({ ...p, parentName: e.target.value }))}
                  placeholder="Ông Nguyễn Văn Thành"
                  className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 rounded-xl text-sm"
                />
                {studentFormErrors.parentName && (
                  <p className="text-xs text-rose-700 mt-1">{studentFormErrors.parentName}</p>
                )}
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowStudentModal(false)}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-blue-800 hover:bg-blue-900 text-white text-sm font-semibold"
                >
                  Lưu học sinh
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: MANAGE CLASS TIMETABLE */}
      {showScheduleModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setShowScheduleModal(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="manage-schedule-title"
            className="w-full sm:max-w-xl bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 p-6 max-h-[90vh] overflow-y-auto space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 id="manage-schedule-title" className="font-display text-lg font-bold text-slate-900">
                  {t('admin.scheduleModal.title')}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {t('admin.scheduleModal.subtitle')}
                </p>
              </div>
              <button
                type="button"
                aria-label={t('common.close')}
                onClick={() => setShowScheduleModal(false)}
                className="min-w-[40px] min-h-[40px] rounded-xl text-slate-400 hover:bg-slate-100 flex items-center justify-center shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Sub-Tabs: Timetable vs Fixed Teaching Plan */}
            <div
              role="tablist"
              aria-label={t('admin.scheduleModal.title')}
              className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-xl"
            >
              <button
                type="button"
                role="tab"
                aria-selected={scheduleModalTab === 'timetable'}
                onClick={() => setScheduleModalTab('timetable')}
                className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  scheduleModalTab === 'timetable'
                    ? 'bg-white text-blue-800 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t('admin.scheduleModal.tabTimetable')}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={scheduleModalTab === 'teaching_plan'}
                onClick={() => setScheduleModalTab('teaching_plan')}
                className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  scheduleModalTab === 'teaching_plan'
                    ? 'bg-white text-blue-800 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t('admin.scheduleModal.tabTeachingPlan', {
                  count: teachingPlans.filter((p) => p.classId === scheduleForm.classId).length,
                })}
              </button>
            </div>

            {/* Select class */}
            <div>
              <label htmlFor="sched-class" className="block text-sm font-medium text-slate-700 mb-1">
                Lớp học áp dụng
              </label>
              <select
                id="sched-class"
                value={scheduleForm.classId}
                onChange={(e) => {
                  setScheduleForm((p) => ({ ...p, classId: e.target.value }));
                  setScheduleFormError(null);
                }}
                className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 rounded-xl text-sm bg-white"
              >
                {classes.map((cls) => {
                  const sch = schools.find((s) => s.id === cls.schoolId);
                  return (
                    <option key={cls.id} value={cls.id}>
                      Lớp {cls.name} — {sch?.name ?? ''}
                    </option>
                  );
                })}
              </select>
            </div>

            {scheduleModalTab === 'teaching_plan' ? (
              <AdminTeachingPlanEditor
                classroom={classes.find((c) => c.id === scheduleForm.classId)}
                schedules={schedules}
                teachingPlans={teachingPlans}
                onSavePlan={upsertTeachingPlan}
                onDeletePlan={deleteTeachingPlan}
                onClose={() => setShowScheduleModal(false)}
              />
            ) : (
              <>
            {/* Existing slots for chosen class */}
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-2">
              <div className="text-xs font-semibold text-slate-700">
                Lịch học hiện tại của lớp{' '}
                {classes.find((c) => c.id === scheduleForm.classId)?.name ?? '—'}
              </div>
              {getClassScheduleSlots(schedules, scheduleForm.classId).length === 0 ? (
                <p className="text-xs text-slate-500">
                  Lớp này chưa có khung giờ học nào. Hãy thêm ca học đầu tiên ở biểu mẫu bên dưới.
                </p>
              ) : (
                <div className="divide-y divide-slate-200/70">
                  {getClassScheduleSlots(schedules, scheduleForm.classId).map((slot) => (
                    <div
                      key={slot.id}
                      className="py-2 first:pt-0 last:pb-0 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="text-slate-700">
                        <span className="font-semibold text-slate-900">
                          {getLocalizedDayLabel(slot.dayOfWeek, lang)}
                        </span>
                        <span className="mx-1.5 text-slate-300" aria-hidden="true">·</span>
                        <span>{getLocalizedSessionLabel(slot.session, lang)}</span>
                        <span className="mx-1.5 text-slate-300" aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {formatTimeRange(slot.startTime, slot.endTime)}
                        </span>
                        <span className="mx-1.5 text-slate-300" aria-hidden="true">·</span>
                        <span className="font-semibold text-blue-800">
                          {t('common.periodsCount', { count: slot.periodsCount })}
                        </span>
                        <span className="mx-1.5 text-slate-300" aria-hidden="true">·</span>
                        <span>{slot.subject}</span>
                      </div>
                      <button
                        type="button"
                        aria-label={`Xóa ca học ${getVnDayLabel(slot.dayOfWeek)} lúc ${slot.startTime}`}
                        onClick={() => deleteScheduleSlot(slot.id)}
                        className="min-w-[34px] min-h-[34px] rounded-lg text-rose-700 hover:bg-rose-50 inline-flex items-center justify-center shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Add new slot form */}
            <form onSubmit={handleCreateScheduleSlot} className="space-y-4 border-t border-slate-200 pt-4">
              <div className="text-sm font-semibold text-slate-900">Thêm ca học mới</div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="sched-day" className="block text-xs font-medium text-slate-700 mb-1">
                    Thứ trong tuần
                  </label>
                  <select
                    id="sched-day"
                    value={scheduleForm.dayOfWeek}
                    onChange={(e) =>
                      setScheduleForm((p) => ({
                        ...p,
                        dayOfWeek: Number(e.target.value) as VnDayOfWeek,
                      }))
                    }
                    className="w-full min-h-[42px] px-3 py-2 border border-slate-200 rounded-xl text-sm bg-white"
                  >
                    {([1, 2, 3, 4, 5, 6, 7] as VnDayOfWeek[]).map((d) => (
                      <option key={d} value={d}>
                        {VN_DAY_LABELS[d]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="sched-session" className="block text-xs font-medium text-slate-700 mb-1">
                    Buổi học
                  </label>
                  <select
                    id="sched-session"
                    value={scheduleForm.session}
                    onChange={(e) => {
                      const nextSess = e.target.value as AttendanceSession;
                      setScheduleForm((p) => ({
                        ...p,
                        session: nextSess,
                        startTime: nextSess === 'morning' ? '08:00' : '14:00',
                        endTime:
                          nextSess === 'morning'
                            ? p.periodsCount === 1
                              ? '09:00'
                              : '10:00'
                            : p.periodsCount === 1
                              ? '15:00'
                              : '16:00',
                      }));
                    }}
                    className="w-full min-h-[42px] px-3 py-2 border border-slate-200 rounded-xl text-sm bg-white"
                  >
                    <option value="morning">Buổi sáng</option>
                    <option value="afternoon">Buổi chiều</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label htmlFor="sched-start" className="block text-xs font-medium text-slate-700 mb-1">
                    Từ giờ
                  </label>
                  <input
                    id="sched-start"
                    type="time"
                    value={scheduleForm.startTime}
                    onChange={(e) =>
                      setScheduleForm((p) => ({ ...p, startTime: e.target.value }))
                    }
                    className="w-full min-h-[42px] px-3 py-2 border border-slate-200 rounded-xl text-sm font-mono"
                  />
                </div>
                <div>
                  <label htmlFor="sched-end" className="block text-xs font-medium text-slate-700 mb-1">
                    Đến giờ
                  </label>
                  <input
                    id="sched-end"
                    type="time"
                    value={scheduleForm.endTime}
                    onChange={(e) =>
                      setScheduleForm((p) => ({ ...p, endTime: e.target.value }))
                    }
                    className="w-full min-h-[42px] px-3 py-2 border border-slate-200 rounded-xl text-sm font-mono"
                  />
                </div>
                <div>
                  <label htmlFor="sched-periods" className="block text-xs font-medium text-slate-700 mb-1">
                    Số tiết
                  </label>
                  <select
                    id="sched-periods"
                    value={scheduleForm.periodsCount}
                    onChange={(e) =>
                      setScheduleForm((p) => ({
                        ...p,
                        periodsCount: Number(e.target.value),
                      }))
                    }
                    className="w-full min-h-[42px] px-3 py-2 border border-slate-200 rounded-xl text-sm tabular-nums bg-white"
                  >
                    {[1, 2, 3, 4, 5, 6].map((n) => (
                      <option key={n} value={n}>
                        {n} tiết
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="sched-subject" className="block text-xs font-medium text-slate-700 mb-1">
                  Học phần / Chủ đề Tiếng Anh (GVNN)
                </label>
                <input
                  id="sched-subject"
                  type="text"
                  value={scheduleForm.subject}
                  onChange={(e) =>
                    setScheduleForm((p) => ({ ...p, subject: e.target.value }))
                  }
                  placeholder="Ví dụ: Tiếng Anh Giao tiếp, Speaking & Listening, Phonics..."
                  className="w-full min-h-[42px] px-3.5 py-2 border border-slate-200 rounded-xl text-sm"
                />
              </div>

              {scheduleFormError && (
                <p className="text-xs text-rose-700">{scheduleFormError}</p>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setShowScheduleModal(false)}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Đóng
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-blue-800 hover:bg-blue-900 text-white text-sm font-semibold inline-flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  Thêm vào thời khóa biểu
                </button>
              </div>
            </form>
              </>
            )}
          </div>
        </div>
      )}

      {excelImportState && (
        <ExcelImportModal
          mode={excelImportState.mode}
          schools={schools}
          classes={classes}
          students={students}
          preferredSchoolId={excelImportState.schoolId}
          preferredClassId={excelImportState.classId}
          onClose={() => setExcelImportState(null)}
          onImportClasses={importClassesFromExcel}
          onImportStudents={importStudentsFromExcel}
        />
      )}
    </AppShell>
  );
}
