from pathlib import Path

root = Path(__file__).resolve().parents[2]
mobile = root / 'apps/mobile'
gradle = (mobile / 'android/app/build.gradle').read_text()
manifest = (mobile / 'android/app/src/main/AndroidManifest.xml').read_text()
debug_manifest = (mobile / 'android/app/src/debug/AndroidManifest.xml').read_text()
plist = (mobile / 'ios/Runner/Info.plist').read_text()
pbx = (mobile / 'ios/Runner.xcodeproj/project.pbxproj').read_text()
schemes = mobile / 'ios/Runner.xcodeproj/xcshareddata/xcschemes'
checks = {
    'Android defines separate Teacher Student and Parent product flavors': all(x in gradle for x in ['teacher {','student {','parent {','applicationIdSuffix']),
    'Android flavor names are branded separately': all(x in gradle for x in ['EduMaster Teacher','EduMaster Student','EduMaster Parent']),
    'Android release manifest has internet permission and resource app name': 'android.permission.INTERNET' in manifest and 'android:label="@string/app_name"' in manifest,
    'cleartext HTTP is permitted only in Android debug manifest': 'android:usesCleartextTraffic="true"' in debug_manifest and 'usesCleartextTraffic' not in manifest,
    'iOS display name is branded': '<string>EduMaster</string>' in plist,
    'iOS has separate bundle IDs for all three portal apps': all(f'com.edumaster.edumaster.{x}' in pbx for x in ['teacher','student','parent']),
    'iOS has shared role-specific Xcode schemes': all((schemes / f'{x}.xcscheme').exists() for x in ['teacher','student','parent']),
}
for label, ok in checks.items():
    print(('PASS' if ok else 'FAIL') + ': ' + label)
failed = [label for label, ok in checks.items() if not ok]
print(f'{len(checks) - len(failed)}/{len(checks)} checks passed')
raise SystemExit(1 if failed else 0)
