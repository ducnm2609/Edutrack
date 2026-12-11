import type {
  AttendanceRecord,
  ClassScheduleSlot,
  Classroom,
  GradeCategory,
  GradeRecord,
  School,
  Student,
} from '../types/school';
import {
  calculateSemesterGpa,
  classifyAcademicRank,
  summarizeAttendance,
} from './academics';
import {
  calculateWeightedCategoryGpa,
  filterGradesForClassCategories,
  resolveClassGradeCategories,
} from './gradeCategories';

export type HierarchyLevel = 'schools' | 'classes' | 'students';

export interface HierarchyState {
  level: HierarchyLevel;
  schoolId: string | null;
  classId: string | null;
}

export interface SchoolHierarchySummary {
  school: School;
  classCount: number;
  studentCount: number;
  weeklyPeriods: number;
}

export interface ClassHierarchySummary {
  classroom: Classroom;
  studentCount: number;
  weeklyPeriods: number;
  attendanceRate: number;
  averageGpa: number;
}

export interface StudentRowSummary {
  student: Student;
  gpa: number;
  rank: string;
  attendanceRate: number;
  absences: number;
}

/**
 * Ensures the active hierarchy selection always points to valid, existing records.
 */
export function resolveHierarchySelection(
  selection: HierarchyState,
  schools: School[],
  classes: Classroom[],
): {
  level: HierarchyLevel;
  activeSchool: School | null;
  activeClass: Classroom | null;
} {
  if (!selection.schoolId) {
    return { level: 'schools', activeSchool: null, activeClass: null };
  }

  const activeSchool = schools.find((s) => s.id === selection.schoolId) ?? null;
  if (!activeSchool) {
    return { level: 'schools', activeSchool: null, activeClass: null };
  }

  if (!selection.classId || selection.level === 'classes') {
    return { level: 'classes', activeSchool, activeClass: null };
  }

  const activeClass =
    classes.find((c) => c.id === selection.classId && c.schoolId === activeSchool.id) ??
    null;

  if (!activeClass) {
    return { level: 'classes', activeSchool, activeClass: null };
  }

  return { level: 'students', activeSchool, activeClass };
}

/**
 * Builds per-school rollups (class count, student count, total weekly periods).
 */
export function buildSchoolSummaries(
  schools: School[],
  classes: Classroom[],
  students: Student[],
  schedules: ClassScheduleSlot[],
): SchoolHierarchySummary[] {
  return schools.map((school) => {
    const schoolClasses = classes.filter((c) => c.schoolId === school.id);
    const schoolStudents = students.filter((s) => s.schoolId === school.id);
    const weeklyPeriods = schedules
      .filter((slot) => slot.schoolId === school.id)
      .reduce((acc, slot) => acc + slot.periodsCount, 0);

    return {
      school,
      classCount: schoolClasses.length,
      studentCount: schoolStudents.length,
      weeklyPeriods,
    };
  });
}

/**
 * Builds per-class rollups strictly scoped to a single school.
 */
export function buildClassSummariesForSchool(
  schoolId: string,
  classes: Classroom[],
  students: Student[],
  attendance: AttendanceRecord[],
  grades: GradeRecord[],
  schedules: ClassScheduleSlot[],
  gradeCategories?: GradeCategory[],
): ClassHierarchySummary[] {
  const schoolClasses = classes.filter((c) => c.schoolId === schoolId);

  return schoolClasses.map((classroom) => {
    const classStudents = students.filter((s) => s.classId === classroom.id);
    const classAttendance = attendance.filter((a) => a.classId === classroom.id);
    const attSummary = summarizeAttendance(classAttendance);
    const classCats =
      gradeCategories && gradeCategories.length > 0
        ? resolveClassGradeCategories(classroom, gradeCategories)
        : null;

    const gpas = classStudents.map((stu) => {
      const stuGrades = grades.filter(
        (g) => g.studentId === stu.id && g.semester === 'HK1',
      );
      return classCats
        ? calculateWeightedCategoryGpa(stuGrades, classCats)
        : calculateSemesterGpa(stuGrades);
    });

    const averageGpa =
      gpas.length > 0
        ? Math.round((gpas.reduce((acc, v) => acc + v, 0) / gpas.length) * 100) / 100
        : 0;

    const weeklyPeriods = schedules
      .filter((slot) => slot.classId === classroom.id)
      .reduce((acc, slot) => acc + slot.periodsCount, 0);

    return {
      classroom,
      studentCount: classStudents.length,
      weeklyPeriods,
      attendanceRate: attSummary.attendanceRate,
      averageGpa,
    };
  });
}

/**
 * Builds student performance rows strictly scoped to a single classroom.
 */
export function buildStudentRowsForClass(
  classId: string,
  students: Student[],
  attendance: AttendanceRecord[],
  grades: GradeRecord[],
  classroom?: Classroom | null,
  gradeCategories?: GradeCategory[],
): StudentRowSummary[] {
  const classCats =
    classroom && gradeCategories && gradeCategories.length > 0
      ? resolveClassGradeCategories(classroom, gradeCategories)
      : null;

  return students
    .filter((s) => s.classId === classId)
    .map((student) => {
      const rawGrades = grades.filter(
        (g) => g.studentId === student.id && g.semester === 'HK1',
      );
      const stuGrades = classCats
        ? filterGradesForClassCategories(rawGrades, classCats)
        : rawGrades;
      const gpa = classCats
        ? calculateWeightedCategoryGpa(rawGrades, classCats)
        : calculateSemesterGpa(stuGrades);
      const rank = classifyAcademicRank(
        gpa,
        stuGrades.map((g) => g.averageScore),
      );
      const stuAtt = attendance.filter((a) => a.studentId === student.id);
      const attSummary = summarizeAttendance(stuAtt);

      return {
        student,
        gpa,
        rank,
        attendanceRate: attSummary.attendanceRate,
        absences: attSummary.absent + attSummary.excused,
      };
    });
}
