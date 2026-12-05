// 米粒前端 JS 混淆（2026-11-18）
// 目标：删注释、压空白、扰码 API key、内联常量。不改名顶层/桥接接口（mangle:false），保证功能不坏。
// 原始文件在 _js_original/，本脚本从原始读、写回 assets/web/，可重复运行。
const fs = require('fs');
const path = require('path');
const terser = require('terser');

const SRC = path.join(__dirname, '..', '_js_original');
const DST = path.join(__dirname, '..', 'android', 'app', 'src', 'main', 'assets', 'web');

// 把明文 key 换成运行时拼接，避开"strings APK | grep sk-" 这种低级逆向
const KEY = 'sk-980afc4944ff4783af91d9bb9703f331';
function scramble(s) {
  // 逐字符 charCode 拼接，运行时 String.fromCharCode(...).join('')
  return '[' + Array.from(s).map(c => c.charCodeAt(0)).join(',') + '].map(function(n){return String.fromCharCode(n)}).join("")';
}

(async () => {
  const files = fs.readdirSync(SRC).filter(f => f.endsWith('.js'));
  for (const f of files) {
    let code = fs.readFileSync(path.join(SRC, f), 'utf8');
    // 先替换敏感字符串为运行时拼接（terser 会进一步压缩这个表达式）
    code = code.split("'" + KEY + "'").join(scramble(KEY));
    code = code.split('"' + KEY + '"').join(scramble(KEY));
    // IP / 门禁 k 不藏：它们每次 API 请求都明文出现在抓包里，藏了没意义还易破坏 URL 字符串。
    // 真正值钱的是付费 API key（已扰码）。

    const out = await terser.minify(code, {
      compress: { passes: 2, drop_console: false, unsafe: false },
      mangle: false,           // 关键：不改函数名，保住 window.* 和 Java 桥接
      format: { comments: false, semicolons: true },
      ecma: 2020,
    });
    if (out.error) { console.error(f, out.error); continue; }
    fs.writeFileSync(path.join(DST, f), out.code, 'utf8');
    const before = fs.statSync(path.join(SRC, f)).size;
    console.log(f, (before/1024).toFixed(0) + 'K -> ' + (out.code.length/1024).toFixed(0) + 'K');
  }
  console.log('完成');
})();
