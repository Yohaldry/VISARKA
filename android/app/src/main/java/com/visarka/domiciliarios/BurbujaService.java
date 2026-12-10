package com.visarka.domiciliarios;

import android.animation.ObjectAnimator;
import android.animation.ValueAnimator;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.provider.Settings;
import android.util.DisplayMetrics;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewConfiguration;
import android.view.WindowManager;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;
import androidx.core.app.NotificationCompat;

/**
 * Servicio en primer plano mientras el domiciliario está conectado: mantiene viva la app
 * para que siga recibiendo pedidos y muestra un botón redondo flotante encima de las
 * demás apps (solo cuando VISARKA no está en pantalla). Al llegar un pedido muestra una
 * tarjeta de alerta encima de todo, vibra y lanza una notificación.
 */
public class BurbujaService extends Service {

    static final String ACTIVAR = "visarka.burbuja.ACTIVAR";
    static volatile BurbujaService instancia;

    private static final String CANAL_CONEXION = "conexion";
    private static final String CANAL_PEDIDOS = "pedidos";
    private static final int ID_CONEXION = 7001;
    private static final int ID_PEDIDO = 7002;

    private final Handler ui = new Handler(Looper.getMainLooper());
    private WindowManager wm;
    private FrameLayout burbuja;
    private WindowManager.LayoutParams paramsBurbuja;
    private View tarjeta;
    private ObjectAnimator latido;
    private PowerManager.WakeLock wakeLock;
    private final Runnable quitarTarjeta = this::quitarAviso;

    @Override
    public IBinder onBind(Intent intent) { return null; }

    @Override
    public void onCreate() {
        super.onCreate();
        instancia = this;
        wm = (WindowManager) getSystemService(WINDOW_SERVICE);
        crearCanales();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        Notification n = new NotificationCompat.Builder(this, CANAL_CONEXION)
                .setSmallIcon(R.mipmap.ic_launcher_foreground)
                .setContentTitle("Estás conectado")
                .setContentText("VISARKA te avisa cuando llegue un pedido")
                .setContentIntent(abrirAppPendiente())
                .setOngoing(true)
                .setPriority(NotificationCompat.PRIORITY_LOW)
                .build();
        if (Build.VERSION.SDK_INT >= 34) {
            startForeground(ID_CONEXION, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
        } else {
            startForeground(ID_CONEXION, n);
        }
        if (wakeLock == null) {
            PowerManager pm = (PowerManager) getSystemService(POWER_SERVICE);
            if (pm != null) {
                wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "visarka:conectado");
                wakeLock.setReferenceCounted(false);
                wakeLock.acquire();
            }
        }
        ui.post(() -> { if (MainActivity.enPrimerPlano) ocultarBurbuja(); else mostrarBurbuja(); });
        return START_NOT_STICKY;
    }

    @Override
    public void onDestroy() {
        instancia = null;
        ui.removeCallbacksAndMessages(null);
        quitarVista(tarjeta);
        tarjeta = null;
        ocultarBurbuja();
        NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        if (nm != null) nm.cancel(ID_PEDIDO);
        if (wakeLock != null && wakeLock.isHeld()) wakeLock.release();
        super.onDestroy();
    }

    // ── Cuando la app entra o sale de la pantalla ──
    static void appVisible(boolean visible) {
        BurbujaService s = instancia;
        if (s == null) return;
        s.ui.post(() -> {
            if (visible) { s.ocultarBurbuja(); s.quitarAviso(); } else s.mostrarBurbuja();
        });
    }

    private int dp(float v) {
        return Math.round(v * getResources().getDisplayMetrics().density);
    }

    private int tipoVentana() {
        return WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY;
    }

    private void quitarVista(View v) {
        if (v != null && v.isAttachedToWindow()) {
            try { wm.removeView(v); } catch (Exception ignored) { }
        }
    }

