import React, { useMemo, useState } from 'react';
import {
  Check,
  ClipboardCheck,
  Plus,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import type {
  Classroom,
  School,
  Student,
  TeacherPermissions,
  TeacherProfile,
} from '../types/school';
import {
  countEnabledPermissions,
  DEFAULT_TEACHER_PERMISSIONS,
  formatTeacherDisplayName,
  normalizeTeacherAssignments,
  TEACHER_PERMISSION_META,
  UNASSIGNED_TEACHER_UID,
  validateTeacherInput,
} from '../utils/permissions';

interface TeacherAccessManagerProps {
  schools: School[];
  classes: Classroom[];
  students: Student[];
  teachers: TeacherProfile[];
  showAddTeacherModal: boolean;
  onCloseAddTeacherModal: () => void;
  onOpenAddTeacherModal: () => void;
  onAddTeacher: (payload: {
    displayName: string;
    email: string;
    phone: string;
    nationality: string;
    assignedSchoolIds: string[];
    assignedClassIds: string[];
    permissions: TeacherPermissions;
  }) => Promise<void>;
  onUpdateTeacherAccess: (payload: {
    teacherUid: string;
    assignedSchoolIds: string[];
    assignedClassIds: string[];
    permissions: TeacherPermissions;
    status: 'active' | 'inactive';
  }) => Promise<void>;
  onOpenTeacherOps?: () => void;
}

export function TeacherAccessManager({
  schools,
  classes,
  students,
  teachers,
  showAddTeacherModal,
  onCloseAddTeacherModal,
  onOpenAddTeacherModal,
  onAddTeacher,
  onUpdateTeacherAccess,
  onOpenTeacherOps,
}: TeacherAccessManagerProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [schoolFilter, setSchoolFilter] = useState<string>('all');

  // Edit Access Modal state
  const [editingTeacherUid, setEditingTeacherUid] = useState<string | null>(null);
  const [editStatus, setEditStatus] = useState<'active' | 'inactive'>('active');
  const [editSchoolIds, setEditSchoolIds] = useState<string[]>([]);
  const [editClassIds, setEditClassIds] = useState<string[]>([]);
  const [editPermissions, setEditPermissions] = useState<TeacherPermissions>({
    ...DEFAULT_TEACHER_PERMISSIONS,
  });

  // Add Teacher Modal state
  const [newForm, setNewForm] = useState({
    displayName: '',
    email: '',
    phone: '',
    nationality: 'UK',
    assignedSchoolIds: schools[0]?.id ? [schools[0].id] : ([] as string[]),
    assignedClassIds: [] as string[],
    permissions: { ...DEFAULT_TEACHER_PERMISSIONS },
  });
  const [newFormErrors, setNewFormErrors] = useState<Record<string, string>>({});

  const editingTeacher = useMemo(
    () => teachers.find((t) => t.uid === editingTeacherUid) ?? null,
    [teachers, editingTeacherUid],
  );

  const openEditModal = (teacher: TeacherProfile) => {
    setEditingTeacherUid(teacher.uid);
    setEditStatus(teacher.status);
    setEditSchoolIds([...teacher.assignedSchoolIds]);
    setEditClassIds([...teacher.assignedClassIds]);
    setEditPermissions({ ...teacher.permissions });
  };

  const toggleEditSchool = (schoolId: string) => {
    setEditSchoolIds((prev) => {
      const nextSchools = prev.includes(schoolId)
        ? prev.filter((id) => id !== schoolId)
        : [...prev, schoolId];
      // Enforce School -> Class integrity immediately
      const normalized = normalizeTeacherAssignments(nextSchools, editClassIds, classes);
      setEditClassIds(normalized.assignedClassIds);
      return normalized.assignedSchoolIds;
    });
  };

  const toggleEditClass = (classId: string) => {
    setEditClassIds((prev) =>
      prev.includes(classId) ? prev.filter((id) => id !== classId) : [...prev, classId],
    );
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTeacher) return;
    await onUpdateTeacherAccess({
      teacherUid: editingTeacher.uid,
      assignedSchoolIds: editSchoolIds,
      assignedClassIds: editClassIds,
      permissions: editPermissions,
      status: editStatus,
    });
    setEditingTeacherUid(null);
  };

  const toggleNewSchool = (schoolId: string) => {
    setNewForm((prev) => {
      const nextSchools = prev.assignedSchoolIds.includes(schoolId)
        ? prev.assignedSchoolIds.filter((id) => id !== schoolId)
        : [...prev.assignedSchoolIds, schoolId];
      const normalized = normalizeTeacherAssignments(
        nextSchools,
        prev.assignedClassIds,
        classes,
      );
      return {
        ...prev,
        assignedSchoolIds: normalized.assignedSchoolIds,
        assignedClassIds: normalized.assignedClassIds,
      };
    });
  };

  const toggleNewClass = (classId: string) => {
    setNewForm((prev) => ({
      ...prev,
      assignedClassIds: prev.assignedClassIds.includes(classId)
        ? prev.assignedClassIds.filter((id) => id !== classId)
        : [...prev.assignedClassIds, classId],
    }));
  };

  const handleCreateTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateTeacherInput({
      displayName: newForm.displayName,
      email: newForm.email,
      nationality: newForm.nationality,
    });
    if (!validation.valid) {
      setNewFormErrors(validation.errors);
      return;
    }
    await onAddTeacher(newForm);
    setNewForm({
      displayName: '',
      email: '',
      phone: '',
      nationality: 'UK',
      assignedSchoolIds: schools[0]?.id ? [schools[0].id] : [],
      assignedClassIds: [],
      permissions: { ...DEFAULT_TEACHER_PERMISSIONS },
    });
    setNewFormErrors({});
    onCloseAddTeacherModal();
  };

  const filteredTeachers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return teachers.filter((t) => {
      if (schoolFilter !== 'all' && !t.assignedSchoolIds.includes(schoolFilter)) {
        return false;
      }
      if (!q) return true;
      return (
        t.displayName.toLowerCase().includes(q) ||
        t.email.toLowerCase().includes(q) ||
        t.nationality.toLowerCase().includes(q)
      );
    });
  }, [teachers, searchQuery, schoolFilter]);

  const activeTeacherCount = teachers.filter((t) => t.status === 'active').length;
  const assignedClassesCount = classes.filter(
    (c) => c.homeroomTeacherUid && c.homeroomTeacherUid !== UNASSIGNED_TEACHER_UID,
  ).length;
  const unassignedClasses = classes.filter(
    (c) => !c.homeroomTeacherUid || c.homeroomTeacherUid === UNASSIGNED_TEACHER_UID,
  );
  const coveredSchoolsCount = schools.filter((s) =>
    teachers.some((t) => t.status === 'active' && t.assignedSchoolIds.includes(s.id)),
  ).length;

  return (
    <div className="space-y-6">
      {/* Admin Full-Privilege Strip */}
      <section className="bg-blue-50/70 border border-blue-200 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-semibold text-blue-900">
            <ShieldCheck className="w-4 h-4 text-blue-800 shrink-0" />
            <span>Quyền Quản trị viên (Toàn quyền hệ thống + Toàn bộ chức năng Giáo viên)</span>
          </div>
          <p className="text-xs text-slate-700 leading-relaxed">
            Quản trị viên được truy cập trực tiếp toàn bộ nghiệp vụ của Giáo viên nước ngoài (Điểm danh, Nhật ký bài học, Sổ điểm theo đầu điểm lớp, Đăng thông báo, Xuất Excel) cho mọi trường và mọi lớp mà không bị giới hạn phân công.
          </p>
        </div>
        {onOpenTeacherOps && (
          <button
            type="button"
            onClick={onOpenTeacherOps}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-blue-800 hover:bg-blue-900 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            <ClipboardCheck className="w-4 h-4" />
            <span>Mở Nghiệp vụ Giáo viên</span>
          </button>
        )}
      </section>

      {/* 3-column Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500">Giáo viên nước ngoài</div>
          <div className="font-mono tabular-nums text-2xl font-bold text-slate-900 mt-1.5">
            {activeTeacherCount}/{teachers.length}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            Đang hoạt động &amp; được cấp quyền truy cập
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500">Lớp đã chỉ định GV</div>
          <div className="font-mono tabular-nums text-2xl font-bold text-blue-800 mt-1.5">
            {assignedClassesCount}/{classes.length}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {unassignedClasses.length === 0
              ? 'Tất cả lớp Tiếng Anh đều đã có giáo viên'
              : `${unassignedClasses.length} lớp chưa chỉ định giáo viên`}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500">Phủ sóng trường liên kết</div>
          <div className="font-mono tabular-nums text-2xl font-bold text-emerald-700 mt-1.5">
            {coveredSchoolsCount}/{schools.length}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            Trường đã có giáo viên nước ngoài phụ trách
          </div>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm theo tên giáo viên nước ngoài, email hoặc quốc tịch (UK, AU, US...)..."
            aria-label="Tìm kiếm giáo viên nước ngoài"
            className="w-full min-h-[44px] pl-10 pr-4 py-2 bg-white border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
          />
        </div>

        <select
          aria-label="Lọc giáo viên theo trường liên kết"
          value={schoolFilter}
          onChange={(e) => setSchoolFilter(e.target.value)}
          className="min-h-[44px] px-3.5 py-2 bg-white border border-slate-200 rounded-xl text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-700/20"
        >
          <option value="all">Tất cả trường ({schools.length})</option>
          {schools.map((sch) => (
            <option key={sch.id} value={sch.id}>
              {sch.name}
            </option>
          ))}
        </select>
      </div>

      {/* Unassigned Classes Alert Banner (only if any exist) */}
      {unassignedClasses.length > 0 && (
        <div className="bg-amber-50/70 border border-amber-200 rounded-2xl px-4 py-3 text-xs text-amber-900 flex flex-wrap items-center justify-between gap-2">
          <span>
            <strong className="font-semibold">Lưu ý phân công:</strong>{' '}
            {unassignedClasses
              .map((c) => {
                const sch = schools.find((s) => s.id === c.schoolId);
                return `Lớp ${c.name} (${sch?.name ?? ''})`;
              })
              .join(', ')}{' '}
            hiện chưa có giáo viên nước ngoài phụ trách.
          </span>
        </div>
      )}

      {/* Teacher List */}
      {filteredTeachers.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-3">
          <p className="text-sm font-medium text-slate-800">
            Không tìm thấy giáo viên nước ngoài phù hợp
          </p>
          <p className="text-xs text-slate-500">
            Thử đổi bộ lọc trường hoặc thêm mới hồ sơ giáo viên nước ngoài để phân công giảng dạy.
          </p>
          <button
            type="button"
            onClick={onOpenAddTeacherModal}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-blue-800 hover:bg-blue-900 text-white text-sm font-semibold inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>Thêm giáo viên nước ngoài</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredTeachers.map((teacher) => {
            const teacherSchools = schools.filter((s) =>
              teacher.assignedSchoolIds.includes(s.id),
            );
            const teacherClasses = classes.filter(
              (c) =>
                teacher.assignedClassIds.includes(c.id) ||
                c.homeroomTeacherUid === teacher.uid,
            );
            const enabledCount = countEnabledPermissions(teacher.permissions);
            const totalStudents = students.filter((stu) =>
              teacherClasses.some((c) => c.id === stu.classId),
            ).length;

            return (
              <article
                key={teacher.uid}
                className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  {/* Top unboxed metadata line */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs text-slate-500 flex flex-wrap items-center gap-1.5">
                        <span className="font-mono font-semibold text-slate-700">
                          {teacher.nationality}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            teacher.status === 'active'
                              ? 'text-emerald-700 font-medium'
                              : 'text-rose-700 font-medium'
                          }
                        >
                          {teacher.status === 'active' ? 'Đang hoạt động' : 'Tạm khóa'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          {enabledCount}/4 quyền
                        </span>
                      </div>
                      <h3 className="font-display text-base font-bold text-slate-900 mt-1">
                        {teacher.displayName}
                      </h3>
                      <div className="text-xs text-slate-500 mt-0.5 truncate">
                        {teacher.email}
                        {teacher.phone ? ` · ${teacher.phone}` : ''}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => openEditModal(teacher)}
                      aria-label={`Phân quyền và chỉ định lớp cho ${teacher.displayName}`}
                      className="min-h-[38px] px-3 py-1.5 rounded-xl bg-blue-50/80 hover:bg-blue-100/80 text-blue-800 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                      <span>Phân quyền &amp; Lớp</span>
                    </button>
                  </div>

                  {/* Assigned Schools -> Classes Breakdown */}
                  <div className="pt-3 border-t border-slate-100 space-y-1.5">
                    <div className="text-xs font-semibold text-slate-700">
                      Trường &amp; Lớp được chỉ định ({teacherSchools.length} trường ·{' '}
                      {teacherClasses.length} lớp · {totalStudents} HS)
                    </div>
                    {teacherSchools.length === 0 ? (
                      <p className="text-xs text-slate-400 italic">
                        Chưa được chỉ định vào trường học nào.
                      </p>
                    ) : (
                      <div className="space-y-1">
                        {teacherSchools.map((sch) => {
                          const schClasses = teacherClasses.filter((c) => c.schoolId === sch.id);
                          return (
                            <div key={sch.id} className="text-xs text-slate-600">
                              <span className="font-medium text-slate-900">{sch.name}:</span>{' '}
                              {schClasses.length > 0 ? (
                                <span className="text-blue-800 font-medium">
                                  {schClasses.map((c) => `Lớp ${c.name}`).join(', ')}
                                </span>
                              ) : (
                                <span className="text-slate-400 italic">
                                  Chưa chọn lớp cụ thể
                                </span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Active Permissions Summary (Clean Unboxed Text) */}
                  <div className="pt-3 border-t border-slate-100 space-y-1.5">
                    <div className="text-xs font-semibold text-slate-700">Quyền hạn chức năng</div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
                      {TEACHER_PERMISSION_META.map((perm) => {
                        const enabled = teacher.permissions[perm.key];
                        return (
                          <div
                            key={perm.key}
                            className={`flex items-center gap-1.5 ${
                              enabled ? 'text-slate-800' : 'text-slate-400 line-through'
                            }`}
                          >
                            <ShieldCheck
                              className={`w-3.5 h-3.5 shrink-0 ${
                                enabled ? 'text-emerald-700' : 'text-slate-300'
                              }`}
                            />
                            <span className="truncate">{perm.label}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* MODAL 1: EDIT TEACHER ACCESS & SCHOOL/CLASS ASSIGNMENT */}
      {editingTeacher && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setEditingTeacherUid(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-teacher-access-title"
            className="w-full sm:max-w-2xl bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 p-6 max-h-[90vh] overflow-y-auto space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2
                  id="edit-teacher-access-title"
                  className="font-display text-lg font-bold text-slate-900"
                >
                  Phân quyền &amp; Chỉ định Trường / Lớp
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {formatTeacherDisplayName(editingTeacher)} · {editingTeacher.email}
                </p>
              </div>
              <button
                type="button"
                aria-label="Đóng hộp thoại phân quyền giáo viên"
                onClick={() => setEditingTeacherUid(null)}
                className="min-w-[40px] min-h-[40px] rounded-xl text-slate-400 hover:bg-slate-100 flex items-center justify-center shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-5">
              {/* Step 1: Account Status */}
              <div className="space-y-2">
                <div className="text-sm font-semibold text-slate-900">
                  1. Trạng thái tài khoản giáo viên
                </div>
                <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setEditStatus('active')}
                    className={`min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                      editStatus === 'active'
                        ? 'bg-white text-emerald-700 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Đang hoạt động
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditStatus('inactive')}
                    className={`min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                      editStatus === 'inactive'
                        ? 'bg-white text-rose-700 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Tạm khóa truy cập
                  </button>
                </div>
              </div>

              {/* Step 2: Assign Schools */}
              <div className="space-y-2.5 border-t border-slate-100 pt-4">
                <div>
                  <div className="text-sm font-semibold text-slate-900">
                    2. Chỉ định Trường liên kết ({editSchoolIds.length}/{schools.length})
                  </div>
                  <p className="text-xs text-slate-500">
                    Chọn một hoặc nhiều trường nơi giáo viên nước ngoài trực tiếp giảng dạy.
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {schools.map((sch) => {
                    const checked = editSchoolIds.includes(sch.id);
                    const schClassCount = classes.filter((c) => c.schoolId === sch.id).length;
                    return (
                      <button
                        key={sch.id}
                        type="button"
                        onClick={() => toggleEditSchool(sch.id)}
                        aria-pressed={checked}
                        className={`min-h-[46px] px-3.5 py-2.5 rounded-xl border text-left flex items-center gap-2.5 transition-colors ${
                          checked
                            ? 'border-blue-700 bg-blue-50/70 text-slate-900'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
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
                        <span className="min-w-0 flex-1">
                          <span className="block text-xs font-semibold truncate">{sch.name}</span>
                          <span className="block text-[11px] text-slate-500 font-mono tabular-nums">
                            {sch.code} · {schClassCount} lớp
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Step 3: Assign Classes grouped by Selected Schools */}
              <div className="space-y-2.5 border-t border-slate-100 pt-4">
                <div>
                  <div className="text-sm font-semibold text-slate-900">
                    3. Chỉ định Lớp Tiếng Anh theo Trường ({editClassIds.length} lớp đã chọn)
                  </div>
                  <p className="text-xs text-slate-500">
                    Chọn lớp cụ thể để giáo viên thực hiện điểm danh, ghi nhật ký bài học và chấm điểm 5 kỹ năng.
                  </p>
                </div>

                {editSchoolIds.length === 0 ? (
                  <p className="text-xs text-slate-500 italic bg-slate-50 border border-slate-200 rounded-xl p-3.5">
                    Hãy chọn ít nhất 1 trường liên kết ở mục 2 để hiển thị danh sách lớp tương ứng.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {schools
                      .filter((s) => editSchoolIds.includes(s.id))
                      .map((sch) => {
                        const schClasses = classes.filter((c) => c.schoolId === sch.id);
                        return (
                          <div
                            key={sch.id}
                            className="bg-slate-50/70 border border-slate-200 rounded-xl p-3.5 space-y-2"
                          >
                            <div className="text-xs font-semibold text-slate-800">{sch.name}</div>
                            {schClasses.length === 0 ? (
                              <p className="text-xs text-slate-400 italic">
                                Trường này chưa có lớp Tiếng Anh nào.
                              </p>
                            ) : (
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                {schClasses.map((cls) => {
                                  const checked = editClassIds.includes(cls.id);
                                  const stuCount = students.filter(
                                    (s) => s.classId === cls.id,
                                  ).length;
                                  const ownedByOther =
                                    cls.homeroomTeacherUid !== editingTeacher.uid &&
                                    cls.homeroomTeacherUid !== UNASSIGNED_TEACHER_UID;
                                  return (
                                    <button
                                      key={cls.id}
                                      type="button"
                                      onClick={() => toggleEditClass(cls.id)}
                                      aria-pressed={checked}
                                      className={`min-h-[44px] px-3 py-2 rounded-xl border text-left flex items-center gap-2.5 transition-colors ${
                                        checked
                                          ? 'border-blue-700 bg-white text-slate-900'
                                          : 'border-slate-200 bg-white/70 text-slate-700 hover:bg-white'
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
                                      <span className="min-w-0 flex-1">
                                        <span className="block text-xs font-semibold">
                                          Lớp {cls.name}{' '}
                                          <span className="font-mono font-normal text-slate-500">
                                            ({stuCount} HS)
                                          </span>
                                        </span>
                                        <span className="block text-[11px] text-slate-500 truncate">
                                          {ownedByOther
                                            ? `Hiện tại: ${cls.homeroomTeacherName}`
                                            : cls.homeroomTeacherUid === editingTeacher.uid
                                              ? 'Đang phụ trách'
                                              : 'Chưa có giáo viên'}
                                        </span>
                                      </span>
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })}
                  </div>
                )}
              </div>

              {/* Step 4: Granular Functional Permissions */}
              <div className="space-y-2.5 border-t border-slate-100 pt-4">
                <div>
                  <div className="text-sm font-semibold text-slate-900">
                    4. Phân quyền thao tác trong cổng Giáo viên
                  </div>
                  <p className="text-xs text-slate-500">
                    Bật hoặc tắt từng nhóm quyền nghiệp vụ áp dụng cho tài khoản giáo viên này.
                  </p>
                </div>
                <div className="space-y-2">
                  {TEACHER_PERMISSION_META.map((perm) => {
                    const enabled = editPermissions[perm.key];
                    return (
                      <button
                        key={perm.key}
                        type="button"
                        onClick={() =>
                          setEditPermissions((prev) => ({
                            ...prev,
                            [perm.key]: !prev[perm.key],
                          }))
                        }
                        aria-pressed={enabled}
                        className={`w-full px-3.5 py-2.5 rounded-xl border text-left flex items-start gap-3 transition-colors ${
                          enabled
                            ? 'border-blue-700/60 bg-blue-50/40'
                            : 'border-slate-200 bg-white hover:bg-slate-50'
                        }`}
                      >
                        <span
                          className={`mt-0.5 w-4 h-4 rounded flex items-center justify-center shrink-0 border ${
                            enabled
                              ? 'bg-blue-800 border-blue-800 text-white'
                              : 'border-slate-300 bg-white'
                          }`}
                        >
                          {enabled && <Check className="w-3 h-3" />}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-xs font-semibold text-slate-900">
                            {perm.label}
                          </span>
                          <span className="block text-[11px] text-slate-500 mt-0.5">
                            {perm.description}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingTeacherUid(null)}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-blue-800 hover:bg-blue-900 text-white text-sm font-semibold"
                >
                  Lưu phân quyền &amp; phân công
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: ADD NEW FOREIGN ENGLISH TEACHER */}
      {showAddTeacherModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={onCloseAddTeacherModal}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="add-teacher-title"
            className="w-full sm:max-w-xl bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 p-6 max-h-[90vh] overflow-y-auto space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 id="add-teacher-title" className="font-display text-lg font-bold text-slate-900">
                  Thêm giáo viên nước ngoài mới
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Tạo hồ sơ giáo viên Tiếng Anh, chỉ định trường/lớp và cấp quyền ngay
                </p>
              </div>
              <button
                type="button"
                aria-label="Đóng hộp thoại thêm giáo viên"
                onClick={onCloseAddTeacherModal}
                className="min-w-[40px] min-h-[40px] rounded-xl text-slate-400 hover:bg-slate-100 flex items-center justify-center shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateTeacher} className="space-y-4" noValidate>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label htmlFor="new-teacher-name" className="block text-sm font-medium text-slate-700 mb-1">
                    Họ tên giáo viên
                  </label>
                  <input
                    id="new-teacher-name"
                    type="text"
                    value={newForm.displayName}
                    onChange={(e) => setNewForm((p) => ({ ...p, displayName: e.target.value }))}
                    placeholder="Ví dụ: Mr. James Miller"
                    className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
                  />
                  {newFormErrors.displayName && (
                    <p className="text-xs text-rose-700 mt-1">{newFormErrors.displayName}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="new-teacher-nat" className="block text-sm font-medium text-slate-700 mb-1">
                    Quốc tịch
                  </label>
                  <input
                    id="new-teacher-nat"
                    type="text"
                    value={newForm.nationality}
                    onChange={(e) => setNewForm((p) => ({ ...p, nationality: e.target.value }))}
                    placeholder="UK / US / AU"
                    className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
                  />
                  {newFormErrors.nationality && (
                    <p className="text-xs text-rose-700 mt-1">{newFormErrors.nationality}</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="new-teacher-email" className="block text-sm font-medium text-slate-700 mb-1">
                    Email đăng nhập
                  </label>
                  <input
                    id="new-teacher-email"
                    type="email"
                    value={newForm.email}
                    onChange={(e) => setNewForm((p) => ({ ...p, email: e.target.value }))}
                    placeholder="james.miller@edutrack.edu.vn"
                    className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
                  />
                  {newFormErrors.email && (
                    <p className="text-xs text-rose-700 mt-1">{newFormErrors.email}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="new-teacher-phone" className="block text-sm font-medium text-slate-700 mb-1">
                    Số điện thoại
                  </label>
                  <input
                    id="new-teacher-phone"
                    type="text"
                    value={newForm.phone}
                    onChange={(e) => setNewForm((p) => ({ ...p, phone: e.target.value }))}
                    placeholder="0918 224 510"
                    className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
                  />
                </div>
              </div>

              {/* Schools selection */}
              <div className="space-y-2 pt-1">
                <div className="text-sm font-medium text-slate-700">
                  Chỉ định trường phụ trách ({newForm.assignedSchoolIds.length})
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {schools.map((sch) => {
                    const checked = newForm.assignedSchoolIds.includes(sch.id);
                    return (
                      <button
                        key={sch.id}
                        type="button"
                        onClick={() => toggleNewSchool(sch.id)}
                        aria-pressed={checked}
                        className={`min-h-[42px] px-3 py-2 rounded-xl border text-left flex items-center gap-2 text-xs transition-colors ${
                          checked
                            ? 'border-blue-700 bg-blue-50/70 text-slate-900 font-semibold'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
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
                        <span className="truncate">{sch.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Classes selection for chosen schools */}
              {newForm.assignedSchoolIds.length > 0 && (
                <div className="space-y-2">
                  <div className="text-sm font-medium text-slate-700">
                    Chỉ định lớp Tiếng Anh ({newForm.assignedClassIds.length})
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {classes
                      .filter((c) => newForm.assignedSchoolIds.includes(c.schoolId))
                      .map((cls) => {
                        const checked = newForm.assignedClassIds.includes(cls.id);
                        const sch = schools.find((s) => s.id === cls.schoolId);
                        return (
                          <button
                            key={cls.id}
                            type="button"
                            onClick={() => toggleNewClass(cls.id)}
                            aria-pressed={checked}
                            className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs flex items-center gap-1.5 transition-colors ${
                              checked
                                ? 'border-blue-700 bg-blue-50/80 text-blue-900 font-semibold'
                                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            <span
                              className={`w-3.5 h-3.5 rounded flex items-center justify-center shrink-0 border ${
                                checked
                                  ? 'bg-blue-800 border-blue-800 text-white'
                                  : 'border-slate-300 bg-white'
                              }`}
                            >
                              {checked && <Check className="w-2.5 h-2.5" />}
                            </span>
                            <span>
                              Lớp {cls.name} ({sch?.code ?? ''})
                            </span>
                          </button>
                        );
                      })}
                  </div>
                </div>
              )}

              {/* Permissions */}
              <div className="space-y-2">
                <div className="text-sm font-medium text-slate-700">Quyền hạn ban đầu</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {TEACHER_PERMISSION_META.map((perm) => {
                    const enabled = newForm.permissions[perm.key];
                    return (
                      <button
                        key={perm.key}
                        type="button"
                        onClick={() =>
                          setNewForm((p) => ({
                            ...p,
                            permissions: {
                              ...p.permissions,
                              [perm.key]: !p.permissions[perm.key],
                            },
                          }))
                        }
                        aria-pressed={enabled}
                        className={`min-h-[40px] px-3 py-2 rounded-xl border text-left flex items-center gap-2 text-xs transition-colors ${
                          enabled
                            ? 'border-blue-700/70 bg-blue-50/50 text-slate-900 font-medium'
                            : 'border-slate-200 bg-white text-slate-500'
                        }`}
                      >
                        <span
                          className={`w-4 h-4 rounded flex items-center justify-center shrink-0 border ${
                            enabled
                              ? 'bg-blue-800 border-blue-800 text-white'
                              : 'border-slate-300 bg-white'
                          }`}
                        >
                          {enabled && <Check className="w-3 h-3" />}
                        </span>
                        <span className="truncate">{perm.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={onCloseAddTeacherModal}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-blue-800 hover:bg-blue-900 text-white text-sm font-semibold"
                >
                  Lưu giáo viên
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
