"""Run after `npx cap add android`.
 - black status/navigation bars with light icons
 - R8 / ProGuard minify + obfuscation + resource shrinking for release builds
 - release signing from env vars, lint relaxed, backups disabled
"""
import re, pathlib, glob

def read(p): return pathlib.Path(p).read_text()
def write(p, s): pathlib.Path(p).write_text(s)

# 1) Theme: black window, black bars
p = 'android/app/src/main/res/values/styles.xml'
if pathlib.Path(p).exists():
    s = read(p)
    items = ('\n        <item name="android:windowBackground">@android:color/black</item>'
             '\n        <item name="android:statusBarColor">@android:color/black</item>'
             '\n        <item name="android:navigationBarColor">@android:color/black</item>'
             '\n        <item name="android:windowLightStatusBar">false</item>'
             '\n        <item name="android:windowLightNavigationBar">false</item>')
    if 'android:statusBarColor' not in s:
        s = re.sub(r'(<style name="AppTheme"[^>]*>)', r'\1' + items, s, count=1)
        s = re.sub(r'(<style name="AppTheme\.NoActionBar"[^>]*>)', r'\1' + items, s, count=1)
        # launch (splash) theme: black background so no white flash while the app starts
        launch = ('\n        <item name="android:windowBackground">@android:color/black</item>'
                  '\n        <item name="android:statusBarColor">@android:color/black</item>'
                  '\n        <item name="android:navigationBarColor">@android:color/black</item>'
                  '\n        <item name="windowSplashScreenBackground">@android:color/black</item>'
                  + ('' if 'postSplashScreenTheme' in s else '\n        <item name="postSplashScreenTheme">@style/AppTheme.NoActionBar</item>'))
        s = re.sub(r'(<style name="AppTheme\.NoActionBarLaunch"[^>]*>)', r'\1' + launch, s, count=1)
        write(p, s); print('patched styles.xml')

# 2) MainActivity: black decor view + light system icons
for f in glob.glob('android/app/src/main/java/**/MainActivity.java', recursive=True):
    s = read(f)
    if 'setAppearanceLightStatusBars' in s: continue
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
    write(f, s); print('patched', f)

# 3) build.gradle: R8 + shrink + signing + lint
p = 'android/app/build.gradle'
if pathlib.Path(p).exists():
    s = read(p)
    if 'KS_PASS' not in s:
        block = '''
    signingConfigs {
        release {
            storeFile file(System.getenv("KS_PATH") ?: "release.keystore")
            storePassword System.getenv("KS_PASS") ?: "android"
            keyAlias System.getenv("KS_ALIAS") ?: "release"
            keyPassword System.getenv("KS_PASS") ?: "android"
        }
    }
    lint {
        abortOnError false
        checkReleaseBuilds false
    }
'''
        s = re.sub(r'(\n\s*)buildTypes\s*\{', block + r'\1buildTypes {', s, count=1)
        s = re.sub(r'minifyEnabled\s*=?\s*false',
                   'minifyEnabled true\n            shrinkResources true\n            signingConfig signingConfigs.release', s, count=1)
        write(p, s); print('patched build.gradle')

# 4) ProGuard / R8 rules (keep Capacitor + plugins, obfuscate everything else)
rules = '''
# --- Germinate Tech: R8 rules ---
-keepattributes *Annotation*,Signature,InnerClasses,EnclosingMethod,JavascriptInterface
-keep class com.getcapacitor.** { *; }
-keep @com.getcapacitor.annotation.CapacitorPlugin public class * {
    @com.getcapacitor.annotation.PermissionCallback <methods>;
    @com.getcapacitor.annotation.ActivityCallback <methods>;
    @com.getcapacitor.PluginMethod public <methods>;
}
-keep class com.getcapacitor.community.database.sqlite.** { *; }
-keep class com.capacitorjs.plugins.** { *; }
-keepclassmembers class * { @android.webkit.JavascriptInterface <methods>; }
-dontwarn net.sqlcipher.**
-dontwarn net.zetetic.**
-dontwarn org.apache.**
-ignorewarnings
-repackageclasses ''
-renamesourcefileattribute SourceFile
'''
p = 'android/app/proguard-rules.pro'
s = read(p) if pathlib.Path(p).exists() else ''
if 'Germinate Tech: R8 rules' not in s:
    write(p, s + rules); print('wrote proguard rules')

# 5) Manifest: no cloud/adb backups of app data, no cleartext traffic
p = 'android/app/src/main/AndroidManifest.xml'
if pathlib.Path(p).exists():
    s = read(p)
    s = s.replace('android:allowBackup="true"', 'android:allowBackup="false"')
    if 'usesCleartextTraffic' not in s:
        s = s.replace('<application', '<application\n        android:usesCleartextTraffic="false"', 1)
    write(p, s); print('patched manifest')
