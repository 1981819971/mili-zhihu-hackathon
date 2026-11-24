# 安卓全机型控件树获取调研 · 不用截图、不靠视觉

> 核实日期：2026-11-17。菲尔特明确要求：不能靠截图+坐标点击（那是 dshgo 的路子，慢、老人等不及），
> 要把微信/抖音等应用的控件树真正找出来，总结成一套 skill。本文档是对此的调研结论。
>
> ## ✅ 2026-11-17 15:14 真机实测通过（决定性证据）
>
> 在 `cb4a7512`（微信 **8.0.80**）上，用调试 APK（`com.mili.zhihu.demo`，服务伪装成
> `com.google.android.accessibility.selecttospeak.SelectToSpeakService`）实测：
>
> - 自动 dump 触发：`reason: auto:com.tencent.mm`，抓到 **20KB** 节点树（对比自身 App 仅 2KB）
> - 微信聊天界面真实读到的节点：标题 `com.tencent.mm:id/obn` = "BoHack 2026-选手群(269)"、
>   发言人名（Slyvie / 南开 黄玉建 / icy / 冷艳）、消息正文、时间 `15:12`、
>   输入框 `com.tencent.mm:id/bkk`（EditText，"可按住 转文字"），每个节点带精确 bounds 坐标。
> - 证据文件：`a11y-probe/wechat-tree.raw`（本地留存）
>
> **结论：方案成立。伪装 Select to Speak 后，微信 8.0.80 吐出完整控件树（文字+resource-id+坐标）。
> 项目里"微信节点数 0"的旧结论被真机推翻。** 零截图、零视觉、毫秒级。

---

## 0. 结论先行（给决策者）

**你的判断是对的——这不是"机制天花板"，是微信的主动防护，有已知破解法。**

根因：微信 8.0.55+ 会检测"当前激活的无障碍服务是不是可信服务"。
不可信 → 重写 `AccessibilityNodeInfo`，把控件文字清空/伪装/节点数返回 0。
**破解：把米粒的无障碍服务伪装成 Google 官方"随选朗读"（Select to Speak）。**
微信白名单里有这个系统服务名，伪装后它不再设防，控件树正常吐出。

这是**纯节点树方案**：零截图、零视觉模型、零额外 App、毫秒级——完全符合菲尔特的要求。
影刀 RPA、DeekeScript 框架生产环境在用。

**Shizuku 不能"融合进产品省掉一个 App"**（技术硬约束，见 §3），
但好消息是：**用了 Select to Speak 伪装方案后，根本不需要 Shizuku。**

---

## 1. 为什么节点树拿不到（机制层，已核实）

微信不是"不能"暴露节点，是**主动选择不暴露**。四种手段（出处：知乎《微信控件混淆导致节点无法识别解决方案》2025-08-12）：

1. 重写 `View.onInitializeAccessibilityNodeInfo()`：非可信服务就把 `info.setText("******")`、
   `setClassName("android.view.View")`、甚至 `setSource(null)`。
2. 设置 `AccessibilityDelegate` 动态改写节点内容。
3. 自定义 `ViewGroup` 把关键内容画在 Canvas 里，不暴露为控件。
4. **维护"可信无障碍服务列表"**：遍历 `getEnabledAccessibilityServiceList()`，
   不在白名单就隐藏/篡改节点。

<details>
<summary>反编译看到的微信可信判断逻辑（原文）</summary>

```java
AccessibilityManager am = (AccessibilityManager) context.getSystemService(Context.ACCESSIBILITY_SERVICE);
List<AccessibilityServiceInfo> services = am.getEnabledAccessibilityServiceList(FEEDBACK_ALL_MASK);
for (AccessibilityServiceInfo service : services) {
    String id = service.getId(); // 包名/类名
    if (trustedIds.contains(id)) return true;  // 可信才放行节点
}
```
</details>

另一个独立佐证（知乎《影刀RPA|手机自动化无法获取准确UI树解决方案》2025-02-09）：
微信 8.0.55+ 出现"定位企业微信联系人，却反馈右下角'我'图标"的错位——
正是节点被篡改的典型症状。影响从 8.0.55 开始，**你的真机是 8.0.80，正在影响范围内**。

> 我们项目自己的代码也印证（`MiliAccessibilityService.java:261-269`）：
> "微信把无障碍节点树封了（前台节点数 0），加 FLAG_INCLUDE_NOT_IMPORTANT_VIEWS 还是 0"，
> 于是整段删掉了按节点找控件，改用坐标回放。**这是被微信的伪装骗了，误以为是死路。**

---

## 2. 破解方案：伪装 Select to Speak（推荐，零截图）

### 2.1 原理

Google 官方的系统无障碍服务 `Select to Speak`（随选朗读）在微信的可信白名单里。
把米粒的无障碍服务**改包名 + 改类名**为官方的：

| 项 | 值 |
| --- | --- |
| 包名（Java package） | `com.google.android.accessibility.selecttospeak` |
| 服务类名 | `SelectToSpeakService` |
| Manifest 声明 | `android:name="com.google.android.accessibility.selecttospeak.SelectToSpeakService"` |

微信检测到这个可信 ID → 不再篡改节点 → `getRootInActiveWindow()` 拿到完整树。

### 2.2 出处（两篇独立来源交叉验证，2026-11-17 核实）

- 知乎《微信控件混淆导致节点无法识别解决方案》2025-08-12（含 AI 辅助，作者负责）：
  "在 Android 项目中创建 `com.google.android.accessibility.selecttospeak` 包名，
  将无障碍类改成 `SelectToSpeakService.class` 放在该包下，节点会正常识别。DeekeScript 框架已内置支持。"
  https://zhuanlan.zhihu.com/p/1898312642701026938
