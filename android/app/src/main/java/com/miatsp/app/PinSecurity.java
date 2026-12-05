package com.miatsp.app;

import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;

import java.io.IOException;
import java.security.KeyStore;
import java.security.MessageDigest;
import java.util.concurrent.TimeUnit;

import javax.crypto.KeyGenerator;
import javax.crypto.Mac;
import javax.crypto.SecretKey;

final class PinSecurity {
    private static final String PREFERENCES = "mia_tsp_app_lock";
    private static final String KEY_ALIAS = "mia_tsp_pin_hmac";
    private static final String PIN_HASH = "pin_hash";
    private static final String FAILED_ATTEMPTS = "failed_attempts";
    private static final String BLOCKED_UNTIL = "blocked_until";

    private PinSecurity() {}

    static boolean hasPin(Context context) {
        return preferences(context).contains(PIN_HASH);
    }

    static void setPin(Context context, String pin) throws Exception {
        if (pin == null || !pin.matches("\\d{4}")) {
            throw new IllegalArgumentException("The PIN must contain exactly four digits.");
        }
        boolean saved = preferences(context).edit()
                .putString(PIN_HASH, encode(hmac(pin)))
                .putInt(FAILED_ATTEMPTS, 0)
                .putLong(BLOCKED_UNTIL, 0)
                .commit();
        if (!saved) throw new IOException("The app PIN could not be saved.");
    }

    static boolean verifyPin(Context context, String pin) throws Exception {
        String saved = preferences(context).getString(PIN_HASH, null);
        if (saved == null) return false;
        byte[] expected = Base64.decode(saved, Base64.NO_WRAP);
        byte[] actual = hmac(pin);
        return MessageDigest.isEqual(expected, actual);
    }

    static long remainingLockoutMillis(Context context) {
        return Math.max(0, preferences(context).getLong(BLOCKED_UNTIL, 0) - System.currentTimeMillis());
    }

    static long recordFailure(Context context) {
        SharedPreferences preferences = preferences(context);
        int attempts = preferences.getInt(FAILED_ATTEMPTS, 0) + 1;
        long delay = Math.min(TimeUnit.MINUTES.toMillis(5), 1000L << Math.min(attempts, 8));
        preferences.edit()
                .putInt(FAILED_ATTEMPTS, attempts)
                .putLong(BLOCKED_UNTIL, System.currentTimeMillis() + delay)
                .apply();
        return delay;
    }

    static void recordSuccess(Context context) {
        preferences(context).edit()
                .putInt(FAILED_ATTEMPTS, 0)
                .putLong(BLOCKED_UNTIL, 0)
                .apply();
    }

    private static SharedPreferences preferences(Context context) {
        return context.getSharedPreferences(PREFERENCES, Context.MODE_PRIVATE);
    }

    private static byte[] hmac(String pin) throws Exception {
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(getOrCreateKey());
        return mac.doFinal(pin.getBytes(java.nio.charset.StandardCharsets.UTF_8));
    }

    private static SecretKey getOrCreateKey() throws Exception {
        KeyStore keyStore = KeyStore.getInstance("AndroidKeyStore");
        keyStore.load(null);
        if (keyStore.containsAlias(KEY_ALIAS)) {
            return (SecretKey) keyStore.getKey(KEY_ALIAS, null);
        }

        KeyGenerator generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_HMAC_SHA256, "AndroidKeyStore");
        generator.init(new KeyGenParameterSpec.Builder(KEY_ALIAS, KeyProperties.PURPOSE_SIGN)
                .setDigests(KeyProperties.DIGEST_SHA256)
                .build());
        return generator.generateKey();
    }

    private static String encode(byte[] value) {
        return Base64.encodeToString(value, Base64.NO_WRAP);
    }
}
