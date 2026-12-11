import type {
  Classroom,
  Student,
  TeacherPermissions,
  TeacherProfile,
} from '../types/school';

export const DEFAULT_TEACHER_PERMISSIONS: TeacherPermissions = {
  canTakeAttendance: true,
  canGradeSkills: true,
  canExportExcel: true,
  canSendAnnouncements: true,
};

export const UNASSIGNED_TEACHER_UID = 'unassigned_teacher';
export const UNASSIGNED_TEACHER_LABEL = 'Chưa chỉ định GV';

export interface PermissionMeta {
  key: keyof TeacherPermissions;
  label: string;
  description: string;
}

export const TEACHER_PERMISSION_META: PermissionMeta[] = [
  {
    key: 'canTakeAttendance',
    label: 'Điểm danh & Nhật ký bài học',
    description: 'Chấm chuyên cần theo buổi học, ghi nội dung bài học Tiếng Anh và nhận xét chung cho lớp.',
  },
  {
    key: 'canGradeSkills',
    label: 'Chấm điểm 5 kỹ năng Tiếng Anh',
    description: 'Nhập và cập nhật điểm Nghe, Nói, Phát âm, Đọc hiểu, Viết cùng nhận xét từng học sinh.',
  },
  {
    key: 'canExportExcel',
    label: 'Xuất báo cáo Excel (.xlsx)',
    description: 'Xuất bảng tổng hợp tiết học và nhật ký giảng dạy của các lớp được phân công.',
  },
  {
    key: 'canSendAnnouncements',
    label: 'Gửi thông báo tới phụ huynh',
    description: 'Đăng thông báo lớp học, lịch kiểm tra hoặc nhắc nhở tới phụ huynh các lớp phụ trách.',
  },
];

export function formatTeacherDisplayName(teacher: Pick<TeacherProfile, 'displayName' | 'nationality'>): string {
  const nat = teacher.nationality.trim();
  return nat ? `${teacher.displayName.trim()} (${nat})` : teacher.displayName.trim();
}

export function countEnabledPermissions(permissions: TeacherPermissions): number {
  let count = 0;
  if (permissions.canTakeAttendance) count += 1;
  if (permissions.canGradeSkills) count += 1;
  if (permissions.canExportExcel) count += 1;
  if (permissions.canSendAnnouncements) count += 1;
  return count;
}

/**
 * Enforces School -> Class referential integrity:
 * - Only classes belonging to selected schools remain checked.
 * - Duplicates are removed and capped to Firestore blueprint bounds (<= 20).
 */
export function normalizeTeacherAssignments(
  selectedSchoolIds: string[],
  selectedClassIds: string[],
  classes: Classroom[],
): { assignedSchoolIds: string[]; assignedClassIds: string[] } {
  const schoolSet = new Set(selectedSchoolIds.filter(Boolean));
  const validClassIds: string[] = [];
  const seenClasses = new Set<string>();

  for (const classId of selectedClassIds) {
    if (seenClasses.has(classId)) continue;
    const cls = classes.find((c) => c.id === classId);
    if (cls && schoolSet.has(cls.schoolId)) {
      seenClasses.add(classId);
      validClassIds.push(classId);
    }
  }

  return {
    assignedSchoolIds: Array.from(schoolSet).slice(0, 20),
    assignedClassIds: validClassIds.slice(0, 20),
  };
}

/**
 * Computes strictly authorized classes for a foreign teacher.
 * Inactive teachers have zero active classroom access.
 */
export function getTeacherScopedClasses(
  teacher: Pick<TeacherProfile, 'uid' | 'status' | 'assignedSchoolIds' | 'assignedClassIds'> | null | undefined,
  classes: Classroom[],
): Classroom[] {
  if (!teacher || teacher.status !== 'active') return [];
  const allowedSchools = new Set(teacher.assignedSchoolIds);
  const allowedClasses = new Set(teacher.assignedClassIds);

  return classes.filter((cls) => {
    const directlyAssigned =
      allowedClasses.has(cls.id) || cls.homeroomTeacherUid === teacher.uid;
    if (!directlyAssigned) return false;
    // If school scope is defined, class must belong to an assigned school or be explicitly listed
    return allowedSchools.size === 0 || allowedSchools.has(cls.schoolId) || allowedClasses.has(cls.id);
  });
}

