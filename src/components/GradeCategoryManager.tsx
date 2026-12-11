import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  Edit3,
  ListChecks,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import type { Classroom, GradeCategory, School } from '../types/school';
import {
  GRADE_CATEGORY_PRESETS,
  normalizeCategoryCode,
  resolveClassGradeCategories,
  resolvePresetCategoryIds,
} from '../utils/gradeCategories';

interface GradeCategoryManagerProps {
  schools: School[];
  classes: Classroom[];
  gradeCategories: GradeCategory[];
  showCreateModal: boolean;
  onOpenCreateModal: () => void;
  onCloseCreateModal: () => void;
  onAddGradeCategory: (payload: {
    name: string;
    code: string;
    weight: number;
    description: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  onUpdateGradeCategory: (
    id: string,
    payload: {
      name: string;
      code: string;
      weight: number;
      description: string;
      status: 'active' | 'archived';
    },
  ) => Promise<{ ok: boolean; error?: string }>;
  onDeleteGradeCategory: (id: string) => Promise<void>;
  onUpdateClassGradeCategories: (classId: string, categoryIds: string[]) => Promise<void>;
  onOpenClassGradebook?: (classId: string) => void;
}

export function GradeCategoryManager({
  schools,
  classes,
  gradeCategories,
  showCreateModal,
  onOpenCreateModal,
  onCloseCreateModal,
  onAddGradeCategory,
  onUpdateGradeCategory,
  onDeleteGradeCategory,
  onUpdateClassGradeCategories,
  onOpenClassGradebook,
}: GradeCategoryManagerProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [schoolFilter, setSchoolFilter] = useState<string>('all');

  // Create / Edit Category Modal state
  const [editingCategory, setEditingCategory] = useState<GradeCategory | null>(null);
  const [formState, setFormState] = useState({
    name: '',
    code: '',
    weight: 1,
    description: '',
    status: 'active' as 'active' | 'archived',
  });
  const [formError, setFormError] = useState<string | null>(null);

  // Inline delete confirmation state
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Per-Class Grade Category Assignment Modal state
  const [configuringClassId, setConfiguringClassId] = useState<string | null>(null);
  const [draftCategoryIds, setDraftCategoryIds] = useState<string[]>([]);
  const [classConfigError, setClassConfigError] = useState<string | null>(null);

  const activeCategories = useMemo(
    () => gradeCategories.filter((c) => c.status === 'active'),
    [gradeCategories],
  );

  const filteredCategories = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return gradeCategories;
    return gradeCategories.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q),
    );
  }, [gradeCategories, searchQuery]);

  const filteredClasses = useMemo(
    () =>
      schoolFilter === 'all'
        ? classes
        : classes.filter((c) => c.schoolId === schoolFilter),
    [classes, schoolFilter],
  );

  const distinctConfigSignatures = useMemo(() => {
    const sigs = new Set<string>();
    for (const cls of classes) {
      const resolved = resolveClassGradeCategories(cls, gradeCategories);
      sigs.add(resolved.map((c) => c.id).sort().join('|'));
    }
    return sigs.size;
  }, [classes, gradeCategories]);

  const configuringClass = useMemo(
    () => classes.find((c) => c.id === configuringClassId) ?? null,
    [classes, configuringClassId],
  );

  const openEditCategory = (cat: GradeCategory) => {
    setEditingCategory(cat);
    setFormState({
      name: cat.name,
      code: cat.code,
      weight: cat.weight,
      description: cat.description,
      status: cat.status,
    });
    setFormError(null);
  };

  const closeCategoryModal = () => {
    setEditingCategory(null);
    setFormState({
      name: '',
      code: '',
      weight: 1,
      description: '',
      status: 'active',
    });
    setFormError(null);
    onCloseCreateModal();
  };

  const handleSubmitCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (editingCategory) {
      const res = await onUpdateGradeCategory(editingCategory.id, formState);
      if (!res.ok) {
        setFormError(res.error ?? 'Không thể cập nhật đầu điểm.');
        return;
      }
      closeCategoryModal();
    } else {
      const res = await onAddGradeCategory({
        name: formState.name,
        code: formState.code,
        weight: formState.weight,
        description: formState.description,
      });
      if (!res.ok) {
        setFormError(res.error ?? 'Không thể tạo đầu điểm mới.');
        return;
      }
      closeCategoryModal();
    }
  };

  const openClassConfigModal = (cls: Classroom) => {
    const resolved = resolveClassGradeCategories(cls, gradeCategories);
    setConfiguringClassId(cls.id);
    setDraftCategoryIds(resolved.map((c) => c.id));
    setClassConfigError(null);
  };

  const toggleDraftCategory = (categoryId: string) => {
    setClassConfigError(null);
    setDraftCategoryIds((prev) =>
      prev.includes(categoryId)
        ? prev.filter((id) => id !== categoryId)
        : [...prev, categoryId],
    );
  };

  const handleApplyPreset = (presetId: string) => {
    const ids = resolvePresetCategoryIds(presetId, gradeCategories);
    setDraftCategoryIds(ids);
    setClassConfigError(null);
  };

  const handleSaveClassConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!configuringClass) return;
    if (draftCategoryIds.length === 0) {
      setClassConfigError('Mỗi lớp cần ít nhất 1 đầu điểm đang áp dụng.');
      return;
    }
    await onUpdateClassGradeCategories(configuringClass.id, draftCategoryIds);
    setConfiguringClassId(null);
    setClassConfigError(null);
  };

  const isCategoryModalOpen = showCreateModal || editingCategory !== null;

  return (
    <div className="space-y-6">
      {/* 3-Column KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500">Đầu điểm đang áp dụng</div>
          <div className="font-mono tabular-nums text-2xl font-bold text-slate-900 mt-1.5">
            {activeCategories.length}/{gradeCategories.length}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            Danh mục kỹ năng &amp; tiêu chí chấm điểm Tiếng Anh
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500">Lớp đang cấu hình</div>
          <div className="font-mono tabular-nums text-2xl font-bold text-blue-800 mt-1.5">
            {classes.length}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            Mỗi lớp có thể chọn bộ đầu điểm riêng biệt
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500">Số cấu hình riêng biệt</div>
          <div className="font-mono tabular-nums text-2xl font-bold text-emerald-700 mt-1.5">
            {distinctConfigSignatures}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            Ví dụ: lớp đủ 4 kỹ năng, lớp chỉ học Đọc &amp; Nghe
          </div>
        </div>
      </div>

      {/* SECTION 1: GRADE CATEGORY CATALOG */}
      <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900">
              1. Danh mục đầu điểm Tiếng Anh toàn hệ thống
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Tạo mới, chỉnh sửa hệ số hoặc lưu trữ các đầu điểm (Nghe, Nói, Đọc hiểu, Viết, Phát âm, Thuyết trình...).
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setEditingCategory(null);
              setFormState({
                name: '',
                code: '',
                weight: 1,
                description: '',
                status: 'active',
              });
              setFormError(null);
              onOpenCreateModal();
            }}
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-blue-800 hover:bg-blue-900 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Thêm đầu điểm</span>
          </button>
        </div>

        <div className="px-4 sm:px-5 py-3 border-b border-slate-100 bg-slate-50/50">
          <div className="relative max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm đầu điểm theo tên hoặc mã (LISTENING, READING...)"
              aria-label="Tìm kiếm đầu điểm"
              className="w-full min-h-[40px] pl-10 pr-4 py-1.5 bg-white border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
            />
          </div>
        </div>

        {filteredCategories.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Không tìm thấy đầu điểm phù hợp.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredCategories.map((cat) => {
              const appliedClasses = classes.filter((cls) =>
                resolveClassGradeCategories(cls, gradeCategories).some((c) => c.id === cat.id),
              );
              const isConfirmingDelete = confirmDeleteId === cat.id;

              return (
                <div
                  key={cat.id}
                  className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/50"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono font-semibold text-slate-700">{cat.code}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums text-blue-800 font-semibold">
                        Hệ số {cat.weight}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          cat.status === 'active'
                            ? 'text-emerald-700 font-medium'
                            : 'text-slate-400 font-medium'
                        }
                      >
                        {cat.status === 'active' ? 'Đang áp dụng' : 'Tạm ẩn'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {appliedClasses.length} lớp sử dụng
                      </span>
                    </div>
                    <div className="text-sm font-semibold text-slate-900">{cat.name}</div>
                    {cat.description && (
                      <p className="text-xs text-slate-600 leading-relaxed">{cat.description}</p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditCategory(cat)}
                      className="min-h-[36px] px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-xs font-medium text-slate-700 inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Sửa</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onUpdateGradeCategory(cat.id, {
                          name: cat.name,
                          code: cat.code,
                          weight: cat.weight,
                          description: cat.description,
                          status: cat.status === 'active' ? 'archived' : 'active',
                        })
                      }
                      className="min-h-[36px] px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-xs font-medium text-slate-700 whitespace-nowrap"
                    >
                      {cat.status === 'active' ? 'Tạm ẩn' : 'Mở lại'}
                    </button>

                    {isConfirmingDelete ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={async () => {
                            await onDeleteGradeCategory(cat.id);
                            setConfirmDeleteId(null);
                          }}
                          className="min-h-[36px] px-3 py-1.5 rounded-lg bg-rose-700 hover:bg-rose-800 text-white text-xs font-semibold whitespace-nowrap"
                        >
                          Xác nhận xóa
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="min-h-[36px] px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs text-slate-600"
                        >
                          Hủy
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        aria-label={`Xóa đầu điểm ${cat.name}`}
                        onClick={() => setConfirmDeleteId(cat.id)}
                        className="min-h-[36px] min-w-[36px] px-2.5 py-1.5 rounded-lg border border-slate-200 hover:border-rose-200 hover:bg-rose-50 text-slate-500 hover:text-rose-700 inline-flex items-center justify-center transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* SECTION 2: PER-CLASS GRADE CATEGORY CONFIGURATION */}
      <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900">
              2. Cấu hình đầu điểm riêng cho từng lớp học
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Chọn bộ đầu điểm áp dụng cho từng lớp — thay đổi sẽ đồng bộ tức thì tới Sổ điểm Giáo viên và Cổng Phụ huynh.
            </p>
          </div>

          <select
            aria-label="Lọc danh sách lớp theo trường"
            value={schoolFilter}
            onChange={(e) => setSchoolFilter(e.target.value)}
            className="min-h-[40px] px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-700/20"
          >
            <option value="all">Tất cả trường ({schools.length})</option>
            {schools.map((sch) => (
              <option key={sch.id} value={sch.id}>
                {sch.name}
              </option>
            ))}
          </select>
        </div>

        {filteredClasses.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Chưa có lớp học nào thuộc phạm vi đã chọn.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredClasses.map((cls) => {
              const sch = schools.find((s) => s.id === cls.schoolId);
              const classCats = resolveClassGradeCategories(cls, gradeCategories);

              return (
                <div
                  key={cls.id}
                  className="p-4 sm:px-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 hover:bg-slate-50/50"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-medium text-slate-700">{sch?.name ?? 'Trường liên kết'}</span>
                      <span aria-hidden="true">·</span>
                      <span>GV: {cls.homeroomTeacherName}</span>
                    </div>
                    <div className="flex flex-wrap items-baseline gap-2">
                      <h3 className="font-display text-sm sm:text-base font-bold text-slate-900">
                        Lớp {cls.name}
                      </h3>
                      <span className="text-xs font-semibold text-blue-800 tabular-nums">
                        {classCats.length} đầu điểm áp dụng
                      </span>
                    </div>
                    <div className="text-xs text-slate-600 leading-relaxed">
                      {classCats.length > 0 ? (
                        classCats.map((c, idx) => (
                          <span key={c.id}>
                            <span className="font-medium text-slate-800">{c.name}</span>
                            <span className="text-slate-400 font-mono"> (hs {c.weight})</span>
                            {idx < classCats.length - 1 ? ' · ' : ''}
                          </span>
                        ))
                      ) : (
                        <span className="text-amber-700 italic">
                          Chưa có đầu điểm nào đang hoạt động cho lớp này.
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {onOpenClassGradebook && (
                      <button
                        type="button"
                        onClick={() => onOpenClassGradebook(cls.id)}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                      >
                        <BookOpen className="w-3.5 h-3.5" />
                        <span>Vào sổ điểm</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openClassConfigModal(cls)}
                      aria-label={`Cấu hình đầu điểm cho lớp ${cls.name}`}
                      className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-blue-50/80 hover:bg-blue-100/80 text-blue-800 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                      <span>Cấu hình đầu điểm</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* MODAL 1: CREATE OR EDIT GRADE CATEGORY */}
      {isCategoryModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={closeCategoryModal}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="grade-category-modal-title"
            className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 p-6 max-h-[90vh] overflow-y-auto space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2
                  id="grade-category-modal-title"
                  className="font-display text-lg font-bold text-slate-900"
                >
                  {editingCategory ? 'Chỉnh sửa đầu điểm' : 'Thêm đầu điểm Tiếng Anh mới'}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Đầu điểm mới có thể gán linh hoạt cho từng lớp Tiếng Anh theo chương trình học.
                </p>
              </div>
              <button
                type="button"
                aria-label="Đóng hộp thoại đầu điểm"
                onClick={closeCategoryModal}
                className="min-w-[40px] min-h-[40px] rounded-xl text-slate-400 hover:bg-slate-100 flex items-center justify-center shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitCategory} className="space-y-4" noValidate>
              <div>
                <label
                  htmlFor="gc-name"
                  className="block text-sm font-medium text-slate-700 mb-1"
                >
                  Tên đầu điểm
                </label>
                <input
                  id="gc-name"
                  type="text"
                  value={formState.name}
                  onChange={(e) => setFormState((p) => ({ ...p, name: e.target.value }))}
                  placeholder="Ví dụ: Thuyết trình (Presentation)"
                  className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="gc-code"
                    className="block text-sm font-medium text-slate-700 mb-1"
                  >
                    Mã đầu điểm
                  </label>
                  <input
                    id="gc-code"
                    type="text"
                    value={formState.code}
                    onChange={(e) =>
                      setFormState((p) => ({ ...p, code: normalizeCategoryCode(e.target.value) }))
                    }
                    placeholder="PRESENTATION"
                    className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 rounded-xl text-sm font-mono uppercase focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
                  />
                </div>

                <div>
                  <label
                    htmlFor="gc-weight"
                    className="block text-sm font-medium text-slate-700 mb-1"
                  >
                    Hệ số tính ĐTB
                  </label>
                  <select
                    id="gc-weight"
                    value={formState.weight}
                    onChange={(e) =>
                      setFormState((p) => ({ ...p, weight: Number(e.target.value) }))
                    }
                    className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-700/20"
                  >
                    {[1, 2, 3, 4, 5].map((w) => (
                      <option key={w} value={w}>
                        Hệ số {w}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="gc-desc"
                  className="block text-sm font-medium text-slate-700 mb-1"
                >
                  Mô tả tiêu chí đánh giá
                </label>
                <textarea
                  id="gc-desc"
                  rows={3}
                  value={formState.description}
                  onChange={(e) => setFormState((p) => ({ ...p, description: e.target.value }))}
                  placeholder="Mô tả ngắn nội dung đánh giá kỹ năng với giáo viên nước ngoài..."
                  className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
                />
              </div>

              {editingCategory && (
                <div>
                  <div className="text-sm font-medium text-slate-700 mb-1.5">Trạng thái</div>
                  <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
                    <button
                      type="button"
                      onClick={() => setFormState((p) => ({ ...p, status: 'active' }))}
                      className={`min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                        formState.status === 'active'
                          ? 'bg-white text-emerald-700 shadow-xs'
                          : 'text-slate-600'
                      }`}
                    >
                      Đang áp dụng
                    </button>
                    <button
                      type="button"
                      onClick={() => setFormState((p) => ({ ...p, status: 'archived' }))}
                      className={`min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                        formState.status === 'archived'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600'
                      }`}
                    >
                      Tạm ẩn
                    </button>
                  </div>
                </div>
              )}

              {formError && <p className="text-xs text-rose-700 font-medium">{formError}</p>}

              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={closeCategoryModal}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-blue-800 hover:bg-blue-900 text-white text-sm font-semibold"
                >
                  {editingCategory ? 'Lưu thay đổi' : 'Tạo đầu điểm'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: CONFIGURE PER-CLASS GRADE CATEGORIES */}
      {configuringClass && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setConfiguringClassId(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="class-grade-config-title"
            className="w-full sm:max-w-2xl bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 p-6 max-h-[90vh] overflow-y-auto space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2
                  id="class-grade-config-title"
                  className="font-display text-lg font-bold text-slate-900"
                >
                  Cấu hình đầu điểm — Lớp {configuringClass.name}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {schools.find((s) => s.id === configuringClass.schoolId)?.name ?? ''} · Đã chọn{' '}
                  <strong className="text-blue-800">{draftCategoryIds.length}</strong>/
                  {activeCategories.length} đầu điểm đang mở
                </p>
              </div>
              <button
                type="button"
                aria-label="Đóng hộp thoại cấu hình đầu điểm lớp"
                onClick={() => setConfiguringClassId(null)}
                className="min-w-[40px] min-h-[40px] rounded-xl text-slate-400 hover:bg-slate-100 flex items-center justify-center shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveClassConfig} className="space-y-5">
              {/* Quick Presets */}
              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                  <ListChecks className="w-4 h-4 text-blue-800" />
                  <span>Áp dụng nhanh bộ đầu điểm mẫu:</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {GRADE_CATEGORY_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleApplyPreset(preset.id)}
                      className="min-h-[36px] px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-blue-50 hover:border-blue-300 text-xs font-medium text-slate-700 hover:text-blue-900 transition-colors"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Individual Category Toggles */}
              <div className="space-y-2 border-t border-slate-100 pt-4">
                <div className="text-sm font-semibold text-slate-900">
                  Chọn đầu điểm áp dụng riêng cho lớp {configuringClass.name}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {activeCategories.map((cat) => {
                    const checked = draftCategoryIds.includes(cat.id);
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => toggleDraftCategory(cat.id)}
                        aria-pressed={checked}
                        className={`min-h-[54px] px-3.5 py-2.5 rounded-xl border text-left flex items-start gap-2.5 transition-colors ${
                          checked
                            ? 'border-blue-700 bg-blue-50/70 text-slate-900'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <span
                          className={`mt-0.5 w-4 h-4 rounded flex items-center justify-center shrink-0 border ${
                            checked
                              ? 'bg-blue-800 border-blue-800 text-white'
                              : 'border-slate-300 bg-white'
                          }`}
                        >
                          {checked && <Check className="w-3 h-3" />}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-xs font-semibold text-slate-900">
                            {cat.name}
                          </span>
                          <span className="block text-[11px] text-slate-500 mt-0.5">
                            <span className="font-mono">{cat.code}</span> · Hệ số {cat.weight}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {classConfigError && (
                <p className="text-xs text-rose-700 font-medium">{classConfigError}</p>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setConfiguringClassId(null)}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-blue-800 hover:bg-blue-900 text-white text-sm font-semibold"
                >
                  Lưu cấu hình lớp {configuringClass.name}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
