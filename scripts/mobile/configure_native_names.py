from pathlib import Path

root = Path(__file__).resolve().parents[2]
mobile = root / "apps/mobile"
manifest = mobile / "android/app/src/main/AndroidManifest.xml"
if manifest.exists():
    text = manifest.read_text()
    text = text.replace('android:label="edumaster"', 'android:label="EduMaster"')
    manifest.write_text(text)

info = mobile / "ios/Runner/Info.plist"
if info.exists():
    text = info.read_text()
    if "<key>CFBundleDisplayName</key>" in text:
        import re
        text = re.sub(r'(<key>CFBundleDisplayName</key>\s*<string>).*?(</string>)', r'\1EduMaster\2', text, count=1)
    else:
        text = text.replace("<dict>", "<dict>\n\t<key>CFBundleDisplayName</key>\n\t<string>EduMaster</string>", 1)
    info.write_text(text)
