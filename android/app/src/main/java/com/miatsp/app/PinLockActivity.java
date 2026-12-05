package com.miatsp.app;

import android.app.Activity;
import android.os.Bundle;

import java.util.concurrent.TimeUnit;

public final class PinLockActivity extends Activity {
    private PinPadView pinPad;
    private android.os.Handler handler;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        handler = new android.os.Handler(getMainLooper());
        pinPad = new PinPadView(this, this::verifyCode);
        pinPad.setStep("Desbloquea la app", "Ingresa tu código de acceso de 4 dígitos",
                "Tu sesión sigue guardada en este teléfono.");
        setContentView(pinPad);
        updateLockout();
    }

    @Override
    public void onBackPressed() {
        moveTaskToBack(true);
    }

    @Override
    protected void onDestroy() {
        if (handler != null) handler.removeCallbacksAndMessages(null);
        super.onDestroy();
    }

    private void verifyCode(String code) {
        if (PinSecurity.remainingLockoutMillis(this) > 0) {
            updateLockout();
            return;
        }
        try {
            if (PinSecurity.verifyPin(this, code)) {
                PinSecurity.recordSuccess(this);
                String launchUrl = getIntent().getStringExtra(AppEntryActivity.EXTRA_LAUNCH_URL);
                AppEntryActivity.launchApp(this, launchUrl == null ? null : android.net.Uri.parse(launchUrl));
                finish();
                return;
            }
            long delay = PinSecurity.recordFailure(this);
            pinPad.clearCode();
            pinPad.setMessage("Código incorrecto. Inténtalo de nuevo.", true);
            handler.postDelayed(this::updateLockout, delay);
        } catch (Exception error) {
            android.util.Log.e("MiaTspPin", "Could not verify the app PIN.", error);
            pinPad.clearCode();
            pinPad.setMessage("No se pudo verificar el código. Vuelve a intentarlo.", true);
        }
    }

    private void updateLockout() {
        long remaining = PinSecurity.remainingLockoutMillis(this);
        if (remaining <= 0) {
            pinPad.setInputEnabled(true);
            pinPad.setMessage("Tu sesión sigue guardada en este teléfono.", false);
            return;
        }
        long seconds = Math.max(1, TimeUnit.MILLISECONDS.toSeconds(remaining) + 1);
        pinPad.clearCode();
        pinPad.setInputEnabled(false);
        pinPad.setMessage("Espera " + seconds + " s para volver a intentar.", true);
        handler.postDelayed(this::updateLockout, Math.min(1000, remaining));
    }
}
