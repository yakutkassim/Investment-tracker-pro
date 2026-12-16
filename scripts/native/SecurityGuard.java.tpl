package __PKG__;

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
