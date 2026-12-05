// GoingOut 出门感知的电脑模拟（不碰手机）
// 把 Java 里的三判据照搬成 JS，喂测试数据验证逻辑
// 用法: node simulate-goingout.mjs

const OUT_METERS = 300;
const HOUR_FROM = 6, HOUR_TO = 21;

// 从 Java GoingOut.java 逐条翻译
function judge(state) {
  const { hour, distFromHome, wasHome, lastSayAgo, saidToday } = state;
  if (hour < HOUR_FROM || hour >= HOUR_TO) return { say: null, why: '不在6-21点，跳过' };
  if (distFromHome < OUT_METERS) return { say: null, why: '在家，跳过', wasHome: true };
  if (!wasHome) return { say: null, why: '本来就在外，不是"出门"，跳过' };
  if (lastSayAgo < 60 * 60 * 1000) return { say: null, why: '冷却中（1小时内说过），跳过' };
  if (saidToday >= 2) return { say: null, why: '今天说满2次了，跳过' };
  return { say: '该判出门 → 查天气', why: '触发', wasHome: false };
}

const cases = [
  { name: '早上8点，刚出小区300m外，之前在家', hour: 8, distFromHome: 450, wasHome: true, lastSayAgo: 99999999, saidToday: 0 },
  { name: '早上8点，还在家', hour: 8, distFromHome: 50, wasHome: true, lastSayAgo: 99999999, saidToday: 0 },
  { name: '早上8点，一直在外（不是刚出门）', hour: 8, distFromHome: 450, wasHome: false, lastSayAgo: 99999999, saidToday: 0 },
  { name: '凌晨2点出门', hour: 2, distFromHome: 450, wasHome: true, lastSayAgo: 99999999, saidToday: 0 },
  { name: '刚提醒过（30分钟前）又出一次门', hour: 9, distFromHome: 450, wasHome: true, lastSayAgo: 30*60*1000, saidToday: 1 },
  { name: '今天已经说过2次', hour: 9, distFromHome: 450, wasHome: true, lastSayAgo: 99999999, saidToday: 2 },
  { name: '傍晚6点出门，今天没说过', hour: 18, distFromHome: 1200, wasHome: true, lastSayAgo: 99999999, saidToday: 0 },
];

/* 教训记录（2026-11-18）：
   出门版真机闪屏，根因未定位（WebView 绘制层黑白闪、Activity 不重建）。
   原版卡顿根因 = 我全局关了无障碍，原版 A11yKeeper 自愈反复写回 → 反复绑定/解绑。
   已恢复原版无障碍，前台稳定。判据一律先电脑模拟再上真机。
   adb 文件操作必须走 PowerShell 工具（Git Bash 会把 /sdcard/ 转义成本机路径）。 */
console.log('=== GoingOut 判定逻辑模拟 ===\n');
for (const c of cases) {
  const r = judge(c);
  console.log(`${r.say ? '🔔' : '🔇'} ${c.name}`);
  console.log(`   → ${r.why}${r.say ? '：' + r.say : ''}\n`);
}
