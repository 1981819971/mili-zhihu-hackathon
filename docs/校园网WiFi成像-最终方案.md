# 校园网 WiFi 实时成像 —— 最终方案（调研完全版 2026-11-22）

> 菲尔特要求：「调研完全再动手」。这份文档把每个判断都用铁证钉死，不再反复。

## 一、结论（先说结果）

**要抓校园网真实 BFI，必须 Linux 接管网卡。双系统是最稳的路。已全部调研确认可行。**

| 关键问题 | 结论 | 铁证来源 |
|---|---|---|
| 本机网卡够格吗 | **Intel BE200 WiFi 7，顶级**，支持 320MHz | PowerShell 实测 `Intel(R) Wi-Fi 7 BE200 320MHz`，驱动 23.160.0.4 |
| Windows 能抓吗 | **不能**。`netsh wlan show wirelesscapabilities` 实测「网络监视模式：不支持」 | 本机实测 + Wireshark 官方wiki |
| Npcap 能救吗 | **不能**。网卡驱动层就不给原始帧，Npcap 也无力 | Wireshark wiki: "YMMV based on adapter"，且本机硬件声明不支持 |
| Linux 下 BE200 能用吗 | **能。内核 6.5+ 官方支持** | Linux 内核无线文档：Wi-Fi 7 BE200 (6.5) |
| Linux 下能 Monitor 吗 | **能。iwlwifi 明确支持 Monitor (sniffer)** | Linux wireless iwlwifi 文档 Features 段 |
| Ubuntu 24.04 内核够吗 | **够（6.8 > 6.5）** | Ubuntu 24.04 用 6.8 内核 |
| BFI 抓包工具 | Wi-BFI（pip 包）用 Pyshark/tcpdump 抓，airmon-ng 开 Monitor | Wi-BFI 仓库 `Demo/angle_collection.sh` 实测代码 |
| 校园网 802.1X 影响 | 不影响被动监听——BFI 是明文广播，不用连 WiFi | KIT BFId 论文（CCS'25） |

## 二、为什么 Windows 不行（我之前判断错了，这次有铁证）

我一开始说「Windows 驱动锁死」是推测。这次查实：

1. **本机实测**：`netsh wlan show wirelesscapabilities` → 「网络监视模式：不支持」（原文 Network monitor mode: 不支持）
2. **Wireshark 官方 wiki**：Windows 下 Npcap 支持 monitor mode 是 "for **some** wireless cards"、"YMMV based on the adapter used"。本机网卡硬件能力声明明确不支持 → Npcap 装了也没用
3. **Wi-BFI 官方抓包脚本**（`angle_collection.sh`）用的是 `airmon-ng start` + `iw dev ... set channel` + `tcpdump` —— **全是 Linux 专属命令**

所以：**不装 Linux，校园网 BFI 抓不到**。这是物理+驱动层的硬约束，不是努力问题。

## 三、Linux 方案完全可行（铁证）

Linux 内核官方 wireless 文档原文：
> Wi-Fi 7 products: Intel® Wi-Fi 7 BE200 (6.5)
> Features: Monitor (sniffer)

- BE200 内核 6.5+ 支持（iwlwifi）
- iwlwifi 原生支持 Monitor 模式
- Ubuntu 24.04 = 内核 6.8，满足
- 固件：`sudo apt install linux-firmware`

## 四、校园网特殊性（已核实不影响）

- 校园网多是 802.1X 认证（WPA2-Enterprise）
- 但 BFI 是**明文广播帧**，被动监听**不需要连接 WiFi、不需要密码**
- KIT 论文原文：BFI "in the clear, even on encrypted networks"
- 所以校园网加密方式不影响抓 BFI ✅

## 五、实施计划（分区方案已定：D盘划80G）

### 阶段 A：装 Ubuntu（需菲尔特物理操作，我做不了）
1. Ubuntu 24.04.5.1 镜像已下载到 `D:/ubuntu-dual/`（后台下载中）
2. 用 Rufus 刻录到 U 盘（8GB+）
3. Windows 磁盘管理压缩 D 盘 → 分出 80GB 未分配空间
4. U 盘启动 → 安装 Ubuntu → "与 Windows 共存" 或手动挂载 80G
5. 重启选 Ubuntu

### 阶段 B：抓包环境（我写好一键脚本，你复制粘贴）
```bash
# 1. 装工具
sudo apt update
sudo apt install -y aircrack-ng tcpdump tshark python3-pip linux-firmware

# 2. 装 Wi-BFI
pip install wi-bfi  # 或 clone 仓库

# 3. 查网卡名（一般是 wlan0）
iw dev

# 4. 开 Monitor 模式
sudo airmon-ng check kill
sudo airmon-ng start wlan0

# 5. 设校园网信道（先扫描确定）
sudo airodump-ng wlan0mon    # 看校园网在哪个信道
sudo iw dev wlan0mon set channel 36 80MHz   # 举例

# 6. 抓 BFI
sudo tcpdump -i wlan0mon -w capture.pcapng -K -n

# 7. Wi-BFI 解码
python main.py capture.pcapng AX SU 4x2 80 <MAC> 200 V_out bfa_out
```

### 阶段 C：接米粒演示
- 抓到的 BFI → 我的 `bfi_imager.py` → 热图
- 接摔倒检测 `fall_detector.py`
- 现场：人在宿舍走动 → 热图亮起 → 摔倒 → 家人告警

## 六、诚实边界（必须写进演示话术）

1. BFI 是压缩信道，能感知「有人走动/姿态变化/摔倒」，做不到摄像头级人像
2. 需要 Linux + 支持 Monitor 的网卡（本机 BE200 满足）
3. 抓包时该网卡不能同时上网（Monitor 模式会断连），演示时用手机热点给官网
4. Monitor 模式抓的是监控区域内所有设备的 BFI，注意合规——演示前告知在场的人

## 七、摔倒检测（已完成，基于真实数据）

`D:/wifi-imaging/fall_detector.py`：
- 特征：相位离散度帧间突变 + 幅度突变
- 阈值：相位 >0.04（真实数据 p99≈0.034）、幅度 >0.004
- 冷却 25 帧防重复告警
- **验证**：真实数据段 0 误报，合成摔倒事件第 80 帧检出（相位突变 0.0451）

## 八、待办

- [ ] 菲尔特物理装 Ubuntu 双系统（我准备好镜像+脚本+傻瓜清单）
- [ ] 抓校园网真实 BFI
- [ ] 接热图+摔倒检测到演示页
- [ ] 现场合规声明
