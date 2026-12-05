package com.mili.app;

import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;

/**
 * 厂商适配层 —— 米粒跨厂商唯一的新增类。
 *
 * <p>为什么需要它：米粒执行层（SemanticFlow/tapText/tap_rid 等）全是标准 Android API，
 * 天然跨厂商；真正锁死小米的只有一层薄壳：
 * <ul>
 *   <li>引导只跳系统无障碍主页，各厂商设置层级不同，老人找不到米粒；</li>
 *   <li>引导话术按 MIUI 写死「找米粒」，而我们的服务注册名是伪装的
 *       Google「随选朗读」（绕微信检测，2026-11-17 真机实锤，绝不能改类名），
 *       在别家 ROM 列表里显示的不是「米粒」；</li>
 *   <li>列表显示名的根因修复 = Manifest 给伪装服务加 android:label="随选朗读"
 *       （与 Google 原名一致），让所有 ROM 统一显示。</li>
 * </ul>
 *
 * <p>本类只做三件事：探测厂商、把人送到（尽量直达的）无障碍开关页、
 * 说一句符合这台手机的话。不碰执行层，不引入厂商 SDK。
 *
 * <p>路径文案来源说明：MIUI=2026-11 真机长期验证（observed）；
 * 华为/OPPO/vivo/三星 = 各家 ROM 公开常见路径（inferred，未逐台真机验证，
 * 待借测验收后如有出入按真机改）。
 */
public final class VendorAdapter {

    private VendorAdapter() {}

    /** 厂商枚举：探测自 Build.MANUFACTURER（荣耀独立后为 HONOR，华为仍为 HUAWEI）。 */
    public enum Vendor { XIAOMI, HUAWEI, HONOR, OPPO, VIVO, SAMSUNG, MEIZU, AOSP }

    /** 当前厂商（进程内缓存，Build 不会变）。 */
    private static volatile Vendor cached;

    public static Vendor detect() {
        Vendor v = cached;
        if (v != null) return v;
        String m = Build.MANUFACTURER == null ? "" : Build.MANUFACTURER.toLowerCase();
        if (m.contains("xiaomi") || m.contains("redmi")) v = Vendor.XIAOMI;
        else if (m.contains("huawei")) v = Vendor.HUAWEI;
        else if (m.contains("honor")) v = Vendor.HONOR;
        else if (m.contains("oppo") || m.contains("oneplus") || m.contains("realme")) v = Vendor.OPPO;
        else if (m.contains("vivo") || m.contains("iqoo")) v = Vendor.VIVO;
        else if (m.contains("samsung")) v = Vendor.SAMSUNG;
        else if (m.contains("meizu")) v = Vendor.MEIZU;
        else v = Vendor.AOSP;
        cached = v;
        return v;
    }

    /** 给 JS 桥用的厂商英文名。 */
    public static String vendorName() { return detect().name(); }

    /** 我们伪装服务的 ComponentName —— 与 Manifest / A11yKeeper.PLAN 三处必须一致。 */
    public static ComponentName serviceComponent(Context ctx) {
        return new ComponentName(ctx.getPackageName(),
                "com.google.android.accessibility.selecttospeak.SelectToSpeakService");
    }

    /**
     * 送到无障碍开关页。两层降级：
     * <ol>
     *   <li>Android 12+ 先试 AOSP「直达某个服务的开关页」——Settings 读
     *       {@code :settings:show_fragment_args} 里的 EXTRA_COMPONENT_NAME。
     *       不识别这个 extra 的 ROM 会忽略它、照常开主页，无副作用；</li>
     *   <li>兜底退回无障碍主页（所有 ROM 都认这一跳，与旧行为一致）。</li>
     * </ol>
     * 绝不代点开关——权限必须老人亲手开（2026-11-10 定的铁律）。
     */
    public static void openAccessibility(Context ctx) {
        if (Build.VERSION.SDK_INT >= 31) {
            try {
                Bundle args = new Bundle();
                args.putParcelable(Intent.EXTRA_COMPONENT_NAME, serviceComponent(ctx));
                ctx.startActivity(new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)
                        .putExtra(":settings:show_fragment_args", args)
                        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
                return;
            } catch (Throwable ignored) {
                // 直达失败（个别 ROM 抛异常）：往下走主页兜底
            }
        }
        try {
            ctx.startActivity(new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        } catch (Throwable ignored) {}
    }

    /**
     * 引导话术，按厂商 + 伪装服务的真实显示名（「随选朗读」）运行时拼装。
     * 前端不再写死「找米粒」——在别家机器上那句是错的。
     */
    public static String accGuideText() {
        switch (detect()) {
            case HUAWEI:
            case HONOR:
                return "你的是华为手机。在「辅助功能 → 无障碍 → 已下载的服务」里，"
                        + "找「随选朗读」——那就是米粒，把开关打开就行。";
            case OPPO:
                return "你的是 OPPO 手机。在「设置 → 其他设置 → 无障碍」里，"
                        + "找「随选朗读」——那就是米粒，把开关打开就行。";
            case VIVO:
                return "你的是 vivo 手机。在「设置 → 快捷与辅助 → 无障碍」里，"
                        + "找「随选朗读」——那就是米粒，把开关打开就行。";
            case SAMSUNG:
                return "你的是三星手机。在「设置 → 辅助功能」里，"
                        + "找「随选朗读」——那就是米粒，把开关打开就行。";
            case XIAOMI:
                return "我把你送到无障碍页了。找「随选朗读」——那就是米粒，把开关打开就行。";
            default:
                return "我把你送到无障碍页了。在列表里找「随选朗读」——那就是米粒，把开关打开就行。";
        }
    }
}
