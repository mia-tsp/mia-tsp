package com.miatsp.app;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;

public final class PinSetupActivity extends Activity {
    private PinPadView pinPad;
    private String firstCode;
    private boolean verifyingCurrentPin;
    private android.os.Handler handler;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        handler = new android.os.Handler(getMainLooper());
        pinPad = new PinPadView(this, this::onCodeSubmitted);
        setContentView(pinPad);
        verifyingCurrentPin = PinSecurity.hasPin(this);
        if (verifyingCurrentPin) {
            pinPad.setStep("Cambiar código", "Ingresa tu código actual para continuar",
                    "Usa el teclado para ingresar 4 dígitos.");
        } else {
            pinPad.setStep("Protege tu app", "Crea un código PIN de 4 dígitos",
                    "Lo usarás cada vez que abras Mia TSP.");
        }
        updateLockout();
    }

    @Override
    public void onBackPressed() {
        finish();
    }

    @Override
    protected void onDestroy() {
        if (handler != null) handler.removeCallbacksAndMessages(null);
        super.onDestroy();
    }

    private void onCodeSubmitted(String code) {
        try {
            if (verifyingCurrentPin) {
                if (PinSecurity.remainingLockoutMillis(this) > 0) {
                    updateLockout();
                    return;
                }
                if (!PinSecurity.verifyPin(this, code)) {
                    long delay = PinSecurity.recordFailure(this);
                    pinPad.clearCode();
                    pinPad.setMessage("Código actual incorrecto.", true);
                    handler.postDelayed(this::updateLockout, delay);
                    return;
                }
                PinSecurity.recordSuccess(this);
                verifyingCurrentPin = false;
                pinPad.clearCode();
                pinPad.setStep("Nuevo código", "Elige un PIN nuevo de 4 dígitos",
                        "No uses una secuencia fácil de adivinar.");
                return;
            }
            if (firstCode == null) {
                firstCode = code;
                pinPad.clearCode();
                pinPad.setStep("Confirma tu código", "Ingresa de nuevo el PIN elegido",
                        "Así confirmamos que no hubo errores al escribirlo.");
                return;
            }
            if (!firstCode.equals(code)) {
                firstCode = null;
                pinPad.clearCode();
                pinPad.setStep("Los códigos no coinciden", "Elige un PIN nuevo de 4 dígitos",
                        "Vuelve a escribirlo y confírmalo.");
                return;
            }
            PinSecurity.setPin(this, code);
            openAppAfterSetup();
        } catch (Exception error) {
            android.util.Log.e("MiaTspPin", "Could not set the app PIN.", error);
            pinPad.clearCode();
            pinPad.setMessage("No se pudo guardar el PIN. Vuelve a intentarlo.", true);
        }
    }

    private void openAppAfterSetup() {
        String url = "https://" + getString(R.string.hostName) + "/?androidApp=1&pinSetupDone=1";
        Intent intent = new Intent(this, LauncherActivity.class);
        intent.setAction(Intent.ACTION_VIEW);
        intent.setData(Uri.parse(url));
        startActivity(intent);
        finish();
    }

    private void updateLockout() {
        if (!verifyingCurrentPin) return;
        long remaining = PinSecurity.remainingLockoutMillis(this);
        if (remaining <= 0) {
            pinPad.setInputEnabled(true);
            return;
        }
        long seconds = Math.max(1, java.util.concurrent.TimeUnit.MILLISECONDS.toSeconds(remaining) + 1);
        pinPad.clearCode();
        pinPad.setInputEnabled(false);
        pinPad.setMessage("Espera " + seconds + " s para volver a intentar.", true);
        handler.postDelayed(this::updateLockout, Math.min(1000, remaining));
    }
}