    // ── Botón redondo flotante ──
    private void mostrarBurbuja() {
        if (burbuja != null || !Settings.canDrawOverlays(this)) return;
        int lado = dp(60);
        burbuja = new FrameLayout(this);
        GradientDrawable fondo = new GradientDrawable();
        fondo.setShape(GradientDrawable.OVAL);
        fondo.setColor(Color.WHITE);
        fondo.setStroke(dp(3), Color.parseColor("#0ea5e9"));
        burbuja.setBackground(fondo);
        burbuja.setElevation(dp(8));

        ImageView logo = new ImageView(this);
        logo.setImageResource(R.mipmap.ic_launcher_foreground);
        logo.setScaleType(ImageView.ScaleType.FIT_CENTER);
        burbuja.addView(logo, new FrameLayout.LayoutParams(lado, lado));

        // Punto verde: conectado.
        View punto = new View(this);
        GradientDrawable verde = new GradientDrawable();
        verde.setShape(GradientDrawable.OVAL);
        verde.setColor(Color.parseColor("#10b981"));
        verde.setStroke(dp(2), Color.WHITE);
        punto.setBackground(verde);
        FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(dp(16), dp(16), Gravity.TOP | Gravity.END);
        burbuja.addView(punto, lp);

        DisplayMetrics m = getResources().getDisplayMetrics();
        paramsBurbuja = new WindowManager.LayoutParams(lado, lado, tipoVentana(),
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
                PixelFormat.TRANSLUCENT);
        paramsBurbuja.gravity = Gravity.TOP | Gravity.START;
        paramsBurbuja.x = m.widthPixels - lado - dp(8);
        paramsBurbuja.y = Math.round(m.heightPixels * 0.35f);

        final int toque = ViewConfiguration.get(this).getScaledTouchSlop();
        burbuja.setOnTouchListener(new View.OnTouchListener() {
            float x0, y0; int px, py; boolean movido;
            @Override
            public boolean onTouch(View v, MotionEvent e) {
                switch (e.getAction()) {
                    case MotionEvent.ACTION_DOWN:
                        x0 = e.getRawX(); y0 = e.getRawY(); px = paramsBurbuja.x; py = paramsBurbuja.y; movido = false;
                        v.animate().scaleX(0.9f).scaleY(0.9f).setDuration(90).start();
                        return true;
                    case MotionEvent.ACTION_MOVE:
                        float dx = e.getRawX() - x0, dy = e.getRawY() - y0;
                        if (Math.abs(dx) > toque || Math.abs(dy) > toque) movido = true;
                        if (movido) {
                            paramsBurbuja.x = px + Math.round(dx);
                            paramsBurbuja.y = Math.max(0, py + Math.round(dy));
                            try { wm.updateViewLayout(burbuja, paramsBurbuja); } catch (Exception ignored) { }
                        }
                        return true;
                    case MotionEvent.ACTION_UP:
                    case MotionEvent.ACTION_CANCEL:
                        v.animate().scaleX(1f).scaleY(1f).setDuration(120).start();
                        if (!movido && e.getAction() == MotionEvent.ACTION_UP) abrirApp();
                        else pegarAlBorde();
                        return true;
                    default:
                        return false;
                }
            }
        });
        try { wm.addView(burbuja, paramsBurbuja); } catch (Exception e) { burbuja = null; }
    }

    private void pegarAlBorde() {
        if (burbuja == null) return;
        int ancho = getResources().getDisplayMetrics().widthPixels;
        int lado = dp(60);
        int destino = paramsBurbuja.x + lado / 2 < ancho / 2 ? dp(8) : ancho - lado - dp(8);
        ValueAnimator a = ValueAnimator.ofInt(paramsBurbuja.x, destino);
        a.setDuration(220);
        a.addUpdateListener(an -> {
            if (burbuja == null) return;
            paramsBurbuja.x = (int) an.getAnimatedValue();
            try { wm.updateViewLayout(burbuja, paramsBurbuja); } catch (Exception ignored) { }
        });
        a.start();
    }

    private void ocultarBurbuja() {
        if (latido != null) { latido.cancel(); latido = null; }
        quitarVista(burbuja);
        burbuja = null;
    }

    // ── Alerta de pedido nuevo encima de todo ──
    void avisar(String titulo, String texto) {
        ui.post(() -> {
            vibrar();
            notificarPedido(titulo, texto);
            if (!Settings.canDrawOverlays(this)) return;
            mostrarBurbuja();
            if (burbuja != null && latido == null) {
                latido = ObjectAnimator.ofPropertyValuesHolder(burbuja,
                        android.animation.PropertyValuesHolder.ofFloat(View.SCALE_X, 1f, 1.18f),
                        android.animation.PropertyValuesHolder.ofFloat(View.SCALE_Y, 1f, 1.18f));
                latido.setDuration(420);
                latido.setRepeatMode(ValueAnimator.REVERSE);
                latido.setRepeatCount(ValueAnimator.INFINITE);
                latido.start();
            }
            quitarVista(tarjeta);
            tarjeta = crearTarjeta(titulo, texto);
            WindowManager.LayoutParams p = new WindowManager.LayoutParams(
                    WindowManager.LayoutParams.MATCH_PARENT, WindowManager.LayoutParams.WRAP_CONTENT, tipoVentana(),
                    WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON
                            | WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED,
                    PixelFormat.TRANSLUCENT);
            p.gravity = Gravity.TOP;
            p.y = dp(36);
            try {
                wm.addView(tarjeta, p);
                tarjeta.setTranslationY(-dp(160));
                tarjeta.animate().translationY(0).setDuration(320).start();
            } catch (Exception e) { tarjeta = null; }
            ui.removeCallbacks(quitarTarjeta);
            ui.postDelayed(quitarTarjeta, 12000);
        });
    }

