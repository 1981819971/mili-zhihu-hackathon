# 跨机型适配 · Android16 真机成功（2026-11-18 23:52）

## 铁证
室友手机（红米 2407FRK8EC / Android 16 / 微信 8.0.80）微信"黄盛田"聊天窗口
23:52 绿色气泡「对方已拒绝 📹」——米粒自动拨出的视频通话，对方拒接。
语音、发消息同样跑通。

## 排查过程（根因不是权限，是时序+ASR）
1. 一开始怀疑无障碍没开 → 实测服务绑着、伪装壳名字对，**权限没问题**。
2. 日志 `wechat_message ok=true` 后无 MiliSemantic → 清日志实时复现。
3. 发现 `getWindows()` 只有 SystemUI + 米粒窗口 → 误判"微信就绪"。
4. 根因1：`waitWechat` 只信 lastWindow 缓存 + nodes 非空，
   Android16 上 startActivity 后窗口切换慢，读到的是米粒自己窗口（非空但非微信）。
   → 改：必须实测 dumpJson 的 `pkg == com.tencent.mm` 才认就绪，重试 30 次。
5. 根因2：`聊天页就绪` 靠 lastWindow 缓存的 ChattingUI，Android16 回调滞后 → 恒 false。
   → 改：直接读 nodeMap 找聊天页特征（按住说话/发消息/视频通话）。
6. 根因3：ASR 把"黄盛田"听成"黄圣甜"，按名字匹配不到联系人。
   但首字母 hst 对两个写法都对 → 菲尔特明令「默认点第一个」。
   → 改：`pickContact()` 点搜索结果里第一个"联系人"标注项（群聊结果无此标注）。
7. 根因4：首字母转不出来（"圣甜"原样）。Android16 上 getBytes("GB2312") 不可靠。
   → 改：Pinyin.java 加高频字直接表（黄h圣s甜t...），实测 hst 正确。

## 通用性结论
这套节点树方案跨 Android 14 / Android 16、跨微信 8.0.80 均可用。
三个关键适配点：就绪判断必须查 pkg、页面切换用节点特征不用缓存、找人用首字母+第一个结果。

## 交付注意
- 室友手机 adb 受限（Android16 收紧 shell 权限）：pm grant / settings put 被拒，
  USB 安装需在开发者选项开"USB应用安装"。
- 发给别人的 APK 必须走正常无障碍授权流程，不能靠 adb 静默写入。
