package com.visarka.domiciliarios;

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.PowerManager;
import android.provider.Settings;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Botón flotante del domiciliario. La página lo activa al conectarse y lo apaga al
 * desconectarse; cuando llega un pedido con la app en segundo plano muestra la alerta
 * encima de las demás apps.
 */
@CapacitorPlugin(name = "Burbuja")
public class BurbujaPlugin extends Plugin {

    private JSObject estado() {
        Context c = getContext();
        JSObject r = new JSObject();
        r.put("flotante", Settings.canDrawOverlays(c));
        PowerManager pm = (PowerManager) c.getSystemService(Context.POWER_SERVICE);
        r.put("bateria", pm == null || pm.isIgnoringBatteryOptimizations(c.getPackageName()));
        r.put("activa", BurbujaService.instancia != null);
        return r;
    }

    @PluginMethod
    public void estado(PluginCall call) {
        call.resolve(estado());
    }

    @PluginMethod
    public void pedirPermiso(PluginCall call) {
        Intent i = new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + getContext().getPackageName()));
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try { getContext().startActivity(i); } catch (Exception e) {
            getContext().startActivity(new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        }
        call.resolve();
    }

    @PluginMethod
    public void pedirBateria(PluginCall call) {
        try {
            Intent i = new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:" + getContext().getPackageName()));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
        } catch (Exception e) {
            getContext().startActivity(new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        }
        call.resolve();
    }

    @PluginMethod
    public void activar(PluginCall call) {
        Context c = getContext();
        if (Build.VERSION.SDK_INT >= 33 && getActivity() != null
                && ContextCompat.checkSelfPermission(c, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            ActivityCompat.requestPermissions(getActivity(), new String[] { Manifest.permission.POST_NOTIFICATIONS }, 4821);
        }
        try {
            ContextCompat.startForegroundService(c, new Intent(c, BurbujaService.class).setAction(BurbujaService.ACTIVAR));
        } catch (Exception e) {
            call.reject("No se pudo iniciar el botón flotante", e);
            return;
        }
        call.resolve(estado());
    }

    @PluginMethod
    public void apagar(PluginCall call) {
        Context c = getContext();
        c.stopService(new Intent(c, BurbujaService.class));
        call.resolve();
    }

    @PluginMethod
    public void avisar(PluginCall call) {
        BurbujaService s = BurbujaService.instancia;
        if (s != null && !MainActivity.enPrimerPlano) {
            s.avisar(call.getString("titulo", "Nuevo pedido recibido"), call.getString("texto", "Toca para verlo"));
        }
        call.resolve();
    }

    @PluginMethod
    public void quitarAviso(PluginCall call) {
        BurbujaService s = BurbujaService.instancia;
        if (s != null) s.quitarAviso();
        call.resolve();
    }
}
