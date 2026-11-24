package com.mili.app;

import android.os.Handler;
import android.os.Looper;
import android.util.Log;

/**
 * 语义驱动的操作流程（2026-11-18 重写）——纯节点树，不靠坐标、不靠截图。
 *
 * 菲尔特明令：「我要节点树操作，通用，不要坐标回放。」
 *
 * 每一步都用 AccessibilityNodeInfo：
 *   - 点击：tapText(key) 找 text/content-desc 匹配的可点节点 → performAction(CLICK)
 *   - 输入：typeText()  找可编辑节点 → ACTION_SET_TEXT
 * 全程不碰屏幕坐标、不截图。换机型/分辨率/字体/dpi 都不影响——
 * 因为按钮的文字是微信定义的，不是屏幕定义的。
 *
 * 关键：微信是异步启动的，必须等它到前台且根节点可读了再开始，
 * 否则第一步 tapText 抓到的是桌面节点，必然失败。
 */
public final class SemanticFlow {

    private static final String TAG = "MiliSemantic";
    private static final Handler H = new Handler(Looper.getMainLooper());
    private static final long STEP_MS = 1000L;      // 每步之间等页面稳定
    private static final int READY_RETRY = 30;      // 等微信就绪最多 30 次（Android16 冷启动慢，实测）

    public interface Done {
        void onDone(boolean ok, String detail);
    }

    /** 微信发消息：等微信就绪 → 搜索 → 输入名字 → 点联系人 → 输入正文 → 发送 */
    public static void wechatSend(final String who, final String text, final Done done) {
        H.post(new Runnable() {
            @Override public void run() {
                new Thread(new Runnable() {
                    @Override public void run() {
                        final StringBuilder log = new StringBuilder();
                        try {
                            if (!gotoHome(log)) {
                                finish(false, "微信没回到首页", log, done); return;
                            }
                            // 1. 点搜索图标（候选词：搜索/搜索按钮）
                            if (!click("搜索|搜索按钮", log)) { finish(false, "没找到微信的搜索按钮", log, done); return; }
                            // 2. 点顶部搜索框（候选词：搜索/搜索输入框）
                            if (!click("搜索|搜索输入框|搜索联系人", log)) { finish(false, "没找到搜索框", log, done); return; }
                            // 3. 输入联系人名字
                            if (!inputName(who, log)) { finish(false, "没法输入「" + who + "」", log, done); return; }
                            // 4. 点搜索结果里的联系人：默认点第一个（首字母搜出来的就是对的）
                            if (!pickContact(log)) { finish(false, "没找到联系人结果", log, done); return; }
                            waitChatReady(log);   // 等聊天页节点就绪（Android16 窗口切换慢）
                            // 5. 点聊天输入框（拿焦点）
                            if (!clickInput(log)) { finish(false, "没找到聊天输入框", log, done); return; }
                            // 6. 输入正文（微信聊天框不认 SET_TEXT，必须用剪贴板粘贴）
                            if (!inputPaste(text, log)) { finish(false, "没法输入要发的话", log, done); return; }
                            // 7. 点发送
                            if (!click("发送", log)) { finish(false, "没找到发送按钮", log, done); return; }
                            finish(true, "我去微信里给" + who + "发了，你等一下啊", log, done);
                        } catch (Throwable t) {
                            finish(false, "出了点岔子：" + t.getClass().getSimpleName(), log, done);
                        }
                    }
                }).start();
            }
        });
    }

