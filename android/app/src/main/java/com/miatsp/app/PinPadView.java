package com.miatsp.app;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.RectF;
import android.graphics.drawable.GradientDrawable;
import android.view.Gravity;
import android.view.HapticFeedbackConstants;
import android.view.View;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;

import java.util.ArrayList;
import java.util.List;

final class PinPadView extends FrameLayout {
    interface Listener {
        void onCodeSubmitted(String code);
    }

    private static final int GREEN = 0xff00e887;
    private static final int WHITE = 0xfff5f7f8;
    private static final int MUTED = 0xffa4adb3;
    private static final int FIELD = 0xff151b20;
    private final Listener listener;
    private final StringBuilder code = new StringBuilder(4);
    private final List<TextView> dots = new ArrayList<>();
    private final List<TextView> numberButtons = new ArrayList<>();
    private final List<TextView> inputButtons = new ArrayList<>();
    private boolean inputEnabled = true;
    private TextView title;
    private TextView subtitle;
    private TextView message;
    private TextView submitButton;

    PinPadView(Context context, Listener listener) {
        super(context);
        this.listener = listener;
        setBackground(new GradientDrawable(
                GradientDrawable.Orientation.TL_BR,
                new int[]{0xff111820, 0xff252d35, 0xff14191f}));

        float density = getResources().getDisplayMetrics().density;
        int screenWidth = (int) (getResources().getDisplayMetrics().widthPixels / density);
        int width = dp(Math.min(screenWidth - 34, 390));
        LinearLayout card = new LinearLayout(context);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setGravity(Gravity.CENTER_HORIZONTAL);
        card.setPadding(dp(23), dp(24), dp(23), dp(22));
        GradientDrawable cardBackground = new GradientDrawable(
                GradientDrawable.Orientation.TL_BR,
                new int[]{0xff040a0d, 0xff020607});
        cardBackground.setCornerRadius(dp(22));
        cardBackground.setStroke(dp(1), 0xff354047);
        card.setBackground(cardBackground);
        card.setElevation(dp(14));

        FrameLayout.LayoutParams cardParams = new FrameLayout.LayoutParams(
                width, LayoutParams.WRAP_CONTENT, Gravity.CENTER);
        cardParams.setMargins(dp(17), dp(22), dp(17), dp(22));
        addView(card, cardParams);

        LockBadge badge = new LockBadge(context);
        LinearLayout.LayoutParams badgeParams = new LinearLayout.LayoutParams(dp(54), dp(54));
        badgeParams.bottomMargin = dp(12);
        card.addView(badge, badgeParams);

        title = new TextView(context);
        title.setTextColor(WHITE);
        title.setTextSize(18);
        title.setGravity(Gravity.CENTER);
        title.setTypeface(null, android.graphics.Typeface.BOLD);
        card.addView(title, matchWrap());

        subtitle = new TextView(context);
        subtitle.setTextColor(MUTED);
        subtitle.setTextSize(12);
        subtitle.setGravity(Gravity.CENTER);
        subtitle.setLineSpacing(dp(2), 1f);
        LinearLayout.LayoutParams subtitleParams = matchWrap();
        subtitleParams.topMargin = dp(5);
        card.addView(subtitle, subtitleParams);

        LinearLayout indicatorRow = new LinearLayout(context);
        indicatorRow.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams indicatorParams = matchWrap();
        indicatorParams.topMargin = dp(20);
        indicatorParams.bottomMargin = dp(14);
        card.addView(indicatorRow, indicatorParams);
        for (int index = 0; index < 4; index++) {
            TextView dot = new TextView(context);
            dot.setGravity(Gravity.CENTER);
            GradientDrawable emptyDot = new GradientDrawable();
            emptyDot.setShape(GradientDrawable.OVAL);
            emptyDot.setColor(0xff263039);
            dot.setBackground(emptyDot);
            LinearLayout.LayoutParams dotParams = new LinearLayout.LayoutParams(dp(9), dp(9));
            dotParams.leftMargin = dp(7);
            dotParams.rightMargin = dp(7);
            indicatorRow.addView(dot, dotParams);
            dots.add(dot);
        }

        LinearLayout keypad = new LinearLayout(context);
        keypad.setOrientation(LinearLayout.VERTICAL);
        card.addView(keypad, matchWrap());
        String[][] keys = {
                {"1", "2", "3"},
                {"4", "5", "6"},
                {"7", "8", "9"},
                {"backspace", "0", "submit"},
        };
        for (String[] rowKeys : keys) {
            LinearLayout row = new LinearLayout(context);
            row.setGravity(Gravity.CENTER);
            LinearLayout.LayoutParams rowParams = matchWrap();
            rowParams.topMargin = dp(5);
            keypad.addView(row, rowParams);
            for (String key : rowKeys) {
                FrameLayout cell = new FrameLayout(context);
                LinearLayout.LayoutParams cellParams = new LinearLayout.LayoutParams(0, dp(50), 1);
                cellParams.leftMargin = dp(5);
                cellParams.rightMargin = dp(5);
                row.addView(cell, cellParams);
                TextView button = createKey(context, key);
                FrameLayout.LayoutParams buttonParams = new FrameLayout.LayoutParams(dp(46), dp(46), Gravity.CENTER);
                cell.addView(button, buttonParams);
                if (key.matches("\\d")) {
                    numberButtons.add(button);
                } else if ("submit".equals(key)) {
                    submitButton = button;
                }
            }
        }

        message = new TextView(context);
        message.setTextColor(MUTED);
        message.setTextSize(11);
        message.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams messageParams = matchWrap();
        messageParams.topMargin = dp(12);
        card.addView(message, messageParams);
        updateDots();
    }

