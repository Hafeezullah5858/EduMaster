# EduMaster role-based mobile applications

The Teacher, Student and Parent experiences share one Flutter codebase while having separate entry points:

```bash
flutter pub get
flutter run -t lib/main_teacher.dart --dart-define=API_BASE_URL=http://10.0.2.2:4000/api/v1
flutter run -t lib/main_student.dart --dart-define=API_BASE_URL=http://10.0.2.2:4000/api/v1
flutter run -t lib/main_parent.dart --dart-define=API_BASE_URL=http://10.0.2.2:4000/api/v1
```

For a physical device, set `API_BASE_URL` to a reachable HTTPS API host. The default is intended for the Android emulator. The API uses the school's slug, portal role, account identifier, and the individual access code issued by the school administrator.

## Current functional scope

- Shared login and role-specific entry points.
- Secure token persistence using Flutter Secure Storage.
- Student: profile, attendance, fee invoices, timetable, homework and exam results.
- Teacher: profile, assigned classes, timetable, homework list and homework publishing for assigned classes.
- Parent: linked children, attendance and fee invoice summaries.
- English/Urdu interface direction support.

## Not yet release-complete

- Teacher attendance-taking and marks-entry workflows.
- Student assignment submission and learning-material downloads.
- Parent-teacher messaging and push notifications.
- Offline data queue and conflict-safe synchronization.
- App-specific Android application IDs, iOS bundle IDs/schemes, signing, launcher assets, privacy disclosures and store release configuration.
- Admin mobile app; School Admin and Super Admin remain web portals in this product plan.

CI runs Flutter dependency resolution, formatting, analysis and widget tests. A successful CI run and signed Android/iOS release builds are required before calling these apps production-ready.
