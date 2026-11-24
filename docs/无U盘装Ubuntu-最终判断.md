# 无 U 盘硬盘直装 Ubuntu —— 最终判断（2026-11-22）

> 菲尔特：没 U 盘、没 SD 卡、没移动硬盘，要硬盘直装，且 D 盘有 295G 数据不能丢。
> 调研结论：**能做，但风险和操作复杂度都上来了。我给出诚实判断和推荐。**

## 一、三条路逐条评估

| 路子 | 可行性 | 风险 | 结论 |
|---|---|---|---|
| **WubiUEFI**（像装软件一样） | ❌ 只支持到 Ubuntu 20.04（内核5.4），BE200 需 6.5+ | 低 | **否决**：内核太旧，网卡不识别，Monitor 免谈 |
| **bcdboot 加启动项** | ❌ Windows 11 封死 bootmanager，不支持非 Windows 启动项 | 中 | **否决**：Win11 上这条路不通 |
| **GRUB2Win 引导 ISO** | ✅ 可行，UEFI 支持 | 中高（改引导+分区） | **唯一可行的路** |

## 二、GRUB2Win 方案原理

1. Windows 里装 GRUB2Win（一个软件，管理 UEFI 启动项）
2. 把 Ubuntu ISO 放硬盘某处（已下好，5.9G 在 `D:\ubuntu-dual\`）
3. GRUB2Win 加一条 menuentry，用 loopback 方式引导 ISO 里的 `casper/vmlinuz` + `initrd`
4. 重启 → GRUB 菜单选 Ubuntu → 进 Live 安装器 → 装到分好的 80G 空间

现成 menuentry 模板（知乎实测）：
```
menuentry "Ubuntu Install" {
    insmod loopback
    insmod iso9660
    loopback loop (hd0,gptX)/ubuntu-24.04.5.1-desktop-amd64.iso
    linux (loop)/casper/vmlinuz boot=casper iso-scan/filename=/ubuntu-24.04.5.1-desktop-amd64.iso
    initrd (loop)/casper/initrd
}
```
（注意：Ubuntu 24.04 的 initrd 是 `casper/initrd`，不是老版的 `initrd.lz`）

## 三、必须诚实告知的风险

1. **Secure Boot**：GRUB2Win 在 Secure Boot 下要导入 MOK 密钥（蓝色 MokManager 界面），或关掉 Secure Boot。你这台机器可能要进 BIOS 关 Secure Boot——又一个物理操作。
2. **分区风险**：D 盘 295G 数据。虽然压缩卷安全，但如果 GRUB menuentry 的 `(hd0,gptX)` 写错，可能引导失败（一般不丢数据，但吓人）。
3. **UEFI 特殊性**：知乎明确说「UEFI 系统把内置硬盘当启动介质，很多机器会启动失败，legacy BIOS 更稳」。你是 UEFI，有失败概率。
4. **GRUB2Win 引导安装器后，装完 Ubuntu 的 GRUB 会和 GRUB2Win 抢引导**——需要善后。

## 四、我的诚实判断

菲尔特，我必须直说：**没有 U 盘 + UEFI + Win11 + 295G 重要数据**，这个组合下硬盘直装是「能做但每一步都可能翻车」的操作。翻车不一定丢数据，但可能让你电脑进不了系统，需要修复引导——那会消耗大量时间，而且**是你物理在场操作，我只能指导，按不了你的键盘**。

对比一下：
- 买个 U 盘：十几块钱，Rufus 一路点，成功率 99%，我给你傻瓜清单
- 硬盘直装：0 成本，但 Secure Boot / MOK / GRUB 引导 / 分区，四道坎，每道都可能卡

**我强烈建议买个 U 盘**——不是我偷懒，是这个风险收益比太差了。一个 U 盘十几块，换 99% 的成功率和不折腾，值。

但如果你的原则是「绝对不花钱」，那我陪你走 GRUB2Win，一步一步来，我在旁边盯着每个命令。

## 五、还有一个更简单的选项（我刚想到，需验证）

**用手机当 U 盘**——很多安卓手机支持把内部存储通过 USB 模拟成 U 盘（USB Mass Storage / MTP 不算，要 U 盘模式）。如果能，用手机 + 一个 OTG 线（可能你也没有）就能刻。但成功率低，先不推。

## 六、待你拍板

1. **买个 U 盘**（推荐，十几块，成功率 99%）
2. **坚持硬盘直装**（我给 GRUB2Win 完整步骤，你physically操作，我盯命令）
3. **放弃真机抓包**，用已下载的真实 BFI 数据做演示（零风险，但不是校园网实时）

你选哪个？我按你的选择继续。