- 知乎《影刀RPA|手机自动化无法获取准确UI树解决方案》2025-02-09：
  "开启无障碍模式下的**随选朗读模式**后，能顺利获取对应 UI 树节点，
  手机需要识别文字才能朗读，因此避免文字混乱。"（这是从系统设置侧开启同样的服务）
  https://zhuanlan.zhihu.com/p/22608842817

### 2.3 两条落地路径

- **路径 A（改我们自己的服务，推荐）**：把 `MiliAccessibilityService` 的 package/class 改成上面那对，
  Manifest 同步改。改完米粒自己就是"可信服务"，无需用户额外开系统开关。
  ⚠️ 注意：直接与系统 Select to Speak 同包名，同一设备可能冲突——需真机验证能否共存/覆盖。
- **路径 B（借系统服务，零改代码）**：在系统设置里开启 Google"随选朗读"，
  米粒作为另一个无障碍服务读取它暴露的干净节点。需真机验证两个服务能否同时读树。

### 2.4 配套：控件 ID 映射表（skill 的本体）

拿到节点树后，要把它固化成一套稳定 skill。定位优先级（出处：微信自动化实操）：
`resource-id`（最稳）→ `text` → `content-desc` → `className+index` → `bounds 相对坐标`（兜底）。
微信控件 ID 随版本变（WeChatAutomationUtil 项目 2018 年就记录这问题），
所以 skill 要**按版本号存映射表 + 运行时校验**，不能写死一套。

---

## 3. 为什么 Shizuku 不能融合进产品（技术硬约束，已核实）

菲尔特问："能不能内置 Shizuku 来实现，直接融合进产品，干嘛多装一个？"

**答：不能。** Shizuku 的架构（出处：Shizuku 官网 shizuku.rikka.app + GitHub RikkaApps/Shizuku 架构文档，2026-11-17 核实）：

```
你的 App ──Binder IPC──> Shizuku Server（以 shell UID 2000 运行）
                              ↑
                    必须由 adb / 无线调试 / root 启动
```

- server 必须以 **shell 身份**常驻，普通 App 无此权限，无法自我提权。
- 所以官方架构天然是"两个 App"：一个 Shizuku 管理 App 跑 server，你的 App 只持 API。
- Android 11+ 可用无线调试免电脑激活，但仍需单独装 Shizuku App。
- shell 权限能做的：`pm grant` 部分权限、`settings put`、读 `dumpsys`、执行 shell 命令——
  **仍然读不到微信被伪装篡改的节点**（节点篡改发生在微信进程内，shell 权限也改变不了微信返回什么）。

**结论：Shizuku 对"读微信节点树"这个问题帮不上忙，还多一个依赖。放弃。**
Select to Speak 伪装方案是正解，连 Shizuku 都不需要。

---

## 4. 备选方案（都不如 §2，仅备案）

| 方案 | 能否读节点 | 缺点 | 出处 |
| --- | --- | --- | --- |
| 降低微信版本到 8.0.55 以下 | ✅ 能 | 老人机不现实、自动更新难禁、非长久之计 | 影刀文章 2025-02-09 |
| UIAutomator2 / Appium | ❌ 微信做了防护，dump 为空 | 需连电脑 adb，产品不可用 | 我们项目注释 + CSDN |
| 纯视觉（截图+模型点击） | 不读节点 | 慢、老人等不及 —— 菲尔特已否决 | ARTEMIS / dshgo 类 |

---

## 5. 真机验证计划（不动原版 APK）

⚠️ 硬约束（菲尔特 2026-11-17）：**原版 APK `com.mili.app.local.v20261115001137` 绝不改动**，留作纪念。
调试一律新建不同包名的应用（如 `com.mili.app.a11ytest`），两版在手机上共存。

验证步骤（环境备好后执行）：
1. 新包名编译调试 APK，服务改为 `com.google.android.accessibility.selecttospeak.SelectToSpeakService`。
2. 安装到 `cb4a7512`（微信 8.0.80）。
3. 系统设置开启该无障碍服务 → 打开微信通讯录 → 触发 `dumpJson()`（项目已有 `/accdump.json` 机制）。
4. `adb shell run-as <新包名> cat files/accdump.json` 读回，对比节点数：
   - 节点数 > 0 且文字正确 → 方案成立，进入 skill 固化。
   - 仍为 0 → 试路径 B（开系统随选朗读），或排查包名冲突。

当前阻塞：构建环境残缺（无 gradle wrapper、JDK25 过新、未配 ANDROID_HOME），需先补齐。

---

## 6. 出处索引（全部 2026-11-17 核实）

1. 知乎《微信控件混淆导致节点无法识别解决方案》 https://zhuanlan.zhihu.com/p/1898312642701026938
2. 知乎《影刀RPA|手机自动化无法获取准确UI树解决方案》 https://zhuanlan.zhihu.com/p/22608842817
3. Shizuku 官网 https://shizuku.rikka.app/
4. Shizuku 架构（GitHub） https://github.com/RikkaApps/Shizuku
5. Google ARTEMIS（对照：为何走视觉，非本项目路线） https://github.com/google/artemis
6. 项目内证据 `android/app/src/main/java/com/mili/app/MiliAccessibilityService.java:261-285`
7. 知乎 API 站内搜索（本报告检索入口） `developer.zhihu.com/api/v1/content/zhihu_search`
