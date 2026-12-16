package __PKG__;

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