    /** 微信通话：等就绪 → 搜索 → 进聊天 → 点"+" → 点面板里的"视频通话"/"语音通话"。
        2026-11-18 菲尔特给图确认：入口是右下角"+"号，不是顶部电话图标。 */
    public static void wechatCall(final String who, final boolean video, final Done done) {
        H.post(new Runnable() {
            @Override public void run() {
                new Thread(new Runnable() {
                    @Override public void run() {
                        final StringBuilder log = new StringBuilder();
                        try {
                            if (!gotoHome(log)) { finish(false, "微信没回到首页", log, done); return; }
                            if (!click("搜索", log)) { finish(false, "没找到搜索按钮", log, done); return; }
                            if (!click("搜索", log)) { finish(false, "没找到搜索框", log, done); return; }
                            if (!inputName(who, log)) { finish(false, "没法输入名字", log, done); return; }
                            if (!pickContact(log)) { finish(false, "没找到联系人结果", log, done); return; }
                            // 等聊天页真正就绪：Android16 上 lastWindow 缓存更新慢，
                            // 必须直接读节点树找聊天页特征（输入框"按住说话"/"发消息"/"视频通话"）
                            waitChatReady(log);
                            /* 关键：微信输入框默认在"按住说话"语音模式，此时右下角是语音切换键不是"+"。
                               先点"可按住 转文字"切到键盘模式，"+"才会出现（发消息流程也是这么做）。 */
                            click("可按住 转文字|转文字|发消息", log);
                            try { Thread.sleep(600); } catch (InterruptedException ignored) {}
                            // 进聊天页了。点右下角"+"号（面板入口）
                            if (!click("更多功能按钮|更多|加号", log)) {
                                finish(false, "没找到聊天页的+号", log, done); return;
                            }
                            try { Thread.sleep(STEP_MS); } catch (InterruptedException ignored) {}
                            /* 2026-11-18 菲尔特给图明确：
                               点"+"展开的面板里只有"视频通话"，点它会进入第二层选择页，
                               里面才有"语音通话"和"视频通话"两个按钮。 */
                            if (!click("视频通话", log)) {
                                finish(false, "面板里没找到视频通话入口", log, done); return;
                            }
                            try { Thread.sleep(STEP_MS); } catch (InterruptedException ignored) {}
                            // 第二层选择页：语音点"语音通话"，视频点"视频通话"
                            // 多等一下——Android16 上弹窗/选择页出现更慢
                            try { Thread.sleep(STEP_MS + 500); } catch (InterruptedException ignored) {}
                            String target = video
                                    ? "视频通话|视频聊天|视频通话按钮|Video call|呼叫"
                                    : "语音通话|语音通话按钮|语音聊天| Voice call|呼叫";
                            if (!click(target, log)) {
                                /* 卡住时把当前窗口节点打出来，下次连上真机能直接看到按钮真名 */
                                String dbg = MiliAccessibilityService.nodeMap();
                                android.util.Log.i(TAG, "通话选择页节点=" + (dbg == null ? "null" : dbg.substring(0, Math.min(2500, dbg.length()))));
                                finish(false, "选择页里没找到" + (video ? "视频通话" : "语音通话"), log, done); return;
                            }
                            finish(true, "我去给" + who + (video ? "打视频了" : "打语音了"), log, done);
                        } catch (Throwable t) {
                            finish(false, "出了点岔子：" + t.getClass().getSimpleName(), log, done);
                        }
                    }
                }).start();
            }
        });
    }

    /** 等聊天页节点就绪：直接读 nodeMap 找聊天页特征，不靠 lastWindow 缓存
        （Android16 上窗口事件回调滞后，缓存会落后好几秒） */
    private static void waitChatReady(StringBuilder log) {
        String[] marks = {"按住说话", "发消息", "视频通话", "语音输入", "表情"};
        for (int i = 0; i < 15; i++) {
            String root = MiliAccessibilityService.nodeMap();
            if (root != null && root.contains("\"pkg\":\"com.tencent.mm\"")) {
                for (String m : marks) {
                    if (root.contains(m)) { log.append("聊天页就绪(").append(m).append(") "); return; }
                }
            }
            try { Thread.sleep(600); } catch (InterruptedException ignored) {}
        }
        log.append("聊天页未就绪(无输入框特征) ");
    }

    /** 无差别把微信弄回聊天列表首页（菲尔特 2026-11-19 明令）。
        不管停在聊天页/我tab/搜索页，循环：按返回键 + 点底部"微信"tab，直到出现"搜索"按钮。 */
    private static boolean gotoHome(StringBuilder log) {
        boolean front = false;
        for (int i = 0; i < READY_RETRY; i++) {
            String root = MiliAccessibilityService.nodeMap();
            if (root != null && root.contains("\"pkg\":\"com.tencent.mm\"") && countNodes(root) >= 3) {
                front = true; log.append("微信前台 "); break;
            }
            try { Thread.sleep(700); } catch (InterruptedException ignored) {}
        }
        if (!front) { log.append("微信未到前台 "); return false; }
        for (int i = 0; i < 16; i++) {
            String root = MiliAccessibilityService.nodeMap();
            if (root != null && root.contains("搜索")) {
                log.append("微信回首页(第").append(i).append("轮) "); return true;
            }
            // 优先点底部"微信"tab——tab 点在聊天页/我tab/搜索页都能回列表，不会把微信退回桌面
            String tab = MiliAccessibilityService.tapBottomTab("微信");
            log.append("[tab=").append(brief(tab)).append("] ");
            try { Thread.sleep(900); } catch (InterruptedException ignored) {}
            // 只有 tab 点不到（说明在 deeper 子页面没底部栏）才按一次返回
            if (tab == null || !tab.contains("\"ok\":true")) {
                MiliAccessibilityService svc = MiliAccessibilityService.self();
                if (svc != null) {
                    try { svc.performGlobalAction(android.accessibilityservice.AccessibilityService.GLOBAL_ACTION_BACK); }
                    catch (Throwable ignored) {}
                }
                try { Thread.sleep(600); } catch (InterruptedException ignored) {}
            }
        }
        log.append("回首页失败 "); return false;
    }

