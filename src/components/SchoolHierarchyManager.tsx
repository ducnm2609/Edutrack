import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  CalendarClock,
  ChevronRight,
  ClipboardCheck,
  FileSpreadsheet,
  Plus,
  Search,
} from 'lucide-react';
import type {
  AttendanceRecord,
  ClassScheduleSlot,
  Classroom,
  GradeCategory,
  GradeRecord,
  School,
  Student,
  TeacherProfile,
} from '../types/school';
import { formatDateVi, getSessionLabel } from '../utils/academics';
import { resolveClassGradeCategories } from '../utils/gradeCategories';
import {
  buildClassSummariesForSchool,
  buildSchoolSummaries,
  buildStudentRowsForClass,
  type HierarchyLevel,
} from '../utils/hierarchy';
import {
  formatTeacherDisplayName,
  UNASSIGNED_TEACHER_LABEL,
  UNASSIGNED_TEACHER_UID,
} from '../utils/permissions';
import {
  formatTimeRange,
  getClassScheduleSlots,
  getVnDayLabel,
} from '../utils/schedules';

interface SchoolHierarchyManagerProps {
  schools: School[];
  classes: Classroom[];
  students: Student[];
  teachers: TeacherProfile[];
  gradeCategories?: GradeCategory[];
  attendance: AttendanceRecord[];
  grades: GradeRecord[];
  schedules: ClassScheduleSlot[];
  level: HierarchyLevel;
  activeSchool: School | null;
  activeClass: Classroom | null;
  onSelectRoot: () => void;
  onSelectSchool: (schoolId: string) => void;
  onSelectClass: (schoolId: string, classId: string) => void;
  onToggleSchoolStatus: (schoolId: string) => void;
  onAssignClassTeacher: (classId: string, teacherUid: string) => Promise<void>;
  onOpenAddSchool: () => void;
  onOpenAddClass: (schoolId: string) => void;
  onOpenAddStudent: (schoolId: string, classId: string) => void;
  onOpenScheduleModal: (classId?: string) => void;
  onOpenTeacherOpsForClass?: (classId: string, subTab?: 'attendance' | 'gradebook') => void;
  onOpenImportClasses?: (schoolId?: string) => void;
  onOpenImportStudents?: (schoolId?: string, classId?: string) => void;
}

