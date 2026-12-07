# Security Specification — SiWali (Administrasi Wali Kelas)

## 1. Data Invariants & Relationship Mapping

Master Source of Truth: `/users/{userId}` where `ownerId == request.auth.uid` and `userId == request.auth.uid`.

All subcollections belong strictly to the authenticated, email-verified homeroom teacher who owns `/users/{userId}`:
- `/users/{userId}/settings/{settingId}` — School identity, logo, level, class name, period, theme.
- `/users/{userId}/students/{studentId}` — Student PII & parent/guardian PII. Isolated to owner only.
- `/users/{userId}/subjects/{subjectId}` — Customizable school subjects & KKM thresholds.
- `/users/{userId}/schedules/{scheduleId}` — Weekly class lesson timetable.
- `/users/{userId}/attendance/{attendanceId}` — Daily attendance entry; requires parent `students/{studentId}` to exist on create.
- `/users/{userId}/notes/{noteId}` — Student development note; requires parent `students/{studentId}` to exist on create.
- `/users/{userId}/violations/{violationId}` — Violation & coaching record; requires parent `students/{studentId}` to exist on create. Terminal status `Selesai` locked against edits except by bootstrapped admin.
- `/users/{userId}/achievements/{achievementId}` — Student achievement; requires parent `students/{studentId}` to exist on create.
- `/users/{userId}/grades/{gradeId}` — Student grade recap; requires both `students/{studentId}` and `subjects/{subjectId}` to exist on create.

## 2. "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)

1. **Unauthenticated read of students**: `GET /users/uidA/students/stu1` with `auth == null`.
2. **Cross-tenant PII read**: `GET /users/uidA/students/stu1` as authenticated user `uidB`.
3. **Unverified email write**: `CREATE /users/uidA/students/stu1` with `email_verified: false`.
4. **Identity spoofing (`ownerId` hijack)**: `CREATE /users/uidA/students/stu1` with `ownerId: "uidB"`.
5. **Shadow / Ghost field injection**: `CREATE /users/uidA/students/stu1` with extra key `isAdmin: true`.
6. **Path ID poisoning (>128 chars or invalid chars)**: `CREATE /users/uidA/students/bad$id..123`.
7. **Orphaned attendance record**: `CREATE /users/uidA/attendance/2026-12-07_missing` referencing nonexistent `studentId`.
8. **Orphaned grade record**: `CREATE /users/uidA/grades/g1` referencing nonexistent `subjectId`.
9. **Immutable field mutation**: `UPDATE /users/uidA/students/stu1` attempting to alter `ownerId` or `createdAt`.
10. **Client-spoofed timestamp**: `CREATE /users/uidA/notes/n1` where `createdAt != request.time`.
11. **Value poisoning / oversized string**: `UPDATE /users/uidA/settings/default` with `schoolName` > 160 chars or `logoUrl` using `javascript:alert(1)`.
12. **Terminal state mutation / invalid score**: `UPDATE /users/uidA/grades/g1` with `finalScore: 999` or updating `violations/v1` after status `Selesai` (non-admin).

## 3. Red Team Audit Matrix

- Shadow Update Test: Every `create` checks `hasAll` + `hasOnly`; every `update` uses action-based `affectedKeys().hasOnly(...)` + full `isValid[Entity](incoming())`.
- Email Spoofing Test: `isVerifiedOwner` and `isAdmin` both mandate `request.auth.token.email_verified == true`.
- PII Blanket Test: Zero blanket `isSignedIn()` rules; every collection under `/users/{userId}` requires `isOwner(userId)` + parent doc Master Gate.
- Query Trust Test: Every `allow list` explicitly checks `existing().ownerId == request.auth.uid` AND `isParentOwner(userId)`.
- URL/Image XSS Guard: `logoUrl` and `photoUrl` allow only empty string, relative `/src/assets/...`, `https://...`, or `data:image/(jpeg|png|webp);base64,...` within `<= 60000` bytes.
