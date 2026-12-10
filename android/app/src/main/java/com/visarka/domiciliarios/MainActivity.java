package com.visarka.domiciliarios;

import android.graphics.Color;
import android.os.Bundle;
import android.view.WindowManager;
import androidx.core.view.WindowCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    /** true mientras VISARKA está en pantalla: el botón flotante solo sale fuera de la app. */
    static volatile boolean enPrimerPlano = false;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(BurbujaPlugin.class);
        super.onCreate(savedInstanceState);

        // El domiciliario debe tener la app abierta para que suene cuando llega un pedido:
        // la pantalla no se apaga mientras la app está en primer plano.
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        // Barras del sistema oscuras con iconos claros, y el contenido nunca queda debajo de
        // ellas (la hora, la batería y la barra de navegación no tapan la app).
        getWindow().getDecorView().setBackgroundColor(Color.parseColor("#0b0f1e"));
        WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView()).setAppearanceLightStatusBars(false);
        WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView()).setAppearanceLightNavigationBars(false);

        // Los bordes (barra de estado y de navegación) los maneja Capacitor (SystemBars) y la
        // página los respeta con env(safe-area-inset-*).
        if (getBridge() != null && getBridge().getWebView() != null) {
            // La alerta de pedido nuevo suena aunque el domiciliario no haya tocado la pantalla.
            getBridge().getWebView().getSettings().setMediaPlaybackRequiresUserGesture(false);
        }
    }

    @Override
    public void onResume() {
        super.onResume();
        enPrimerPlano = true;
        BurbujaService.appVisible(true);
    }

    @Override
    public void onPause() {
        enPrimerPlano = false;
        BurbujaService.appVisible(false);
        super.onPause();
    }
}
