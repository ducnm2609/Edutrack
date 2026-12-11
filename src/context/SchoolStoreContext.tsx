import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../firebase';
import {
  buildInitialAttendance,
  buildInitialGrades,
  DEMO_USERS,
  INITIAL_ANNOUNCEMENTS,
  INITIAL_CLASSES,
  INITIAL_GRADE_CATEGORIES,
  INITIAL_LESSON_LOGS,
  INITIAL_SCHEDULES,
  INITIAL_SCHOOLS,
  INITIAL_STUDENTS,
  INITIAL_TEACHERS,
  INITIAL_TEACHING_PLANS,
  TODAY_DATE,
} from '../data/seedData';
import type {
  Announcement,
  AnnouncementCategory,
  AppUser,
  AttendanceRecord,
  AttendanceSession,
  AttendanceStatus,
  AuthStatusInfo,
  BootstrapAdminPayload,
  Classroom,
  ClassScheduleSlot,
  ConductLevel,
  CreateUserAccountPayload,
  GradeCategory,
  GradeRecord,
  LessonSessionLog,
  School,
  SchoolLevel,
  Semester,
  Student,
  TeacherPermissions,
  TeacherProfile,
  TeachingPlanItem,
  UserAccount,
  UserRole,
  VnDayOfWeek,
} from '../types/school';
import { calculateSubjectAverage } from '../utils/academics';
import {
  normalizeCategoryCode,
  normalizeClassGradeCategoryIds,
  validateGradeCategoryInput,
} from '../utils/gradeCategories';
import {
  applyTeacherAccessUpdate,
  assignSingleClassToTeacher,
  DEFAULT_TEACHER_PERMISSIONS,
  formatTeacherDisplayName,
  normalizeTeacherAssignments,
  UNASSIGNED_TEACHER_LABEL,
  UNASSIGNED_TEACHER_UID,
} from '../utils/permissions';
import {
  generateUniqueStudentCodes,
  type ClassImportRowResult,
  type StudentImportRowResult,
} from '../utils/excelImport';
import {
  makeTeachingPlanId,
  validateTeachingPlanInput,
} from '../utils/teachingPlans';

const DEMO_STORAGE_KEY = 'edutrack_vn_english_v2';
const BOOTSTRAPPED_ADMIN_EMAIL = 'ducnm.2609@gmail.com';

interface PersistedDemoState {
  schools: School[];
  classes: Classroom[];
  students: Student[];
  teachers: TeacherProfile[];
  gradeCategories: GradeCategory[];
  attendance: AttendanceRecord[];
  grades: GradeRecord[];
  announcements: Announcement[];
  schedules: ClassScheduleSlot[];
  lessonLogs: LessonSessionLog[];
  teachingPlans: TeachingPlanItem[];
}

function hydrateClassGradeCategories(loadedClasses: Classroom[]): Classroom[] {
  const seedById = new Map(INITIAL_CLASSES.map((c) => [c.id, c]));
  return loadedClasses.map((cls) => {
    const seed = seedById.get(cls.id);
    if (!seed) return cls;
    return {
      ...cls,
      code: cls.code ?? seed.code,
      startDate: cls.startDate ?? seed.startDate,
      endDate: cls.endDate ?? seed.endDate,
      gradeCategoryIds: Array.isArray(cls.gradeCategoryIds)
        ? cls.gradeCategoryIds
        : seed.gradeCategoryIds
          ? [...seed.gradeCategoryIds]
          : undefined,
    };
  });
}

function loadInitialDemoState(): PersistedDemoState {
  try {
    const raw = window.localStorage.getItem(DEMO_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedDemoState>;
      if (
        Array.isArray(parsed.schools) &&
        Array.isArray(parsed.classes) &&
        Array.isArray(parsed.students) &&
        Array.isArray(parsed.attendance) &&
        Array.isArray(parsed.grades) &&
        Array.isArray(parsed.announcements)
      ) {
        return {
          schools: parsed.schools,
          classes: hydrateClassGradeCategories(parsed.classes),
          students: parsed.students,
          teachers:
            Array.isArray(parsed.teachers) && parsed.teachers.length > 0
              ? parsed.teachers
              : INITIAL_TEACHERS,
          gradeCategories:
            Array.isArray(parsed.gradeCategories) && parsed.gradeCategories.length > 0
              ? parsed.gradeCategories
              : INITIAL_GRADE_CATEGORIES,
          attendance: parsed.attendance,
          grades: parsed.grades,
          announcements: parsed.announcements,
          schedules:
            Array.isArray(parsed.schedules) && parsed.schedules.length > 0
              ? parsed.schedules
              : INITIAL_SCHEDULES,
          lessonLogs:
            Array.isArray(parsed.lessonLogs) && parsed.lessonLogs.length > 0
              ? parsed.lessonLogs
              : INITIAL_LESSON_LOGS,
          teachingPlans:
            Array.isArray(parsed.teachingPlans) && parsed.teachingPlans.length > 0
              ? parsed.teachingPlans
              : INITIAL_TEACHING_PLANS,
        };
      }
    }
  } catch {
    // Fallback to clean deterministic seed data
  }
  return {
    schools: INITIAL_SCHOOLS,
    classes: INITIAL_CLASSES,
    students: INITIAL_STUDENTS,
    teachers: INITIAL_TEACHERS,
    gradeCategories: INITIAL_GRADE_CATEGORIES,
    attendance: buildInitialAttendance(),
    grades: buildInitialGrades(),
    announcements: INITIAL_ANNOUNCEMENTS,
    schedules: INITIAL_SCHEDULES,
    lessonLogs: INITIAL_LESSON_LOGS,
    teachingPlans: INITIAL_TEACHING_PLANS,
  };
}

export interface AddSchoolPayload {
  name: string;
  code: string;
  level: SchoolLevel;
  address: string;
  principalName: string;
  academicYear: string;
}

export interface AddClassroomPayload {
  schoolId: string;
  name: string;
  gradeLevel: string;
  homeroomTeacherUid?: string;
  homeroomTeacherName: string;
  academicYear: string;
  gradeCategoryIds?: string[];
}

export interface AddGradeCategoryPayload {
  name: string;
  code: string;
  weight: number;
  description: string;
}

export interface UpdateGradeCategoryPayload {
  name: string;
  code: string;
  weight: number;
  description: string;
  status: 'active' | 'archived';
}

export interface AddTeacherPayload {
  displayName: string;
  email: string;
  phone: string;
  nationality: string;
  assignedSchoolIds: string[];
  assignedClassIds: string[];
  permissions: TeacherPermissions;
}

export interface UpdateTeacherAccessPayload {
  teacherUid: string;
  assignedSchoolIds: string[];
  assignedClassIds: string[];
  permissions: TeacherPermissions;
  status: 'active' | 'inactive';
}

export interface AddStudentPayload {
  studentCode: string;
  fullName: string;
  schoolId: string;
  classId: string;
  dateOfBirth: string;
  gender: 'Nam' | 'Nữ';
  parentName: string;
  conduct: ConductLevel;
}

export interface BatchAttendanceItem {
  studentId: string;
  status: AttendanceStatus;
  note: string;
}

export interface UpsertGradePayload {
  studentId: string;
  subject: string;
  semester: Semester;
  oralScore: number;
  quiz15Score: number;
  test45Score: number;
  examScore: number;
  teacherComment: string;
}

export interface AddAnnouncementPayload {
  schoolId: string;
  classId?: string;
  title: string;
  content: string;
  category: AnnouncementCategory;
  targetRole: 'all' | 'teacher' | 'parent';
}

export interface AddScheduleSlotPayload {
  schoolId: string;
  classId: string;
  dayOfWeek: VnDayOfWeek;
  session: AttendanceSession;
  startTime: string;
  endTime: string;
  periodsCount: number;
  subject: string;
}

export interface SaveLessonLogPayload {
  classId: string;
  date: string;
  session: AttendanceSession;
  periodsCount: number;
  startTime: string;
  endTime: string;
  lessonContent: string;
  generalComment: string;
}

export interface UpsertTeachingPlanPayload {
  schoolId: string;
  classId: string;
  date: string;
  session: AttendanceSession;
  weekLabel: string;
  textbook: string;
  lessonTitle: string;
  pageRange: string;
  objectives: string;
}

interface SchoolStoreContextValue {
  authReady: boolean;
  authStatus: AuthStatusInfo;
  hasServerAuthSession: boolean;
  currentUser: AppUser | null;
  cloudSynced: boolean;
  authError: string | null;
  isLoadingData: boolean;
  isLoadingAccounts: boolean;
  noticeMessage: string | null;
  clearNotice: () => void;
  schools: School[];
  classes: Classroom[];
  students: Student[];
  teachers: TeacherProfile[];
  userAccounts: UserAccount[];
  gradeCategories: GradeCategory[];
  attendance: AttendanceRecord[];
  grades: GradeRecord[];
  announcements: Announcement[];
  schedules: ClassScheduleSlot[];
  lessonLogs: LessonSessionLog[];
  teachingPlans: TeachingPlanItem[];
  bootstrapAdmin: (
    payload: BootstrapAdminPayload,
  ) => Promise<{ ok: boolean; error?: string; fieldErrors?: Record<string, string> }>;
  loginWithPassword: (
    username: string,
    password: string,
    expectedRole?: UserRole,
  ) => Promise<{ ok: boolean; error?: string }>;
  loginWithGoogle: (intendedRole?: UserRole) => Promise<void>;
  loginDemo: (
    role: UserRole,
    options?: { teacherKey?: 'teacher' | 'teacher2'; teacherUid?: string; studentCode?: string },
  ) => { ok: boolean; error?: string };
  logout: () => Promise<void>;
  refreshUserAccounts: () => Promise<void>;
  createUserAccount: (
    payload: CreateUserAccountPayload,
  ) => Promise<{ ok: boolean; account?: UserAccount; error?: string; fieldErrors?: Record<string, string> }>;
  toggleUserAccountStatus: (accountId: string) => Promise<{ ok: boolean; error?: string }>;
  resetUserAccountPassword: (
    accountId: string,
    newPassword: string,
  ) => Promise<{ ok: boolean; error?: string }>;
  deleteUserAccount: (accountId: string) => Promise<{ ok: boolean; error?: string }>;
  seedCloudSampleData: () => Promise<void>;
  resetDemoData: () => void;
  addSchool: (payload: AddSchoolPayload) => Promise<void>;
  toggleSchoolStatus: (schoolId: string) => Promise<void>;
  addClassroom: (payload: AddClassroomPayload) => Promise<void>;
  addStudent: (payload: AddStudentPayload) => Promise<void>;
  importClassesFromExcel: (
    rows: ClassImportRowResult[],
  ) => Promise<{ importedClasses: number; importedSlots: number }>;
  importStudentsFromExcel: (
    rows: StudentImportRowResult[],
  ) => Promise<{ importedStudents: number }>;
  addTeacher: (payload: AddTeacherPayload) => Promise<void>;
  updateTeacherAccess: (payload: UpdateTeacherAccessPayload) => Promise<void>;
  assignClassTeacher: (classId: string, teacherUid: string) => Promise<void>;
  addGradeCategory: (payload: AddGradeCategoryPayload) => Promise<{ ok: boolean; error?: string }>;
  updateGradeCategory: (
    id: string,
    payload: UpdateGradeCategoryPayload,
  ) => Promise<{ ok: boolean; error?: string }>;
  deleteGradeCategory: (id: string) => Promise<void>;
  updateClassGradeCategories: (classId: string, categoryIds: string[]) => Promise<void>;
  saveBatchAttendance: (
    classId: string,
    date: string,
    session: AttendanceSession,
    items: BatchAttendanceItem[],
    lessonLog?: Omit<SaveLessonLogPayload, 'classId' | 'date' | 'session'>,
  ) => Promise<void>;
  saveLessonSessionLog: (
    payload: SaveLessonLogPayload,
    options?: { silent?: boolean },
  ) => Promise<void>;
  addScheduleSlot: (payload: AddScheduleSlotPayload) => Promise<void>;
  deleteScheduleSlot: (scheduleId: string) => Promise<void>;
  upsertTeachingPlan: (
    payload: UpsertTeachingPlanPayload,
  ) => Promise<{ ok: boolean; error?: string }>;
  deleteTeachingPlan: (planId: string) => Promise<void>;
  submitAbsenceRequest: (
    studentId: string,
    date: string,
    session: AttendanceSession,
    reason: string,
  ) => Promise<void>;
  upsertGrade: (payload: UpsertGradePayload) => Promise<void>;
  addAnnouncement: (payload: AddAnnouncementPayload) => Promise<void>;
}

