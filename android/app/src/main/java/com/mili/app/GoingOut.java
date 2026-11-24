package com.mili.app;

import android.Manifest;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.location.Location;
import android.location.LocationManager;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/**
 * 出门感知：老人不用开口，米粒自己知道「他出门了」，然后主动说该说的话。
 *
 * 2026-11-18 菲尔特：「无形态怎么大多都是演示？我感觉真的不能够真实的存在吗？」
 *
 * 这条就是回答：不靠老人说话、不靠打开 App，米粒在后台自己判断。
 *
 * 和 FallDetect 同一套哲学：
 *   - 只做粗筛，不宣称准确率
 *   - 有冷却，不反复念叨
 *   - 判断不了就不说（宁可不开口）
 *
 * 判据（三个，全中才认为「出门」）：
 *   ① 位置换了：与「家」的距离 > 300 米
 *   ② 时间合理：早 6 点到晚 9 点之间（半夜移动大概率是误判或紧急，走别的通道）
 *   ③ 判定在家过：之前有连续的「在家」记录，说明是「从家出去」而不是「从别处回来」
 *
 * 出门后做的事：
 *   - 查天气（wttr.in，免 key）
 *   - 有雨/雪 → 提醒带伞
 *   - 温度骤降 → 提醒加衣
 *   - 一小时只说一次，全天最多两次
 *
 * 隐私：位置只在内存里比对，不落盘、不上传。家的坐标记录在本机 SP。
 */
public class GoingOut {

    private static final String TAG = "MiliGoingOut";
    private static final String SP = "mili_going_out";

    /** 离家多远离算「出门了」。300 米 —— 比一个小区大，比一个街区小 */
    private static final float OUT_METERS = 300f;
    /** 多久看一次位置。5 分钟足够判断「出门」，又不费电 */
    private static final long TICK_MS = 5 * 60 * 1000L;
    /** 提醒冷却：一小时最多一次 */
    private static final long COOLDOWN_MS = 60 * 60 * 1000L;
    /** 全天最多主动说几次。说多了就是骚扰，跟无形态背道而驰 */
    private static final int MAX_PER_DAY = 2;
    /** 只在这个时段考虑出门提醒（早上 6 点到晚上 9 点） */
    private static final int HOUR_FROM = 6;
    private static final int HOUR_TO = 21;

    private static GoingOut INST;

    private final Context ctx;
    private final Handler h = new Handler(Looper.getMainLooper());
    private boolean running = false;

    /** 上一次是否判定为「在家」。用来识别「从家到外」这个跃迁 */
    private boolean wasHome = true;
    private long lastSayAt = 0L;
    private String dayKey = "";
    private int saidToday = 0;

    private GoingOut(Context c) {
        this.ctx = c.getApplicationContext();
        restoreDay();
    }

    public static void start(Context c) {
        if (INST != null && INST.running) return;
        INST = new GoingOut(c);
        INST.running = true;
        INST.h.postDelayed(INST.tick, 30 * 1000L);  // 开机 30 秒后再开始，别抢启动资源
        Log.i(TAG, "出门感知起来了");
    }

    public static void stop() {
        if (INST == null) return;
        INST.running = false;
        INST.h.removeCallbacksAndMessages(null);
        INST = null;
        Log.i(TAG, "出门感知停了");
    }

    public static boolean alive() { return INST != null && INST.running; }

    private final Runnable tick = new Runnable() {
        @Override public void run() {
            if (!running) return;
            try { check(); } catch (Throwable t) { Log.i(TAG, "检查出错 " + t); }
            h.postDelayed(this, TICK_MS);
        }
    };

    private void check() {
        int hour = Integer.parseInt(new SimpleDateFormat("H", Locale.CHINA).format(new Date()));
        if (hour < HOUR_FROM || hour >= HOUR_TO) return;

        Location loc = lastKnown();
        if (loc == null) return;

        SharedPreferences sp = ctx.getSharedPreferences(SP, Context.MODE_PRIVATE);
        double homeLat = 0, homeLon = 0;
        boolean hasHome = sp.contains("home_lat");
        if (hasHome) {
            homeLat = Double.longBitsToDouble(sp.getLong("home_lat", 0L));
            homeLon = Double.longBitsToDouble(sp.getLong("home_lon", 0L));
        }

        if (!hasHome) {
            /* 第一次拿到位置：默认这就是家。老人手机开机时通常在家。
               这个假设错了顶多少提醒几次，不会误报——宁可漏，不可扰。 */
            sp.edit()
              .putLong("home_lat", Double.doubleToRawLongBits(loc.getLatitude()))
              .putLong("home_lon", Double.doubleToRawLongBits(loc.getLongitude()))
              .apply();
            wasHome = true;
            Log.i(TAG, "首次定位，记为家");
            return;
        }

        float[] r = new float[1];
        Location.distanceBetween(homeLat, homeLon, loc.getLatitude(), loc.getLongitude(), r);
        boolean isHome = r[0] < OUT_METERS;

        if (isHome) { wasHome = true; return; }

        /* 在外了。只有「刚才还在家」才算「出门」——避免从别处回来时误报 */
        if (wasHome) {
            wasHome = false;
            onGoingOut();
        }
    }