    /** 数 nodeMap JSON 里节点个数（粗略：数 "b":" 坐标字段） */
    private static int countNodes(String json) {
        if (json == null) return 0;
        int c = 0, i = 0;
        while ((i = json.indexOf("\"b\":\"", i)) >= 0) { c++; i += 5; }
        return c;
    }

    /** 按 text/desc 点击。key 可传多个候选词（用 | 分隔），微信不同页面 desc 不一样 */
    private static boolean click(String key, StringBuilder log) {
        String[] keys = key.split("\\|");
        for (int round = 0; round < 2; round++) {       // 两轮：等页面加载
            for (String k : keys) {
                String r = MiliAccessibilityService.tapText(k);
                log.append(k).append("=").append(brief(r)).append(" ");
                if (r != null && r.contains("\"ok\":true")) return true;
            }
            try { Thread.sleep(STEP_MS); } catch (InterruptedException ignored) {}
        }
        return false;
    }

    /** 点搜索结果：排除输入框里的同名文字，只点下方的可点结果 */
    private static boolean clickBelow(String key, StringBuilder log) {
        for (int round = 0; round < 3; round++) {
            String r = MiliAccessibilityService.tapTextBelow(key, 160);
            log.append(key).append("(下方)=").append(brief(r)).append(" ");
            if (r != null && r.contains("\"ok\":true")) return true;
            try { Thread.sleep(STEP_MS); } catch (InterruptedException ignored) {}
        }
        return false;
    }

    /** 点搜索结果里的联系人。
        关键：ASR 常把名字听错字（"黄盛田"→"黄圣甜"），但首字母 hst 是对的，
        搜出来结果是对的。所以按 ASR 名字匹配不到时，退而点结果里第一个
        "联系人"项（微信联系人结果下方有"联系人"标注，群聊没有）。 */
    private static boolean pickContact(StringBuilder log) {
        /* 菲尔特明令：「默认点第一个就行」。ASR 常听错名字字（盛→圣），
           但首字母搜出来的第一个结果就是对的联系人，不必再按名字匹配。
           "联系人"标注是微信联系人结果专属（群聊结果没有），点它=点第一个联系人。 */
        for (int i = 0; i < 3; i++) {
            String r = MiliAccessibilityService.tapTextBelow("联系人", 160);
            log.append("第一个联系人=").append(brief(r)).append(" ");
            if (r != null && r.contains("\"ok\":true")) return true;
            try { Thread.sleep(STEP_MS); } catch (InterruptedException ignored) {}
        }
        return false;
    }

    /** 搜人名的首选方式：拼音首字母（"女儿"→"ne"）。
        微信搜索框支持首字母匹配，且纯 ASCII 避开中文 SET_TEXT 偶发不进字的坑。
        首字母失败才退回中文全名。 */
    private static boolean inputName(String name, StringBuilder log) {
        String py = Pinyin.initials(name);
        log.append("首字母[").append(py).append("] ");
        /* 点开搜索框后输入框要一点点才拿到焦点（Android16 更慢）。
           no_input 时等一下重试，别急着退回中文——首字母是首选。 */
        if (!py.isEmpty()) {
            for (int i = 0; i < 5; i++) {
                if (input(py, log)) return true;
                log.append("等输入框重试 ");
                try { Thread.sleep(700); } catch (InterruptedException ignored) {}
            }
        }
        log.append("首字母失败,退回中文 ");
        return input(name, log);
    }

    /** 输入文字（节点 ACTION_SET_TEXT）——搜索框用 */
    private static boolean input(String text, StringBuilder log) {
        String r = MiliAccessibilityService.typeText(text);
        log.append("输入[").append(text).append("]=").append(brief(r)).append(" ");
        return r != null && r.contains("\"ok\":true");
    }

    /** 输入文字（剪贴板 ACTION_PASTE）——微信聊天框用，它不认 SET_TEXT */
    private static boolean inputPaste(String text, StringBuilder log) {
        String r = MiliAccessibilityService.pasteInto(text);
        log.append("粘贴[").append(text).append("]=").append(brief(r)).append(" ");
        return r != null && r.contains("\"ok\":true");
    }

    /** 点聊天输入框，让它进入文本输入态（微信默认是"按住说话"，不点直接 typeText 会失败） */
    private static boolean clickInput(StringBuilder log) {
        /* 微信输入框占位文字可能是「按住 说话」「可按住 转文字」「发消息」等，
           逐个试。点中后它会变成可编辑 EditText，下一步 typeText 才找得到。 */
        return click("可按住 转文字|按住 说话|发消息|输入消息", log);
    }

    private static void finish(final boolean ok, final String detail,
                               final StringBuilder log, final Done done) {
        Log.i(TAG, (ok ? "OK " : "FAIL ") + log);
        H.post(new Runnable() {
            @Override public void run() {
                if (done != null) done.onDone(ok, detail);
            }
        });
    }

    private static String brief(String s) {
        if (s == null) return "null";
        return s.length() > 60 ? s.substring(0, 60) : s;
    }
}
