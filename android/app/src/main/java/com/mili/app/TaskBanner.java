package com.mili.app;

import android.content.Context;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Handler;
import android.os.Looper;
import android.view.Gravity;
import android.view.WindowManager;
import android.widget.LinearLayout;
import android.widget.TextView;

/**
 * 原生悬浮横幅（2026-12-07 菲尔特）：米粒去微信等 App 里办事时，人眼看到的是
 * 那个 App——网页层的横幅被完全盖住，老人不知道「它正在办，别动屏幕」。
 * 这个横幅挂在 WindowManager overlay 层（桌宠同款通道、TYPE_APPLICATION_OVERLAY），
 * 浮在任何 App 之上、不拦截触摸。办事启动时 show，WxFlow.finish 时 hide。
 */
public final class TaskBanner {
    private static WindowManager wm;
    private static LinearLayout view;
    private static final Handler UI = new Handler(Looper.getMainLooper());

    private static void ensureView(Context ctx, String line1, String line2) {
        view = new LinearLayout(ctx);
        view.setOrientation(LinearLayout.VERTICAL);
        view.setGravity(Gravity.CENTER);
        GradientDrawable bg = new GradientDrawable();
        bg.setColor(Color.parseColor("#CC5B4DF0"));
        bg.setCornerRadius(56);
        view.setBackground(bg);
        view.setPadding(48, 44, 48, 44);

        TextView t1 = new TextView(ctx);
        t1.setText(line1);
        t1.setTextColor(Color.WHITE);
        t1.setTextSize(24);
        t1.setTypeface(Typeface.DEFAULT_BOLD);
        t1.setGravity(Gravity.CENTER);
        view.addView(t1);

        TextView t2 = new TextView(ctx);
        t2.setText(line2);
        t2.setTextColor(Color.WHITE);
        t2.setTextSize(16);
        t2.setAlpha(0.94f);
        t2.setGravity(Gravity.CENTER);
        t2.setPadding(0, 22, 0, 0);
        view.addView(t2);

        WindowManager.LayoutParams lp = new WindowManager.LayoutParams(
                WindowManager.LayoutParams.MATCH_PARENT,
                WindowManager.LayoutParams.WRAP_CONTENT,
                WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE
                        | WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE,
                android.graphics.PixelFormat.TRANSLUCENT);
        lp.gravity = Gravity.CENTER;
        wm.addView(view, lp);
    }

    public static void show(final Context ctx, final String line1, final String line2) {
        UI.post(new Runnable() { @Override public void run() {
            try { hide(); } catch (Throwable ignored) {}
            try { ensureView(ctx.getApplicationContext(), line1, line2); } catch (Throwable ignored) {}
        }});
    }

    public static void hide() {
        UI.post(new Runnable() { @Override public void run() {
            try { if (wm != null && view != null) { wm.removeView(view); view = null; } }
            catch (Throwable ignored) {}
        }});
    }
}
