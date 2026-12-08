package com.visarka.domiciliarios;

import android.graphics.Color;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        // El domiciliario debe tener la app abierta para que suene cuando llega un pedido:
        // la pantalla no se apaga mientras la app está en primer plano.
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        // Barras del sistema oscuras con iconos claros, y el contenido nunca queda debajo de
        // ellas (la hora, la batería y la barra de navegación no tapan la app).
        getWindow().getDecorView().setBackgroundColor(Color.parseColor("#0b0f1e"));
        WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView()).setAppearanceLightStatusBars(false);
        WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView()).setAppearanceLightNavigationBars(false);

        if (getBridge() != null && getBridge().getWebView() != null) {
            View web = getBridge().getWebView();
            // La alerta de pedido nuevo suena aunque el domiciliario no haya tocado la pantalla.
            getBridge().getWebView().getSettings().setMediaPlaybackRequiresUserGesture(false);
            ViewCompat.setOnApplyWindowInsetsListener(web, (v, insets) -> {
                Insets barras = insets.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout());
                Insets teclado = insets.getInsets(WindowInsetsCompat.Type.ime());
                v.setPadding(barras.left, barras.top, barras.right, Math.max(barras.bottom, teclado.bottom));
                return WindowInsetsCompat.CONSUMED;
            });
            ViewCompat.requestApplyInsets(web);
        }
    }
}
