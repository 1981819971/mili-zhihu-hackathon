package com.mili.app;

import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;

import net.sourceforge.pinyin4j.PinyinHelper;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

/**
 * 按老人说出来的名字找 App（2026-11-19）
 *
 * 菲尔特：「确保手机上有的应用都要能够语音打开」。
 *
 * 之前的老问题有三个，全在这里解决：
 *  ① listApps 把系统应用（相机/设置/日历/时钟/计算器/短信/电话）全过滤掉了，
 *     老人说「打开相机」就只能靠写死的包名，换个 ROM 就废。
 *     → 改成 queryIntentActivities(MAIN/LAUNCHER)：桌面上看得见的，一个不漏。
 *  ② 只做「标签包含」匹配，语音识别把字听成同音字（微薄/微博、斗音/抖音、
 *     桃宝/淘宝）就找不着。→ 加无声调全拼比较，同音不同字照样命中。
 *  ③ 老人说首字母（wb、dy、zfb）或者土叫法（B站、头条、地图）。
 *     → 首字母比较 + 别名表。
 *
 * 匹配是打分的，不是「先撞上谁算谁」：得分高者胜，同分优先用户自己装的
 * （系统应用有「设置」「设置建议」这种近义标签，容易抢）。
 */
public final class AppMatch {
    private AppMatch() {}

    public static final class Hit {
        public String pkg = "";
        public String label = "";
        public boolean sys;
        public int score;
    }

    /* ---------------- 名字归一 ---------------- */

