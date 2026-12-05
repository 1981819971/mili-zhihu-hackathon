package com.google.android.accessibility.selecttospeak;

import android.accessibilityservice.AccessibilityServiceInfo;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.view.accessibility.AccessibilityEvent;

import com.mili.app.MiliAccessibilityService;

/**
 * 无障碍服务「伪装壳」——暴露给系统的服务名是 Google 官方 Select to Speak（微信可信名单），
 * 微信 8.0.55+ 才不篡改节点树。真机 8.0.80 验证读树成功（见 docs/ANDROID-NODE-TREE-RESEARCH.md）。
 *
 * 2026-11-17 崩溃修复：
 *   之前直接继承父类、走父类 onServiceConnected（里面有 new WxFlow → seedDefaults 写 SP），
 *   在 MIUI 上服务进程起来就崩、系统反复重绑造成闪屏。
 *   现在本类 override onServiceConnected 做极简初始化，不调 super——和真机验证过不崩的
 *   调试 APK 完全一致：只 setInstance + 设 flags。父类的 30+ 个静态工具方法（tapText/tapRid/
 *   dumpJson...）全靠 INSTANCE 拿 getRootInActiveWindow()，这里设上就全部照常可用。
 *
 *   WxFlow（坐标回放）不再随服务启动初始化——本方案走节点树，本就不需要它；
 *   若哪段老逻辑真用到 wx()，它会在首次调用时拿到 null 并走既有兜底，不会崩。
 */
public class SelectToSpeakService extends MiliAccessibilityService {

    public static final String ACTION_DUMP = "com.mili.app.DUMP_TREE";
    private final BroadcastReceiver dumpReceiver = new BroadcastReceiver() {
        @Override public void onReceive(Context c, Intent i) {
            try {
                String r = dumpJson();
                android.util.Log.i("MiliA11y", "DUMP " + (r == null ? "null"
                        : r.substring(0, Math.min(260, r.length()))));
            } catch (Throwable ignored) {}
        }
    };

    @Override
    public void onServiceConnected() {
        // 关键：不调 super.onServiceConnected()，避开 WxFlow 重初始化这个崩溃点
        setInstanceForShell(this);
        try {
            AccessibilityServiceInfo info = getServiceInfo();
            if (info != null) {
                info.eventTypes = AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED
                        | AccessibilityEvent.TYPE_NOTIFICATION_STATE_CHANGED;
                // 节点树方案必需：包含不重要视图 + 上报 view-id（tapRid 靠它）
                info.flags |= AccessibilityServiceInfo.FLAG_INCLUDE_NOT_IMPORTANT_VIEWS
                        | AccessibilityServiceInfo.FLAG_RETRIEVE_INTERACTIVE_WINDOWS
                        | AccessibilityServiceInfo.FLAG_REPORT_VIEW_IDS;
                info.notificationTimeout = 200;
                setServiceInfo(info);
            }
        } catch (Throwable ignored) {}
        try { registerReceiver(dumpReceiver, new IntentFilter(ACTION_DUMP)); }
        catch (Throwable ignored) {}
    }

    @Override
    public void onAccessibilityEvent(AccessibilityEvent event) {
        try {
            if (event != null && event.getEventType() == AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED) {
                android.view.accessibility.AccessibilityNodeInfo rw = getRootInActiveWindow();
                android.util.Log.i("MiliA11y", "EVT pkg=" + event.getPackageName()
                        + " root=" + (rw == null ? "null" : String.valueOf(rw.getPackageName())));
            }
        } catch (Throwable ignored) {}
        super.onAccessibilityEvent(event);
    }

    @Override
    public void onDestroy() {
        try { unregisterReceiver(dumpReceiver); } catch (Throwable ignored) {}
        setInstanceForShell(null);
        super.onDestroy();
    }
}
