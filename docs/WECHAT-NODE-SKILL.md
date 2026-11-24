# 微信控件树定位 Skill（真机验证版）

> 建立日期：2026-11-17。真机 `cb4a7512`，微信 **8.0.80**，全部控件 ID 来自真机 dump（非猜测）。
> 配套机制：`docs/ANDROID-NODE-TREE-RESEARCH.md`（破解原理）、`a11y-probe/`（验证 APK）。
> 用途：替代原项目里"坐标手势回放"的脆弱方案，用**真实节点树 + 控件 ID** 定位，跨机型/跨分辨率。

---

## 0. 核心结论

微信 8.0.55+ 默认对"不可信无障碍服务"篡改节点树（节点数返回 0）。
**把无障碍服务伪装成 Google 官方 `com.google.android.accessibility.selecttospeak.SelectToSpeakService`
后，微信正常吐出完整控件树。** 真机实测：聊天界面读到发言人名、消息正文、时间、输入框，
每个节点带 `resource-id` + `text` + `bounds`。零截图、零视觉、毫秒级。

---

## 1. 定位策略（优先级从高到低，命中即停）

```
① resource-id   最稳。同版本微信基本不变（见 §2 映射表）
② text          控件文字。注意通用词（"发送""更多"）会多处匹配，需限定父节点
③ content-desc  纯图标按钮靠它（如"返回""退出浮窗"）
④ className+index  同级同类多个节点时用序号区分
⑤ bounds 坐标    最后兜底；一律用相对百分比（0~100），绝不写绝对像素
```

**命中后校验**：点击前回读 `node.isClickable()`；点击后回读界面文字变化，确认动作生效
（延续米粒项目"点了没"的校验思路）。

---

## 2. 真机验证的控件映射表（微信 8.0.80）

> ⚠️ 微信 resource-id 随版本变（WeChatAutomationUtil 2018 年就记录此问题）。
> 本表 **仅对 8.0.80 有效**；运行时先读微信版本号，版本不符则降级到 §1 的 ②③④⑤ 动态定位，
> 并把新版本 ID 回写映射表。证据文件：`a11y-probe/wechat-tree.raw`、`wx-contacts.raw`。

### 2.1 聊天界面

| 语义 | resource-id | 类型 | 真机实测内容示例 |
| --- | --- | --- | --- |
| 会话/群标题 | `com.tencent.mm:id/obn` | TextView | "BoHack 2026-选手群(269)" |
| 发言人名 | `com.tencent.mm:id/brc` | TextView(click) | "Slyvie" / "南开 黄玉建" / "icy" |
| 消息正文 | `com.tencent.mm:id/bkl` | TextView(click) | "点评到位和人一样帅" |
| 引用/长文本 | `com.tencent.mm:id/bjp` | TextView | 长消息内容 |
| 时间 | `com.tencent.mm:id/br1` | TextView(click) | "15:12" |
| 输入框 | `com.tencent.mm:id/bkk` | EditText | "可按住 转文字" |
| 返回按钮 | `com.tencent.mm:id/a4p` | ImageView(desc="返回") | — |
| 返回箭头容器 | `com.tencent.mm:id/actionbar_up_indicator` | LinearLayout(click) | — |

### 2.2 会话列表（微信主页）

| 语义 | resource-id | 类型 | 实测内容示例 |
| --- | --- | --- | --- |
| 会话摘要 | `com.tencent.mm:id/ht5` | TextView | "[视频通话]" / "好的，谢谢[玫瑰]" / "已支付¥5.00" |
| 会话名 | (`brc` 同族，见原始 dump) | TextView | 群名/联系人名 |
| 底部 tab 文字 | `com.tencent.mm:id/icon_tv` | TextView | "微信" / "发现" / "通讯录" / "我" |
| 未读数 | `com.tencent.mm:id/osp` | TextView | "12" |

### 2.3 底部 tab 坐标（1080×2400 真机，仅作最后兜底）

| tab | bounds | 中心（相对百分比 x%,y%） |
| --- | --- | --- |
| 微信 | [103,2295][167,2339] | 12.5%, 96.5% |
| 通讯录 | [357,2295][453,2339] | 37.5%, 96.5% |
| 发现 | [643,2295][707,2339] | 62.5%, 96.5% |
| 我 | [929,2295][961,2339] | 87.5%, 96.5% |

### 2.4 高频通用 ID（多界面出现，需结合 text 区分）

`wjp` / `otg` / `o4k` / `kbq` / `cj1` / `cj0` / `a_4`（各 22 次出现，多为容器/装饰），
`jlt`（FrameLayout 容器）、`gp`（标题栏布局）、`cn9`/`cnf`（布局容器）。
这些**不宜单独作为定位依据**，只作层级上下文。

---

## 3. 版本适配机制（skill 能长期用的关键）

```
1. 运行时读取微信 versionName（dumpsys package com.tencent.mm）
2. 映射表按版本号分文件：wechat-8.0.80.json / wechat-<ver>.json
3. 命中版本 → 用对应 ID 表；未命中 → 纯动态定位（text/desc/className+index/bounds）
4. 每次成功定位后，把 (语义, rid, text, version) 记录回映射表
5. 节点数为 0 → 说明微信换了防自动化策略，回退到研究 §破解方案，重新找可信服务名
```

---

## 4. 与米粒主工程的集成点

- 现有 `MiliAccessibilityService.java` 第 261-269 行把"按节点找控件"整段删了，改坐标回放。
  → 恢复按节点找控件，并把服务类名伪装成 SelectToSpeak（见研究文档 §2）。
- 现有 `dumpJson()` / `dumpTree()` / `tapText()` / `tapTextTop()` 已具备节点遍历能力，可直接复用。
- `app/agent-tools.js` 的 `ui_map` 工具已会读节点树，无需重写前端。
- 定位优先级落到 `tapText`（text 定位）+ 新增 `tapRid`（按 resource-id 定位）。

---

## 5. 已验证界面 / 待补

已真机抓树验证（2026-11-17）：
- [x] 微信聊天详情页（`wechat-tree.raw`，发言人名/正文/时间/输入框齐全）
- [x] 微信会话列表 / 主页（`wx-home.raw`、`wx-contacts.raw`，底部 tab 坐标齐全）
- [x] 通讯录 tab 点击定位（经 dump 读到 `icon_tv` tab 文字与坐标）

待补（下次真机在手继续）：
- [ ] 微信"+"菜单（发红包/视频通话入口）——只抓树，不发起通话（图书馆静音约束）
- [ ] 红包详情页 / 联系人详情页
- [ ] 抖音主界面（本次卡在 SplashActivity 未抓到有效树，下次等进主页再抓）
- [ ] 各界面映射表合并成 `wechat-8.0.80.json`

> 调试注意：MIUI 限制 logcat，别靠日志判断服务是否运行——用 `nodetree.json` 时间戳为准。
> 服务只在 WINDOW_STATE_CHANGED / CONTENT_CHANGED（1.5s 节流）时 dump；界面静止时文件不更新属正常。
