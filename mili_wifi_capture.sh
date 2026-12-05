#!/bin/bash
# ============================================================
# 米粒 · 校园网 WiFi BFI 全自动抓包脚本（Ubuntu 24.04）
# 用法：插好U盘装好Ubuntu后，打开终端，敲：
#   bash ~/mili_wifi_capture.sh
# 然后按提示走，剩下的全自动。
# ============================================================
set -e

echo "============================================"
echo "  米粒 WiFi 感知 · 全自动抓包"
echo "============================================"

# ---------- 第1步：自动检测网卡 ----------
echo ""
echo "[1/6] 检测无线网卡..."
IFACE=$(iw dev | awk '$1=="Interface"{print $2}' | head -1)
if [ -z "$IFACE" ]; then
  echo "❌ 没找到无线网卡。检查：iw dev"
  exit 1
fi
echo "  ✅ 网卡: $IFACE"

# ---------- 第2步：装依赖（只需一次） ----------
echo ""
echo "[2/6] 检查并安装依赖（第一次会慢，要输密码）..."
need_install=0
for cmd in airmon-ng airodump-ng tcpdump tshark; do
  command -v $cmd >/dev/null 2>&1 || need_install=1
done
if [ $need_install -eq 1 ]; then
  echo "  正在安装 aircrack-ng / tshark / python3-pip..."
  sudo apt update -qq
  sudo apt install -y -qq aircrack-ng tshark tcpdump python3-pip linux-firmware
  echo "  ✅ 依赖装好"
else
  echo "  ✅ 依赖已齐，跳过"
fi

# ---------- 第3步：开 Monitor 模式 ----------
echo ""
echo "[3/6] 开启 Monitor 模式..."
sudo airmon-ng check kill >/dev/null 2>&1 || true
sudo ip link set $IFACE down
sudo iw dev $IFACE set type monitor
sudo ip link set $IFACE up
MON=$IFACE
echo "  ✅ Monitor 模式已开（接口: $MON）"

# ---------- 第4步：扫描校园网信道 ----------
echo ""
echo "[4/6] 扫描周围 WiFi（10秒），请看清校园网名字在哪个信道..."
echo "  （下面会列出 CH 列 = 信道）"
timeout 10 sudo airodump-ng $MON 2>/dev/null | head -40 || true
echo ""
read -p "  输入校园网的信道号（看上面 CH 列，例如 36/44/149，直接回车用36）: " CH
CH=${CH:-36}
read -p "  带宽（80 或 40，回车用80）: " BW
BW=${BW:-80}
sudo iw dev $MON set channel $CH $BW MHz
echo "  ✅ 锁定信道 $CH / ${BW}MHz"

# ---------- 第5步：抓包（60秒） ----------
echo ""
echo "[5/6] 开始抓 BFI 帧（60秒）—— 现在请人在摄像头范围里走动！"
DUR=60
OUT="$HOME/mili_capture_$(date +%H%M%S).pcapng"
echo "  抓包中... 保存到 $OUT"
echo "  （提示：这60秒网卡不能上网，正常现象）"
timeout $DUR sudo tcpdump -i $MON -w "$OUT" -K -n 2>/dev/null || true
echo "  ✅ 抓包完成: $OUT"
ls -lh "$OUT"

# ---------- 第6步：恢复网卡 ----------
echo ""
echo "[6/6] 恢复网卡正常模式..."
sudo ip link set $MON down
sudo iw dev $MON set type managed
sudo ip link set $MON up
sudo systemctl restart NetworkManager 2>/dev/null || true
echo "  ✅ 网卡已恢复"

echo ""
echo "============================================"
echo "  ✅ 全部完成！"
echo "  抓包文件: $OUT"
echo "  下一步：把这个文件拖进米粒解码脚本成像"
echo "============================================"