    void setStep(String heading, String description, String hint) {
        title.setText(heading);
        subtitle.setText(description);
        setMessage(hint, false);
    }

    void setMessage(String text, boolean isError) {
        message.setText(text);
        message.setTextColor(isError ? 0xffff7278 : MUTED);
    }

    void clearCode() {
        code.setLength(0);
        updateDots();
    }

    void setInputEnabled(boolean enabled) {
        inputEnabled = enabled;
        for (TextView button : inputButtons) button.setEnabled(enabled);
        updateDots();
    }

    private TextView createKey(Context context, String key) {
        TextView button = new TextView(context);
        button.setGravity(Gravity.CENTER);
        button.setTextSize("submit".equals(key) ? 24 : "backspace".equals(key) ? 19 : 18);
        button.setTypeface(null, android.graphics.Typeface.NORMAL);
        button.setFocusable(true);
        if ("submit".equals(key)) {
            button.setText("✓");
            button.setTextColor(0xff022316);
            button.setContentDescription("Confirmar código");
            button.setBackground(oval(GREEN));
            button.setEnabled(false);
            button.setAlpha(.45f);
            button.setOnClickListener(view -> {
                if (code.length() == 4) listener.onCodeSubmitted(code.toString());
            });
        } else if ("backspace".equals(key)) {
            button.setText("⌫");
            button.setTextColor(WHITE);
            button.setContentDescription("Borrar último dígito");
            button.setBackground(oval(FIELD));
            button.setOnClickListener(view -> {
                if (code.length() > 0) code.deleteCharAt(code.length() - 1);
                updateDots();
                setMessage("", false);
                button.performHapticFeedback(HapticFeedbackConstants.KEYBOARD_TAP);
            });
        } else {
            button.setText(key);
            button.setTextColor(WHITE);
            button.setContentDescription(key);
            button.setBackground(oval(FIELD));
            button.setOnClickListener(view -> {
                if (code.length() < 4) code.append(key);
                updateDots();
                setMessage("", false);
                button.performHapticFeedback(HapticFeedbackConstants.KEYBOARD_TAP);
            });
        }
        inputButtons.add(button);
        return button;
    }

    private void updateDots() {
        for (int index = 0; index < dots.size(); index++) {
            GradientDrawable dot = new GradientDrawable();
            dot.setShape(GradientDrawable.OVAL);
            dot.setColor(index < code.length() ? GREEN : 0xff263039);
            dots.get(index).setBackground(dot);
        }
        if (submitButton != null) {
            boolean enabled = inputEnabled && code.length() == 4;
            submitButton.setEnabled(enabled);
            submitButton.setAlpha(enabled ? 1f : .45f);
        }
    }

    private static GradientDrawable oval(int color) {
        GradientDrawable drawable = new GradientDrawable();
        drawable.setShape(GradientDrawable.OVAL);
        drawable.setColor(color);
        return drawable;
    }

    private LinearLayout.LayoutParams matchWrap() {
        return new LinearLayout.LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.WRAP_CONTENT);
    }

    private int dp(int value) {
        return (int) (value * getResources().getDisplayMetrics().density + .5f);
    }

    private static final class LockBadge extends View {
        private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final float density;

        LockBadge(Context context) {
            super(context);
            density = getResources().getDisplayMetrics().density;
            setBackground(oval(0xff031c13));
            setContentDescription("Candado");
        }

        @Override
        protected void onDraw(Canvas canvas) {
            super.onDraw(canvas);
            float cx = getWidth() / 2f;
            float cy = getHeight() / 2f;
            paint.setStyle(Paint.Style.STROKE);
            paint.setStrokeWidth(1.4f * density);
            paint.setColor(GREEN);
            canvas.drawCircle(cx, cy, 22f * density, paint);

            paint.setStrokeWidth(2.6f * density);
            paint.setStrokeCap(Paint.Cap.ROUND);
            RectF shackle = new RectF(cx - 6f * density, cy - 11f * density,
                    cx + 6f * density, cy + 2f * density);
            canvas.drawArc(shackle, 180, 180, false, paint);

            paint.setStyle(Paint.Style.FILL);
            RectF body = new RectF(cx - 9f * density, cy - 3f * density,
                    cx + 9f * density, cy + 11f * density);
            canvas.drawRoundRect(body, 3f * density, 3f * density, paint);
            paint.setColor(0xff031c13);
            canvas.drawCircle(cx, cy + 2f * density, 1.5f * density, paint);
            canvas.drawRect(cx - .8f * density, cy + 2f * density,
                    cx + .8f * density, cy + 6f * density, paint);
        }
    }
}
