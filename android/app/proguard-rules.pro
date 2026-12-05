# 米粒混淆规则（2026-11-18）
# 策略：JS 已混淆藏住核心逻辑和 API key；Java 层只压缩/删无用代码，不改名（-dontobfuscate），
# 保证 @JavascriptInterface 桥接、无障碍服务、反射零破坏风险。

# 2026-11-18 23:20：R8 真正改名混淆。桥接/组件/服务已全部 keep（见下），
# 其余内部类会变成 a/b/c，逆向者看不懂逻辑。

# WebView JS 桥接：所有 @JavascriptInterface 方法必须保留原名
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
-keepclasseswithmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}

# 无障碍服务（按 manifest 里的类名被系统实例化）
-keep class com.mili.app.MiliAccessibilityService { *; }

# 拼音库：AppMatch 靠它把「微薄」对上「微博」、「wb」对上「微博」。
# 它内部用反射 + 资源文件（unicode_to_hanyu_pinyin.txt）读字典，
# R8 一旦改名/删类就会静默返回空读音 —— 表现是「同音字突然又认不出了」。
-keep class net.sourceforge.pinyin4j.** { *; }
-dontwarn net.sourceforge.pinyin4j.**

# 应用匹配（跟系统 PackageManager 的标签打交道，反射风险低但保住它省事）
-keep class com.mili.app.AppMatch { *; }

# 四大组件与自定义 View（反射实例化）
-keep public class * extends android.app.Activity
-keep public class * extends android.app.Service
-keep public class * extends android.content.BroadcastReceiver
-keep public class * extends android.view.View

# 保留注解和枚举
-keepattributes *Annotation*
-keepattributes Signature
-keepclassmembers enum * {
    public static **[] values();
    public static ** valueOf(java.lang.String);
}

# 保留 native 方法
-keepclasseswithmembernames class * {
    native <methods>;
}

# 🚨 2026-11-19 语音唤醒失效根因：JNI 按字段名找 maxActivePaths，
# R8 把字段名改成 a/b/c → "Failed to get field ID for maxActivePaths"，
# 00:51 之前还「离线唤醒就绪」，00:52 装混淆包后就成了「模型没起来」。
# sherpa-onnx 整个包的类名/字段名/method 名一个都不能动。
-keep class com.k2fsa.sherpa.onnx.** { *; }
-keep class com.k2fsa.sherpa.** { *; }
-dontwarn com.k2fsa.sherpa.**
-keepattributes *Annotation*