export function SchoolHierarchyManager({
  schools,
  classes,
  students,
  teachers,
  gradeCategories = [],
  attendance,
  grades,
  schedules,
  level,
  activeSchool,
  activeClass,
  onSelectRoot,
  onSelectSchool,
  onSelectClass,
  onToggleSchoolStatus,
  onAssignClassTeacher,
  onOpenAddSchool,
  onOpenAddClass,
  onOpenAddStudent,
  onOpenScheduleModal,
  onOpenTeacherOpsForClass,
  onOpenImportClasses,
  onOpenImportStudents,
}: SchoolHierarchyManagerProps) {
  const [schoolSearch, setSchoolSearch] = useState('');
  const [classSearch, setClassSearch] = useState('');
  const [studentSearch, setStudentSearch] = useState('');

  const schoolSummaries = useMemo(
    () => buildSchoolSummaries(schools, classes, students, schedules),
    [schools, classes, students, schedules],
  );

  const filteredSchoolSummaries = useMemo(() => {
    const q = schoolSearch.trim().toLowerCase();
    if (!q) return schoolSummaries;
    return schoolSummaries.filter(
      ({ school }) =>
        school.name.toLowerCase().includes(q) ||
        school.code.toLowerCase().includes(q) ||
        school.principalName.toLowerCase().includes(q) ||
        school.level.toLowerCase().includes(q),
    );
  }, [schoolSummaries, schoolSearch]);

  const classSummaries = useMemo(() => {
    if (!activeSchool) return [];
    return buildClassSummariesForSchool(
      activeSchool.id,
      classes,
      students,
      attendance,
      grades,
      schedules,
      gradeCategories,
    );
  }, [activeSchool, classes, students, attendance, grades, schedules, gradeCategories]);

  const filteredClassSummaries = useMemo(() => {
    const q = classSearch.trim().toLowerCase();
    if (!q) return classSummaries;
    return classSummaries.filter(
      ({ classroom }) =>
        classroom.name.toLowerCase().includes(q) ||
        classroom.homeroomTeacherName.toLowerCase().includes(q) ||
        classroom.gradeLevel.toLowerCase().includes(q),
    );
  }, [classSummaries, classSearch]);

  const studentRows = useMemo(() => {
    if (!activeClass) return [];
    return buildStudentRowsForClass(
      activeClass.id,
      students,
      attendance,
      grades,
      activeClass,
      gradeCategories,
    );
  }, [activeClass, students, attendance, grades, gradeCategories]);

  const filteredStudentRows = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    if (!q) return studentRows;
    return studentRows.filter(
      ({ student }) =>
        student.fullName.toLowerCase().includes(q) ||
        student.studentCode.toLowerCase().includes(q) ||
        student.parentName.toLowerCase().includes(q),
    );
  }, [studentRows, studentSearch]);

  const activeClassSummary = useMemo(
    () =>
      activeClass
        ? classSummaries.find((item) => item.classroom.id === activeClass.id) ?? null
        : null,
    [activeClass, classSummaries],
  );

  const activeClassSlots = useMemo(
    () => (activeClass ? getClassScheduleSlots(schedules, activeClass.id) : []),
    [activeClass, schedules],
  );

  const activeClassGradeCategories = useMemo(
    () => (activeClass ? resolveClassGradeCategories(activeClass, gradeCategories) : []),
    [activeClass, gradeCategories],
  );

  const activeSchoolSummary = useMemo(
    () =>
      activeSchool
        ? schoolSummaries.find((item) => item.school.id === activeSchool.id) ?? null
        : null,
    [activeSchool, schoolSummaries],
  );

  return (
    <div className="space-y-6">
      {/* Hierarchical Flow Breadcrumb & Step Indicator */}
      <nav
        aria-label="Điều hướng Trường, Lớp và Học sinh"
        className="bg-white border border-slate-200 rounded-2xl px-4 py-3.5 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
      >
        <ol className="flex flex-wrap items-center gap-1.5 text-sm">
          <li>
            {level === 'schools' ? (
              <span className="font-semibold text-blue-800">
                1. Trường liên kết ({schools.length})
              </span>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setClassSearch('');
                  setStudentSearch('');
                  onSelectRoot();
                }}
                className="font-medium text-slate-600 hover:text-blue-800 hover:underline underline-offset-4 transition-colors"
              >
                Tất cả trường
              </button>
            )}
          </li>

          <li aria-hidden="true" className="text-slate-300">
            <ChevronRight className="w-4 h-4" />
          </li>

          <li>
            {level === 'schools' ? (
              <span className="text-slate-400">2. Lớp Tiếng Anh</span>
            ) : level === 'classes' && activeSchool ? (
              <span className="font-semibold text-blue-800">{activeSchool.name}</span>
            ) : activeSchool ? (
              <button
                type="button"
                onClick={() => {
                  setStudentSearch('');
                  onSelectSchool(activeSchool.id);
                }}
                className="font-medium text-slate-600 hover:text-blue-800 hover:underline underline-offset-4 transition-colors"
              >
                {activeSchool.name}
              </button>
            ) : null}
          </li>

          <li aria-hidden="true" className="text-slate-300">
            <ChevronRight className="w-4 h-4" />
          </li>

          <li>
            {level === 'students' && activeClass ? (
              <span className="font-semibold text-blue-800">Lớp {activeClass.name}</span>
            ) : (
              <span className="text-slate-400">3. Học sinh</span>
            )}
          </li>
        </ol>

        {level === 'classes' && (
          <button
            type="button"
            onClick={() => {
              setClassSearch('');
              onSelectRoot();
            }}
            className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700 inline-flex items-center gap-1.5 self-start sm:self-auto whitespace-nowrap shrink-0 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Quay lại danh sách trường</span>
          </button>
        )}

        {level === 'students' && activeSchool && (
          <button
            type="button"
            onClick={() => {
              setStudentSearch('');
              onSelectSchool(activeSchool.id);
            }}
            className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700 inline-flex items-center gap-1.5 self-start sm:self-auto whitespace-nowrap shrink-0 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Quay lại danh sách lớp</span>
          </button>
        )}
      </nav>

      {/* LEVEL 1: SCHOOLS LIST */}
      {level === 'schools' && (
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Chọn trường liên kết để quản lý lớp &amp; học sinh ({filteredSchoolSummaries.length})
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Luồng quản lý 3 cấp: Trường liên kết → Lớp Tiếng Anh &amp; Thời khóa biểu → Danh sách Học sinh
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              <div className="relative flex-1 sm:flex-initial sm:w-64">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={schoolSearch}
                  onChange={(e) => setSchoolSearch(e.target.value)}
                  placeholder="Tìm tên trường, mã trường..."
                  aria-label="Tìm kiếm trường liên kết"
                  className="w-full min-h-[42px] pl-10 pr-3.5 py-2 bg-white border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
                />
              </div>
              {onOpenImportClasses && (
                <button
                  type="button"
                  onClick={() => onOpenImportClasses()}
                  className="min-h-[42px] px-3.5 py-2 rounded-xl border border-emerald-200 bg-emerald-50/70 hover:bg-emerald-100/70 text-emerald-800 text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  <span>Import lớp (Excel)</span>
                </button>
              )}
              {onOpenImportStudents && (
                <button
                  type="button"
                  onClick={() => onOpenImportStudents()}
                  className="min-h-[42px] px-3.5 py-2 rounded-xl border border-blue-200 bg-blue-50/70 hover:bg-blue-100/70 text-blue-800 text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  <span>Import HS (Excel)</span>
                </button>
              )}
            </div>
          </div>

          {filteredSchoolSummaries.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-3">
              <p className="text-sm font-medium text-slate-800">
                {schools.length === 0
                  ? 'Chưa có trường liên kết nào trong hệ thống'
                  : 'Không tìm thấy trường học phù hợp'}
              </p>
              <p className="text-xs text-slate-500">
                {schools.length === 0
                  ? 'Hãy thêm trường liên kết đầu tiên để bắt đầu mở lớp Tiếng Anh và quản lý học sinh.'
                  : 'Thử thay đổi từ khóa tìm kiếm để xem lại danh sách trường.'}
              </p>
              {schools.length === 0 && (
                <button
                  type="button"
                  onClick={onOpenAddSchool}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-blue-800 hover:bg-blue-900 text-white text-sm font-semibold inline-flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  <span>Thêm trường học đầu tiên</span>
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredSchoolSummaries.map(({ school, classCount, studentCount, weeklyPeriods }) => (
                <article
                  key={school.id}
                  className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between gap-4 hover:border-blue-300 transition-colors"
                >
                  <div className="space-y-2">
                    <div className="text-xs text-slate-500 flex flex-wrap items-center gap-1.5">
                      <span className="font-mono font-medium text-slate-700">{school.code}</span>
                      <span aria-hidden="true">·</span>
                      <span>{school.level}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          school.status === 'active'
                            ? 'text-emerald-700 font-medium'
                            : 'text-slate-400'
                        }
                      >
                        {school.status === 'active' ? 'Đang hoạt động' : 'Lưu trữ'}
                      </span>
                    </div>

                    <h3 className="font-display text-base font-bold text-slate-900">
                      <button
                        type="button"
                        onClick={() => onSelectSchool(school.id)}
                        className="text-left hover:text-blue-800 transition-colors focus-visible:outline-none focus-visible:underline"
                      >
                        {school.name}
                      </button>
                    </h3>

                    <p className="text-xs text-slate-600 leading-relaxed">{school.address}</p>
                    <p className="text-xs text-slate-500">
                      Hiệu trưởng:{' '}
                      <span className="text-slate-800 font-medium">{school.principalName}</span>
                    </p>
                  </div>

                  <div className="space-y-3 pt-3 border-t border-slate-100">
                    <div className="text-xs text-slate-600 font-mono tabular-nums flex flex-wrap items-center gap-1.5">
                      <span className="font-semibold text-slate-900">{classCount} lớp</span>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span>{studentCount} học sinh</span>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span>{weeklyPeriods} tiết/tuần</span>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onSelectSchool(school.id)}
                        aria-label={`Xem danh sách lớp của ${school.name}`}
                        className="min-h-[40px] flex-1 px-3.5 py-2 rounded-xl bg-blue-50/80 hover:bg-blue-100/80 text-blue-800 text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
                      >
                        <span>Xem danh sách lớp</span>
                        <ChevronRight className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleSchoolStatus(school.id)}
                        aria-label={
                          school.status === 'active'
                            ? `Lưu trữ ${school.name}`
                            : `Kích hoạt lại ${school.name}`
                        }
                        className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap transition-colors"
                      >
                        {school.status === 'active' ? 'Lưu trữ' : 'Kích hoạt lại'}
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* LEVEL 2: CLASSES INSIDE SELECTED SCHOOL */}
      {level === 'classes' && activeSchool && (
        <div className="space-y-6">
          {/* Selected School Summary Strip */}
          <section className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1.5 min-w-0">
              <div className="text-xs text-slate-500 flex flex-wrap items-center gap-1.5">
                <span className="font-mono font-medium text-slate-700">{activeSchool.code}</span>
                <span aria-hidden="true">·</span>
                <span>{activeSchool.level}</span>
                <span aria-hidden="true">·</span>
                <span
                  className={
                    activeSchool.status === 'active'
                      ? 'text-emerald-700 font-medium'
                      : 'text-slate-400'
                  }
                >
                  {activeSchool.status === 'active' ? 'Đang hoạt động' : 'Lưu trữ'}
                </span>
              </div>
              <h2 className="font-display text-lg font-bold text-slate-900">
                {activeSchool.name}
              </h2>
              <div className="text-xs text-slate-600 flex flex-wrap items-center gap-x-2 gap-y-1">
                <span>Hiệu trưởng: {activeSchool.principalName}</span>
                <span aria-hidden="true" className="text-slate-300">·</span>
                <span>{activeSchool.address}</span>
              </div>
              <div className="text-xs text-slate-600 font-mono tabular-nums pt-0.5 flex flex-wrap items-center gap-2">
                <span className="font-semibold text-slate-900">
                  {activeSchoolSummary?.classCount ?? 0} lớp Tiếng Anh
                </span>
                <span aria-hidden="true" className="text-slate-300">·</span>
                <span>{activeSchoolSummary?.studentCount ?? 0} học sinh</span>
                <span aria-hidden="true" className="text-slate-300">·</span>
                <span>{activeSchoolSummary?.weeklyPeriods ?? 0} tiết/tuần</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <label htmlFor="switch-hierarchy-school" className="sr-only">
                Chuyển nhanh sang trường khác
              </label>
              <select
                id="switch-hierarchy-school"
                value={activeSchool.id}
                onChange={(e) => {
                  setClassSearch('');
                  onSelectSchool(e.target.value);
                }}
                className="min-h-[40px] px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs sm:text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-700/20"
              >
                {schools.map((sch) => (
                  <option key={sch.id} value={sch.id}>
                    {sch.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => onToggleSchoolStatus(activeSchool.id)}
                className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700 whitespace-nowrap transition-colors"
              >
                {activeSchool.status === 'active' ? 'Lưu trữ trường' : 'Kích hoạt lại'}
              </button>
            </div>
          </section>

          {/* Classes Toolbar */}
          <section className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-semibold text-slate-900">
                  Danh sách lớp Tiếng Anh ({filteredClassSummaries.length})
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Chọn một lớp để xem danh sách học sinh, hoặc sắp xếp thời khóa biểu giáo viên nước ngoài
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 sm:flex-initial sm:w-56">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={classSearch}
                    onChange={(e) => setClassSearch(e.target.value)}
                    placeholder="Tìm tên lớp, GV nước ngoài..."
                    aria-label="Tìm kiếm lớp học trong trường"
                    className="w-full min-h-[40px] pl-9 pr-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
                  />
                </div>
                {onOpenImportClasses && (
                  <button
                    type="button"
                    onClick={() => onOpenImportClasses(activeSchool.id)}
                    className="min-h-[40px] px-3.5 py-2 rounded-xl border border-emerald-200 bg-emerald-50/70 hover:bg-emerald-100/70 text-emerald-800 text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                  >
                    <FileSpreadsheet className="w-4 h-4" />
                    <span>Import lớp (Excel)</span>
                  </button>
                )}
                {classSummaries.length > 0 && (
                  <button
                    type="button"
                    onClick={() => onOpenScheduleModal(classSummaries[0].classroom.id)}
                    className="min-h-[40px] px-3.5 py-2 rounded-xl border border-blue-200 bg-blue-50/70 hover:bg-blue-100/70 text-blue-800 text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                  >
                    <CalendarClock className="w-4 h-4" />
                    <span>Sắp xếp TKB</span>
                  </button>
                )}
              </div>
            </div>

            {filteredClassSummaries.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-3">
                <p className="text-sm font-medium text-slate-800">
                  {classSummaries.length === 0
                    ? `${activeSchool.name} chưa có lớp Tiếng Anh nào`
                    : 'Không tìm thấy lớp học phù hợp'}
                </p>
                <p className="text-xs text-slate-500">
                  {classSummaries.length === 0
                    ? 'Hãy mở lớp đầu tiên để phân công giáo viên nước ngoài, xếp thời khóa biểu và thêm học sinh.'
                    : 'Thử đổi từ khóa tìm kiếm theo tên lớp hoặc tên giáo viên nước ngoài.'}
                </p>
                {classSummaries.length === 0 && (
                  <button
                    type="button"
                    onClick={() => onOpenAddClass(activeSchool.id)}
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-blue-800 hover:bg-blue-900 text-white text-sm font-semibold inline-flex items-center gap-1.5"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Mở lớp đầu tiên cho trường này</span>
                  </button>
                )}
              </div>
            ) : (
              <>
                {/* Desktop Classes Table */}
                <div className="hidden md:block bg-white border border-slate-200 rounded-2xl overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 bg-slate-50/70">
                          <th className="py-3 px-4">Lớp</th>
                          <th className="py-3 px-4">GV nước ngoài</th>
                          <th className="py-3 px-4 min-w-[260px]">Thời khóa biểu Tiếng Anh</th>
                          <th className="py-3 px-4 text-right">Sĩ số</th>
                          <th className="py-3 px-4 text-right">ĐTB HK1</th>
                          <th className="py-3 px-4 text-right">Thao tác</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-sm">
                        {filteredClassSummaries.map(
                          ({ classroom, studentCount, weeklyPeriods, averageGpa }) => {
                            const classSlots = getClassScheduleSlots(schedules, classroom.id);
                            const classCats = resolveClassGradeCategories(
                              classroom,
                              gradeCategories,
                            );
                            return (
                              <tr key={classroom.id} className="hover:bg-slate-50/70 align-top">
                                <td className="py-3.5 px-4">
                                  <button
                                    type="button"
                                    onClick={() => onSelectClass(activeSchool.id, classroom.id)}
                                    className="font-semibold text-slate-900 hover:text-blue-800 text-left transition-colors"
                                  >
                                    Lớp {classroom.name}
                                    {classroom.code && (
                                      <span className="ml-1.5 font-mono text-[11px] font-medium text-slate-500">
                                        ({classroom.code})
                                      </span>
                                    )}
                                  </button>
                                  <div className="text-xs text-slate-500">{classroom.gradeLevel}</div>
                                  {classroom.startDate && classroom.endDate && (
                                    <div className="text-[11px] font-mono tabular-nums text-slate-500 mt-0.5">
                                      {formatDateVi(classroom.startDate)} – {formatDateVi(classroom.endDate)}
                                    </div>
                                  )}
                                  {classCats.length > 0 && (
                                    <div className="text-[11px] text-blue-800 mt-1">
                                      {classCats.length} đầu điểm:{' '}
                                      {classCats.map((c) => c.name.split(' (')[0]).join(', ')}
                                    </div>
                                  )}
                                </td>
                                <td className="py-3.5 px-4">
                                  <select
                                    aria-label={`Chỉ định giáo viên nước ngoài cho lớp ${classroom.name}`}
                                    value={
                                      teachers.some((t) => t.uid === classroom.homeroomTeacherUid)
                                        ? classroom.homeroomTeacherUid
                                        : UNASSIGNED_TEACHER_UID
                                    }
                                    onChange={(e) => {
                                      void onAssignClassTeacher(classroom.id, e.target.value);
                                    }}
                                    className="w-full max-w-[220px] min-h-[36px] px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:border-blue-300 text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-700/20"
                                  >
                                    <option value={UNASSIGNED_TEACHER_UID}>
                                      {UNASSIGNED_TEACHER_LABEL}
                                    </option>
                                    {teachers.map((teacher) => (
                                      <option
                                        key={teacher.uid}
                                        value={teacher.uid}
                                        disabled={
                                          teacher.status === 'inactive' &&
                                          teacher.uid !== classroom.homeroomTeacherUid
                                        }
                                      >
                                        {formatTeacherDisplayName(teacher)}
                                        {teacher.status === 'inactive' ? ' (Tạm khóa)' : ''}
                                      </option>
                                    ))}
                                  </select>
                                </td>
                                <td className="py-3.5 px-4">
                                  {classSlots.length === 0 ? (
                                    <span className="text-xs text-slate-400 italic">
                                      Chưa xếp lịch học
                                    </span>
                                  ) : (
                                    <div className="space-y-1">
                                      {classSlots.map((slot) => (
                                        <div key={slot.id} className="text-xs text-slate-700">
                                          <span className="font-semibold text-slate-900">
                                            {getVnDayLabel(slot.dayOfWeek)}
                                          </span>
                                          <span className="mx-1.5 text-slate-300" aria-hidden="true">
                                            ·
                                          </span>
                                          <span>{getSessionLabel(slot.session)}</span>
                                          <span className="mx-1.5 text-slate-300" aria-hidden="true">
                                            ·
                                          </span>
                                          <span className="font-mono tabular-nums text-slate-800">
                                            {formatTimeRange(slot.startTime, slot.endTime)}
                                          </span>
                                          <span className="mx-1.5 text-slate-300" aria-hidden="true">
                                            ·
                                          </span>
                                          <span className="font-semibold text-blue-800">
                                            {slot.periodsCount} tiết
                                          </span>
                                        </div>
                                      ))}
                                      <div className="text-[11px] text-slate-500 pt-0.5">
                                        Tổng{' '}
                                        <span className="font-mono tabular-nums font-semibold text-slate-700">
                                          {weeklyPeriods}
                                        </span>{' '}
                                        tiết/tuần
                                      </div>
                                    </div>
                                  )}
                                </td>
                                <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                                  {studentCount}
                                </td>
                                <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700">
                                  {studentCount > 0 ? averageGpa.toFixed(2) : '—'}
                                </td>
                                <td className="py-3.5 px-4 text-right">
                                  <div className="inline-flex items-center justify-end gap-1.5">
                                    {onOpenTeacherOpsForClass && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          onOpenTeacherOpsForClass(classroom.id, 'attendance')
                                        }
                                        aria-label={`Mở điểm danh và sổ điểm lớp ${classroom.name}`}
                                        className="min-h-[36px] px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700 whitespace-nowrap transition-colors"
                                      >
                                        Điểm danh / Điểm
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => onOpenScheduleModal(classroom.id)}
                                      aria-label={`Sắp xếp thời khóa biểu lớp ${classroom.name}`}
                                      className="min-h-[36px] px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700 whitespace-nowrap transition-colors"
                                    >
                                      Xếp TKB
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => onSelectClass(activeSchool.id, classroom.id)}
                                      aria-label={`Xem danh sách học sinh lớp ${classroom.name}`}
                                      className="min-h-[36px] px-3 py-1.5 rounded-lg bg-blue-50/80 hover:bg-blue-100/80 text-xs font-semibold text-blue-800 inline-flex items-center gap-1 whitespace-nowrap transition-colors"
                                    >
                                      <span>Xem HS</span>
                                      <ChevronRight className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          },
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Mobile Classes Cards */}
                <div className="md:hidden space-y-3">
                  {filteredClassSummaries.map(
                    ({ classroom, studentCount, weeklyPeriods, averageGpa }) => {
                      const classSlots = getClassScheduleSlots(schedules, classroom.id);
                      const classCats = resolveClassGradeCategories(classroom, gradeCategories);
                      return (
                        <article
                          key={classroom.id}
                          className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h4 className="font-display text-base font-bold text-slate-900">
                                Lớp {classroom.name}
                                {classroom.code && (
                                  <span className="ml-1.5 font-mono text-xs font-medium text-slate-500">
                                    ({classroom.code})
                                  </span>
                                )}
                              </h4>
                              <div className="text-xs text-slate-500 mt-0.5">
                                {classroom.gradeLevel}
                              </div>
                              {classroom.startDate && classroom.endDate && (
                                <div className="text-[11px] font-mono tabular-nums text-slate-500 mt-0.5">
                                  {formatDateVi(classroom.startDate)} – {formatDateVi(classroom.endDate)}
                                </div>
                              )}
                              {classCats.length > 0 && (
                                <div className="text-[11px] text-blue-800 mt-1">
                                  {classCats.length} đầu điểm:{' '}
                                  {classCats.map((c) => c.name.split(' (')[0]).join(', ')}
                                </div>
                              )}
                            </div>
                            <div className="text-right font-mono tabular-nums shrink-0">
                              <div className="text-sm font-bold text-slate-900">
                                {studentCount} HS
                              </div>
                              <div className="text-xs text-slate-500">
                                ĐTB {studentCount > 0 ? averageGpa.toFixed(2) : '—'}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            <label
                              htmlFor={`mobile-assign-teacher-${classroom.id}`}
                              className="text-xs text-slate-500 shrink-0"
                            >
                              GVNN:
                            </label>
                            <select
                              id={`mobile-assign-teacher-${classroom.id}`}
                              aria-label={`Chỉ định giáo viên nước ngoài cho lớp ${classroom.name}`}
                              value={
                                teachers.some((t) => t.uid === classroom.homeroomTeacherUid)
                                  ? classroom.homeroomTeacherUid
                                  : UNASSIGNED_TEACHER_UID
                              }
                              onChange={(e) => {
                                void onAssignClassTeacher(classroom.id, e.target.value);
                              }}
                              className="flex-1 min-h-[38px] px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-700/20"
                            >
                              <option value={UNASSIGNED_TEACHER_UID}>
                                {UNASSIGNED_TEACHER_LABEL}
                              </option>
                              {teachers.map((teacher) => (
                                <option
                                  key={teacher.uid}
                                  value={teacher.uid}
                                  disabled={
                                    teacher.status === 'inactive' &&
                                    teacher.uid !== classroom.homeroomTeacherUid
                                  }
                                >
                                  {formatTeacherDisplayName(teacher)}
                                  {teacher.status === 'inactive' ? ' (Tạm khóa)' : ''}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="text-xs text-slate-600 space-y-1 pt-2 border-t border-slate-100">
                            {classSlots.length === 0 ? (
                              <span className="italic text-slate-400">Chưa xếp thời khóa biểu</span>
                            ) : (
                              <>
                                {classSlots.map((slot) => (
                                  <div key={slot.id}>
                                    <span className="font-semibold text-slate-800">
                                      {getVnDayLabel(slot.dayOfWeek)}
                                    </span>{' '}
                                    · {getSessionLabel(slot.session)} ·{' '}
                                    <span className="font-mono tabular-nums">
                                      {formatTimeRange(slot.startTime, slot.endTime)}
                                    </span>{' '}
                                    ({slot.periodsCount} tiết)
                                  </div>
                                ))}
                                <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                                  Tổng {weeklyPeriods} tiết/tuần
                                </div>
                              </>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => onSelectClass(activeSchool.id, classroom.id)}
                              className="min-h-[42px] flex-1 px-3 py-2 rounded-xl bg-blue-50/80 hover:bg-blue-100/80 text-blue-800 text-xs font-semibold inline-flex items-center justify-center gap-1 whitespace-nowrap"
                            >
                              <span>Xem học sinh ({studentCount})</span>
                              <ChevronRight className="w-4 h-4" />
                            </button>
                            {onOpenTeacherOpsForClass && (
                              <button
                                type="button"
                                onClick={() =>
                                  onOpenTeacherOpsForClass(classroom.id, 'attendance')
                                }
                                className="min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 whitespace-nowrap"
                              >
                                Điểm danh / Điểm
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onOpenScheduleModal(classroom.id)}
                              className="min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 whitespace-nowrap"
                            >
                              Xếp TKB
                            </button>
                          </div>
                        </article>
                      );
                    },
                  )}
                </div>
              </>
            )}
          </section>
        </div>
      )}

      {/* LEVEL 3: STUDENTS INSIDE SELECTED CLASS */}
      {level === 'students' && activeSchool && activeClass && (
        <div className="space-y-6">
          {/* Selected Class Context Strip */}
          <section className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1.5 min-w-0">
              <div className="text-xs text-slate-500 flex flex-wrap items-center gap-1.5">
                <span className="font-medium text-slate-700">{activeSchool.name}</span>
                <span aria-hidden="true">·</span>
                <span>{activeClass.gradeLevel}</span>
                <span aria-hidden="true">·</span>
                <span>Năm học {activeClass.academicYear}</span>
              </div>
              <h2 className="font-display text-lg font-bold text-slate-900">
                Lớp {activeClass.name} — Danh sách học sinh
              </h2>
              <div className="text-xs text-slate-600 flex flex-wrap items-center gap-x-2 gap-y-1">
                <span>
                  GV nước ngoài:{' '}
                  <strong className="font-semibold text-slate-900">
                    {activeClass.homeroomTeacherName}
                  </strong>
                </span>
                <span aria-hidden="true" className="text-slate-300">·</span>
                <span className="font-mono tabular-nums">
                  Sĩ số: <strong className="text-slate-900">{studentRows.length}</strong> HS
                </span>
                <span aria-hidden="true" className="text-slate-300">·</span>
                <span className="font-mono tabular-nums">
                  Chuyên cần TB:{' '}
                  <strong className="text-emerald-700">
                    {(activeClassSummary?.attendanceRate ?? 100).toFixed(1)}%
                  </strong>
                </span>
                <span aria-hidden="true" className="text-slate-300">·</span>
                <span className="font-mono tabular-nums">
                  ĐTB HK1:{' '}
                  <strong className="text-blue-800">
                    {studentRows.length > 0
                      ? (activeClassSummary?.averageGpa ?? 0).toFixed(2)
                      : '—'}
                  </strong>
                </span>
              </div>

              <div className="text-xs text-blue-800 pt-0.5">
                {activeClassSlots.length === 0 ? (
                  <span className="text-slate-400 italic">
                    Chưa có thời khóa biểu Tiếng Anh cho lớp này
                  </span>
                ) : (
                  <span>
                    Lịch Tiếng Anh GVNN:{' '}
                    {activeClassSlots
                      .map(
                        (s) =>
                          `${getVnDayLabel(s.dayOfWeek)} ${getSessionLabel(s.session).toLowerCase()} ${formatTimeRange(s.startTime, s.endTime)} (${s.periodsCount} tiết)`,
                      )
                      .join(' · ')}
                  </span>
                )}
              </div>

              {activeClassGradeCategories.length > 0 && (
                <div className="text-xs text-slate-600">
                  Đầu điểm lớp {activeClass.name} ({activeClassGradeCategories.length}):{' '}
                  <span className="font-medium text-slate-900">
                    {activeClassGradeCategories.map((c) => c.name).join(' · ')}
                  </span>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <label htmlFor="level3-assign-teacher" className="sr-only">
                Chỉ định giáo viên nước ngoài cho lớp {activeClass.name}
              </label>
              <select
                id="level3-assign-teacher"
                aria-label={`Chỉ định giáo viên nước ngoài cho lớp ${activeClass.name}`}
                value={
                  teachers.some((t) => t.uid === activeClass.homeroomTeacherUid)
                    ? activeClass.homeroomTeacherUid
                    : UNASSIGNED_TEACHER_UID
                }
                onChange={(e) => {
                  void onAssignClassTeacher(activeClass.id, e.target.value);
                }}
                className="min-h-[40px] px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs sm:text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-700/20"
              >
                <option value={UNASSIGNED_TEACHER_UID}>{UNASSIGNED_TEACHER_LABEL}</option>
                {teachers.map((teacher) => (
                  <option
                    key={teacher.uid}
                    value={teacher.uid}
                    disabled={
                      teacher.status === 'inactive' &&
                      teacher.uid !== activeClass.homeroomTeacherUid
                    }
                  >
                    GV: {formatTeacherDisplayName(teacher)}
                    {teacher.status === 'inactive' ? ' (Tạm khóa)' : ''}
                  </option>
                ))}
              </select>

              {classSummaries.length > 1 && (
                <>
                  <label htmlFor="switch-hierarchy-class" className="sr-only">
                    Chuyển nhanh sang lớp khác trong trường
                  </label>
                  <select
                    id="switch-hierarchy-class"
                    value={activeClass.id}
                    onChange={(e) => {
                      setStudentSearch('');
                      onSelectClass(activeSchool.id, e.target.value);
                    }}
                    className="min-h-[40px] px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs sm:text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-700/20"
                  >
                    {classSummaries.map(({ classroom }) => (
                      <option key={classroom.id} value={classroom.id}>
                        Lớp {classroom.name}
                      </option>
                    ))}
                  </select>
                </>
              )}
              {onOpenTeacherOpsForClass && (
                <button
                  type="button"
                  onClick={() => onOpenTeacherOpsForClass(activeClass.id, 'attendance')}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl bg-blue-800 hover:bg-blue-900 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                >
                  <ClipboardCheck className="w-4 h-4" />
                  <span>Điểm danh / Điểm</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => onOpenScheduleModal(activeClass.id)}
                className="min-h-[40px] px-3.5 py-2 rounded-xl border border-blue-200 bg-blue-50/70 hover:bg-blue-100/70 text-blue-800 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
              >
                <CalendarClock className="w-4 h-4" />
                <span>Sắp xếp TKB</span>
              </button>
            </div>
          </section>

          {/* Student Search & Table */}
          <section className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={studentSearch}
                  onChange={(e) => setStudentSearch(e.target.value)}
                  placeholder={`Tìm học sinh trong lớp ${activeClass.name} theo tên, mã HS, phụ huynh...`}
                  aria-label={`Tìm học sinh trong lớp ${activeClass.name}`}
                  className="w-full min-h-[42px] pl-10 pr-4 py-2 bg-white border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {onOpenImportStudents && (
                  <button
                    type="button"
                    onClick={() => onOpenImportStudents(activeSchool.id, activeClass.id)}
                    className="min-h-[40px] px-3.5 py-2 rounded-xl border border-emerald-200 bg-emerald-50/70 hover:bg-emerald-100/70 text-emerald-800 text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                  >
                    <FileSpreadsheet className="w-4 h-4" />
                    <span>Import học sinh (Excel)</span>
                  </button>
                )}
                <div className="text-xs text-slate-500 font-mono tabular-nums">
                  Hiển thị {filteredStudentRows.length} / {studentRows.length} học sinh
                </div>
              </div>
            </div>

            {filteredStudentRows.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-3">
                <p className="text-sm font-medium text-slate-800">
                  {studentRows.length === 0
                    ? `Lớp ${activeClass.name} chưa có học sinh nào`
                    : 'Không tìm thấy học sinh phù hợp'}
                </p>
                <p className="text-xs text-slate-500">
                  {studentRows.length === 0
                    ? `Thêm hồ sơ học sinh đầu tiên vào lớp ${activeClass.name} (${activeSchool.name}) để bắt đầu điểm danh và chấm 5 kỹ năng Tiếng Anh.`
                    : 'Thử thay đổi từ khóa tìm kiếm.'}
                </p>
                {studentRows.length === 0 && (
                  <button
                    type="button"
                    onClick={() => onOpenAddStudent(activeSchool.id, activeClass.id)}
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-blue-800 hover:bg-blue-900 text-white text-sm font-semibold inline-flex items-center gap-1.5"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Thêm học sinh vào lớp {activeClass.name}</span>
                  </button>
                )}
              </div>
            ) : (
              <>
                {/* Desktop Student Table */}
                <div className="hidden md:block bg-white border border-slate-200 rounded-2xl overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 bg-slate-50/70">
                          <th className="py-3 px-4">Mã HS</th>
                          <th className="py-3 px-4">Họ và tên</th>
                          <th className="py-3 px-4">Ngày sinh · Giới tính</th>
                          <th className="py-3 px-4">Phụ huynh liên hệ</th>
                          <th className="py-3 px-4 text-right">ĐTB Tiếng Anh HK1</th>
                          <th className="py-3 px-4">Xếp loại</th>
                          <th className="py-3 px-4 text-right">Chuyên cần</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-sm">
                        {filteredStudentRows.map(({ student, gpa, rank, attendanceRate }) => (
                          <tr key={student.id} className="hover:bg-slate-50/70">
                            <td className="py-3.5 px-4 font-mono text-xs text-slate-600">
                              {student.studentCode}
                            </td>
                            <td className="py-3.5 px-4 font-semibold text-slate-900">
                              {student.fullName}
                            </td>
                            <td className="py-3.5 px-4 text-xs text-slate-600">
                              <span className="font-mono tabular-nums">
                                {formatDateVi(student.dateOfBirth)}
                              </span>
                              <span className="mx-1.5 text-slate-300" aria-hidden="true">
                                ·
                              </span>
                              <span>{student.gender}</span>
                            </td>
                            <td className="py-3.5 px-4 text-slate-600">
                              <div>{student.parentName}</div>
                              {(student.parentPhone || student.parentEmail) && (
                                <div className="text-[11px] font-mono text-slate-500 mt-0.5">
                                  {[student.parentPhone, student.parentEmail].filter(Boolean).join(' · ')}
                                </div>
                              )}
                            </td>
                            <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                              {gpa.toFixed(2)}
                            </td>
                            <td className="py-3.5 px-4">
                              <span
                                className={
                                  rank === 'Giỏi'
                                    ? 'text-emerald-700 font-medium'
                                    : rank === 'Khá'
                                      ? 'text-blue-800 font-medium'
                                      : rank === 'Yếu'
                                        ? 'text-rose-700 font-medium'
                                        : 'text-slate-700'
                                }
                              >
                                {rank}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700">
                              {attendanceRate.toFixed(1)}%
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Mobile Student Cards */}
                <div className="md:hidden bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
                  {filteredStudentRows.map(({ student, gpa, rank, attendanceRate }) => (
                    <div key={student.id} className="p-4 space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-sm font-semibold text-slate-900">
                            {student.fullName}
                          </div>
                          <div className="text-xs text-slate-500">
                            <span className="font-mono">{student.studentCode}</span> ·{' '}
                            {student.gender} · {student.parentName}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="font-mono tabular-nums text-sm font-bold text-slate-900">
                            {gpa.toFixed(2)}
                          </div>
                          <div className="text-xs text-blue-800 font-medium">{rank}</div>
                        </div>
                      </div>
                      <div className="text-xs text-slate-500 font-mono tabular-nums">
                        Chuyên cần: {attendanceRate.toFixed(1)}% · Hạnh kiểm: {student.conduct}
                      </div>
                      {(student.parentPhone || student.parentEmail) && (
                        <div className="text-[11px] text-slate-500 font-mono">
                          {[student.parentPhone, student.parentEmail].filter(Boolean).join(' · ')}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
