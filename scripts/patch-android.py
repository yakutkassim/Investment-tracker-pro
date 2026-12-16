"""Run after `npx cap add android` (before `cap sync`). Single self-contained file.

Security switches (block vs warn) are in the SecurityConfig template below: BLOCK_ON_ROOT, BLOCK_ON_CLONE, ...

 - black status/launch theme (no white flash)
 - R8 / ProGuard minify + obfuscation + resource shrinking, release signing from env
 - native security layer: Keystore vault plugin, RASP guard, hardened WebView
 - manifest hardening: no backups, no cleartext, data extraction rules
"""
import glob, json, pathlib, re, sys

def read(p): return pathlib.Path(p).read_text()
def write(p, s):
    pathlib.Path(p).parent.mkdir(parents=True, exist_ok=True)
    pathlib.Path(p).write_text(s)

# ── native Java sources (written into the Android project) ──
TEMPLATES = {
    'MainActivity': r"""package __PKG__;

import android.app.AlertDialog;
import android.graphics.Color;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.widget.Toast;

import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;

import com.getcapacitor.BridgeActivity;

import java.util.Locale;

public class MainActivity extends BridgeActivity {
    private boolean locked = false;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(SecureVaultPlugin.class);
        super.onCreate(savedInstanceState);

        Window w = getWindow();
        w.getDecorView().setBackgroundColor(Color.BLACK);
        w.setStatusBarColor(Color.BLACK);
        w.setNavigationBarColor(Color.BLACK);
        WindowInsetsControllerCompat c = WindowCompat.getInsetsController(w, w.getDecorView());
        c.setAppearanceLightStatusBars(false);
        c.setAppearanceLightNavigationBars(false);
        if (SecurityConfig.BLOCK_SCREENSHOTS) {
            w.setFlags(WindowManager.LayoutParams.FLAG_SECURE, WindowManager.LayoutParams.FLAG_SECURE);
        }

        hardenWebView();

        SecurityGuard.Result r = SecurityGuard.scan(this);
        if (r.blocked()) { lockDown(); return; }
        if (!r.warnings.isEmpty()) {
            Toast.makeText(this, isSwahili()
                    ? "Tahadhari: mazingira ya simu hayako salama kabisa."
                    : "Warning: this device environment is not fully secure.", Toast.LENGTH_LONG).show();
        }
        SecurityGuard.startWatchdog(this);
    }

    @Override
    public void onResume() {
        super.onResume();
        if (!locked && SecurityGuard.scan(this).blocked()) lockDown();
    }

    private boolean isSwahili() {
        return "sw".equals(Locale.getDefault().getLanguage());
    }

    private void hardenWebView() {
        try {
            WebView.setWebContentsDebuggingEnabled(false);
            if (getBridge() == null || getBridge().getWebView() == null) return;
            WebSettings s = getBridge().getWebView().getSettings();
            s.setAllowFileAccess(false);
            s.setAllowFileAccessFromFileURLs(false);
            s.setAllowUniversalAccessFromFileURLs(false);
            s.setGeolocationEnabled(false);
            s.setJavaScriptCanOpenWindowsAutomatically(false);
        } catch (Throwable ignored) { }
    }

    /** Stops the web content, shows a message and closes the app. Safe to call from any thread. */
    void lockDown() {
        runOnUiThread(() -> {
            if (locked) return;
            locked = true;
            try {
                if (getBridge() != null && getBridge().getWebView() != null) {
                    WebView wv = getBridge().getWebView();
                    wv.stopLoading();
                    wv.loadUrl("about:blank");
                    wv.setVisibility(View.GONE);
                }
            } catch (Throwable ignored) { }
            boolean sw = isSwahili();
            try {
                new AlertDialog.Builder(this)
                        .setTitle(sw ? "Tahadhari ya usalama" : "Security alert")
                        .setMessage(sw
                                ? "Programu hii imebadilishwa au inaendeshwa katika mazingira yasiyo salama. Kwa usalama wako itafungwa."
                                : "This app was modified or is running in an unsafe environment. For your safety it will close.")
                        .setCancelable(false)
                        .setPositiveButton("OK", (d, which) -> {
                            finishAndRemoveTask();
                            android.os.Process.killProcess(android.os.Process.myPid());
                        })
                        .show();
            } catch (Throwable t) {
                finishAndRemoveTask();
                android.os.Process.killProcess(android.os.Process.myPid());
            }
        });
    }
}
""",
    'SecurityGuard': r"""package __PKG__;

import android.app.Activity;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.content.res.AssetManager;
import android.os.Build;
import android.os.Debug;
import android.os.Process;

import java.io.BufferedReader;
import java.io.File;
import java.io.FileReader;
import java.io.IOException;
import java.io.InputStream;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Random;
import java.util.regex.Pattern;

/** Runtime application self-protection (RASP). All checks fail open except the signature check. */
final class SecurityGuard {
    private SecurityGuard() { }

    static final class Result {
        final List<String> critical = new ArrayList<>();
        final List<String> warnings = new ArrayList<>();
        boolean blocked() { return !critical.isEmpty(); }
    }

    private static final String[] ROOT_FILES = {
        "/system/bin/su", "/system/xbin/su", "/sbin/su", "/su/bin/su", "/system/sd/xbin/su",
        "/system/bin/failsafe/su", "/data/local/xbin/su", "/data/local/bin/su", "/data/local/su",
        "/system/app/Superuser.apk", "/sbin/magisk", "/data/adb/magisk", "/data/adb/modules",
        "/system/xbin/busybox", "/cache/magisk.log"
    };
    private static final String[] ROOT_PACKAGES = {
        "com.topjohnwu.magisk", "io.github.vvb2060.magisk", "eu.chainfire.supersu", "com.koushikdutta.superuser",
        "com.noshufou.android.su", "com.thirdparty.superuser", "com.kingroot.kinguser", "com.kingo.root",
        "me.phh.superuser", "com.devadvance.rootcloak", "com.zachspong.temprootremovejb", "com.ramdroid.appquarantine"
    };
    private static final String[] HOOK_MARKERS = {
        "frida", "linjector", "libsubstrate", "xposed", "lsposed", "edxposed", "libriru", "zygisk"
    };
    private static final String[] HOOK_CLASSES = {
        "de.robv.android.xposed", "com.saurik.substrate", "org.lsposed", "com.elderdrivers.riru"
    };
    private static final String[] ALLOWED_INSTALLERS = {
        "com.android.vending", "com.google.android.packageinstaller", "com.android.packageinstaller",
        "com.samsung.android.packageinstaller", "com.miui.packageinstaller", "com.sec.android.app.samsungapps",
        "com.huawei.appmarket", "com.amazon.venezia", "com.xiaomi.mipicks", "com.heytap.market",
        "com.oppo.market", "com.vivo.appstore", "com.transsion.phonemaster", "com.android.shell"
    };

    private static void flag(Result r, boolean block, String code) {
        if (block) r.critical.add(code); else r.warnings.add(code);
    }

    static Result scan(Activity a) {
        Result r = new Result();
        try { if (!signatureOk(a)) flag(r, SecurityConfig.BLOCK_ON_TAMPER, "signature"); }
        catch (Throwable t) { if (SecurityConfig.cert().length() > 0) flag(r, SecurityConfig.BLOCK_ON_TAMPER, "signature-error"); }
        try { if (!assetsOk(a)) flag(r, SecurityConfig.BLOCK_ON_TAMPER, "assets"); } catch (Throwable ignored) { }
        try { if (isCloned(a)) flag(r, SecurityConfig.BLOCK_ON_CLONE, "clone"); } catch (Throwable ignored) { }
        try { if (isRooted(a)) flag(r, SecurityConfig.BLOCK_ON_ROOT, "root"); } catch (Throwable ignored) { }
        try { if (isDebugged(a)) flag(r, SecurityConfig.BLOCK_ON_DEBUG, "debug"); } catch (Throwable ignored) { }
        try { if (isHooked()) flag(r, SecurityConfig.BLOCK_ON_HOOK, "hook"); } catch (Throwable ignored) { }
        try { if (isEmulator()) flag(r, SecurityConfig.BLOCK_ON_EMULATOR, "emulator"); } catch (Throwable ignored) { }
        try { if (!installerOk(a)) flag(r, SecurityConfig.BLOCK_ON_INSTALLER, "installer"); } catch (Throwable ignored) { }
        return r;
    }

    /** Re-checks the live-attack signals every few seconds on a background thread. */
    static void startWatchdog(final MainActivity a) {
        Thread t = new Thread(() -> {
            Random rnd = new Random();
            while (!a.isFinishing()) {
                try { Thread.sleep(7000 + rnd.nextInt(5000)); } catch (InterruptedException e) { return; }
                boolean bad = false;
                try { bad = (SecurityConfig.BLOCK_ON_DEBUG && isDebugged(a)) || (SecurityConfig.BLOCK_ON_HOOK && (isHooked() || fridaPort())); }
                catch (Throwable ignored) { }
                if (bad) { a.lockDown(); return; }
            }
        }, "sg-watch");
        t.setDaemon(true);
        t.start();
    }

    /* ───── signature / integrity ───── */

    private static String hex(byte[] b) {
        StringBuilder sb = new StringBuilder();
        for (byte x : b) sb.append(String.format("%02X", x));
        return sb.toString();
    }

    @SuppressWarnings("deprecation")
    private static boolean signatureOk(Activity a) throws Exception {
        String expected = SecurityConfig.cert();
        if (expected.length() == 0) return true; // unsealed local build
        PackageManager pm = a.getPackageManager();
        Signature[] sigs;
        if (Build.VERSION.SDK_INT >= 28) {
            PackageInfo pi = pm.getPackageInfo(a.getPackageName(), PackageManager.GET_SIGNING_CERTIFICATES);
            sigs = pi.signingInfo.getApkContentsSigners();
        } else {
            PackageInfo pi = pm.getPackageInfo(a.getPackageName(), PackageManager.GET_SIGNATURES);
            sigs = pi.signatures;
        }
        if (sigs == null || sigs.length != 1) return false;
        String got = hex(MessageDigest.getInstance("SHA-256").digest(sigs[0].toByteArray()));
        return got.equalsIgnoreCase(expected);
    }

    private static boolean assetsOk(Activity a) throws Exception {
        String expected = SecurityConfig.assets();
        if (expected.length() == 0) return true;
        AssetManager am = a.getAssets();
        List<String> files = new ArrayList<>();
        walk(am, "public", files);
        Collections.sort(files);
        MessageDigest md = MessageDigest.getInstance("SHA-256");
        byte[] buf = new byte[16384];
        for (String rel : files) {
            InputStream in;
            try { in = am.open("public/" + rel); } catch (IOException e) { continue; }
            try {
                md.update(rel.getBytes("UTF-8"));
                md.update((byte) 0);
                int n;
                while ((n = in.read(buf)) > 0) md.update(buf, 0, n);
                md.update((byte) 0);
            } finally { in.close(); }
        }
        return hex(md.digest()).equalsIgnoreCase(expected);
    }

    private static void walk(AssetManager am, String dir, List<String> out) throws IOException {
        String[] kids = am.list(dir);
        if (kids == null) return;
        for (String k : kids) {
            String path = dir + "/" + k;
            String[] sub = am.list(path);
            if (sub != null && sub.length > 0) walk(am, path, out);
            else out.add(path.substring("public/".length()));
        }
    }

    /* ───── environment checks ───── */

    private static boolean isCloned(Activity a) {
        String pkg = a.getPackageName();
        if (!SecurityConfig.PACKAGE.equals(pkg)) return true;               // repackaged under another name
        if (Process.myUid() / 100000 != 0) return true;                      // secondary user / dual app / work profile
        String dir = a.getFilesDir().getAbsolutePath();
        return !dir.matches("^/data/(user/\\d+|data)/" + Pattern.quote(pkg) + "/files$"); // parallel-space style paths
    }

    private static boolean isRooted(Activity a) {
        String tags = Build.TAGS;
        if (tags != null && tags.contains("test-keys")) return true;
        for (String p : ROOT_FILES) if (new File(p).exists()) return true;
        PackageManager pm = a.getPackageManager();
        for (String p : ROOT_PACKAGES) {
            try { pm.getPackageInfo(p, 0); return true; } catch (PackageManager.NameNotFoundException ignored) { }
        }
        return false;
    }

    private static boolean isDebugged(Activity a) {
        if (Debug.isDebuggerConnected() || Debug.waitingForDebugger()) return true;
        if ((a.getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0) return true;
        try (BufferedReader br = new BufferedReader(new FileReader("/proc/self/status"))) {
            String line;
            while ((line = br.readLine()) != null) {
                if (line.startsWith("TracerPid:")) return Integer.parseInt(line.substring(10).trim()) > 0;
            }
        } catch (Throwable ignored) { }
        return false;
    }

    private static boolean isHooked() {
        try (BufferedReader br = new BufferedReader(new FileReader("/proc/self/maps"))) {
            String line;
            while ((line = br.readLine()) != null) {
                String l = line.toLowerCase();
                for (String m : HOOK_MARKERS) if (l.contains(m)) return true;
            }
        } catch (Throwable ignored) { }
        try { Class.forName("de.robv.android.xposed.XposedBridge"); return true; } catch (Throwable ignored) { }
        for (StackTraceElement e : new Throwable().getStackTrace()) {
            String cn = e.getClassName();
            for (String h : HOOK_CLASSES) if (cn.contains(h)) return true;
        }
        return false;
    }

    private static boolean fridaPort() {
        Socket s = new Socket();
        try { s.connect(new InetSocketAddress("127.0.0.1", 27042), 120); return true; }
        catch (Throwable e) { return false; }
        finally { try { s.close(); } catch (Throwable ignored) { } }
    }

    private static boolean isEmulator() {
        String fp = Build.FINGERPRINT == null ? "" : Build.FINGERPRINT;
        String model = Build.MODEL == null ? "" : Build.MODEL;
        String hw = Build.HARDWARE == null ? "" : Build.HARDWARE;
        String prod = Build.PRODUCT == null ? "" : Build.PRODUCT;
        return fp.startsWith("generic") || fp.startsWith("unknown") || model.contains("google_sdk")
                || model.contains("Emulator") || model.contains("Android SDK built for")
                || (Build.MANUFACTURER != null && Build.MANUFACTURER.contains("Genymotion"))
                || hw.contains("goldfish") || hw.contains("ranchu") || prod.contains("sdk_gphone") || prod.contains("vbox86");
    }

    @SuppressWarnings("deprecation")
    private static boolean installerOk(Activity a) {
        String inst;
        try {
            PackageManager pm = a.getPackageManager();
            inst = Build.VERSION.SDK_INT >= 30
                    ? pm.getInstallSourceInfo(a.getPackageName()).getInstallingPackageName()
                    : pm.getInstallerPackageName(a.getPackageName());
        } catch (Throwable t) { return true; }
        if (inst == null) return true; // adb or unknown source
        for (String ok : ALLOWED_INSTALLERS) if (ok.equals(inst)) return true;
        return false;
    }
}
""",
    'SecurityConfig': r"""package __PKG__;

/** Generated by scripts/patch-android.py and sealed by scripts/seal-android.py. Do not edit by hand. */
final class SecurityConfig {
    private SecurityConfig() { }

    // What happens when a check fails: true = close the app, false = only warn.
    static final boolean BLOCK_ON_TAMPER = true;     // wrong signature, changed web files, changed package name
    static final boolean BLOCK_ON_ROOT = true;
    static final boolean BLOCK_ON_DEBUG = true;      // debugger attached or debuggable build
    static final boolean BLOCK_ON_HOOK = true;       // Frida / Xposed / Substrate / Magisk modules
    static final boolean BLOCK_ON_CLONE = true;      // dual apps, parallel space, secondary users
    static final boolean BLOCK_ON_EMULATOR = false;
    static final boolean BLOCK_ON_INSTALLER = false; // installed by an unknown app store
    static final boolean BLOCK_SCREENSHOTS = false;  // true = FLAG_SECURE (also blocks your own screenshots)

    static final String PACKAGE = "__APPID__";

    private static final int[] CERT = { __CERT__ };
    private static final int[] ASSETS = { __ASSETS__ };

    static String cert() { return dec(CERT); }
    static String assets() { return dec(ASSETS); }

    private static String dec(int[] a) {
        StringBuilder sb = new StringBuilder();
        for (int v : a) sb.append((char) (v ^ 0x5A));
        return sb.toString();
    }
}
""",
    'Vault': r"""package __PKG__;

import android.os.Build;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;

import java.nio.charset.StandardCharsets;
import java.security.KeyStore;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/** AES-256-GCM encryption with a non-exportable key kept in the Android Keystore (StrongBox when available). */
final class Vault {
    private static final String PROVIDER = "AndroidKeyStore";
    private static final String ALIAS = "itp_master_key_v1";
    private static final int IV_LEN = 12;

    private Vault() { }

    private static SecretKey generate(boolean strongBox) throws Exception {
        KeyGenerator kg = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, PROVIDER);
        KeyGenParameterSpec.Builder b = new KeyGenParameterSpec.Builder(
                ALIAS, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setKeySize(256)
                .setRandomizedEncryptionRequired(true);
        if (strongBox && Build.VERSION.SDK_INT >= 28) b.setIsStrongBoxBacked(true);
        kg.init(b.build());
        return kg.generateKey();
    }

    private static synchronized SecretKey key() throws Exception {
        KeyStore ks = KeyStore.getInstance(PROVIDER);
        ks.load(null);
        if (ks.containsAlias(ALIAS)) {
            java.security.Key k = ks.getKey(ALIAS, null);
            if (k instanceof SecretKey) return (SecretKey) k;
        }
        if (Build.VERSION.SDK_INT >= 28) {
            try { return generate(true); } catch (Exception ignored) { /* no StrongBox: use the TEE */ }
        }
        return generate(false);
    }

    static boolean ready() {
        try { return key() != null; } catch (Throwable t) { return false; }
    }

    static String encrypt(String plain) throws Exception {
        Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
        c.init(Cipher.ENCRYPT_MODE, key());
        byte[] iv = c.getIV();
        byte[] ct = c.doFinal(plain.getBytes(StandardCharsets.UTF_8));
        byte[] out = new byte[iv.length + ct.length];
        System.arraycopy(iv, 0, out, 0, iv.length);
        System.arraycopy(ct, 0, out, iv.length, ct.length);
        return Base64.encodeToString(out, Base64.NO_WRAP);
    }

    static String decrypt(String b64) throws Exception {
        byte[] in = Base64.decode(b64, Base64.NO_WRAP);
        if (in.length <= IV_LEN) throw new IllegalArgumentException("bad data");
        Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
        c.init(Cipher.DECRYPT_MODE, key(), new GCMParameterSpec(128, in, 0, IV_LEN));
        byte[] pt = c.doFinal(in, IV_LEN, in.length - IV_LEN);
        return new String(pt, StandardCharsets.UTF_8);
    }
}
""",
    'SecureVaultPlugin': r"""package __PKG__;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "SecureVault")
public class SecureVaultPlugin extends Plugin {

    @PluginMethod
    public void status(PluginCall call) {
        JSObject r = new JSObject();
        r.put("ok", Vault.ready());
        call.resolve(r);
    }

    @PluginMethod
    public void encrypt(PluginCall call) {
        String data = call.getString("data");
        if (data == null) { call.reject("no data"); return; }
        try {
            JSObject r = new JSObject();
            r.put("data", Vault.encrypt(data));
            call.resolve(r);
        } catch (Exception e) {
            call.reject("encrypt failed");
        }
    }

    @PluginMethod
    public void decrypt(PluginCall call) {
        String data = call.getString("data");
        if (data == null) { call.reject("no data"); return; }
        try {
            JSObject r = new JSObject();
            r.put("data", Vault.decrypt(data));
            call.resolve(r);
        } catch (Exception e) {
            call.reject("decrypt failed");
        }
    }
}
""",
}

