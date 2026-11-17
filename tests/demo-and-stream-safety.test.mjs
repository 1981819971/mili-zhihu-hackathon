/* 静态回归：演示模式三条硬规矩 + 流式首句起播的接线。
   这些是 2026-11-14 菲尔特在真机上亲眼看出来的问题，改完用断言焊死，
   免得下次改前端又被覆盖回去。 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const norm = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8').replace(/\r\n/g, '\n');
const app = norm('app/app.js');
const agent = norm('app/agent.js');
const html = norm('app/index.html');
const css = norm('app/app.css');

test('首页不再自动进演示模式：localStorage 开关位已删', () => {
  assert.ok(!app.includes("getItem('mili_demo_on')"), 'boot 仍在自动恢复演示模式');
  assert.ok(!app.includes("setItem('mili_demo_on'"), 'start 仍在写持久化开关');
  assert.ok(app.includes("localStorage.removeItem('mili_demo_on')"), '开机没清历史遗留开关位');
  assert.ok(app.includes('var D = {\n    on: false,'), '默认必须是关');
});

test('遍数由演示者手动切：forceStep / setStep / 两组按钮', () => {
  assert.ok(app.includes('forceStep: 0'), '缺 forceStep 状态');
  assert.ok(app.includes('if (D.forceStep) return D.forceStep;'), 'stepNow 没尊重手动覆盖');
  assert.ok(app.includes('function setStep(n)'), '缺手动切遍入口');
  assert.ok(app.includes('setStep: setStep,'), 'setStep 没导出，现场没法用 CDP 切');
  assert.ok(app.includes("querySelectorAll('[data-demostep]')"), '按钮没绑事件');
  assert.equal((html.match(/data-demostep=/g) || []).length, 4, 'HUD + 面板各两个按钮');
  assert.ok(html.includes('第 1 遍 · 会追问') && html.includes('第 2 遍 · 直接跳'));
});

test('🔑 专用属性：引导页 9 个 data-step 没被误绑', () => {
  assert.equal((html.match(/data-step=/g) || []).length, 9);
  assert.equal((app.match(/querySelectorAll\('\[data-step\]'\)/g) || []).length, 0);
  assert.ok(app.includes("querySelectorAll('.onb-step')"), '引导页原逻辑还在');
});

test('彻底两遍：HTML 里没有第三遍的任何痕迹', () => {
  assert.ok(!html.includes('共 3'), '提词条还写着共 3');
  assert.ok(html.includes('第 1 遍 / 共 2'));
  assert.ok(!html.includes('data-n="3"'), '面板还有第三行');
  assert.ok(html.includes('<span class="dh-dots" id="dhDots"><i class="on"></i><i></i></span>'));
  assert.ok(!html.includes('说三遍'), '说明文字还说三遍');
  assert.ok(html.includes('这两遍的实测'));
  assert.ok(app.includes('D.runs = { 1: null, 2: null }'));
  assert.ok(app.includes("'第 ' + s + ' 遍 / 共 2'"));
  assert.ok(app.includes('return stepNow() < 2;'), 'blockSkill 只挡第 1 遍');
});

test('切换按钮有样式，且不碰全站配色', () => {
  assert.ok(css.includes('#demoHud .dh-sw'), '缺切换按钮样式');
  assert.ok(css.includes('.ds-sw button.on{background:var(--accent)'));
  assert.ok(!/#[0-9a-fA-F]{6}.*(?:暖黄|orange)/.test(css));
});

test('🔑 改口学习链路完整：语义记忆提交 + 工具路由 learn 定义 + forget 回退', () => {
  // 语义记忆重构后，改口学习不再由 app.js 直接调 learn，而是经 semantic-memory 结构化提交。
  // 锁三件事：tool-router 仍提供 learn 定义；semantic-memory 已从 index.html 加载；forget 回退链还在。
  const router = fs.readFileSync(path.join(ROOT, 'app', 'tool-router.js'), 'utf8');
  assert.ok(/function learn\(utterance, toolName\)/.test(router), 'tool-router 丢了 learn 定义');
  assert.ok(html.includes('semantic-memory.js'), '语义记忆模块没加载，改口学习链路断了');
  assert.ok(/MILI_TOOL_ROUTER\.forget\(/.test(app), 'forget 回退链丢失');
  assert.ok(!/MILI_TOOL_ROUTER\.learn\(/.test(app), '仍从 app.js 直接调 learn（旧链路未清理干净）');
});

test('流式首句起播：onDelta 接回、确定性 streamed、纯说话轮才开', () => {
  assert.ok(!app.includes('onDelta: null,'), '流式还关着');
  assert.ok(app.includes('window.__MILI_NO_STREAM'), '缺现场一键回退开关');
  assert.ok(app.includes('ssFeed(chunk, myTurn)'), 'onDelta 没带 turn 归属');
  assert.ok(app.includes('ssEnd(finalText, myTurn)'), 'onStreamEnd 没带 turn 归属');
  assert.ok(app.includes('r && r.streamed && SS.turn'), 'streamed 还在靠队列状态猜');
  assert.ok(agent.includes('streamed: streamedChars > 0'), '内核没回传 streamed');
  assert.ok(agent.includes('!useTools && !anyFailYet && !riskyFirst'), '挂工具轮没被排除');
  assert.ok(html.includes('stream-speak.js'), 'index.html 没加载新模块');
  assert.ok(app.includes('window.MILI_STREAM'), 'SS 没接新模块');
  assert.ok(app.includes('const id = it.id ||'), '没用稳定 id 对账');
});

test('npm test 必须跑全部测试文件，不能只跑一个', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  assert.match(pkg.scripts.test, /tests\/\*\.test\.mjs/, 'npm test 只跑单个文件时，其余 51 条形同虚设');
});

test('评测分母只算该调工具的句子，5 条「不该调」不计入', () => {
  const r = JSON.parse(fs.readFileSync(path.join(ROOT, 'eval', 'results.json'), 'utf8')).tools;
  assert.equal(r.cases, 31);
  assert.equal(r.actCases, 26);
  assert.equal(r.noToolCases, 5);
  assert.equal(r.firstToolHitRate, 0.8846);
  assert.equal(r.routerTop1Rate, 0.8846);
  assert.equal(r.injectedHitRate, 0.9615);
  assert.equal(r.metricScope, 'retrieval-only');
});

test('回退删的是最新技能，且同时撤掉检索样本', () => {
  /* skillNote 用 unshift，最新在 [0]；原来删 [length-1] 删的是最老的。 */
  assert.match(app, /var target = sk && sk\.length \? sk\[0\] : null/, '回退没有取最新技能');
  assert.match(app, /MILI_TOOL_ROUTER\.forget/, '回退没有撤销 BM25 样本');
  assert.ok(!/if \(!M \|\| !M\.skillList\)/.test(app),
    'MILI_MEMO 导出的名字是 skills，M.skillList 恒为 undefined');
});

