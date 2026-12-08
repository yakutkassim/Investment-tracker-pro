"""Run after `npx cap add android`: black status/nav bars, dark theme."""
import re, pathlib
p = pathlib.Path('android/app/src/main/res/values/styles.xml')
if not p.exists():
    print('styles.xml not found, skipping'); raise SystemExit
s = p.read_text()
extra = ('\n        <item name="android:statusBarColor">#000000</item>'
         '\n        <item name="android:navigationBarColor">#000000</item>'
         '\n        <item name="android:windowBackground">#000000</item>'
         '\n        <item name="android:windowLightStatusBar">false</item>')
if 'android:statusBarColor' not in s:
    s = re.sub(r'(<style name="AppTheme"[^>]*>)', r'\1' + extra, s, count=1)
    p.write_text(s); print('patched styles.xml')