const SchoolStoreContext = createContext<SchoolStoreContextValue | null>(null);

function sanitizeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function toIsoString(val: unknown): string {
  if (typeof val === 'string') return val;
  if (val && typeof val === 'object' && 'toDate' in val && typeof (val as { toDate: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  return new Date().toISOString();
}

export function SchoolStoreProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [authStatus, setAuthStatus] = useState<AuthStatusInfo>({
    hasEnvAdmin: false,
    needsAdminSetup: false,
  });
  // Session token is held strictly in JS memory (never localStorage/sessionStorage)
  const authTokenRef = useRef<string | null>(null);
  const [hasServerAuthSession, setHasServerAuthSession] = useState(false);
  const [userAccounts, setUserAccounts] = useState<UserAccount[]>([]);
  const [isLoadingAccounts, setIsLoadingAccounts] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [currentUser, setCurrentUser] = useState<AppUser | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [noticeMessage, setNoticeMessage] = useState<string | null>(null);

  const initialDemo = useMemo(() => loadInitialDemoState(), []);
  const [schools, setSchools] = useState<School[]>(initialDemo.schools);
  const [classes, setClasses] = useState<Classroom[]>(initialDemo.classes);
  const [students, setStudents] = useState<Student[]>(initialDemo.students);
  const [teachers, setTeachers] = useState<TeacherProfile[]>(initialDemo.teachers);
  const [gradeCategories, setGradeCategories] = useState<GradeCategory[]>(
    initialDemo.gradeCategories,
  );
  const [attendance, setAttendance] = useState<AttendanceRecord[]>(initialDemo.attendance);
  const [grades, setGrades] = useState<GradeRecord[]>(initialDemo.grades);
  const [announcements, setAnnouncements] = useState<Announcement[]>(initialDemo.announcements);
  const [schedules, setSchedules] = useState<ClassScheduleSlot[]>(initialDemo.schedules);
  const [lessonLogs, setLessonLogs] = useState<LessonSessionLog[]>(initialDemo.lessonLogs);
  const [teachingPlans, setTeachingPlans] = useState<TeachingPlanItem[]>(
    initialDemo.teachingPlans,
  );

  const cloudSynced = Boolean(firebaseUser && currentUser && !currentUser.isDemo);

  // Persist demo state changes locally
  useEffect(() => {
    if (cloudSynced) return;
    try {
      const payload: PersistedDemoState = {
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
      };
      window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [
    cloudSynced,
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
  ]);

  const showNotice = useCallback((msg: string) => {
    setNoticeMessage(msg);
  }, []);

  const clearNotice = useCallback(() => {
    setNoticeMessage(null);
  }, []);

  // Load Firestore data for an authenticated Firebase user (strictly role-scoped & bounded with limit)
  const loadCloudData = useCallback(async (userProfile: AppUser) => {
    setIsLoadingData(true);
    try {
      const schoolQuery =
        userProfile.role === 'admin'
          ? query(collection(db, 'schools'), limit(50))
          : query(collection(db, 'schools'), where('status', '==', 'active'), limit(50));

      const schoolSnap = await getDocs(schoolQuery).catch((err) =>
        handleFirestoreError(err, OperationType.LIST, 'schools'),
      );

      if (schoolSnap.empty) {
        // Keep deterministic sample view visible in memory until admin seeds cloud data
        setIsLoadingData(false);
        return;
      }

      const loadedSchools: School[] = schoolSnap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          name: String(data.name ?? ''),
          code: String(data.code ?? ''),
          level: (data.level as SchoolLevel) ?? 'THPT',
          address: String(data.address ?? ''),
          principalName: String(data.principalName ?? ''),
          academicYear: String(data.academicYear ?? '2026-2027'),
          status: (data.status as 'active' | 'archived') ?? 'active',
          createdBy: String(data.createdBy ?? ''),
          createdAt: toIsoString(data.createdAt),
          updatedAt: toIsoString(data.updatedAt),
        };
      });
      setSchools(loadedSchools);

      // Grade Categories (Admin reads all; Teacher/Parent strictly scoped to active)
      const catQuery =
        userProfile.role === 'admin'
          ? query(collection(db, 'gradeCategories'), limit(100))
          : query(
              collection(db, 'gradeCategories'),
              where('status', '==', 'active'),
              limit(100),
            );
      const catSnap = await getDocs(catQuery).catch((err) =>
        handleFirestoreError(err, OperationType.LIST, 'gradeCategories'),
      );
      if (!catSnap.empty) {
        setGradeCategories(
          catSnap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              name: String(data.name ?? ''),
              code: String(data.code ?? ''),
              weight: Number(data.weight ?? 1),
              description: String(data.description ?? ''),
              status: (data.status as 'active' | 'archived') ?? 'active',
              createdBy: String(data.createdBy ?? ''),
              createdAt: toIsoString(data.createdAt),
              updatedAt: toIsoString(data.updatedAt),
            };
          }),
        );
      }

      // Classes
      if (userProfile.role === 'admin' || userProfile.role === 'teacher') {
        const classQuery =
          userProfile.role === 'admin'
            ? query(collection(db, 'classes'), limit(100))
            : query(
                collection(db, 'classes'),
                where('homeroomTeacherUid', '==', userProfile.uid),
                limit(50),
              );
        const classSnap = await getDocs(classQuery).catch((err) =>
          handleFirestoreError(err, OperationType.LIST, 'classes'),
        );
        if (!classSnap.empty) {
          setClasses(
            classSnap.docs.map((d) => {
              const data = d.data();
              return {
                id: d.id,
                code: typeof data.code === 'string' ? data.code : undefined,
                schoolId: String(data.schoolId ?? ''),
                name: String(data.name ?? ''),
                gradeLevel: String(data.gradeLevel ?? ''),
                homeroomTeacherUid: String(data.homeroomTeacherUid ?? ''),
                homeroomTeacherName: String(data.homeroomTeacherName ?? ''),
                academicYear: String(data.academicYear ?? '2026-2027'),
                startDate: typeof data.startDate === 'string' ? data.startDate : undefined,
                endDate: typeof data.endDate === 'string' ? data.endDate : undefined,
                studentCount: Number(data.studentCount ?? 0),
                gradeCategoryIds: Array.isArray(data.gradeCategoryIds)
                  ? data.gradeCategoryIds.map(String)
                  : undefined,
                createdBy: String(data.createdBy ?? ''),
                createdAt: toIsoString(data.createdAt),
                updatedAt: toIsoString(data.updatedAt),
              };
            }),
          );
        }
      }

      // Students
      const studentQuery =
        userProfile.role === 'admin'
          ? query(collection(db, 'students'), limit(100))
          : userProfile.role === 'teacher'
            ? query(
                collection(db, 'students'),
                where('homeroomTeacherUid', '==', userProfile.uid),
                limit(100),
              )
            : query(
                collection(db, 'students'),
                where('parentUid', '==', userProfile.uid),
                limit(20),
              );
      const stuSnap = await getDocs(studentQuery).catch((err) =>
        handleFirestoreError(err, OperationType.LIST, 'students'),
      );
      if (!stuSnap.empty) {
        setStudents(
          stuSnap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              studentCode: String(data.studentCode ?? ''),
              fullName: String(data.fullName ?? ''),
              schoolId: String(data.schoolId ?? ''),
              classId: String(data.classId ?? ''),
              className: String(data.className ?? ''),
              dateOfBirth: String(data.dateOfBirth ?? '2011-01-01'),
              gender: (data.gender as 'Nam' | 'Nữ') ?? 'Nam',
              parentUid: String(data.parentUid ?? ''),
              parentName: String(data.parentName ?? ''),
              parentPhone: typeof data.parentPhone === 'string' ? data.parentPhone : undefined,
              parentEmail: typeof data.parentEmail === 'string' ? data.parentEmail : undefined,
              homeroomTeacherUid: String(data.homeroomTeacherUid ?? ''),
              conduct: (data.conduct as ConductLevel) ?? 'Tốt',
              status: (data.status as 'active' | 'transferred') ?? 'active',
              createdBy: String(data.createdBy ?? ''),
              createdAt: toIsoString(data.createdAt),
              updatedAt: toIsoString(data.updatedAt),
            };
          }),
        );
      }

      // Attendance
      const attQuery =
        userProfile.role === 'admin'
          ? query(collection(db, 'attendance'), limit(150))
          : userProfile.role === 'teacher'
            ? query(
                collection(db, 'attendance'),
                where('homeroomTeacherUid', '==', userProfile.uid),
                limit(150),
              )
            : query(
                collection(db, 'attendance'),
                where('parentUid', '==', userProfile.uid),
                limit(100),
              );
      const attSnap = await getDocs(attQuery).catch((err) =>
        handleFirestoreError(err, OperationType.LIST, 'attendance'),
      );
      if (!attSnap.empty) {
        setAttendance(
          attSnap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              schoolId: String(data.schoolId ?? ''),
              classId: String(data.classId ?? ''),
              studentId: String(data.studentId ?? ''),
              studentCode: String(data.studentCode ?? ''),
              studentName: String(data.studentName ?? ''),
              date: String(data.date ?? TODAY_DATE),
              session: (data.session as AttendanceSession) ?? 'morning',
              status: (data.status as AttendanceStatus) ?? 'present',
              note: String(data.note ?? ''),
              recordedBy: String(data.recordedBy ?? ''),
              homeroomTeacherUid: String(data.homeroomTeacherUid ?? ''),
              parentUid: String(data.parentUid ?? ''),
              createdAt: toIsoString(data.createdAt),
              updatedAt: toIsoString(data.updatedAt),
            };
          }),
        );
      }

      // Grades
      const gradeQuery =
        userProfile.role === 'admin'
          ? query(collection(db, 'grades'), limit(150))
          : userProfile.role === 'teacher'
            ? query(
                collection(db, 'grades'),
                where('teacherUid', '==', userProfile.uid),
                limit(150),
              )
            : query(
                collection(db, 'grades'),
                where('parentUid', '==', userProfile.uid),
                limit(100),
              );
      const gradeSnap = await getDocs(gradeQuery).catch((err) =>
        handleFirestoreError(err, OperationType.LIST, 'grades'),
      );
      if (!gradeSnap.empty) {
        setGrades(
          gradeSnap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              schoolId: String(data.schoolId ?? ''),
              classId: String(data.classId ?? ''),
              studentId: String(data.studentId ?? ''),
              studentCode: String(data.studentCode ?? ''),
              studentName: String(data.studentName ?? ''),
              subject: String(data.subject ?? ''),
              semester: (data.semester as Semester) ?? 'HK1',
              academicYear: String(data.academicYear ?? '2026-2027'),
              oralScore: Number(data.oralScore ?? 0),
              quiz15Score: Number(data.quiz15Score ?? 0),
              test45Score: Number(data.test45Score ?? 0),
              examScore: Number(data.examScore ?? 0),
              averageScore: Number(data.averageScore ?? 0),
              teacherComment: String(data.teacherComment ?? ''),
              teacherUid: String(data.teacherUid ?? ''),
              parentUid: String(data.parentUid ?? ''),
              createdAt: toIsoString(data.createdAt),
              updatedAt: toIsoString(data.updatedAt),
            };
          }),
        );
      }

      // Schedules (accessible to signed-in users, bounded with limit)
      const scheduleQuery =
        userProfile.role === 'admin'
          ? query(collection(db, 'schedules'), limit(150))
          : query(collection(db, 'schedules'), where('periodsCount', '>=', 1), limit(150));
      const scheduleSnap = await getDocs(scheduleQuery).catch((err) =>
        handleFirestoreError(err, OperationType.LIST, 'schedules'),
      );
      if (!scheduleSnap.empty) {
        setSchedules(
          scheduleSnap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              schoolId: String(data.schoolId ?? ''),
              classId: String(data.classId ?? ''),
              dayOfWeek: (Number(data.dayOfWeek ?? 1) as VnDayOfWeek),
              session: (data.session as AttendanceSession) ?? 'morning',
              startTime: String(data.startTime ?? '08:00'),
              endTime: String(data.endTime ?? '09:00'),
              periodsCount: Number(data.periodsCount ?? 1),
              subject: String(data.subject ?? ''),
              createdBy: String(data.createdBy ?? ''),
              createdAt: toIsoString(data.createdAt),
              updatedAt: toIsoString(data.updatedAt),
            };
          }),
        );
      }

      // Lesson Session Logs (admin + teacher)
      if (userProfile.role === 'admin' || userProfile.role === 'teacher') {
        const logQuery =
          userProfile.role === 'admin'
            ? query(collection(db, 'lessonLogs'), limit(200))
            : query(
                collection(db, 'lessonLogs'),
                where('homeroomTeacherUid', '==', userProfile.uid),
                limit(200),
              );
        const logSnap = await getDocs(logQuery).catch((err) =>
          handleFirestoreError(err, OperationType.LIST, 'lessonLogs'),
        );
        if (!logSnap.empty) {
          setLessonLogs(
            logSnap.docs.map((d) => {
              const data = d.data();
              return {
                id: d.id,
                schoolId: String(data.schoolId ?? ''),
                classId: String(data.classId ?? ''),
                date: String(data.date ?? TODAY_DATE),
                session: (data.session as AttendanceSession) ?? 'morning',
                periodsCount: Number(data.periodsCount ?? 1),
                startTime: String(data.startTime ?? '08:00'),
                endTime: String(data.endTime ?? '09:00'),
                lessonContent: String(data.lessonContent ?? ''),
                generalComment: String(data.generalComment ?? ''),
                recordedBy: String(data.recordedBy ?? ''),
                homeroomTeacherUid: String(data.homeroomTeacherUid ?? ''),
                createdAt: toIsoString(data.createdAt),
                updatedAt: toIsoString(data.updatedAt),
              };
            }),
          );
        }
      }

      // Teaching Plans (pre-fixed per scheduled session, bounded with limit)
      const teachingPlanQuery =
        userProfile.role === 'admin'
          ? query(collection(db, 'teachingPlans'), limit(250))
          : query(
              collection(db, 'teachingPlans'),
              where('date', '>=', '2000-01-01'),
              limit(250),
            );
      const teachingPlanSnap = await getDocs(teachingPlanQuery).catch((err) =>
        handleFirestoreError(err, OperationType.LIST, 'teachingPlans'),
      );
      if (!teachingPlanSnap.empty) {
        setTeachingPlans(
          teachingPlanSnap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              schoolId: String(data.schoolId ?? ''),
              classId: String(data.classId ?? ''),
              date: String(data.date ?? TODAY_DATE),
              session: (data.session as AttendanceSession) ?? 'morning',
              weekLabel: String(data.weekLabel ?? ''),
              textbook: String(data.textbook ?? ''),
              lessonTitle: String(data.lessonTitle ?? ''),
              pageRange: String(data.pageRange ?? ''),
              objectives: String(data.objectives ?? ''),
              createdBy: String(data.createdBy ?? ''),
              createdAt: toIsoString(data.createdAt),
              updatedAt: toIsoString(data.updatedAt),
            };
          }),
        );
      }
    } finally {
      setIsLoadingData(false);
    }
  }, []);

  const fetchAuthStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/status', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as Partial<AuthStatusInfo> & { ok?: boolean };
      if (data.ok) {
        setAuthStatus({
          hasEnvAdmin: Boolean(data.hasEnvAdmin),
          needsAdminSetup: Boolean(data.needsAdminSetup),
          envAdminUsernameHint:
            typeof data.envAdminUsernameHint === 'string' ? data.envAdminUsernameHint : undefined,
        });
      }
    } catch {
      // Keep default status if API is temporarily unreachable
    }
  }, []);

  // Auth readiness gate (Firebase listener + server auth status check)
  useEffect(() => {
    let firebaseResolved = false;
    let statusResolved = false;

    const markReadyIfDone = () => {
      if (firebaseResolved && statusResolved) {
        setAuthReady(true);
      }
    };

    fetchAuthStatus().finally(() => {
      statusResolved = true;
      markReadyIfDone();
    });

    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);
      if (fbUser) {
        try {
          const userDocRef = doc(db, 'users', fbUser.uid);
          const userSnap = await getDoc(userDocRef);
          let resolvedRole: UserRole =
            fbUser.email === BOOTSTRAPPED_ADMIN_EMAIL ? 'admin' : 'parent';
          let displayName = fbUser.displayName || 'Người dùng EduTrack';

          if (userSnap.exists()) {
            const data = userSnap.data();
            resolvedRole = (data.role as UserRole) || resolvedRole;
            displayName = String(data.displayName || displayName);
          }

          const profile: AppUser = {
            uid: fbUser.uid,
            displayName,
            email: fbUser.email || '',
            role: resolvedRole,
            schoolId: 'sch_cva',
            isDemo: false,
          };
          setCurrentUser(profile);
          await loadCloudData(profile);
        } catch (err) {
          console.error('Failed to initialize Firebase user profile:', err);
        }
      }
      firebaseResolved = true;
      markReadyIfDone();
    });

    return () => unsubscribe();
  }, [fetchAuthStatus, loadCloudData]);

  const resolveAppUserFromServerAccount = useCallback(
    (account: UserAccount): AppUser => {
      if (account.role === 'admin') {
        return {
          uid: account.id,
          username: account.username,
          firstName: account.firstName,
          lastName: account.lastName,
          displayName: account.displayName,
          email: account.email || '',
          phone: account.phone || undefined,
          role: 'admin',
          title: 'Quản trị chương trình Tiếng Anh GVNN',
          isDemo: true,
        };
      }

      if (account.role === 'teacher') {
        const matchedTeacher =
          (account.linkedTeacherUid
            ? teachers.find((item) => item.uid === account.linkedTeacherUid)
            : undefined) ?? teachers.find((item) => item.uid === account.id);

        if (matchedTeacher) {
          return {
            uid: matchedTeacher.uid,
            username: account.username,
            firstName: account.firstName,
            lastName: account.lastName,
            displayName: account.displayName || matchedTeacher.displayName,
            email: account.email || matchedTeacher.email,
            phone: account.phone || matchedTeacher.phone || undefined,
            role: 'teacher',
            schoolId: matchedTeacher.assignedSchoolIds[0],
            title: `Giáo viên Tiếng Anh (${matchedTeacher.nationality})`,
            assignedSchoolIds: matchedTeacher.assignedSchoolIds,
            assignedClassIds: matchedTeacher.assignedClassIds,
            permissions: matchedTeacher.permissions,
            isDemo: true,
          };
        }

        return {
          uid: account.id,
          username: account.username,
          firstName: account.firstName,
          lastName: account.lastName,
          displayName: account.displayName,
          email: account.email || '',
          phone: account.phone || undefined,
          role: 'teacher',
          assignedSchoolIds: [],
          assignedClassIds: [],
          permissions: { ...DEFAULT_TEACHER_PERMISSIONS },
          isDemo: true,
        };
      }

      // Parent account: match linked student code if provided, else default parent linkage
      const rawCode = account.linkedStudentCode?.trim().toUpperCase();
      if (rawCode) {
        const matched = students.find((s) => s.studentCode.toUpperCase() === rawCode);
        if (matched) {
          const siblings = students
            .filter((s) => s.parentUid === matched.parentUid)
            .map((s) => s.id);
          return {
            uid: account.id,
            username: account.username,
            firstName: account.firstName,
            lastName: account.lastName,
            displayName: account.displayName,
            email: account.email || '',
            phone: account.phone || undefined,
            role: 'parent',
            schoolId: matched.schoolId,
            title: `Phụ huynh (${siblings.length} học sinh liên kết)`,
            linkedStudentIds: siblings,
            isDemo: true,
          };
        }
      }

      return {
        uid: account.id,
        username: account.username,
        firstName: account.firstName,
        lastName: account.lastName,
        displayName: account.displayName,
        email: account.email || '',
        phone: account.phone || undefined,
        role: 'parent',
        schoolId: schools[0]?.id,
        title: 'Phụ huynh học sinh',
        linkedStudentIds: DEMO_USERS.parent.linkedStudentIds,
        isDemo: true,
      };
    },
    [schools, students, teachers],
  );

  const refreshUserAccounts = useCallback(async () => {
    const token = authTokenRef.current;
    if (!token) {
      setUserAccounts([]);
      return;
    }
    setIsLoadingAccounts(true);
    try {
      const res = await fetch('/api/admin/accounts', {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      });
      if (!res.ok) {
        if (res.status === 401) {
          authTokenRef.current = null;
          setHasServerAuthSession(false);
        }
        return;
      }
      const data = (await res.json()) as { ok?: boolean; accounts?: UserAccount[] };
      if (data.ok && Array.isArray(data.accounts)) {
        setUserAccounts(data.accounts);
      }
    } catch {
      // Ignore transient network errors
    } finally {
      setIsLoadingAccounts(false);
    }
  }, []);

  useEffect(() => {
    if (currentUser?.role === 'admin' && hasServerAuthSession) {
      void refreshUserAccounts();
    } else if (!hasServerAuthSession) {
      setUserAccounts([]);
    }
  }, [currentUser?.role, hasServerAuthSession, refreshUserAccounts]);

  const bootstrapAdmin = useCallback(
    async (
      payload: BootstrapAdminPayload,
    ): Promise<{ ok: boolean; error?: string; fieldErrors?: Record<string, string> }> => {
      setAuthError(null);
      try {
        const res = await fetch('/api/auth/bootstrap-admin', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          token?: string;
          user?: UserAccount;
          message?: string;
          fieldErrors?: Record<string, string>;
        };
        if (!res.ok || !data.ok || !data.token || !data.user) {
          const msg = data.message || 'Không thể khởi tạo tài khoản quản trị viên.';
          setAuthError(msg);
          return { ok: false, error: msg, fieldErrors: data.fieldErrors };
        }
        authTokenRef.current = data.token;
        setHasServerAuthSession(true);
        setAuthStatus((prev) => ({ ...prev, needsAdminSetup: false }));
        setCurrentUser(resolveAppUserFromServerAccount(data.user));
        showNotice(`Đã tạo và đăng nhập tài khoản Quản trị viên @${data.user.username}.`);
        return { ok: true };
      } catch {
        const msg = 'Không thể kết nối máy chủ xác thực. Vui lòng thử lại.';
        setAuthError(msg);
        return { ok: false, error: msg };
      }
    },
    [resolveAppUserFromServerAccount, showNotice],
  );

  const loginWithPassword = useCallback(
    async (
      username: string,
      password: string,
      expectedRole?: UserRole,
    ): Promise<{ ok: boolean; error?: string }> => {
      setAuthError(null);
      setNoticeMessage(null);
      try {
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(
            expectedRole ? { username, password, expectedRole } : { username, password },
          ),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          token?: string;
          user?: UserAccount;
          message?: string;
        };
        if (!res.ok || !data.ok || !data.token || !data.user) {
          const msg = data.message || 'Tên tài khoản hoặc mật khẩu không đúng.';
          setAuthError(msg);
          return { ok: false, error: msg };
        }
        authTokenRef.current = data.token;
        setHasServerAuthSession(true);
        setCurrentUser(resolveAppUserFromServerAccount(data.user));
        return { ok: true };
      } catch {
        const msg = 'Không thể kết nối máy chủ xác thực. Vui lòng thử lại.';
        setAuthError(msg);
        return { ok: false, error: msg };
      }
    },
    [resolveAppUserFromServerAccount],
  );

  const createUserAccount = useCallback(
    async (
      payload: CreateUserAccountPayload,
    ): Promise<{
      ok: boolean;
      account?: UserAccount;
      error?: string;
      fieldErrors?: Record<string, string>;
    }> => {
      if (!currentUser || currentUser.role !== 'admin') {
        return { ok: false, error: 'Chỉ Quản trị viên mới được phép tạo tài khoản đăng nhập.' };
      }
      const token = authTokenRef.current;
      if (!token) {
        return {
          ok: false,
          error: 'Vui lòng đăng nhập bằng tài khoản Quản trị viên (tên tài khoản & mật khẩu) để tạo tài khoản.',
        };
      }

      try {
        const res = await fetch('/api/admin/accounts', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(payload),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          account?: UserAccount;
          message?: string;
          fieldErrors?: Record<string, string>;
        };
        if (!res.ok || !data.ok || !data.account) {
          return {
            ok: false,
            error: data.message || 'Không thể tạo tài khoản người dùng.',
            fieldErrors: data.fieldErrors,
          };
        }

        const created = data.account;
        setUserAccounts((prev) => [created, ...prev]);

        // If creating a standalone teacher login account, register a matching TeacherProfile for assignment
        if (created.role === 'teacher' && !created.linkedTeacherUid) {
          const nowIso = new Date().toISOString();
          setTeachers((prev) => {
            if (prev.some((t) => t.uid === created.id)) return prev;
            const profile: TeacherProfile = {
              uid: created.id,
              displayName: created.displayName,
              email: created.email,
              phone: created.phone,
              nationality: 'International',
              status: 'active',
              assignedSchoolIds: [],
              assignedClassIds: [],
              permissions: { ...DEFAULT_TEACHER_PERMISSIONS },
              createdAt: nowIso,
              updatedAt: nowIso,
            };
            return [profile, ...prev];
          });
        }

        showNotice(`Đã tạo tài khoản @${created.username} (${created.displayName}).`);
        return { ok: true, account: created };
      } catch {
        return { ok: false, error: 'Không thể kết nối máy chủ để tạo tài khoản.' };
      }
    },
    [currentUser, showNotice],
  );

  const toggleUserAccountStatus = useCallback(
    async (accountId: string): Promise<{ ok: boolean; error?: string }> => {
      if (!currentUser || currentUser.role !== 'admin') {
        return { ok: false, error: 'Chỉ Quản trị viên mới được phép thay đổi trạng thái tài khoản.' };
      }
      const token = authTokenRef.current;
      if (!token) {
        return { ok: false, error: 'Phiên Quản trị viên chưa sẵn sàng.' };
      }
      try {
        const res = await fetch(`/api/admin/accounts/${encodeURIComponent(accountId)}/status`, {
          method: 'PATCH',
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = (await res.json()) as {
          ok?: boolean;
          account?: UserAccount;
          message?: string;
        };
        if (!res.ok || !data.ok || !data.account) {
          return { ok: false, error: data.message || 'Không thể cập nhật trạng thái tài khoản.' };
        }
        const updated = data.account;
        setUserAccounts((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
        showNotice(
          updated.status === 'active'
            ? `Đã mở khóa tài khoản @${updated.username}.`
            : `Đã tạm khóa tài khoản @${updated.username}.`,
        );
        return { ok: true };
      } catch {
        return { ok: false, error: 'Không thể kết nối máy chủ.' };
      }
    },
    [currentUser, showNotice],
  );

  const resetUserAccountPassword = useCallback(
    async (accountId: string, newPassword: string): Promise<{ ok: boolean; error?: string }> => {
      if (!currentUser || currentUser.role !== 'admin') {
        return { ok: false, error: 'Chỉ Quản trị viên mới được phép đặt lại mật khẩu.' };
      }
      const token = authTokenRef.current;
      if (!token) {
        return { ok: false, error: 'Phiên Quản trị viên chưa sẵn sàng.' };
      }
      try {
        const res = await fetch(
          `/api/admin/accounts/${encodeURIComponent(accountId)}/reset-password`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ password: newPassword }),
          },
        );
        const data = (await res.json()) as {
          ok?: boolean;
          account?: UserAccount;
          message?: string;
        };
        if (!res.ok || !data.ok || !data.account) {
          return { ok: false, error: data.message || 'Không thể đặt lại mật khẩu.' };
        }
        showNotice(`Đã đặt lại mật khẩu mới cho tài khoản @${data.account.username}.`);
        return { ok: true };
      } catch {
        return { ok: false, error: 'Không thể kết nối máy chủ.' };
      }
    },
    [currentUser, showNotice],
  );

  const deleteUserAccount = useCallback(
    async (accountId: string): Promise<{ ok: boolean; error?: string }> => {
      if (!currentUser || currentUser.role !== 'admin') {
        return { ok: false, error: 'Chỉ Quản trị viên mới được phép xóa tài khoản.' };
      }
      const token = authTokenRef.current;
      if (!token) {
        return { ok: false, error: 'Phiên Quản trị viên chưa sẵn sàng.' };
      }
      try {
        const res = await fetch(`/api/admin/accounts/${encodeURIComponent(accountId)}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = (await res.json()) as { ok?: boolean; message?: string };
        if (!res.ok || !data.ok) {
          return { ok: false, error: data.message || 'Không thể xóa tài khoản.' };
        }
        setUserAccounts((prev) => prev.filter((a) => a.id !== accountId));
        showNotice('Đã xóa tài khoản đăng nhập khỏi hệ thống.');
        return { ok: true };
      } catch {
        return { ok: false, error: 'Không thể kết nối máy chủ.' };
      }
    },
    [currentUser, showNotice],
  );

  const loginWithGoogle = useCallback(
    async (intendedRole?: UserRole) => {
      setAuthError(null);
      try {
        const cred = await signInWithPopup(auth, googleProvider);
        const fbUser = cred.user;
        const isOwnerAdmin =
          fbUser.emailVerified && fbUser.email === BOOTSTRAPPED_ADMIN_EMAIL;

        // Enforce RBAC: resolve role from owner/admin marker or existing profile
        let assignedRole: UserRole = isOwnerAdmin ? 'admin' : 'parent';
        if (!isOwnerAdmin) {
          const adminMarker = await getDoc(doc(db, 'admins', fbUser.uid)).catch(() => null);
          if (adminMarker?.exists()) {
            assignedRole = 'admin';
          }
        }

        const profileRef = doc(db, 'users', fbUser.uid);
        const existingProfile = await getDoc(profileRef).catch(() => null);
        if (!existingProfile?.exists()) {
          await setDoc(profileRef, {
            uid: fbUser.uid,
            displayName: (fbUser.displayName || 'Người dùng EduTrack').slice(0, 120),
            role: assignedRole,
            schoolId: 'sch_cva',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          }).catch((err) => handleFirestoreError(err, OperationType.CREATE, `users/${fbUser.uid}`));

          await setDoc(doc(db, 'users', fbUser.uid, 'private', 'info'), {
            uid: fbUser.uid,
            email: (fbUser.email || 'user@edutrack.edu.vn').slice(0, 200),
            phone: '',
            linkedStudentIds: [],
            assignedClassIds: [],
            updatedAt: serverTimestamp(),
          }).catch((err) =>
            handleFirestoreError(err, OperationType.CREATE, `users/${fbUser.uid}/private/info`),
          );
        } else {
          const data = existingProfile.data();
          if (data.role === 'admin' || data.role === 'teacher' || data.role === 'parent') {
            assignedRole = isOwnerAdmin && intendedRole ? intendedRole : (data.role as UserRole);
          }
        }

        const appUser: AppUser = {
          uid: fbUser.uid,
          displayName: fbUser.displayName || 'Người dùng EduTrack',
          email: fbUser.email || '',
          role: assignedRole,
          schoolId: 'sch_cva',
          isDemo: false,
        };
        setCurrentUser(appUser);
        await loadCloudData(appUser);
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Không thể hoàn tất đăng nhập Google.';
        if (message.includes('popup-closed-by-user')) {
          setAuthError('Cửa sổ đăng nhập Google đã được đóng trước khi hoàn tất.');
        } else {
          setAuthError('Đăng nhập Google không thành công. Vui lòng thử lại hoặc dùng tên tài khoản và mật khẩu.');
        }
      }
    },
    [loadCloudData],
  );

  const loginDemo = useCallback(
    (
      role: UserRole,
      options?: { teacherKey?: 'teacher' | 'teacher2'; teacherUid?: string; studentCode?: string },
    ): { ok: boolean; error?: string } => {
      setAuthError(null);
      setNoticeMessage(null);
      if (role === 'admin') {
        setCurrentUser(DEMO_USERS.admin);
        return { ok: true };
      }
      if (role === 'teacher') {
        const chosenUid =
          options?.teacherUid ??
          (options?.teacherKey === 'teacher2' ? 'demo_teacher_02' : 'demo_teacher_01');
        const teacherProfile =
          teachers.find((t) => t.uid === chosenUid) ?? teachers[0];
        if (teacherProfile) {
          setCurrentUser({
            uid: teacherProfile.uid,
            displayName: teacherProfile.displayName,
            email: teacherProfile.email,
            phone: teacherProfile.phone,
            role: 'teacher',
            schoolId: teacherProfile.assignedSchoolIds[0],
            title: `Giáo viên Tiếng Anh (${teacherProfile.nationality})`,
            assignedSchoolIds: teacherProfile.assignedSchoolIds,
            assignedClassIds: teacherProfile.assignedClassIds,
            permissions: teacherProfile.permissions,
            isDemo: true,
          });
          return { ok: true };
        }
        setCurrentUser(DEMO_USERS.teacher);
        return { ok: true };
      }

      // Parent portal: if a student code is entered, verify it exists
      const rawCode = options?.studentCode?.trim().toUpperCase();
      if (rawCode) {
        const matched = students.find((s) => s.studentCode.toUpperCase() === rawCode);
        if (!matched) {
          return {
            ok: false,
            error: `Không tìm thấy mã học sinh "${rawCode}". Thử nhập HS2026-001 hoặc HS2026-007.`,
          };
        }
        const siblings = students
          .filter((s) => s.parentUid === matched.parentUid)
          .map((s) => s.id);
        setCurrentUser({
          uid: matched.parentUid,
          displayName: matched.parentName,
          email: `${matched.parentUid}@phuhuynh.edutrack.vn`,
          role: 'parent',
          schoolId: matched.schoolId,
          title: `Phụ huynh (${siblings.length} học sinh liên kết)`,
          linkedStudentIds: siblings,
          isDemo: true,
        });
        return { ok: true };
      }

      setCurrentUser(DEMO_USERS.parent);
      return { ok: true };
    },
    [students, teachers],
  );

  const logout = useCallback(async () => {
    setAuthError(null);
    setNoticeMessage(null);
    const token = authTokenRef.current;
    authTokenRef.current = null;
    setHasServerAuthSession(false);
    setUserAccounts([]);
    if (token) {
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => undefined);
    }
    if (firebaseUser) {
      await signOut(auth);
    }
    setCurrentUser(null);
    await fetchAuthStatus();
  }, [fetchAuthStatus, firebaseUser]);

  const seedCloudSampleData = useCallback(async () => {
    if (!cloudSynced || !currentUser || currentUser.role !== 'admin') return;
    try {
      // Strictly bounded <= 10 docs batch per quota efficiency guidelines
      const batch = writeBatch(db);
      for (const sch of INITIAL_SCHOOLS.slice(0, 3)) {
        batch.set(doc(db, 'schools', sch.id), {
          name: sch.name,
          code: sch.code,
          level: sch.level,
          address: sch.address,
          principalName: sch.principalName,
          academicYear: sch.academicYear,
          status: sch.status,
          createdBy: currentUser.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      for (const cls of INITIAL_CLASSES.slice(0, 3)) {
        batch.set(doc(db, 'classes', cls.id), {
          schoolId: cls.schoolId,
          name: cls.name,
          gradeLevel: cls.gradeLevel,
          homeroomTeacherUid: currentUser.uid,
          homeroomTeacherName: cls.homeroomTeacherName,
          academicYear: cls.academicYear,
          studentCount: cls.studentCount,
          ...(cls.gradeCategoryIds ? { gradeCategoryIds: cls.gradeCategoryIds } : {}),
          createdBy: currentUser.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      for (const cat of INITIAL_GRADE_CATEGORIES.slice(0, 4)) {
        batch.set(doc(db, 'gradeCategories', cat.id), {
          name: cat.name,
          code: cat.code,
          weight: cat.weight,
          description: cat.description,
          status: cat.status,
          createdBy: currentUser.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      showNotice('Đã khởi tạo 3 trường học, 3 lớp học và 4 đầu điểm mẫu lên cơ sở dữ liệu Firestore.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'schools');
    }
  }, [cloudSynced, currentUser, showNotice]);

  const resetDemoData = useCallback(() => {
    window.localStorage.removeItem(DEMO_STORAGE_KEY);
    setSchools(INITIAL_SCHOOLS);
    setClasses(INITIAL_CLASSES);
    setStudents(INITIAL_STUDENTS);
    setTeachers(INITIAL_TEACHERS);
    setGradeCategories(INITIAL_GRADE_CATEGORIES);
    setAttendance(buildInitialAttendance());
    setGrades(buildInitialGrades());
    setAnnouncements(INITIAL_ANNOUNCEMENTS);
    setSchedules(INITIAL_SCHEDULES);
    setLessonLogs(INITIAL_LESSON_LOGS);
    setTeachingPlans(INITIAL_TEACHING_PLANS);
    showNotice('Đã khôi phục toàn bộ dữ liệu mẫu ban đầu.');
  }, [showNotice]);

  const addSchool = useCallback(
    async (payload: AddSchoolPayload) => {
      if (!currentUser) return;
      const id = sanitizeId('sch');
      const nowIso = new Date().toISOString();
      const newSchool: School = {
        id,
        name: payload.name.trim().slice(0, 160),
        code: payload.code.trim().toUpperCase().slice(0, 32),
        level: payload.level,
        address: payload.address.trim().slice(0, 240),
        principalName: payload.principalName.trim().slice(0, 120),
        academicYear: payload.academicYear.trim().slice(0, 20),
        status: 'active',
        createdBy: currentUser.uid,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      if (cloudSynced) {
        try {
          await setDoc(doc(db, 'schools', id), {
            name: newSchool.name,
            code: newSchool.code,
            level: newSchool.level,
            address: newSchool.address,
            principalName: newSchool.principalName,
            academicYear: newSchool.academicYear,
            status: newSchool.status,
            createdBy: currentUser.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `schools/${id}`);
        }
      }

      setSchools((prev) => [newSchool, ...prev]);
      showNotice(`Đã thêm trường "${newSchool.name}" vào hệ thống.`);
    },
    [cloudSynced, currentUser, showNotice],
  );

  const toggleSchoolStatus = useCallback(
    async (schoolId: string) => {
      const target = schools.find((s) => s.id === schoolId);
      if (!target) return;
      const nextStatus = target.status === 'active' ? 'archived' : 'active';
      const nowIso = new Date().toISOString();

      if (cloudSynced) {
        try {
          await updateDoc(doc(db, 'schools', schoolId), {
            status: nextStatus,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `schools/${schoolId}`);
        }
      }

      setSchools((prev) =>
        prev.map((s) =>
          s.id === schoolId ? { ...s, status: nextStatus, updatedAt: nowIso } : s,
        ),
      );
      showNotice(
        nextStatus === 'active'
          ? `Đã kích hoạt lại "${target.name}".`
          : `Đã chuyển "${target.name}" sang trạng thái lưu trữ.`,
      );
    },
    [cloudSynced, schools, showNotice],
  );

  const addClassroom = useCallback(
    async (payload: AddClassroomPayload) => {
      if (!currentUser) return;
      const id = sanitizeId('cls');
      const nowIso = new Date().toISOString();
      const chosenTeacher = payload.homeroomTeacherUid
        ? teachers.find((t) => t.uid === payload.homeroomTeacherUid) ?? null
        : null;
      const resolvedTeacherUid = chosenTeacher
        ? chosenTeacher.uid
        : payload.homeroomTeacherUid === UNASSIGNED_TEACHER_UID
          ? UNASSIGNED_TEACHER_UID
          : currentUser.role === 'teacher'
            ? currentUser.uid
            : 'demo_teacher_01';
      const resolvedTeacherName = chosenTeacher
        ? formatTeacherDisplayName(chosenTeacher)
        : payload.homeroomTeacherName.trim().slice(0, 120) || UNASSIGNED_TEACHER_LABEL;

      const normalizedCategoryIds = payload.gradeCategoryIds
        ? normalizeClassGradeCategoryIds(payload.gradeCategoryIds, gradeCategories)
        : undefined;

      const newClass: Classroom = {
        id,
        schoolId: payload.schoolId,
        name: payload.name.trim().slice(0, 64),
        gradeLevel: payload.gradeLevel.trim().slice(0, 32),
        homeroomTeacherUid: resolvedTeacherUid,
        homeroomTeacherName: resolvedTeacherName,
        academicYear: payload.academicYear.trim().slice(0, 20),
        studentCount: 0,
        ...(normalizedCategoryIds && normalizedCategoryIds.length > 0
          ? { gradeCategoryIds: normalizedCategoryIds }
          : {}),
        createdBy: currentUser.uid,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      if (cloudSynced) {
        try {
          await setDoc(doc(db, 'classes', id), {
            schoolId: newClass.schoolId,
            name: newClass.name,
            gradeLevel: newClass.gradeLevel,
            homeroomTeacherUid: newClass.homeroomTeacherUid,
            homeroomTeacherName: newClass.homeroomTeacherName,
            academicYear: newClass.academicYear,
            studentCount: 0,
            ...(newClass.gradeCategoryIds ? { gradeCategoryIds: newClass.gradeCategoryIds } : {}),
            createdBy: currentUser.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `classes/${id}`);
        }
      }

      setClasses((prev) => [newClass, ...prev]);

      // Automatically link the new class & school to the assigned teacher
      if (chosenTeacher) {
        setTeachers((prev) =>
          prev.map((t) => {
            if (t.uid !== chosenTeacher.uid) return t;
            const nextSchools = t.assignedSchoolIds.includes(newClass.schoolId)
              ? t.assignedSchoolIds
              : [...t.assignedSchoolIds, newClass.schoolId].slice(0, 20);
            const nextClasses = t.assignedClassIds.includes(newClass.id)
              ? t.assignedClassIds
              : [...t.assignedClassIds, newClass.id].slice(0, 20);
            return {
              ...t,
              assignedSchoolIds: nextSchools,
              assignedClassIds: nextClasses,
              updatedAt: nowIso,
            };
          }),
        );
      }

      showNotice(`Đã mở lớp ${newClass.name} và chỉ định ${newClass.homeroomTeacherName}.`);
    },
    [cloudSynced, currentUser, gradeCategories, showNotice, teachers],
  );

  const addTeacher = useCallback(
    async (payload: AddTeacherPayload) => {
      if (!currentUser) return;
      const uid = sanitizeId('teacher');
      const nowIso = new Date().toISOString();
      const normalized = normalizeTeacherAssignments(
        payload.assignedSchoolIds,
        payload.assignedClassIds,
        classes,
      );

      const created: TeacherProfile = {
        uid,
        displayName: payload.displayName.trim().slice(0, 120),
        email: payload.email.trim().slice(0, 200),
        phone: payload.phone.trim().slice(0, 30),
        nationality: payload.nationality.trim().slice(0, 40),
        status: 'active',
        assignedSchoolIds: normalized.assignedSchoolIds,
        assignedClassIds: normalized.assignedClassIds,
        permissions: { ...DEFAULT_TEACHER_PERMISSIONS, ...payload.permissions },
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      const synced = applyTeacherAccessUpdate(
        [created, ...teachers],
        classes,
        students,
        {
          teacherUid: created.uid,
          assignedSchoolIds: created.assignedSchoolIds,
          assignedClassIds: created.assignedClassIds,
          permissions: created.permissions,
          status: created.status,
          nowIso,
        },
      );

      if (cloudSynced && currentUser.role === 'admin') {
        try {
          const batch = writeBatch(db);
          batch.set(doc(db, 'users', uid), {
            uid,
            displayName: created.displayName,
            role: 'teacher',
            ...(created.assignedSchoolIds[0] ? { schoolId: created.assignedSchoolIds[0] } : {}),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          batch.set(doc(db, 'users', uid, 'private', 'info'), {
            uid,
            email: created.email,
            phone: created.phone,
            assignedSchoolIds: created.assignedSchoolIds,
            assignedClassIds: created.assignedClassIds,
            nationality: created.nationality,
            teacherStatus: created.status,
            canTakeAttendance: created.permissions.canTakeAttendance,
            canGradeSkills: created.permissions.canGradeSkills,
            canExportExcel: created.permissions.canExportExcel,
            canSendAnnouncements: created.permissions.canSendAnnouncements,
            updatedAt: serverTimestamp(),
          });
          for (const clsId of synced.changedClassIds) {
            const updatedCls = synced.classes.find((c) => c.id === clsId);
            if (updatedCls) {
              batch.update(doc(db, 'classes', clsId), {
                homeroomTeacherUid: updatedCls.homeroomTeacherUid,
                homeroomTeacherName: updatedCls.homeroomTeacherName,
                updatedAt: serverTimestamp(),
              });
            }
          }
          await batch.commit();
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `users/${uid}`);
        }
      }

      setTeachers(synced.teachers);
      setClasses(synced.classes);
      setStudents(synced.students);
      showNotice(
        `Đã thêm giáo viên ${formatTeacherDisplayName(created)} (${created.assignedSchoolIds.length} trường, ${created.assignedClassIds.length} lớp).`,
      );
    },
    [classes, cloudSynced, currentUser, showNotice, students, teachers],
  );

  const updateTeacherAccess = useCallback(
    async (payload: UpdateTeacherAccessPayload) => {
      if (!currentUser) return;
      const target = teachers.find((t) => t.uid === payload.teacherUid);
      if (!target) return;
      const nowIso = new Date().toISOString();

      const synced = applyTeacherAccessUpdate(teachers, classes, students, {
        teacherUid: payload.teacherUid,
        assignedSchoolIds: payload.assignedSchoolIds,
        assignedClassIds: payload.assignedClassIds,
        permissions: payload.permissions,
        status: payload.status,
        nowIso,
      });

      const updatedTeacher = synced.teachers.find((t) => t.uid === payload.teacherUid);

      if (cloudSynced && currentUser.role === 'admin' && updatedTeacher) {
        try {
          const batch = writeBatch(db);
          batch.set(
            doc(db, 'users', updatedTeacher.uid),
            {
              uid: updatedTeacher.uid,
              displayName: updatedTeacher.displayName,
              role: 'teacher',
              ...(updatedTeacher.assignedSchoolIds[0]
                ? { schoolId: updatedTeacher.assignedSchoolIds[0] }
                : {}),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            },
            { merge: true },
          );
          batch.set(
            doc(db, 'users', updatedTeacher.uid, 'private', 'info'),
            {
              uid: updatedTeacher.uid,
              email: updatedTeacher.email,
              phone: updatedTeacher.phone,
              assignedSchoolIds: updatedTeacher.assignedSchoolIds,
              assignedClassIds: updatedTeacher.assignedClassIds,
              nationality: updatedTeacher.nationality,
              teacherStatus: updatedTeacher.status,
              canTakeAttendance: updatedTeacher.permissions.canTakeAttendance,
              canGradeSkills: updatedTeacher.permissions.canGradeSkills,
              canExportExcel: updatedTeacher.permissions.canExportExcel,
              canSendAnnouncements: updatedTeacher.permissions.canSendAnnouncements,
              updatedAt: serverTimestamp(),
            },
            { merge: true },
          );
          for (const clsId of synced.changedClassIds) {
            const updatedCls = synced.classes.find((c) => c.id === clsId);
            if (updatedCls) {
              batch.update(doc(db, 'classes', clsId), {
                homeroomTeacherUid: updatedCls.homeroomTeacherUid,
                homeroomTeacherName: updatedCls.homeroomTeacherName,
                updatedAt: serverTimestamp(),
              });
            }
          }
          for (const stuId of synced.changedStudentIds) {
            const updatedStu = synced.students.find((s) => s.id === stuId);
            if (updatedStu) {
              batch.update(doc(db, 'students', stuId), {
                homeroomTeacherUid: updatedStu.homeroomTeacherUid,
                updatedAt: serverTimestamp(),
              });
            }
          }
          await batch.commit();
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `users/${updatedTeacher.uid}`);
        }
      }

      setTeachers(synced.teachers);
      setClasses(synced.classes);
      setStudents(synced.students);
      showNotice(
        `Đã cập nhật phân quyền & phân công cho ${formatTeacherDisplayName(target)} (${updatedTeacher?.assignedSchoolIds.length ?? 0} trường · ${updatedTeacher?.assignedClassIds.length ?? 0} lớp).`,
      );
    },
    [classes, cloudSynced, currentUser, showNotice, students, teachers],
  );

  const assignClassTeacher = useCallback(
    async (classId: string, teacherUid: string) => {
      if (!currentUser) return;
      const cls = classes.find((c) => c.id === classId);
      if (!cls) return;
      const nowIso = new Date().toISOString();

      const synced = assignSingleClassToTeacher(
        teachers,
        classes,
        students,
        classId,
        teacherUid,
        nowIso,
      );
      const updatedCls = synced.classes.find((c) => c.id === classId);

      if (cloudSynced && currentUser.role === 'admin' && updatedCls) {
        try {
          const batch = writeBatch(db);
          batch.update(doc(db, 'classes', classId), {
            homeroomTeacherUid: updatedCls.homeroomTeacherUid,
            homeroomTeacherName: updatedCls.homeroomTeacherName,
            updatedAt: serverTimestamp(),
          });
          for (const stuId of synced.changedStudentIds) {
            batch.update(doc(db, 'students', stuId), {
              homeroomTeacherUid: updatedCls.homeroomTeacherUid,
              updatedAt: serverTimestamp(),
            });
          }
          await batch.commit();
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `classes/${classId}`);
        }
      }

      setTeachers(synced.teachers);
      setClasses(synced.classes);
      setStudents(synced.students);
      showNotice(
        updatedCls?.homeroomTeacherUid === UNASSIGNED_TEACHER_UID
          ? `Đã gỡ phân công giáo viên khỏi lớp ${cls.name}.`
          : `Đã chỉ định ${updatedCls?.homeroomTeacherName} phụ trách lớp ${cls.name}.`,
      );
    },
    [classes, cloudSynced, currentUser, showNotice, students, teachers],
  );

  const addGradeCategory = useCallback(
    async (payload: AddGradeCategoryPayload): Promise<{ ok: boolean; error?: string }> => {
      if (!currentUser) return { ok: false, error: 'Chưa đăng nhập.' };
      const check = validateGradeCategoryInput(payload, gradeCategories);
      if (!check.valid) {
        return {
          ok: false,
          error: Object.values(check.errors)[0] ?? 'Thông tin đầu điểm chưa hợp lệ.',
        };
      }

      const id = sanitizeId('cat');
      const nowIso = new Date().toISOString();
      const created: GradeCategory = {
        id,
        name: payload.name.trim().slice(0, 80),
        code: normalizeCategoryCode(payload.code),
        weight: Math.max(1, Math.min(5, Math.round(payload.weight))),
        description: payload.description.trim().slice(0, 300),
        status: 'active',
        createdBy: currentUser.uid,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      if (cloudSynced && currentUser.role === 'admin') {
        try {
          await setDoc(doc(db, 'gradeCategories', id), {
            name: created.name,
            code: created.code,
            weight: created.weight,
            description: created.description,
            status: created.status,
            createdBy: currentUser.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `gradeCategories/${id}`);
        }
      }

      setGradeCategories((prev) => [...prev, created]);
      showNotice(`Đã thêm đầu điểm "${created.name}" (${created.code}, hệ số ${created.weight}).`);
      return { ok: true };
    },
    [cloudSynced, currentUser, gradeCategories, showNotice],
  );

  const updateGradeCategory = useCallback(
    async (
      id: string,
      payload: UpdateGradeCategoryPayload,
    ): Promise<{ ok: boolean; error?: string }> => {
      if (!currentUser) return { ok: false, error: 'Chưa đăng nhập.' };
      const existing = gradeCategories.find((c) => c.id === id);
      if (!existing) return { ok: false, error: 'Không tìm thấy đầu điểm.' };

      const check = validateGradeCategoryInput(payload, gradeCategories, id);
      if (!check.valid) {
        return {
          ok: false,
          error: Object.values(check.errors)[0] ?? 'Thông tin đầu điểm chưa hợp lệ.',
        };
      }

      const nowIso = new Date().toISOString();
      const updated: GradeCategory = {
        ...existing,
        name: payload.name.trim().slice(0, 80),
        code: normalizeCategoryCode(payload.code),
        weight: Math.max(1, Math.min(5, Math.round(payload.weight))),
        description: payload.description.trim().slice(0, 300),
        status: payload.status,
        updatedAt: nowIso,
      };

      if (cloudSynced && currentUser.role === 'admin') {
        try {
          await updateDoc(doc(db, 'gradeCategories', id), {
            name: updated.name,
            code: updated.code,
            weight: updated.weight,
            description: updated.description,
            status: updated.status,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `gradeCategories/${id}`);
        }
      }

      setGradeCategories((prev) => prev.map((c) => (c.id === id ? updated : c)));
      showNotice(`Đã cập nhật đầu điểm "${updated.name}".`);
      return { ok: true };
    },
    [cloudSynced, currentUser, gradeCategories, showNotice],
  );

  const deleteGradeCategory = useCallback(
    async (id: string) => {
      if (!currentUser) return;
      const target = gradeCategories.find((c) => c.id === id);
      if (!target) return;

      const affectedClasses = classes.filter(
        (cls) => Array.isArray(cls.gradeCategoryIds) && cls.gradeCategoryIds.includes(id),
      );
      const nowIso = new Date().toISOString();

      if (cloudSynced && currentUser.role === 'admin') {
        try {
          const batch = writeBatch(db);
          batch.delete(doc(db, 'gradeCategories', id));
          for (const cls of affectedClasses) {
            batch.update(doc(db, 'classes', cls.id), {
              gradeCategoryIds: (cls.gradeCategoryIds ?? []).filter((cid) => cid !== id),
              updatedAt: serverTimestamp(),
            });
          }
          await batch.commit();
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, `gradeCategories/${id}`);
        }
      }

      setGradeCategories((prev) => prev.filter((c) => c.id !== id));
      if (affectedClasses.length > 0) {
        setClasses((prev) =>
          prev.map((cls) =>
            Array.isArray(cls.gradeCategoryIds) && cls.gradeCategoryIds.includes(id)
              ? {
                  ...cls,
                  gradeCategoryIds: cls.gradeCategoryIds.filter((cid) => cid !== id),
                  updatedAt: nowIso,
                }
              : cls,
          ),
        );
      }
      showNotice(`Đã xóa đầu điểm "${target.name}" khỏi danh mục.`);
    },
    [classes, cloudSynced, currentUser, gradeCategories, showNotice],
  );

  const updateClassGradeCategories = useCallback(
    async (classId: string, categoryIds: string[]) => {
      if (!currentUser) return;
      const cls = classes.find((c) => c.id === classId);
      if (!cls) return;

      const normalizedIds = normalizeClassGradeCategoryIds(categoryIds, gradeCategories);
      const nowIso = new Date().toISOString();

      if (cloudSynced && currentUser.role === 'admin') {
        try {
          await updateDoc(doc(db, 'classes', classId), {
            gradeCategoryIds: normalizedIds,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `classes/${classId}`);
        }
      }

      setClasses((prev) =>
        prev.map((c) =>
          c.id === classId
            ? { ...c, gradeCategoryIds: normalizedIds, updatedAt: nowIso }
            : c,
        ),
      );
      showNotice(
        `Đã áp dụng ${normalizedIds.length} đầu điểm cho lớp ${cls.name}.`,
      );
    },
    [classes, cloudSynced, currentUser, gradeCategories, showNotice],
  );

  const addStudent = useCallback(
    async (payload: AddStudentPayload) => {
      if (!currentUser) return;
      const cls = classes.find((c) => c.id === payload.classId);
      if (!cls) return;

      const id = sanitizeId('stu');
      const nowIso = new Date().toISOString();
      const newStudent: Student = {
        id,
        studentCode: payload.studentCode.trim().toUpperCase().slice(0, 32),
        fullName: payload.fullName.trim().slice(0, 120),
        schoolId: payload.schoolId,
        classId: payload.classId,
        className: cls.name,
        dateOfBirth: payload.dateOfBirth,
        gender: payload.gender,
        parentUid: 'demo_parent_01',
        parentName: payload.parentName.trim().slice(0, 120),
        homeroomTeacherUid: cls.homeroomTeacherUid,
        conduct: payload.conduct,
        status: 'active',
        createdBy: currentUser.uid,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      if (cloudSynced) {
        try {
          await setDoc(doc(db, 'students', id), {
            studentCode: newStudent.studentCode,
            fullName: newStudent.fullName,
            schoolId: newStudent.schoolId,
            classId: newStudent.classId,
            className: newStudent.className,
            dateOfBirth: newStudent.dateOfBirth,
            gender: newStudent.gender,
            parentUid: newStudent.parentUid,
            parentName: newStudent.parentName,
            homeroomTeacherUid: newStudent.homeroomTeacherUid,
            conduct: newStudent.conduct,
            status: 'active',
            createdBy: currentUser.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `students/${id}`);
        }
      }

      setStudents((prev) => [newStudent, ...prev]);
      setClasses((prev) =>
        prev.map((c) =>
          c.id === payload.classId ? { ...c, studentCount: c.studentCount + 1 } : c,
        ),
      );
      showNotice(`Đã thêm học sinh ${newStudent.fullName} vào lớp ${cls.name}.`);
    },
    [classes, cloudSynced, currentUser, showNotice],
  );

  const importClassesFromExcel = useCallback(
    async (
      rows: ClassImportRowResult[],
    ): Promise<{ importedClasses: number; importedSlots: number }> => {
      if (!currentUser) return { importedClasses: 0, importedSlots: 0 };
      const validRows = rows.filter((r) => r.status === 'valid' && r.schoolId);
      if (validRows.length === 0) return { importedClasses: 0, importedSlots: 0 };

      const nowIso = new Date().toISOString();
      const defaultCategoryIds = normalizeClassGradeCategoryIds(
        gradeCategories.filter((c) => c.status === 'active').slice(0, 4).map((c) => c.id),
        gradeCategories,
      );

      const newClasses: Classroom[] = [];
      const newSlots: ClassScheduleSlot[] = [];

      for (let i = 0; i < validRows.length; i += 1) {
        const row = validRows[i];
        const classId = sanitizeId(`cls_imp${i}`);
        const numMatch = row.className.match(/^(\d{1,2})/);
        const gradeLevel = numMatch
          ? `Khối ${numMatch[1]} · Tiếng Anh GVNN`
          : 'Tiếng Anh GVNN';
        const academicYear =
          row.startDate && row.endDate
            ? `${row.startDate.slice(0, 4)}-${row.endDate.slice(0, 4)}`
            : '2026-2027';

        const cls: Classroom = {
          id: classId,
          code: row.classCode.trim().toUpperCase().slice(0, 32),
          schoolId: row.schoolId!,
          name: row.className.trim().slice(0, 64),
          gradeLevel: gradeLevel.slice(0, 32),
          homeroomTeacherUid: UNASSIGNED_TEACHER_UID,
          homeroomTeacherName: UNASSIGNED_TEACHER_LABEL,
          academicYear: academicYear.slice(0, 20),
          startDate: row.startDate,
          endDate: row.endDate,
          studentCount: 0,
          gradeCategoryIds:
            defaultCategoryIds.length > 0 ? defaultCategoryIds : undefined,
          createdBy: currentUser.uid,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        newClasses.push(cls);

        for (let sIdx = 0; sIdx < row.parsedSlots.length; sIdx += 1) {
          const parsedSlot = row.parsedSlots[sIdx];
          newSlots.push({
            id: sanitizeId(`schd_imp${i}_${sIdx}`),
            schoolId: cls.schoolId,
            classId: cls.id,
            dayOfWeek: parsedSlot.dayOfWeek,
            session: parsedSlot.session,
            startTime: parsedSlot.startTime,
            endTime: parsedSlot.endTime,
            periodsCount: Math.max(1, Math.min(6, Math.round(parsedSlot.periodsCount))),
            subject: parsedSlot.subject.trim().slice(0, 80),
            createdBy: currentUser.uid,
            createdAt: nowIso,
            updatedAt: nowIso,
          });
        }
      }

      if (cloudSynced && currentUser.role === 'admin') {
        try {
          // Commit classes first so Firestore rules `exists(/classes/$(classId))` succeeds for schedules
          for (let start = 0; start < newClasses.length; start += 400) {
            const batch = writeBatch(db);
            for (const cls of newClasses.slice(start, start + 400)) {
              batch.set(doc(db, 'classes', cls.id), {
                schoolId: cls.schoolId,
                ...(cls.code ? { code: cls.code } : {}),
                name: cls.name,
                gradeLevel: cls.gradeLevel,
                homeroomTeacherUid: cls.homeroomTeacherUid,
                homeroomTeacherName: cls.homeroomTeacherName,
                academicYear: cls.academicYear,
                ...(cls.startDate ? { startDate: cls.startDate } : {}),
                ...(cls.endDate ? { endDate: cls.endDate } : {}),
                studentCount: 0,
                ...(cls.gradeCategoryIds ? { gradeCategoryIds: cls.gradeCategoryIds } : {}),
                createdBy: currentUser.uid,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
            }
            await batch.commit();
          }

          for (let start = 0; start < newSlots.length; start += 400) {
            const batch = writeBatch(db);
            for (const slot of newSlots.slice(start, start + 400)) {
              batch.set(doc(db, 'schedules', slot.id), {
                schoolId: slot.schoolId,
                classId: slot.classId,
                dayOfWeek: slot.dayOfWeek,
                session: slot.session,
                startTime: slot.startTime,
                endTime: slot.endTime,
                periodsCount: slot.periodsCount,
                subject: slot.subject,
                createdBy: currentUser.uid,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
            }
            await batch.commit();
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, 'classes/import');
        }
      }

      setClasses((prev) => [...newClasses, ...prev]);
      if (newSlots.length > 0) {
        setSchedules((prev) => [...prev, ...newSlots]);
      }

      showNotice(
        `Đã import thành công ${newClasses.length} lớp học và ${newSlots.length} khung lịch học từ file Excel.`,
      );
      return { importedClasses: newClasses.length, importedSlots: newSlots.length };
    },
    [cloudSynced, currentUser, gradeCategories, showNotice],
  );

  const importStudentsFromExcel = useCallback(
    async (
      rows: StudentImportRowResult[],
    ): Promise<{ importedStudents: number }> => {
      if (!currentUser) return { importedStudents: 0 };
      const validRows = rows.filter(
        (r) => r.status === 'valid' && r.schoolId && r.classId,
      );
      if (validRows.length === 0) return { importedStudents: 0 };

      const classMap = new Map(classes.map((c) => [c.id, c]));
      const codes = generateUniqueStudentCodes(students, validRows.length);
      const nowIso = new Date().toISOString();

      const newStudents: Student[] = [];
      const classIncrement = new Map<string, number>();

      for (let i = 0; i < validRows.length; i += 1) {
        const row = validRows[i];
        const cls = classMap.get(row.classId!);
        if (!cls) continue;

        const id = sanitizeId(`stu_imp${i}`);
        const stu: Student = {
          id,
          studentCode: codes[i],
          fullName: row.fullName.trim().slice(0, 120),
          schoolId: cls.schoolId,
          classId: cls.id,
          className: cls.name,
          dateOfBirth: row.dateOfBirth,
          gender: row.gender,
          parentUid: `parent_${id}`,
          parentName: row.parentName.trim().slice(0, 120),
          parentPhone: row.parentPhone.trim().slice(0, 30),
          parentEmail: row.parentEmail.trim().slice(0, 200),
          homeroomTeacherUid: cls.homeroomTeacherUid,
          conduct: 'Tốt',
          status: 'active',
          createdBy: currentUser.uid,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        newStudents.push(stu);
        classIncrement.set(cls.id, (classIncrement.get(cls.id) ?? 0) + 1);
      }

      if (newStudents.length === 0) return { importedStudents: 0 };

      if (cloudSynced && currentUser.role === 'admin') {
        try {
          for (let start = 0; start < newStudents.length; start += 400) {
            const batch = writeBatch(db);
            for (const stu of newStudents.slice(start, start + 400)) {
              batch.set(doc(db, 'students', stu.id), {
                studentCode: stu.studentCode,
                fullName: stu.fullName,
                schoolId: stu.schoolId,
                classId: stu.classId,
                className: stu.className,
                dateOfBirth: stu.dateOfBirth,
                gender: stu.gender,
                parentUid: stu.parentUid,
                parentName: stu.parentName,
                ...(stu.parentPhone ? { parentPhone: stu.parentPhone } : {}),
                ...(stu.parentEmail ? { parentEmail: stu.parentEmail } : {}),
                homeroomTeacherUid: stu.homeroomTeacherUid,
                conduct: stu.conduct,
                status: 'active',
                createdBy: currentUser.uid,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
            }
            await batch.commit();
          }

          const clsBatch = writeBatch(db);
          for (const [clsId, delta] of classIncrement.entries()) {
            const cls = classMap.get(clsId);
            if (cls) {
              clsBatch.update(doc(db, 'classes', clsId), {
                studentCount: Math.min(120, cls.studentCount + delta),
                updatedAt: serverTimestamp(),
              });
            }
          }
          await clsBatch.commit();
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, 'students/import');
        }
      }

      setStudents((prev) => [...newStudents, ...prev]);
      setClasses((prev) =>
        prev.map((c) => {
          const delta = classIncrement.get(c.id);
          return delta ? { ...c, studentCount: c.studentCount + delta } : c;
        }),
      );

      showNotice(
        `Đã import thành công ${newStudents.length} học sinh vào ${classIncrement.size} lớp học từ file Excel.`,
      );
      return { importedStudents: newStudents.length };
    },
    [classes, cloudSynced, currentUser, showNotice, students],
  );

  const saveLessonSessionLog = useCallback(
    async (payload: SaveLessonLogPayload, options?: { silent?: boolean }) => {
      if (!currentUser) return;
      const cls = classes.find((c) => c.id === payload.classId);
      if (!cls) return;

      const docId = `log_${payload.date}_${payload.session}_${cls.id}`.replace(/[^a-zA-Z0-9_-]/g, '');
      const nowIso = new Date().toISOString();
      const existingLog = lessonLogs.find((l) => l.id === docId);

      const nextLog: LessonSessionLog = {
        id: docId,
        schoolId: cls.schoolId,
        classId: cls.id,
        date: payload.date,
        session: payload.session,
        periodsCount: Math.max(1, Math.min(6, Math.round(payload.periodsCount))),
        startTime: payload.startTime,
        endTime: payload.endTime,
        lessonContent: payload.lessonContent.trim().slice(0, 1000),
        generalComment: payload.generalComment.trim().slice(0, 1000),
        recordedBy: currentUser.uid,
        homeroomTeacherUid: cls.homeroomTeacherUid,
        createdAt: existingLog?.createdAt ?? nowIso,
        updatedAt: nowIso,
      };

      if (cloudSynced) {
        try {
          await setDoc(doc(db, 'lessonLogs', docId), {
            schoolId: nextLog.schoolId,
            classId: nextLog.classId,
            date: nextLog.date,
            session: nextLog.session,
            periodsCount: nextLog.periodsCount,
            startTime: nextLog.startTime,
            endTime: nextLog.endTime,
            lessonContent: nextLog.lessonContent,
            generalComment: nextLog.generalComment,
            recordedBy: currentUser.uid,
            homeroomTeacherUid: nextLog.homeroomTeacherUid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `lessonLogs/${docId}`);
        }
      }

      setLessonLogs((prev) => {
        const filtered = prev.filter((l) => l.id !== docId);
        return [...filtered, nextLog];
      });

      if (!options?.silent) {
        showNotice(`Đã lưu nội dung bài học và nhận xét chung lớp ${cls.name}.`);
      }
    },
    [classes, cloudSynced, currentUser, lessonLogs, showNotice],
  );

  const addScheduleSlot = useCallback(
    async (payload: AddScheduleSlotPayload) => {
      if (!currentUser) return;
      const cls = classes.find((c) => c.id === payload.classId);
      const id = sanitizeId('schd');
      const nowIso = new Date().toISOString();

      const slot: ClassScheduleSlot = {
        id,
        schoolId: payload.schoolId || cls?.schoolId || '',
        classId: payload.classId,
        dayOfWeek: payload.dayOfWeek,
        session: payload.session,
        startTime: payload.startTime,
        endTime: payload.endTime,
        periodsCount: Math.max(1, Math.min(6, Math.round(payload.periodsCount))),
        subject: payload.subject.trim().slice(0, 80),
        createdBy: currentUser.uid,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      if (cloudSynced) {
        try {
          await setDoc(doc(db, 'schedules', id), {
            schoolId: slot.schoolId,
            classId: slot.classId,
            dayOfWeek: slot.dayOfWeek,
            session: slot.session,
            startTime: slot.startTime,
            endTime: slot.endTime,
            periodsCount: slot.periodsCount,
            subject: slot.subject,
            createdBy: currentUser.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `schedules/${id}`);
        }
      }

      setSchedules((prev) => [...prev, slot]);
      showNotice(
        `Đã thêm ca học (${slot.startTime}–${slot.endTime}, ${slot.periodsCount} tiết) cho lớp ${cls?.name ?? slot.classId}.`,
      );
    },
    [classes, cloudSynced, currentUser, showNotice],
  );

  const deleteScheduleSlot = useCallback(
    async (scheduleId: string) => {
      const target = schedules.find((s) => s.id === scheduleId);
      if (!target) return;

      if (cloudSynced) {
        try {
          await deleteDoc(doc(db, 'schedules', scheduleId));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, `schedules/${scheduleId}`);
        }
      }

      setSchedules((prev) => prev.filter((s) => s.id !== scheduleId));
      showNotice('Đã xóa khung giờ khỏi thời khóa biểu lớp.');
    },
    [cloudSynced, schedules, showNotice],
  );

  const saveBatchAttendance = useCallback(
    async (
      classId: string,
      date: string,
      session: AttendanceSession,
      items: BatchAttendanceItem[],
      lessonLog?: Omit<SaveLessonLogPayload, 'classId' | 'date' | 'session'>,
    ) => {
      if (!currentUser) return;
      const nowIso = new Date().toISOString();
      const updatedRecords: AttendanceRecord[] = [];

      for (const item of items) {
        const stu = students.find((s) => s.id === item.studentId);
        if (!stu) continue;
        const docId = `att_${date}_${session}_${stu.id}`.replace(/[^a-zA-Z0-9_-]/g, '');
        updatedRecords.push({
          id: docId,
          schoolId: stu.schoolId,
          classId,
          studentId: stu.id,
          studentCode: stu.studentCode,
          studentName: stu.fullName,
          date,
          session,
          status: item.status,
          note: item.note.trim().slice(0, 300),
          recordedBy: currentUser.uid,
          homeroomTeacherUid: stu.homeroomTeacherUid,
          parentUid: stu.parentUid,
          createdAt: nowIso,
          updatedAt: nowIso,
        });
      }

      if (cloudSynced && updatedRecords.length > 0) {
        try {
          const batch = writeBatch(db);
          for (const rec of updatedRecords) {
            batch.set(doc(db, 'attendance', rec.id), {
              schoolId: rec.schoolId,
              classId: rec.classId,
              studentId: rec.studentId,
              studentCode: rec.studentCode,
              studentName: rec.studentName,
              date: rec.date,
              session: rec.session,
              status: rec.status,
              note: rec.note,
              recordedBy: currentUser.uid,
              homeroomTeacherUid: rec.homeroomTeacherUid,
              parentUid: rec.parentUid,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
          await batch.commit();
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, 'attendance');
        }
      }

      setAttendance((prev) => {
        const byId = new Map(prev.map((r) => [r.id, r]));
        for (const rec of updatedRecords) {
          byId.set(rec.id, rec);
        }
        return Array.from(byId.values());
      });

      if (lessonLog) {
        await saveLessonSessionLog(
          {
            classId,
            date,
            session,
            ...lessonLog,
          },
          { silent: true },
        );
        showNotice(
          `Đã lưu điểm danh (${updatedRecords.length} học sinh), nội dung bài học và nhận xét chung.`,
        );
      } else {
        showNotice(`Đã lưu điểm danh cho ${updatedRecords.length} học sinh.`);
      }
    },
    [cloudSynced, currentUser, saveLessonSessionLog, showNotice, students],
  );

  const submitAbsenceRequest = useCallback(
    async (
      studentId: string,
      date: string,
      session: AttendanceSession,
      reason: string,
    ) => {
      if (!currentUser) return;
      const stu = students.find((s) => s.id === studentId);
      if (!stu) return;

      const docId = `att_${date}_${session}_${stu.id}`.replace(/[^a-zA-Z0-9_-]/g, '');
      const nowIso = new Date().toISOString();
      const noteText = `[Phụ huynh xin phép] ${reason.trim()}`.slice(0, 300);

      const newRec: AttendanceRecord = {
        id: docId,
        schoolId: stu.schoolId,
        classId: stu.classId,
        studentId: stu.id,
        studentCode: stu.studentCode,
        studentName: stu.fullName,
        date,
        session,
        status: 'excused',
        note: noteText,
        recordedBy: currentUser.uid,
        homeroomTeacherUid: stu.homeroomTeacherUid,
        parentUid: stu.parentUid,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      if (cloudSynced) {
        try {
          await setDoc(doc(db, 'attendance', docId), {
            schoolId: newRec.schoolId,
            classId: newRec.classId,
            studentId: newRec.studentId,
            studentCode: newRec.studentCode,
            studentName: newRec.studentName,
            date: newRec.date,
            session: newRec.session,
            status: 'excused',
            note: newRec.note,
            recordedBy: currentUser.uid,
            homeroomTeacherUid: newRec.homeroomTeacherUid,
            parentUid: currentUser.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `attendance/${docId}`);
        }
      }

      setAttendance((prev) => {
        const filtered = prev.filter((r) => r.id !== docId);
        return [newRec, ...filtered];
      });
      showNotice(`Đã gửi đơn xin nghỉ phép cho em ${stu.fullName}.`);
    },
    [cloudSynced, currentUser, showNotice, students],
  );

  const upsertGrade = useCallback(
    async (payload: UpsertGradePayload) => {
      if (!currentUser) return;
      const stu = students.find((s) => s.id === payload.studentId);
      if (!stu) return;

      const avg = calculateSubjectAverage({
        oralScore: payload.oralScore,
        quiz15Score: payload.quiz15Score,
        test45Score: payload.test45Score,
        examScore: payload.examScore,
      });

      const safeSubjectSlug =
        payload.subject.replace(/[^a-zA-Z0-9]/g, '').slice(0, 24) ||
        Array.from(payload.subject)
          .reduce((acc, ch) => ((acc * 31 + ch.charCodeAt(0)) >>> 0), 7)
          .toString(36);
      const docId = `grd_${stu.id}_${payload.semester}_${safeSubjectSlug}`.slice(0, 64);
      const nowIso = new Date().toISOString();

      const updated: GradeRecord = {
        id: docId,
        schoolId: stu.schoolId,
        classId: stu.classId,
        studentId: stu.id,
        studentCode: stu.studentCode,
        studentName: stu.fullName,
        subject: payload.subject,
        semester: payload.semester,
        academicYear: '2026-2027',
        oralScore: payload.oralScore,
        quiz15Score: payload.quiz15Score,
        test45Score: payload.test45Score,
        examScore: payload.examScore,
        averageScore: avg,
        teacherComment: payload.teacherComment.trim().slice(0, 400),
        teacherUid: currentUser.uid,
        parentUid: stu.parentUid,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      if (cloudSynced) {
        try {
          await setDoc(doc(db, 'grades', docId), {
            schoolId: updated.schoolId,
            classId: updated.classId,
            studentId: updated.studentId,
            studentCode: updated.studentCode,
            studentName: updated.studentName,
            subject: updated.subject,
            semester: updated.semester,
            academicYear: updated.academicYear,
            oralScore: updated.oralScore,
            quiz15Score: updated.quiz15Score,
            test45Score: updated.test45Score,
            examScore: updated.examScore,
            averageScore: updated.averageScore,
            teacherComment: updated.teacherComment,
            teacherUid: currentUser.uid,
            parentUid: updated.parentUid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `grades/${docId}`);
        }
      }

      setGrades((prev) => {
        const exists = prev.some(
          (g) =>
            g.studentId === payload.studentId &&
            g.subject === payload.subject &&
            g.semester === payload.semester,
        );
        if (exists) {
          return prev.map((g) =>
            g.studentId === payload.studentId &&
            g.subject === payload.subject &&
            g.semester === payload.semester
              ? updated
              : g,
          );
        }
        return [updated, ...prev];
      });
      showNotice(`Đã cập nhật điểm kỹ năng ${payload.subject} của em ${stu.fullName} (ĐTB: ${avg.toFixed(1)}).`);
    },
    [cloudSynced, currentUser, showNotice, students],
  );

  const addAnnouncement = useCallback(
    async (payload: AddAnnouncementPayload) => {
      if (!currentUser) return;
      const id = sanitizeId('ann');
      const nowIso = new Date().toISOString();
      const created: Announcement = {
        id,
        schoolId: payload.schoolId,
        classId: payload.classId || undefined,
        title: payload.title.trim().slice(0, 160),
        content: payload.content.trim().slice(0, 2000),
        category: payload.category,
        authorUid: currentUser.uid,
        authorName: currentUser.displayName,
        targetRole: payload.targetRole,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      if (cloudSynced) {
        try {
          await setDoc(doc(db, 'announcements', id), {
            schoolId: created.schoolId,
            ...(created.classId ? { classId: created.classId } : {}),
            title: created.title,
            content: created.content,
            category: created.category,
            authorUid: currentUser.uid,
            authorName: created.authorName,
            targetRole: created.targetRole,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `announcements/${id}`);
        }
      }

      setAnnouncements((prev) => [created, ...prev]);
      showNotice(`Đã đăng thông báo "${created.title}".`);
    },
    [cloudSynced, currentUser, showNotice],
  );

  const upsertTeachingPlan = useCallback(
    async (
      payload: UpsertTeachingPlanPayload,
    ): Promise<{ ok: boolean; error?: string }> => {
      if (!currentUser) return { ok: false, error: 'Chưa đăng nhập.' };
      const check = validateTeachingPlanInput({
        classId: payload.classId,
        date: payload.date,
        session: payload.session,
        weekLabel: payload.weekLabel,
        textbook: payload.textbook,
        lessonTitle: payload.lessonTitle,
        pageRange: payload.pageRange,
        objectives: payload.objectives,
      });
      if (!check.valid) {
        return { ok: false, error: check.error };
      }

      const id = makeTeachingPlanId(payload.classId, payload.date, payload.session);
      const nowIso = new Date().toISOString();
      const existingPlan = teachingPlans.find((p) => p.id === id);

      const saved: TeachingPlanItem = {
        id,
        schoolId: payload.schoolId,
        classId: payload.classId,
        date: payload.date,
        session: payload.session,
        weekLabel: payload.weekLabel.trim().slice(0, 32),
        textbook: payload.textbook.trim().slice(0, 80),
        lessonTitle: payload.lessonTitle.trim().slice(0, 160),
        pageRange: payload.pageRange.trim().slice(0, 40),
        objectives: payload.objectives.trim().slice(0, 500),
        createdBy: existingPlan?.createdBy ?? currentUser.uid,
        createdAt: existingPlan?.createdAt ?? nowIso,
        updatedAt: nowIso,
      };

      if (cloudSynced) {
        try {
          const docRef = doc(db, 'teachingPlans', id);
          const snap = await getDoc(docRef);
          if (snap.exists()) {
            await updateDoc(docRef, {
              weekLabel: saved.weekLabel,
              textbook: saved.textbook,
              lessonTitle: saved.lessonTitle,
              pageRange: saved.pageRange,
              objectives: saved.objectives,
              updatedAt: serverTimestamp(),
            });
          } else {
            await setDoc(docRef, {
              schoolId: saved.schoolId,
              classId: saved.classId,
              date: saved.date,
              session: saved.session,
              weekLabel: saved.weekLabel,
              textbook: saved.textbook,
              lessonTitle: saved.lessonTitle,
              pageRange: saved.pageRange,
              objectives: saved.objectives,
              createdBy: currentUser.uid,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `teachingPlans/${id}`);
        }
      }

      setTeachingPlans((prev) => {
        const exists = prev.some((p) => p.id === id);
        if (exists) {
          return prev.map((p) => (p.id === id ? saved : p));
        }
        return [...prev, saved];
      });
      showNotice(
        `Đã lưu Teaching Plan (${saved.weekLabel} · ${saved.pageRange}) cho buổi học ngày ${saved.date}.`,
      );
      return { ok: true };
    },
    [cloudSynced, currentUser, showNotice, teachingPlans],
  );

  const deleteTeachingPlan = useCallback(
    async (planId: string) => {
      if (!currentUser) return;
      if (cloudSynced) {
        try {
          await deleteDoc(doc(db, 'teachingPlans', planId));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, `teachingPlans/${planId}`);
        }
      }
      setTeachingPlans((prev) => prev.filter((p) => p.id !== planId));
      showNotice('Đã xóa mục Teaching Plan khỏi lộ trình buổi học.');
    },
    [cloudSynced, currentUser, showNotice],
  );

  const value: SchoolStoreContextValue = {
    authReady,
    authStatus,
    hasServerAuthSession,
    currentUser,
    cloudSynced,
    authError,
    isLoadingData,
    isLoadingAccounts,
    noticeMessage,
    clearNotice,
    schools,
    classes,
    students,
    teachers,
    userAccounts,
    gradeCategories,
    attendance,
    grades,
    announcements,
    schedules,
    lessonLogs,
    teachingPlans,
    bootstrapAdmin,
    loginWithPassword,
    loginWithGoogle,
    loginDemo,
    logout,
    refreshUserAccounts,
    createUserAccount,
    toggleUserAccountStatus,
    resetUserAccountPassword,
    deleteUserAccount,
    seedCloudSampleData,
    resetDemoData,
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
    saveBatchAttendance,
    saveLessonSessionLog,
    addScheduleSlot,
    deleteScheduleSlot,
    upsertTeachingPlan,
    deleteTeachingPlan,
    submitAbsenceRequest,
    upsertGrade,
    addAnnouncement,
  };

  return (
    <SchoolStoreContext.Provider value={value}>
      {children}
    </SchoolStoreContext.Provider>
  );
}

export function useSchoolStore(): SchoolStoreContextValue {
  const ctx = useContext(SchoolStoreContext);
  if (!ctx) {
    throw new Error('useSchoolStore must be used inside SchoolStoreProvider');
  }
  return ctx;
}
