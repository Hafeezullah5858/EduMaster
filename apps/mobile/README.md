# EduMaster role-based mobile applications

The Teacher, Student and Parent experiences share one Flutter codebase while having separate entry points:

```bash
flutter pub get
flutter run --flavor teacher -t lib/main_teacher.dart --dart-define=API_BASE_URL=https://YOUR_API_HOST/api/v1
flutter run --flavor student -t lib/main_student.dart --dart-define=API_BASE_URL=https://YOUR_API_HOST/api/v1
flutter run --flavor parent -t lib/main_parent.dart --dart-define=API_BASE_URL=https://YOUR_API_HOST/api/v1
```

For Android emulator development, the default API host is `http://10.0.2.2:4000/api/v1`. For a physical device, set `API_BASE_URL` to the reachable HTTPS API host. Android flavors and iOS schemes now build separate Teacher, Student and Parent apps. Provisional identifiers are `com.edumaster.edumaster.teacher`, `com.edumaster.edumaster.student` and `com.edumaster.edumaster.parent`; confirm final identifiers before store submission. Portal login requires the school slug, role, account identifier and the individual access code issued by the school administrator.

## Current functional scope

- Shared role-specific login, secure token storage and English/Urdu direction support.
- Student: profile, attendance, fee invoices and payment summaries, assigned route/vehicle/driver/pickup-point details, timetable, homework, submission status, numeric homework marks/teacher feedback, exam results and in-app notifications.
- Student offline support: encrypted local cache for portal data (up to seven days), offline homework submission queue and sync on the next app refresh/reopen after connectivity returns. Account switching clears the previous account's cached data and queue; sign-out removes the active session while retaining encrypted same-account cache and pending work.
- Teacher: profile, assigned classes, timetable, homework publishing/review and numeric grading, in-app notifications for homework submissions/grading, attendance entry with encrypted offline queue/sync, marks entry and guardian messaging.
- Parent: linked children, each child's timetable, homework/submission/grade status, exam results, attendance, fee invoice/payment summaries, assigned route/vehicle/driver/pickup-point details, teacher messaging, notifications and announcements.
- School announcements: role- and class-targeted in-app feed for Student, Teacher and Parent portals.
- No SMS, WhatsApp, paid push provider or external notification service is used.

## Remaining release work

- Student and Parent UI refinements and full end-to-end verification of all role-specific workflows.
- Student file/attachment submission and learning-material download workflows.
- Offline conflict/retry UX and manual queue recovery for server-side validation failures (both Student homework and Teacher attendance queues are currently synced on refresh/reopen).
- Final Android application IDs/iOS bundle IDs must be confirmed; release signing, launcher branding/assets, privacy disclosures and store release configuration remain outstanding.
- Real PostgreSQL migration and DB-backed API integration/E2E verification. No production server/domain is configured in this repository yet.

CI runs Flutter dependency resolution, static analysis and widget tests alongside API/web builds and admin regression checks. Signed Android/iOS release builds and live-backend verification are required before calling these apps production-ready.

## Android release signing (required before distribution)

Debug APKs are for testing only. Release builds are signed only with the app owner's private upload keystore; the Gradle configuration deliberately refuses to package a Teacher, Student or Parent release APK/AAB when signing is missing.

Create a private keystore and keep a secure backup. Never commit the keystore or passwords. Configure either:

- `apps/mobile/android/key.properties` (this file is gitignored):
  ```properties
  storeFile=/absolute/path/to/edumaster-upload-key.jks
  storePassword=YOUR_STORE_PASSWORD
  keyAlias=YOUR_KEY_ALIAS
  keyPassword=YOUR_KEY_PASSWORD
  ```
- Or the environment variables `ANDROID_KEYSTORE_PATH`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` and `ANDROID_KEY_PASSWORD` in a trusted build runner.

After the credentials are configured, build each signed APK from `apps/mobile`:

```bash
flutter build apk --release --flavor teacher -t lib/main_teacher.dart --dart-define=API_BASE_URL=https://YOUR_API_HOST/api/v1
flutter build apk --release --flavor student -t lib/main_student.dart --dart-define=API_BASE_URL=https://YOUR_API_HOST/api/v1
flutter build apk --release --flavor parent -t lib/main_parent.dart --dart-define=API_BASE_URL=https://YOUR_API_HOST/api/v1
```

The same signing identity must be preserved for every future update of each app. Do not generate a new keystore for an update.