app_id = json.loads(read('capacitor.config.json'))['appId']

# ── 1) theme: black window / bars / splash ─────────────────────────────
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
        launch = ('\n        <item name="android:windowBackground">@android:color/black</item>'
                  '\n        <item name="android:statusBarColor">@android:color/black</item>'
                  '\n        <item name="android:navigationBarColor">@android:color/black</item>'
                  '\n        <item name="windowSplashScreenBackground">@android:color/black</item>'
                  + ('' if 'postSplashScreenTheme' in s else '\n        <item name="postSplashScreenTheme">@style/AppTheme.NoActionBar</item>'))
        s = re.sub(r'(<style name="AppTheme\.NoActionBarLaunch"[^>]*>)', r'\1' + launch, s, count=1)
        write(p, s); print('patched styles.xml')

# ── 2) native security sources ────────────────────────────────────────
mains = glob.glob('android/app/src/main/java/**/MainActivity.java', recursive=True)
if not mains:
    print('ERROR: MainActivity.java not found'); sys.exit(1)
java_dir = pathlib.Path(mains[0]).parent
pkg = re.search(r'^package\s+([\w.]+);', read(mains[0]), re.M).group(1)

def tpl(name, **kw):
    s = TEMPLATES[name.replace('.java', '')].replace('__PKG__', pkg)
    for k, v in kw.items(): s = s.replace(k, v)
    return s

