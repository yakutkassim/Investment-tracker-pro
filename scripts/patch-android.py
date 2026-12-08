"""Run after `npx cap add android`: black status bar + nav bar with light icons."""
import re, pathlib, glob

# 1) Theme: black window, black bars
p = pathlib.Path('android/app/src/main/res/values/styles.xml')
if p.exists():
    s = p.read_text()
    items = ('\n        <item name="android:windowBackground">@android:color/black</item>'
             '\n        <item name="android:statusBarColor">@android:color/black</item>'
             '\n        <item name="android:navigationBarColor">@android:color/black</item>'
             '\n        <item name="android:windowLightStatusBar">false</item>'
             '\n        <item name="android:windowLightNavigationBar">false</item>')
    if 'android:statusBarColor' not in s:
        s = re.sub(r'(<style name="AppTheme"[^>]*>)', r'\1' + items, s, count=1)
        s = re.sub(r'(<style name="AppTheme\.NoActionBar"[^>]*>)', r'\1' + items, s, count=1)
        p.write_text(s)
        print('patched styles.xml')
else:
    print('styles.xml not found')

# 2) MainActivity: black decor view + light (white) system icons
for f in glob.glob('android/app/src/main/java/**/MainActivity.java', recursive=True):
    m = pathlib.Path(f)
    s = m.read_text()
    if 'setAppearanceLightStatusBars' in s:
        continue
    s = s.replace('public class MainActivity extends BridgeActivity {}', '''public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(android.os.Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        android.view.Window w = getWindow();
        w.getDecorView().setBackgroundColor(android.graphics.Color.BLACK);
        w.setStatusBarColor(android.graphics.Color.BLACK);
        w.setNavigationBarColor(android.graphics.Color.BLACK);
        androidx.core.view.WindowInsetsControllerCompat c = androidx.core.view.WindowCompat.getInsetsController(w, w.getDecorView());
        c.setAppearanceLightStatusBars(false);
        c.setAppearanceLightNavigationBars(false);
    }
}''')
    m.write_text(s)
    print('patched', f)
