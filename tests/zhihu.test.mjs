/* 知乎开放平台接入回归测试（AI×陪伴赛道）。
 * 锁两件事：
 *   ① search_zhihu 工具挂载正确、健康红线拦得住（身体/代词/日期不搜）；
 *   ② app.js 的接线：能力注入、话题意图路由、口吻标注「别人经验不是医嘱」。
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const norm = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8').replace(/\r\n/g, '\n');
const toolsSrc = norm('app/agent-tools.js');
const app = norm('app/app.js');

function loadTools() {
  const ctx = { window: {}, console, Promise, setTimeout, clearTimeout, Error, JSON, Date, Math, String, Number, Array, Object, RegExp, Boolean };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(toolsSrc, ctx);
  return ctx.window.MILI_TOOLS;
}

test('search_zhihu 已挂载，schema 参数含 query/count', () => {
  const T = loadTools();
  assert.ok(T.names().includes('search_zhihu'), 'search_zhihu 不在工具表');
  const sc = T.schema().find((x) => x.function.name === 'search_zhihu');
  assert.ok(sc, 'schema 里没有 search_zhihu');
  assert.deepEqual(Object.keys(sc.function.parameters.properties), ['query', 'count']);
  assert.ok(sc.function.description.includes('经验'), '描述没说清是找经验');
});

test('健康红线：代词/身体/症状词一律不打到知乎', async () => {
  const T = loadTools();
  let called = 0;
  const E = { searchZhihu: async () => { called++; return { text: 'x', items: [] }; } };
  const blocked = ['我', '这个', '我血压有点高', '血糖高吃什么好', '睡不着怎么办', '我头晕'];
  for (const q of blocked) {
    called = 0;
    const r = await T.exec('search_zhihu', { query: q }, E);
    assert.equal(r.ok, false, `「${q}」不该放行`);
    assert.equal(called, 0, `「${q}」竟然调用了知乎`);
  }
});

test('正常经验/话题查询放行，并把结果回传', async () => {
  const T = loadTools();
  let gotQ = null;
  const E = { searchZhihu: async (q) => { gotQ = q; return { text: '知乎上有人说…', src: 'https://x', items: [{ title: 't' }] }; } };
  const r = await T.exec('search_zhihu', { query: '大家怎么看待独居老人', count: 5 }, E);
  assert.equal(r.ok, true);
  assert.equal(gotQ, '大家怎么看待独居老人');
  assert.ok(r.src && r.results, '溯源/结果没回传');
});

test('后端没配知乎能力时，明确失败不伪造', async () => {
  const T = loadTools();
  const r = await T.exec('search_zhihu', { query: '怎么看独居生活' }, { searchZhihu: null });
  assert.equal(r.ok, false);
});

test('app.js 接线：能力注入 + 口吻标注 + 话题意图路由', () => {
  assert.ok(app.includes('searchZhihu: async (q, count)'), 'wireAgent 没注入 searchZhihu 能力');
  assert.ok(app.includes("want.push('search_zhihu')"), '找话题时没挂 search_zhihu');
  assert.ok(app.includes('这是别人的经验，不是大夫的话'), '口吻没标注「不是医嘱」');
  assert.ok(app.includes("'/api/zhihu_search?Query='"), '前端没调后端代理端点');
  // 密钥绝不出现在前端
  assert.ok(!/ZHIHU_ACCESS_SECRET|Bearer\s+[A-Za-z0-9]/.test(app), '前端出现密钥痕迹');
});