write(java_dir / 'MainActivity.java', tpl('MainActivity.java'))
write(java_dir / 'SecurityGuard.java', tpl('SecurityGuard.java'))
write(java_dir / 'SecurityConfig.java', tpl('SecurityConfig.java', __APPID__=app_id, __CERT__='', __ASSETS__=''))
write(java_dir / 'Vault.java', tpl('Vault.java'))
write(java_dir / 'SecureVaultPlugin.java', tpl('SecureVaultPlugin.java'))
print('wrote native security sources in package', pkg)

# ── 3) build.gradle: R8 + shrink + signing + lint ─────────────────────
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

# ── 4) ProGuard / R8 rules ────────────────────────────────────────────
rules = f'''
# --- Germinate Tech: R8 rules ---
-keepattributes *Annotation*,Signature,InnerClasses,EnclosingMethod,JavascriptInterface
-keep class com.getcapacitor.** {{ *; }}
-keep @com.getcapacitor.annotation.CapacitorPlugin public class * {{
    @com.getcapacitor.annotation.PermissionCallback <methods>;
    @com.getcapacitor.annotation.ActivityCallback <methods>;
    @com.getcapacitor.PluginMethod public <methods>;
}}
-keep class {pkg}.SecureVaultPlugin {{ *; }}
-keep class {pkg}.MainActivity {{ *; }}
-keep class com.getcapacitor.community.database.sqlite.** {{ *; }}
-keep class com.capacitorjs.plugins.** {{ *; }}
-keepclassmembers class * {{ @android.webkit.JavascriptInterface <methods>; }}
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

# ── 5) manifest + backup rules ────────────────────────────────────────
p = 'android/app/src/main/AndroidManifest.xml'
if pathlib.Path(p).exists():
    s = read(p)
    s = s.replace('android:allowBackup="true"', 'android:allowBackup="false"')
    attrs = ''
    if 'usesCleartextTraffic' not in s: attrs += '\n        android:usesCleartextTraffic="false"'
    if 'fullBackupContent' not in s: attrs += '\n        android:fullBackupContent="false"'
    if 'dataExtractionRules' not in s: attrs += '\n        android:dataExtractionRules="@xml/data_extraction_rules"'
    if attrs: s = s.replace('<application', '<application' + attrs, 1)
    if '<queries>' not in s:
        pk = ['com.topjohnwu.magisk', 'io.github.vvb2060.magisk', 'eu.chainfire.supersu', 'com.koushikdutta.superuser',
              'com.noshufou.android.su', 'com.thirdparty.superuser', 'com.kingroot.kinguser', 'com.kingo.root',
              'me.phh.superuser', 'com.devadvance.rootcloak', 'com.zachspong.temprootremovejb', 'com.ramdroid.appquarantine']
        q = '<queries>\n' + ''.join(f'        <package android:name="{x}" />\n' for x in pk) + '    </queries>\n\n    '
        s = s.replace('<application', q + '<application', 1)
    write(p, s); print('patched manifest')

write('android/app/src/main/res/xml/data_extraction_rules.xml', '''<?xml version="1.0" encoding="utf-8"?>
<data-extraction-rules>
    <cloud-backup>
        <exclude domain="root" path="." />
        <exclude domain="file" path="." />
        <exclude domain="database" path="." />
        <exclude domain="sharedpref" path="." />
        <exclude domain="external" path="." />
    </cloud-backup>
    <device-transfer>
        <exclude domain="root" path="." />
        <exclude domain="file" path="." />
        <exclude domain="database" path="." />
        <exclude domain="sharedpref" path="." />
        <exclude domain="external" path="." />
    </device-transfer>
</data-extraction-rules>
''')
print('done')
