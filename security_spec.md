# Security Specification — EduTrack VN Firestore Rules

## 1. Data Invariants & Relationship Mapping
- **Master RBAC Truth**: Admin status is verified ONLY via `exists(/databases/$(database)/documents/admins/$(request.auth.uid))` or the bootstrapped verified owner email (`request.auth.token.email == 'ducnm.2609@gmail.com' && request.auth.token.email_verified == true`). Client-supplied roles cannot escalate to `admin`.
- **PII Isolation**: User email, phone number, linked student IDs, and assigned class IDs reside exclusively in `/users/{userId}/private/{docId}` and are readable/writable ONLY by `request.auth.uid == userId` or `isAdmin()`.
- **Parent-Child Relational Integrity**:
  - Every `Classroom` must reference an existing `School`.
  - Every `Student` must reference an existing `School` and `Classroom`.
  - Every `AttendanceRecord` and `GradeRecord` must reference an existing `School`, `Classroom`, and `Student`.
- **Role-Scoped Reads (Zero Blanket List)**:
  - `students`: readable only by `isAdmin()`, the assigned `homeroomTeacherUid`, or the linked `parentUid`.
  - `attendance`: readable only by `isAdmin()`, `homeroomTeacherUid`, `recordedBy`, or `parentUid`.
  - `grades`: readable only by `isAdmin()`, `teacherUid`, or `parentUid`.
- **Immutable & Temporal Fields**: `createdBy` / `uid` / `createdAt` cannot be modified after creation. `createdAt == request.time` on create; `updatedAt == request.time` on update.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Self-Assigned Admin Escalation**: Regular user writes `{ uid: self, role: "admin" }` to `/users/{uid}` -> DENIED.
2. **Admin Collection Injection**: Non-admin creates `/admins/{self}` -> DENIED.
3. **Email Spoofing (Unverified Email)**: Request with `email: "ducnm.2609@gmail.com"` and `email_verified: false` attempts admin write -> DENIED.
4. **Shadow Ghost Field on School Create**: Admin sends `{ ...validSchool, isVerified: true }` -> DENIED (`hasOnly` gate).
5. **PII Blanket Read**: Teacher/Parent calls `get` on `/users/{otherUid}/private/info` -> DENIED.
6. **ID Poisoning**: Creating `/schools/../../etc/passwd` or 500-char ID -> DENIED (`isValidId`).
7. **Orphaned Classroom**: Creating a class referencing non-existent `schoolId: "school_ghost"` -> DENIED (`exists` check).
8. **Score Value Poisoning**: Teacher updates `grades/{id}` setting `examScore: 999` or string `"A+"` -> DENIED (`isValidGradeRecord`).
9. **Parent Tampering with Grades**: Parent attempts `update` on `/grades/{id}` -> DENIED.
10. **Cross-Parent Attendance Scraping**: Parent lists `/attendance` without `parentUid == request.auth.uid` -> DENIED.
11. **Timestamp Forgery**: Creating attendance with client-forged `createdAt` != `request.time` -> DENIED.
12. **Terminal Archive Modification**: Non-admin attempts update on archived school or mutating immutable `createdBy` -> DENIED.
