package com.miatsp.app;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;

public final class AppEntryActivity extends Activity {
    static final String EXTRA_LAUNCH_URL = "launch_url";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        Uri launchUrl = getIntent().getData();
        if (launchUrl != null && (!"https".equals(launchUrl.getScheme())
                || !getString(R.string.hostName).equals(launchUrl.getHost()))) {
            launchUrl = null;
        }
        if (PinSecurity.hasPin(this)) {
            Intent lockIntent = new Intent(this, PinLockActivity.class);
            if (launchUrl != null) lockIntent.putExtra(EXTRA_LAUNCH_URL, launchUrl.toString());
            startActivity(lockIntent);
        } else {
            launchApp(this, launchUrl);
        }
        finish();
    }

    static void launchApp(Activity activity) {
        launchApp(activity, null);
    }

    static void launchApp(Activity activity, Uri requestedUrl) {
        Intent intent = new Intent(activity, LauncherActivity.class);
        intent.setAction(Intent.ACTION_VIEW);
        Uri launchUrl = requestedUrl != null
                ? requestedUrl
                : Uri.parse("https://" + activity.getString(R.string.hostName) + "/");
        intent.setData(launchUrl);
        activity.startActivity(intent);
    }
}