test('电视信源直达：排在问答缓存与技能之前，听戏映射 CCTV-11', () => {
  // 新版把锚点注释改为「0) 它学会的那条」/「①.0 日期直答」，功能顺序不变。
  const iFast = app.indexOf('它学会的那条，先接管');
  const iRule = app.indexOf('const DATE_SKIP_RULE');
  const iSkill = app.indexOf('① skill 缓存');
  assert.ok(iFast > 0 && iRule > 0 && iSkill > 0, `三个锚点必须都存在 (${iFast}/${iRule}/${iSkill})`);
  assert.ok(iFast < iRule && iFast < iSkill, '信源直达必须在问答缓存和 skill 之前');
  assert.match(app, /['"]戏曲['"]/, '戏曲类词必须进 CCTV-11 的键，否则会掉到抖音兜底');
  assert.match(app, /fastReply: (?:_?done)/, '电视打开必须带 fastReply，否则工具后还要多跑一轮');
  // 新版 skillSane 只接 tools；错源校验下沉到 tool-router 的 corrections + semantic-memory 的 intent。
  assert.match(app, /function skillSane\(tools\)/, 'skillSane 校验函数丢失');
  assert.ok(/MILI_TOOL_ROUTER\.forget\(/.test(app), '工具路由回退链丢失，挡不住错源技能');
});
