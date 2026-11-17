/* 语义记忆（手机端 2026-11-15 新版核心能力）回归测试。
 *
 * 这个模块是 APK 里抽出来的新版相对 GitHub 版最大的新增：
 * 「语言记忆统一入口」—— 模型只提议结构化语义，模块校验证据后才提交。
 * 这里用 vm 沙箱把 IIFE 挂到 mock window 上，直接实测防幻觉逻辑，
 * 不是只查源码文本。锁三件事：
 *   ① 记忆标记 <mili_memory> 不泄进朗读正文；
 *   ② 没有逐字证据 / 低置信度 / 不确定专名 —— 一律不保存；
 *   ③ 改口学习经 learnSkill 落到 tool-router.learn（新调用链）。
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = fs.readFileSync(path.join(ROOT, 'app', 'semantic-memory.js'), 'utf8');

// 造一个最小 window：记忆库 add/note/bump、记忆总线、工具路由打桩，记录调用。
function makeWindow(text) {
  const saved = [], learned = [], noted = [];
  const w = {
    MILI_STORE: { register() {}, clearedAt: () => 0 },
    MILI_MEMO: {
      memo: () => saved.slice(),
      add(kind, t, src, meta) { const r = { id: 'id' + (saved.length + 1), kind, text: t, ...meta }; saved.push(r); return r; },
      note(t, tools, meta) { noted.push({ t, tools, meta }); return { id: 'n' + (noted.length + 1) }; },
      bump() {},
    },
    MILI_RHYTHM: { note() { return true; } },
    MILI_TOOL_ROUTER: { learn(intent, tool) { learned.push({ intent, tool }); }, forget() {}, register() {} },
  };
  w.window = w;
  vm.createContext(w);
  vm.runInContext(SRC, w);
  return { w, saved, learned, noted, text };
}

test('splitReply：记忆标记从朗读正文里分离，流式不提前泄露', () => {
  const { w } = makeWindow();
  const full = '好嘞，帮您记着。 <mili_memory>{"facts":[],"events":[]}</mili_memory>';
  const r = w.MILI_SEMANTIC.splitReply(full, true);
  assert.ok(!r.text.includes('mili_memory'), '记忆标记泄进了朗读正文');
  assert.ok(r.hasRecord, '没识别出记忆记录');
  assert.ok(r.proposal && Array.isArray(r.proposal.facts), '收尾没解析出结构化提议');
  // 流式未收尾时不得把 JSON 念出来
  const partial = w.MILI_SEMANTIC.splitReply('好嘞<mili_memory>{"facts":[', false);
  assert.ok(!partial.text.includes('{'), '流式阶段泄露了记忆 JSON');
});

test('commit 防幻觉：无逐字证据 / 低置信 / 不确定 —— 全部拒绝', () => {
  const raw = '我喝茶不放糖';
  const { w, saved } = makeWindow(raw);
  const job = w.MILI_SEMANTIC.begin(raw);
  const base = { kind: 'preference', key: 'user.tea.sugar', durable: true, asserted: true, confidence: 0.95, uncertain: false, entities: [] };
  // 证据必须逐字出现在原话里
  assert.equal(w.MILI_SEMANTIC.commit(job, { facts: [{ ...base, text: '喝茶不加糖', evidence: '他爱喝咖啡' }], events: [] }).saved.length, 0,
    '证据不在原话里却被保存');
  // 置信度必须 >= 0.9
  assert.equal(w.MILI_SEMANTIC.commit(job, { facts: [{ ...base, text: '喝茶不加糖', evidence: '喝茶不放糖', confidence: 0.6 }], events: [] }).saved.length, 0,
    '低置信度却被保存');
  // uncertain=true 拒绝
  assert.equal(w.MILI_SEMANTIC.commit(job, { facts: [{ ...base, text: '喝茶不加糖', evidence: '喝茶不放糖', uncertain: true }], events: [] }).saved.length, 0,
    '不确定事实却被保存');
  // 合法的一条应该保存成功
  const ok = w.MILI_SEMANTIC.commit(job, { facts: [{ ...base, text: '喝茶不加糖', evidence: '喝茶不放糖' }], events: [] });
  assert.equal(ok.saved.length, 1, '合法事实没被保存');
});

test('commit 专名保护：人名/药名无原话证据不得保存', () => {
  const raw = '记得叫我女儿小美';
  const { w, saved } = makeWindow(raw);
  const job = w.MILI_SEMANTIC.begin(raw);
  const bad = {
    facts: [{ kind: 'fact', key: 'daughter.name', text: '女儿叫小美', evidence: '记得叫我女儿小美',
      confidence: 0.95, uncertain: false, durable: true, asserted: true, entities: [{ value: '小丽', quote: '小丽' }] }],
    events: [],
  };
  // value/quote 不在原话里 —— 必须拒绝
  assert.equal(w.MILI_SEMANTIC.commit(job, bad).saved.length, 0, '专名没证据却被保存');
});

test('learnSkill：改口学习落到 tool-router.learn（新版调用链）', () => {
  const { w, learned, noted } = makeWindow();
  const job = w.MILI_SEMANTIC.begin('打开电视');
  const ok = w.MILI_SEMANTIC.learnSkill('打开电视', [{ name: 'open_tv' }], { ok: true, intent: '打开电视', epoch: job.epoch, generation: 0 });
  assert.ok(ok, 'learnSkill 没返回记录');
  assert.equal(noted.length, 1, '没写进 memo 技能');
  assert.equal(learned.length, 1, '没回调 tool-router.learn');
  assert.equal(learned[0].tool, 'open_tv', '学到的工具名不对');
});
