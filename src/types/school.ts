export type UserRole = 'admin' | 'teacher' | 'parent';

export type SchoolLevel = 'Tiểu học' | 'THCS' | 'THPT' | 'Liên cấp';
export type SchoolStatus = 'active' | 'archived';
export type AttendanceSession = 'morning' | 'afternoon';
export type AttendanceStatus = 'present' | 'late' | 'excused' | 'absent';
export type ConductLevel = 'Tốt' | 'Khá' | 'Trung bình' | 'Yếu';
export type AcademicRank = 'Giỏi' | 'Khá' | 'Trung bình' | 'Yếu';
export type Semester = 'HK1' | 'HK2';
export type AnnouncementCategory =
  | 'Thông báo chung'
  | 'Lịch thi'
  | 'Họp phụ huynh'
  | 'Điểm danh';

export interface TeacherPermissions {
  canTakeAttendance: boolean;
  canGradeSkills: boolean;
  canExportExcel: boolean;
  canSendAnnouncements: boolean;
}

export interface TeacherProfile {
  uid: string;
  displayName: string;
  email: string;
  phone: string;
  nationality: string;
  status: 'active' | 'inactive';
  assignedSchoolIds: string[];
  assignedClassIds: string[];
  permissions: TeacherPermissions;
  createdAt: string;
  updatedAt: string;
}

export interface AppUser {
  uid: string;
  username?: string;
  firstName?: string;
  lastName?: string;
  displayName: string;
  email: string;
  phone?: string;
  role: UserRole;
  schoolId?: string;
  title?: string;
  assignedSchoolIds?: string[];
  assignedClassIds?: string[];
  permissions?: TeacherPermissions;
  linkedStudentIds?: string[];
  isDemo: boolean;
}

export interface UserAccount {
  id: string;
  username: string;
  lastName: string;
  firstName: string;
  displayName: string;
  phone: string;
  email: string;
  role: UserRole;
  status: 'active' | 'inactive';
  linkedTeacherUid?: string;
  linkedStudentCode?: string;
  isEnvAdmin?: boolean;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface AuthStatusInfo {
  hasEnvAdmin: boolean;
  needsAdminSetup: boolean;
  envAdminUsernameHint?: string;
}

export interface BootstrapAdminPayload {
  lastName: string;
  firstName: string;
  phone?: string;
  email?: string;
  username: string;
  password: string;
}

export interface CreateUserAccountPayload {
  lastName: string;
  firstName: string;
  phone?: string;
  email?: string;
  username: string;
  password: string;
  role: UserRole;
  linkedTeacherUid?: string;
  linkedStudentCode?: string;
}

export interface School {
  id: string;
  name: string;
  code: string;
  level: SchoolLevel;
  address: string;
  principalName: string;
  academicYear: string;
  status: SchoolStatus;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface GradeCategory {
  id: string;
  name: string;
  code: string;
  weight: number;
  description: string;
  status: 'active' | 'archived';
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface Classroom {
  id: string;
  code?: string;
  schoolId: string;
  name: string;
  gradeLevel: string;
  homeroomTeacherUid: string;
  homeroomTeacherName: string;
  academicYear: string;
  startDate?: string; // YYYY-MM-DD
  endDate?: string; // YYYY-MM-DD
  studentCount: number;
  gradeCategoryIds?: string[];
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface Student {
  id: string;
  studentCode: string;
  fullName: string;
  schoolId: string;
  classId: string;
  className: string;
  dateOfBirth: string;
  gender: 'Nam' | 'Nữ';
  parentUid: string;
  parentName: string;
  parentPhone?: string;
  parentEmail?: string;
  homeroomTeacherUid: string;
  conduct: ConductLevel;
  status: 'active' | 'transferred';
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface AttendanceRecord {
  id: string;
  schoolId: string;
  classId: string;
  studentId: string;
  studentCode: string;
  studentName: string;
  date: string; // YYYY-MM-DD
  session: AttendanceSession;
  status: AttendanceStatus;
  note: string;
  recordedBy: string;
  homeroomTeacherUid: string;
  parentUid: string;
  createdAt: string;
  updatedAt: string;
}

export interface GradeRecord {
  id: string;
  schoolId: string;
  classId: string;
  studentId: string;
  studentCode: string;
  studentName: string;
  subject: string;
  semester: Semester;
  academicYear: string;
  oralScore: number;
  quiz15Score: number;
  test45Score: number;
  examScore: number;
  averageScore: number;
  teacherComment: string;
  teacherUid: string;
  parentUid: string;
  createdAt: string;
  updatedAt: string;
}

export interface Announcement {
  id: string;
  schoolId: string;
  classId?: string;
  title: string;
  content: string;
  category: AnnouncementCategory;
  authorUid: string;
  authorName: string;
  targetRole: 'all' | 'teacher' | 'parent';
  createdAt: string;
  updatedAt: string;
}

/**
 * Day of week using Vietnamese calendar numbering:
 * 1 = Thứ 2, 2 = Thứ 3, 3 = Thứ 4, 4 = Thứ 5, 5 = Thứ 6, 6 = Thứ 7, 7 = Chủ nhật
 */
export type VnDayOfWeek = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export interface ClassScheduleSlot {
  id: string;
  schoolId: string;
  classId: string;
  dayOfWeek: VnDayOfWeek;
  session: AttendanceSession;
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  periodsCount: number; // e.g., 1 or 2
  subject: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface LessonSessionLog {
  id: string;
  schoolId: string;
  classId: string;
  date: string; // YYYY-MM-DD
  session: AttendanceSession;
  periodsCount: number;
  startTime: string;
  endTime: string;
  lessonContent: string;
  generalComment: string;
  recordedBy: string;
  homeroomTeacherUid: string;
  createdAt: string;
  updatedAt: string;
}

export interface LessonExcelRow {
  stt: number;
  periodLabel: string;
  schoolName: string;
  className: string;
  lessonContent: string;
  generalComment: string;
  // Auxiliary metadata for UI preview (not exported to the 6-column Excel sheet)
  date: string;
  session: AttendanceSession;
  classId: string;
}

export interface TeachingPlanItem {
  id: string;
  schoolId: string;
  classId: string;
  date: string; // YYYY-MM-DD (matches fixed scheduled session date)
  session: AttendanceSession;
  weekLabel: string; // e.g., "Tuần 14"
  textbook: string; // e.g., "Global Success 10"
  lessonTitle: string; // e.g., "Unit 5: Future Technology — Speaking"
  pageRange: string; // e.g., "Trang 54–56"
  objectives: string; // Learning objectives / pacing notes
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}


