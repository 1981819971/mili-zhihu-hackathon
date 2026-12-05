#!/usr/bin/env bash
# 米粒手机体检：插上 USB 后跑一次，看清楚「装的是哪个包、权限还在不在」。
# 用法: bash tools/phone-check.sh
set -uo pipefail
ADB="${ADB:-/d/Android/Sdk/platform-tools/adb.exe}"

echo "=== 设备"
"$ADB" devices -l

echo
echo "=== 装了哪些米粒（包名 / 版本 / 首次安装时间）"
"$ADB" shell pm list packages 2>/dev/null | grep -i mili

for p in $("$ADB" shell pm list packages 2>/dev/null | grep -i mili | sed 's/package://' | tr -d '\r'); do
  echo "--- $p"
  "$ADB" shell dumpsys package "$p" 2>/dev/null \
    | grep -E "versionName|versionCode|firstInstallTime|lastUpdateTime" | head -4
done

echo
echo "=== 无障碍服务（微信自动化全靠它，被系统关掉＝微信功能全废）"
"$ADB" shell settings get secure enabled_accessibility_services
"$ADB" shell settings get secure accessibility_enabled

echo
echo "=== 当前前台页面"
"$ADB" shell dumpsys activity activities 2>/dev/null \
  | grep -E "mResumedActivity|topResumedActivity" | head -2

echo
echo "=== 通知使用权（家人端推送/消息读取要用）"
"$ADB" shell settings get secure enabled_notification_listeners

echo
echo "=== 电池优化白名单（不在里面，后台会被杀，唤醒就哑了）"
"$ADB" shell dumpsys deviceidle whitelist 2>/dev/null | grep -i mili