    private void onGoingOut() {
        long now = System.currentTimeMillis();
        if (now - lastSayAt < COOLDOWN_MS) return;

        String today = new SimpleDateFormat("yyyyMMdd", Locale.CHINA).format(new Date());
        if (!today.equals(dayKey)) { dayKey = today; saidToday = 0; saveDay(); }
        if (saidToday >= MAX_PER_DAY) return;

        lastSayAt = now;
        saidToday++;
        saveDay();
        Log.i(TAG, "判定出门，去查天气（今天第 " + saidToday + " 次）");

        new Thread(new Runnable() {
            @Override public void run() {
                String tip = weatherTip();
                if (tip == null) return;
                h.post(new Runnable() { @Override public void run() {
                    try { MilService.say(ctx, tip); } catch (Throwable t) { Log.i(TAG, "说话失败 " + t); }
                }});
            }
        }).start();
    }

    /**
     * 查天气，返回一句要跟老人说的话；不值得说就返回 null。
     * 用 wttr.in（免费、免 key、返回纯文本格式 j1）。
     * 超时 8 秒，失败静默——查不到天气不是错误，不该告诉老人「查天气失败了」。
     */
    private String weatherTip() {
        HttpURLConnection c = null;
        try {
            URL u = new URL("https://wttr.in/?format=j1&lang=zh");
            c = (HttpURLConnection) u.openConnection();
            c.setConnectTimeout(8000);
            c.setReadTimeout(8000);
            c.setRequestProperty("User-Agent", "curl/8");
            if (c.getResponseCode() != 200) return null;

            StringBuilder sb = new StringBuilder();
            BufferedReader br = new BufferedReader(new InputStreamReader(c.getInputStream(), "UTF-8"));
            String line;
            while ((line = br.readLine()) != null) sb.append(line);
            br.close();

            String json = sb.toString();
            /* 不引第三方 JSON 库——只摘几个字段，正则够了。
               wttr.in 的 j1 结构里 current_condition[0] 有 temp_C 和 weatherDesc。 */
            String tempC = pick(json, "\"temp_C\"\\s*:\\s*\"(-?\\d+)\"");
            String desc = pick(json, "\"lang_zh\"\\s*:\\s*\\[\\s*\\{\\s*\"value\"\\s*:\\s*\"([^\"]+)\"");
            if (desc == null) desc = pick(json, "\"weatherDesc\"\\s*:\\s*\\[\\s*\\{\\s*\"value\"\\s*:\\s*\"([^\"]+)\"");

            boolean rain = desc != null && (desc.contains("雨") || desc.contains("阵雨")
                    || desc.contains("雷") || desc.contains("雪")
                    || desc.toLowerCase().contains("rain") || desc.toLowerCase().contains("snow"));
            boolean cold = false;
            if (tempC != null) {
                try { cold = Integer.parseInt(tempC) <= 8; } catch (Exception ignored) {}
            }

            if (rain) return "外头要下雨，带把伞吧。";
            if (cold) return "外面冷，穿上外套再走。";
            return null;   // 天气好就什么都不说 —— 这才是无形态
        } catch (Throwable t) {
            Log.i(TAG, "天气没查到 " + t);
            return null;
        } finally {
            if (c != null) try { c.disconnect(); } catch (Exception ignored) {}
        }
    }

    private String pick(String s, String re) {
        try {
            java.util.regex.Matcher m = java.util.regex.Pattern.compile(re).matcher(s);
            if (m.find()) return m.group(1);
        } catch (Exception ignored) {}
        return null;
    }

    private Location lastKnown() {
        try {
            if (ctx.checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION)
                    != PackageManager.PERMISSION_GRANTED
                && ctx.checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION)
                    != PackageManager.PERMISSION_GRANTED) {
                return null;
            }
            LocationManager lm = (LocationManager) ctx.getSystemService(Context.LOCATION_SERVICE);
            if (lm == null) return null;
            Location gps = lm.getLastKnownLocation(LocationManager.GPS_PROVIDER);
            Location net = lm.getLastKnownLocation(LocationManager.NETWORK_PROVIDER);
            if (gps == null) return net;
            if (net == null) return gps;
            return gps.getTime() > net.getTime() ? gps : net;
        } catch (Throwable t) {
            return null;
        }
    }

    /** 让老人手动把当前位置设为「家」（首次引导或搬家后用） */
    public static void markHome(Context c) {
        Location l = null;
        try {
            LocationManager lm = (LocationManager) c.getSystemService(Context.LOCATION_SERVICE);
            if (lm != null) l = lm.getLastKnownLocation(LocationManager.NETWORK_PROVIDER);
            if (l == null && lm != null) l = lm.getLastKnownLocation(LocationManager.GPS_PROVIDER);
        } catch (Throwable ignored) {}
        if (l == null) return;
        c.getSharedPreferences(SP, Context.MODE_PRIVATE).edit()
         .putLong("home_lat", Double.doubleToRawLongBits(l.getLatitude()))
         .putLong("home_lon", Double.doubleToRawLongBits(l.getLongitude()))
         .apply();
        Log.i(TAG, "手动标记家: " + l.getLatitude() + "," + l.getLongitude());
    }

    private void restoreDay() {
        SharedPreferences sp = ctx.getSharedPreferences(SP, Context.MODE_PRIVATE);
        dayKey = sp.getString("day", "");
        saidToday = sp.getInt("said", 0);
    }

    private void saveDay() {
        ctx.getSharedPreferences(SP, Context.MODE_PRIVATE).edit()
           .putString("day", dayKey).putInt("said", saidToday).apply();
    }
}