export interface UpdateTeacherAssignmentInput {
  teacherUid: string;
  assignedSchoolIds: string[];
  assignedClassIds: string[];
  permissions: TeacherPermissions;
  status: 'active' | 'inactive';
  nowIso: string;
}

/**
 * Immutably updates a teacher's schools, classes, and permissions while keeping
 * every class's homeroomTeacherUid/Name and every student's homeroomTeacherUid synchronized.
 */
export function applyTeacherAccessUpdate(
  teachers: TeacherProfile[],
  classes: Classroom[],
  students: Student[],
  input: UpdateTeacherAssignmentInput,
): {
  teachers: TeacherProfile[];
  classes: Classroom[];
  students: Student[];
  changedClassIds: string[];
  changedStudentIds: string[];
} {
  const targetTeacher = teachers.find((t) => t.uid === input.teacherUid);
  if (!targetTeacher) {
    return {
      teachers,
      classes,
      students,
      changedClassIds: [],
      changedStudentIds: [],
    };
  }

  const normalized = normalizeTeacherAssignments(
    input.assignedSchoolIds,
    input.assignedClassIds,
    classes,
  );
  const targetLabel = formatTeacherDisplayName(targetTeacher);
  const nextAssignedClassSet = new Set(normalized.assignedClassIds);

  // 1. Update target teacher & remove reassigned classes from other teachers' lists
  const nextTeachers: TeacherProfile[] = teachers.map((t) => {
    if (t.uid === targetTeacher.uid) {
      return {
        ...t,
        status: input.status,
        assignedSchoolIds: normalized.assignedSchoolIds,
        assignedClassIds: normalized.assignedClassIds,
        permissions: { ...input.permissions },
        updatedAt: input.nowIso,
      };
    }

    const filteredClassIds = t.assignedClassIds.filter(
      (cid) => !nextAssignedClassSet.has(cid),
    );
    if (filteredClassIds.length === t.assignedClassIds.length) {
      return t;
    }
    return {
      ...t,
      assignedClassIds: filteredClassIds,
      updatedAt: input.nowIso,
    };
  });

  // 2. Sync classroom homeroomTeacherUid / homeroomTeacherName
  const changedClassIds: string[] = [];
  const classTeacherMap = new Map<string, string>();

  const nextClasses: Classroom[] = classes.map((cls) => {
    if (nextAssignedClassSet.has(cls.id)) {
      const changed =
        cls.homeroomTeacherUid !== targetTeacher.uid ||
        cls.homeroomTeacherName !== targetLabel;
      if (changed) {
        changedClassIds.push(cls.id);
      }
      classTeacherMap.set(cls.id, targetTeacher.uid);
      return changed
        ? {
            ...cls,
            homeroomTeacherUid: targetTeacher.uid,
            homeroomTeacherName: targetLabel,
            updatedAt: input.nowIso,
          }
        : cls;
    }

    // If this class used to belong to targetTeacher and was unassigned
    if (cls.homeroomTeacherUid === targetTeacher.uid) {
      changedClassIds.push(cls.id);
      classTeacherMap.set(cls.id, UNASSIGNED_TEACHER_UID);
      return {
        ...cls,
        homeroomTeacherUid: UNASSIGNED_TEACHER_UID,
        homeroomTeacherName: UNASSIGNED_TEACHER_LABEL,
        updatedAt: input.nowIso,
      };
    }

    return cls;
  });

  // 3. Cascade homeroomTeacherUid to students in changed classes
  const changedStudentIds: string[] = [];
  const nextStudents: Student[] = students.map((stu) => {
    const updatedTeacherUid = classTeacherMap.get(stu.classId);
    if (updatedTeacherUid && stu.homeroomTeacherUid !== updatedTeacherUid) {
      changedStudentIds.push(stu.id);
      return {
        ...stu,
        homeroomTeacherUid: updatedTeacherUid,
        updatedAt: input.nowIso,
      };
    }
    return stu;
  });

  return {
    teachers: nextTeachers,
    classes: nextClasses,
    students: nextStudents,
    changedClassIds,
    changedStudentIds,
  };
}

