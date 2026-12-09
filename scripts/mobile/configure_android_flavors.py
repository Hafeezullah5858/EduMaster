from pathlib import Path

root = Path(__file__).resolve().parents[2]
mobile = root / "apps/mobile"
gradle = mobile / "android/app/build.gradle"
manifest = mobile / "android/app/src/main/AndroidManifest.xml"
strings = mobile / "android/app/src/main/res/values/strings.xml"

if gradle.exists():
    source = gradle.read_text()
    if "productFlavors {" not in source:
        flavors = """
    flavorDimensions "portal"
    productFlavors {
        teacher {
            dimension "portal"
            applicationIdSuffix ".teacher"
            resValue "string", "app_name", "EduMaster Teacher"
        }
        student {
            dimension "portal"
            applicationIdSuffix ".student"
            resValue "string", "app_name", "EduMaster Student"
        }
        parent {
            dimension "portal"
            applicationIdSuffix ".parent"
            resValue "string", "app_name", "EduMaster Parent"
        }
    }

"""
        source = source.replace("    buildTypes {", flavors + "    buildTypes {", 1)
        gradle.write_text(source)

if manifest.exists():
    source = manifest.read_text().replace('android:label="EduMaster"', 'android:label="@string/app_name"').replace('android:label="edumaster"', 'android:label="@string/app_name"')
    manifest.write_text(source)

strings.parent.mkdir(parents=True, exist_ok=True)
if not strings.exists():
    strings.write_text('''<?xml version="1.0" encoding="utf-8"?>
<resources>
    <string name="app_name">EduMaster</string>
</resources>
''')