    /** 去空格标点、全角转半角、去掉「官方版/TV版/HD」这类尾巴、小写 */
    public static String norm(String s) {
        if (s == null) return "";
        StringBuilder sb = new StringBuilder(s.length());
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            if (c >= 0xFF01 && c <= 0xFF5E) c = (char) (c - 0xFEE0);   /* 全角 ASCII */
            if (c == 0x3000) c = ' ';
            if (Character.isWhitespace(c)) continue;
            if ("（）()【】[]·・-—_、,，.。:：!！?？\"'“”‘’<>《》/\\|".indexOf(c) >= 0) continue;
            sb.append(Character.toLowerCase(c));
        }
        String t = sb.toString();
        String[] tail = {"官方版", "正式版", "手机版", "免费版", "极速版", "tv版", "hd版", "hd", "tv", "app"};
        for (String x : tail) {
            if (t.length() > x.length() && t.endsWith(x)) { t = t.substring(0, t.length() - x.length()); break; }
        }
        return t;
    }

    /** 把「打开」「帮我开」这类动词去掉，只留软件名 */
    public static String stripVerb(String s) {
        String t = s == null ? "" : s.trim();
        String[] head = {"帮我打开", "给我打开", "帮忙打开", "请打开", "打开一下", "打开", "开一下", "启动", "运行", "进入", "我要用", "我想用", "我要", "我想", "给我开", "帮我开", "开"};
        for (String h : head) if (t.startsWith(h)) { t = t.substring(h.length()); break; }
        String[] tail = {"这个软件", "这个应用", "这个app", "软件", "应用", "app", "一下", "吧", "呗", "啊"};
        for (String x : tail) if (t.endsWith(x) && t.length() > x.length()) { t = t.substring(0, t.length() - x.length()); break; }
        return t.trim();
    }

    /* ---------------- 拼音 ---------------- */

    private static final HashMap<Character, String[]> PY = new HashMap<>();

    /** 单字的所有读音（无声调，小写）。非汉字返回空数组。 */
    private static String[] readings(char c) {
        String[] cached = PY.get(c);
        if (cached != null) return cached;
        String[] out;
        try {
            String[] raw = PinyinHelper.toHanyuPinyinStringArray(c);
            if (raw == null || raw.length == 0) out = new String[0];
            else {
                LinkedHashSet<String> set = new LinkedHashSet<>();
                for (String r : raw) {
                    if (r == null || r.isEmpty()) continue;
                    StringBuilder sb = new StringBuilder();
                    for (int i = 0; i < r.length(); i++) {
                        char ch = r.charAt(i);
                        if (ch >= '0' && ch <= '9') continue;
                        if (ch == 'ü' || ch == 'v') { sb.append('v'); continue; }
                        sb.append(Character.toLowerCase(ch));
                    }
                    if (sb.length() > 0) set.add(sb.toString());
                }
                out = set.toArray(new String[0]);
            }
        } catch (Throwable t) {
            out = new String[0];
        }
        PY.put(c, out);
        return out;
    }

    /** 全拼候选（多音字最多留 8 种组合），非汉字按原字符小写保留 */
    public static Set<String> pinyins(String s) {
        Set<String> cur = new LinkedHashSet<>();
        cur.add("");
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            String[] rs = readings(c);
            Set<String> next = new LinkedHashSet<>();
            if (rs.length == 0) {
                String piece = String.valueOf(Character.toLowerCase(c));
                for (String p : cur) next.add(p + piece);
            } else {
                for (String p : cur) for (String r : rs) {
                    if (next.size() >= 8) break;
                    next.add(p + r);
                }
            }
            cur = next;
            if (cur.size() > 8) {
                List<String> keep = new ArrayList<>(cur).subList(0, 8);
                cur = new LinkedHashSet<>(keep);
            }
        }
        return cur;
    }

    /** 首字母串（「黄盛田」→ hst，「微博」→ wb） */
    public static String initials(String s) {
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            String[] rs = readings(c);
            if (rs.length == 0) sb.append(Character.toLowerCase(c));
            else sb.append(rs[0].charAt(0));
        }
        return sb.toString();
    }

    /* ---------------- 土叫法 ---------------- */

    /** 老人嘴里的话 → 标签里可能出现的字。只放真·日常叫法，别乱扩。 */
    private static final String[][] ALIAS = {
            {"b站", "哔哩哔哩"}, {"哔哩", "哔哩哔哩"}, {"小破站", "哔哩哔哩"}, {"bilibili", "哔哩哔哩"},
            {"头条", "今日头条"}, {"抖音", "抖音"}, {"斗音", "抖音"},
            {"地图", "高德地图"}, {"高德", "高德地图"}, {"导航", "高德地图"},
            {"围脖", "微博"}, {"微薄", "微博"}, {"威博", "微博"}, {"weibo", "微博"},
            {"威信", "微信"}, {"wechat", "微信"},
            {"zfb", "支付宝"}, {"ali", "支付宝"},
            {"qq", "QQ"}, {"企鹅", "QQ"},
            {"网易云", "网易云音乐"}, {"云音乐", "网易云音乐"},
            {"q音", "QQ音乐"},
            {"铁路", "铁路12306"}, {"火车票", "铁路12306"}, {"买票", "铁路12306"},
            {"照相", "相机"}, {"拍照", "相机"}, {"摄像机", "相机"},
            {"照片", "相册"}, {"图片", "相册"}, {"图库", "相册"},
            {"设定", "设置"},
            {"算数", "计算器"}, {"算术", "计算器"},
            {"闹钟", "时钟"}, {"钟表", "时钟"},
            {"拨号", "电话"}, {"打电话", "电话"},
            {"信息", "短信"}, {"消息", "短信"},
            {"通讯录", "联系人"},
            {"录音", "录音机"}, {"收音", "收音机"}, {"广播", "收音机"},
            {"文件", "文件管理"}, {"文件管理器", "文件管理"},
            {"商店", "应用商店"}, {"软件商店", "应用商店"}, {"应用市场", "应用商店"}, {"小米商店", "应用商店"},
            {"上网", "浏览器"}, {"网页", "浏览器"},
            {"外卖", "美团"}, {"团购", "美团"}, {"点评", "大众点评"},
            {"二手", "闲鱼"}, {"淘宝", "淘宝"}, {"天猫", "天猫"},
            {"银行", "中国工商银行"},
    };

    /* 老人不会说、但装了就该能开的核心应用：给一点额外权重，避免被杂牌应用抢走 */
    private static final String[] POPULAR = {
            "微信", "QQ", "微博", "支付宝", "淘宝", "抖音", "快手", "拼多多", "京东",
            "高德地图", "百度地图", "美团", "大众点评", "铁路12306", "哔哩哔哩",
            "爱奇艺", "腾讯视频", "优酷", "芒果TV", "网易云音乐", "QQ音乐", "酷狗音乐",
            "今日头条", "喜马拉雅", "相机", "相册", "设置", "电话", "短信", "联系人",
            "计算器", "日历", "时钟", "天气", "录音机", "收音机", "文件管理", "应用商店",
    };

    /* ---------------- 枚举已装应用 ---------------- */

    private static List<Hit> CACHE;
    private static long CACHE_AT;

    /** 桌面上能看见的（含系统应用），用户装的排前面 */
    public static List<Hit> all(Context ctx) {
        long now = System.currentTimeMillis();
        if (CACHE != null && now - CACHE_AT < 60000L) return CACHE;
        List<Hit> out = new ArrayList<>();
        PackageManager pm = ctx.getPackageManager();
        Set<String> seen = new HashSet<>();
        try {
            Intent probe = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER);
            List<ResolveInfo> list = pm.queryIntentActivities(probe, 0);
            for (ResolveInfo ri : list) {
                if (ri == null || ri.activityInfo == null) continue;
                String pkg = ri.activityInfo.packageName;
                if (pkg == null || !seen.add(pkg)) continue;
                if (pkg.equals(ctx.getPackageName()) || pkg.startsWith("com.mili.app")) continue;
                if (pkg.equals("com.google.android.accessibility.selecttospeak")) continue;
                String label;
                try {
                    CharSequence cs = ri.loadLabel(pm);
                    label = cs == null ? pkg : String.valueOf(cs);
                } catch (Throwable t) { label = pkg; }
                if (label == null || label.trim().isEmpty() || label.equals(pkg)) {
                    try { label = String.valueOf(pm.getApplicationLabel(pm.getApplicationInfo(pkg, 0))); }
                    catch (Throwable ignored) {}
                }
                Hit h = new Hit();
                h.pkg = pkg;
                h.label = label;
                boolean sys = false;
                try {
                    sys = (ri.activityInfo.applicationInfo.flags & android.content.pm.ApplicationInfo.FLAG_SYSTEM) != 0;
                } catch (Throwable ignored) {}
                h.sys = sys;
                out.add(h);
            }
        } catch (Throwable ignored) {}
        /* 用户装的排前面：系统应用同名标签（如「设置」）不该抢在用户应用前 */
        List<Hit> user = new ArrayList<>(), sysl = new ArrayList<>();
        for (Hit h : out) (h.sys ? sysl : user).add(h);
        user.addAll(sysl);
        CACHE = user;
        CACHE_AT = now;
        return user;
    }

    public static void invalidate() { CACHE = null; CACHE_AT = 0; }

    /* ---------------- 打分 ---------------- */

    private static boolean popular(String label) {
        String n = norm(label);
        for (String p : POPULAR) if (norm(p).equals(n)) return true;
        return false;
    }

    /** 老人说的词和某个标签有多像；0 表示不像 */
    private static int score(String nw, String iniW, Set<String> pyW, String nl, String iniL, Set<String> pyL) {
        if (nw.isEmpty() || nl.isEmpty()) return 0;
        if (nl.equals(nw)) return 1000;
        /* 标签以说的词开头 / 包含（「淘宝」⊂「手机淘宝」） */
        if (nl.startsWith(nw) && nw.length() >= 2) return 900 - Math.min(120, nl.length() - nw.length());
        if (nl.contains(nw) && nw.length() >= 2) return 860 - Math.min(120, nl.length() - nw.length());
        /* 说的词包含标签（「哔哩哔哩动画」→ 哔哩哔哩；「打开高德地图导航」） */
        if (nw.contains(nl) && nl.length() >= 2) return 800 - Math.min(120, nw.length() - nl.length());
        /* 同音不同字：微薄/微博、斗音/抖音、桃宝/淘宝 —— 语音识别听错字也能对上 */
        if (nw.length() >= 2 && !pyW.isEmpty() && !pyL.isEmpty()) {
            for (String a : pyW) for (String b : pyL) if (a.equals(b) && a.length() >= 2) return 880;
            for (String a : pyW) for (String b : pyL) {
                if (a.length() >= 3 && (a.startsWith(b) || b.startsWith(a))) return 700;
            }
        }
        /* 首字母：老人直接说 wb / dy / zfb，或者标签是英文（WeChat） */
        if (iniW.length() >= 2 && iniW.equals(iniL)) return 850;
        if (iniW.length() >= 3 && iniL.startsWith(iniW)) return 640;
        return 0;
    }

    /** 找最像的一个；找不到返回 null */
    public static Hit find(Context ctx, String want) {        String raw = stripVerb(want);
        String nw = norm(raw);
        if (nw.isEmpty()) return null;
        String iniW = initials(nw);
        Set<String> pyW = pinyins(nw);

        /* 别名先摊平成候选词，跟原话一起比。双向：老人说「短信」、标签叫「信息」，
           反过来老人说「信息」、标签叫「短信」，都得认。 */
        LinkedHashSet<String> wants = new LinkedHashSet<>();
        wants.add(raw);
        for (String[] pair : ALIAS) {
            String a = norm(pair[0]), b = norm(pair[1]);
            if (a.equals(nw)) wants.add(pair[1]);
            if (b.equals(nw)) wants.add(pair[0]);
        }

        Hit best = null;
        int bestScore = 0;
        for (Hit h : all(ctx)) {
            String nl = norm(h.label);
            String iniL = initials(nl);
            Set<String> pyL = pinyins(nl);
            int sc = 0;
            boolean viaAlias = false;
            for (String w : wants) {
                String n = norm(w);
                int s = score(n, initials(n), pinyins(n), nl, iniL, pyL);
                if (s > sc) { sc = s; viaAlias = !w.equals(raw); }
            }
            if (sc == 0) continue;
            if (viaAlias) sc -= 5;                 /* 别名绕了一层，同分时让原话优先 */
            if (popular(h.label)) sc += 8;
            if (h.sys) sc -= 12;                   /* 系统应用容易被近义标签抢走 */
            if (sc > bestScore) { bestScore = sc; h.score = sc; best = h; }
            else if (sc == bestScore && best != null && nl.length() < norm(best.label).length()) {
                h.score = sc; best = h;
            }
        }
        /* 分数太低说明只是沾了个边（比如「打开视频」对上「腾讯视频」），宁可不认 */
        if (best == null || bestScore < 500) {
            /* 有些系统应用没有桌面图标，按包名/标签永远找不到 —— 拨号器就是典型：
               真机上 141 个应用里根本没有「电话」，只能走 DIAL 意图。
               这类给一个特殊标记，交给 launch() 发意图。 */
            Hit sp = special(nw);
            if (sp != null) return sp;
            return null;
        }
        best.score = bestScore;
        return best;
    }

    /* 特殊入口：名字 → 系统意图。只有「按标签找不到」时才会走到这里。 */
    private static Hit special(String nw) {
        Hit h = new Hit();
        h.score = 600;
        if (nw.contains("电话") || nw.contains("拨号") || nw.contains("拨打") || nw.equals("通话")) {
            h.pkg = "@@dial"; h.label = "电话"; return h;
        }
        if (nw.contains("相机") || nw.contains("拍照") || nw.contains("照相")) {
            h.pkg = "@@camera"; h.label = "相机"; return h;
        }
        if (nw.contains("短信") || nw.equals("信息") || nw.equals("消息")) {
            h.pkg = "@@sms"; h.label = "短信"; return h;
        }
        if (nw.equals("设置") || nw.contains("设置")) {
            h.pkg = "@@settings"; h.label = "设置"; return h;
        }
        return null;
    }

    /** 没找到时，给几个最像的名字，让老人/模型自己纠一句 */
    public static String near(Context ctx, String want, int n) {
        String nw = norm(stripVerb(want));
        if (nw.isEmpty()) return "";
        List<Hit> list = new ArrayList<>(all(ctx));
        final HashMap<String, Integer> sc = new HashMap<>();
        for (Hit h : list) {
            int s = 0;
            String nl = norm(h.label);
            if (nl.startsWith(nw) || nw.startsWith(nl)) s = 3;
            else if (nl.contains(nw) || nw.contains(nl)) s = 2;
            else if (!initials(nl).isEmpty() && initials(nl).charAt(0) == initials(nw).charAt(0)) s = 1;
            sc.put(h.pkg, s);
        }
        list.sort((a, b) -> {
            int x = sc.getOrDefault(a.pkg, 0), y = sc.getOrDefault(b.pkg, 0);
            if (x != y) return y - x;
            return a.label.length() - b.label.length();
        });
        StringBuilder sb = new StringBuilder();
        int k = 0;
        for (Hit h : list) {
            if (sc.getOrDefault(h.pkg, 0) <= 0) break;
            if (k++ >= n) break;
            if (sb.length() > 0) sb.append('、');
            sb.append(h.label);
        }
        return sb.toString();
    }

    /** 启动一个包；返回是否真发出去了 */
    public static boolean launch(Context ctx, String pkg) {
        try {
            if (pkg != null && pkg.startsWith("@@")) {
                Intent i;
                if (pkg.equals("@@dial")) i = new Intent(Intent.ACTION_DIAL);
                else if (pkg.equals("@@camera")) i = new Intent("android.media.action.STILL_IMAGE_CAMERA");
                else if (pkg.equals("@@sms")) i = new Intent(Intent.ACTION_VIEW, android.net.Uri.parse("sms:"));
                else if (pkg.equals("@@settings")) i = new Intent(android.provider.Settings.ACTION_SETTINGS);
                else return false;
                i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                ctx.startActivity(i);
                return true;
            }
            Intent i = ctx.getPackageManager().getLaunchIntentForPackage(pkg);
            if (i == null) {
                /* 万一没有启动入口，按 MAIN 再找一次 */
                i = new Intent(Intent.ACTION_MAIN);
                i.setPackage(pkg);
                i.addCategory(Intent.CATEGORY_LAUNCHER);
            }
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            ctx.startActivity(i);
            return true;
        } catch (Throwable t) {
            return false;
        }
    }
}