/**
 * Reassigns a single classroom directly to a chosen foreign teacher (or unassigns it),
 * automatically adding the classroom's school to the chosen teacher's assignedSchoolIds.
 */
export function assignSingleClassToTeacher(
  teachers: TeacherProfile[],
  classes: Classroom[],
  students: Student[],
  classId: string,
  teacherUid: string,
  nowIso: string,
): {
  teachers: TeacherProfile[];
  classes: Classroom[];
  students: Student[];
  changedStudentIds: string[];
} {
  const targetClass = classes.find((c) => c.id === classId);
  if (!targetClass) {
    return { teachers, classes, students, changedStudentIds: [] };
  }

  const chosenTeacher =
    teacherUid === UNASSIGNED_TEACHER_UID
      ? null
      : teachers.find((t) => t.uid === teacherUid) ?? null;

  const nextTeacherUid = chosenTeacher ? chosenTeacher.uid : UNASSIGNED_TEACHER_UID;
  const nextTeacherName = chosenTeacher
    ? formatTeacherDisplayName(chosenTeacher)
    : UNASSIGNED_TEACHER_LABEL;

  const nextTeachers: TeacherProfile[] = teachers.map((t) => {
    if (chosenTeacher && t.uid === chosenTeacher.uid) {
      const nextSchools = t.assignedSchoolIds.includes(targetClass.schoolId)
        ? t.assignedSchoolIds
        : [...t.assignedSchoolIds, targetClass.schoolId].slice(0, 20);
      const nextClasses = t.assignedClassIds.includes(classId)
        ? t.assignedClassIds
        : [...t.assignedClassIds, classId].slice(0, 20);
      return {
        ...t,
        assignedSchoolIds: nextSchools,
        assignedClassIds: nextClasses,
        updatedAt: nowIso,
      };
    }

    if (t.assignedClassIds.includes(classId)) {
      return {
        ...t,
        assignedClassIds: t.assignedClassIds.filter((cid) => cid !== classId),
        updatedAt: nowIso,
      };
    }
    return t;
  });

  const nextClasses = classes.map((cls) =>
    cls.id === classId
      ? {
          ...cls,
          homeroomTeacherUid: nextTeacherUid,
          homeroomTeacherName: nextTeacherName,
          updatedAt: nowIso,
        }
      : cls,
  );

  const changedStudentIds: string[] = [];
  const nextStudents = students.map((stu) => {
    if (stu.classId === classId && stu.homeroomTeacherUid !== nextTeacherUid) {
      changedStudentIds.push(stu.id);
      return {
        ...stu,
        homeroomTeacherUid: nextTeacherUid,
        updatedAt: nowIso,
      };
    }
    return stu;
  });

  return {
    teachers: nextTeachers,
    classes: nextClasses,
    students: nextStudents,
    changedStudentIds,
  };
}

export function validateTeacherInput(input: {
  displayName: string;
  email: string;
  nationality: string;
}): { valid: boolean; errors: Record<string, string> } {
  const errors: Record<string, string> = {};

  if (input.displayName.trim().length < 2) {
    errors.displayName = 'Vui lòng nhập họ tên giáo viên nước ngoài (tối thiểu 2 ký tự).';
  }
  const email = input.email.trim();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = 'Vui lòng nhập địa chỉ email hợp lệ.';
  }
  if (input.nationality.trim().length < 2 || input.nationality.trim().length > 40) {
    errors.nationality = 'Vui lòng nhập quốc tịch (ví dụ: UK, US, AU, CA).';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}