    void quitarAviso() {
        ui.post(() -> {
            ui.removeCallbacks(quitarTarjeta);
            quitarVista(tarjeta);
            tarjeta = null;
            if (latido != null) {
                latido.cancel(); latido = null;
                if (burbuja != null) { burbuja.setScaleX(1f); burbuja.setScaleY(1f); }
            }
        });
    }

    private View crearTarjeta(String titulo, String texto) {
        LinearLayout caja = new LinearLayout(this);
        caja.setOrientation(LinearLayout.HORIZONTAL);
        caja.setGravity(Gravity.CENTER_VERTICAL);
        caja.setPadding(dp(16), dp(14), dp(16), dp(14));
        GradientDrawable fondo = new GradientDrawable(GradientDrawable.Orientation.TL_BR,
                new int[] { Color.parseColor("#2563eb"), Color.parseColor("#0ea5e9"), Color.parseColor("#22d3ee") });
        fondo.setCornerRadius(dp(22));
        caja.setBackground(fondo);
        caja.setElevation(dp(12));

        FrameLayout icono = new FrameLayout(this);
        GradientDrawable blanco = new GradientDrawable();
        blanco.setShape(GradientDrawable.OVAL);
        blanco.setColor(Color.WHITE);
        icono.setBackground(blanco);
        ImageView logo = new ImageView(this);
        logo.setImageResource(R.mipmap.ic_launcher_foreground);
        icono.addView(logo, new FrameLayout.LayoutParams(dp(48), dp(48)));
        caja.addView(icono, new LinearLayout.LayoutParams(dp(48), dp(48)));

        LinearLayout textos = new LinearLayout(this);
        textos.setOrientation(LinearLayout.VERTICAL);
        textos.setPadding(dp(12), 0, dp(4), 0);
        TextView t1 = new TextView(this);
        t1.setText("🔔 " + titulo);
        t1.setTextColor(Color.WHITE);
        t1.setTextSize(17);
        t1.setTypeface(Typeface.DEFAULT_BOLD);
        TextView t2 = new TextView(this);
        t2.setText(texto);
        t2.setTextColor(Color.parseColor("#e0f2fe"));
        t2.setTextSize(14);
        TextView t3 = new TextView(this);
        t3.setText("Toca para verlo y aceptarlo");
        t3.setTextColor(Color.WHITE);
        t3.setTextSize(12);
        t3.setTypeface(Typeface.DEFAULT_BOLD);
        t3.setPadding(0, dp(4), 0, 0);
        textos.addView(t1);
        textos.addView(t2);
        textos.addView(t3);
        caja.addView(textos, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));

        FrameLayout marco = new FrameLayout(this);
        marco.setPadding(dp(12), 0, dp(12), dp(12));
        marco.addView(caja);
        caja.setOnClickListener(v -> abrirApp());
        return marco;
    }

    private void vibrar() {
        Vibrator v = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
        if (v == null) return;
        long[] patron = { 0, 450, 200, 450, 200, 700 };
        v.vibrate(VibrationEffect.createWaveform(patron, -1));
    }

    private void notificarPedido(String titulo, String texto) {
        NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        if (nm == null) return;
        Notification n = new NotificationCompat.Builder(this, CANAL_PEDIDOS)
                .setSmallIcon(R.mipmap.ic_launcher_foreground)
                .setContentTitle(titulo)
                .setContentText(texto)
                .setContentIntent(abrirAppPendiente())
                .setAutoCancel(true)
                .setTimeoutAfter(15000)
                .setCategory(NotificationCompat.CATEGORY_CALL)
                .setPriority(NotificationCompat.PRIORITY_MAX)
                .build();
        try { nm.notify(ID_PEDIDO, n); } catch (SecurityException ignored) { }
    }

    private void crearCanales() {
        NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        if (nm == null) return;
        NotificationChannel conexion = new NotificationChannel(CANAL_CONEXION, "Conexión", NotificationManager.IMPORTANCE_LOW);
        conexion.setDescription("Aviso fijo mientras estás conectado para recibir pedidos");
        nm.createNotificationChannel(conexion);
        NotificationChannel pedidos = new NotificationChannel(CANAL_PEDIDOS, "Pedidos nuevos", NotificationManager.IMPORTANCE_HIGH);
        pedidos.setDescription("Alerta cuando llega un pedido nuevo");
        pedidos.enableVibration(true);
        nm.createNotificationChannel(pedidos);
    }

    private Intent intentApp() {
        return new Intent(this, MainActivity.class)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT | Intent.FLAG_ACTIVITY_SINGLE_TOP);
    }

    private PendingIntent abrirAppPendiente() {
        return PendingIntent.getActivity(this, 0, intentApp(), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private void abrirApp() {
        quitarAviso();
        try { startActivity(intentApp()); } catch (Exception e) {
            try { abrirAppPendiente().send(); } catch (Exception ignored) { }
        }
    }
}
