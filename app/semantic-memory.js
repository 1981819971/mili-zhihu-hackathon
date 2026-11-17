/* 语言记忆统一入口：显式交代、日常对话、习惯线索、成功操作的意图标签。
 * 模型只提议结构化语义，本模块校验证据后提交；原文保留作来源，不冒充事实。
 * 已执行工具的参数与真实设备事件不经过语言改写。
 */
(function (w) {
  'use strict';
  var epoch = 0, namespace = 'mili';
  var PROMPT = [
    '【顺带记忆，正常对话优先】先正常回应或调用工具，即使用户说帮我记住也不能只回 JSON。仅有值得记录的信息时，在正文末尾附加一个 <mili_memory>JSON</mili_memory>，不解释、不朗读记录。普通闲聊不附加；校验落盘前不要宣称已记住。',
    '只从本轮最初的用户原话提取，不从历史、助手建议、工具回执或内部重试提示新增事实。理解语义、去口头语；有充分证据可修普通错字，保留否定、程度、频率、时间和条件。',
    'facts 只记本人或家人的稳定事实和明确偏好，不记问题、假设、引用或一次操作推测出的偏好。kind 为 fact/preference/event 之一；个人安排用 event，必须提供带时区的未来 expiresAt，最长一年。',
    '同一事项沿用资料中的 key 和规范表述，多人多事分开。key 为 2-80 位英文、数字或 . _ : -，如 user.tea.sugar、daughter.name。更正时 replaces 填真实旧 id，不能猜 id。',
    '每条事实、事件和 intent 的 evidence 必须逐字出现在本次用户原话中，confidence>=0.9 且 uncertain=false 才可保存。人名、药名、片名、地址、号码不猜写或按同音改；entities 列出专名和号码的 {value,quote}，二者相同且来自原话或已确认事实，无则 []。有歧义标 uncertain=true，不存确定事实并正常追问；正文未问过时 question 填一句确认问题。',
    'events 仅本人当前明确发生：meal 吃过饭、med 已服药、wake 刚起床、sleep 正要入睡；每种一次。未做、饿了、做饭、询问、计划、别人发生及过去回忆不算当前事件。',
    '操作请求的 intent 保留对象、开关方向和全部条件；其余为 null。工具照常调用，intent 可随同轮正文附带，但不得改实际工具参数，是否成功由客户端判断。',
    'JSON 示例（无内容时 facts/events=[]、intent=null、question=""；replaces/expiresAt 无需时省略）：',
    '{"facts":[{"text":"喝茶不加糖","kind":"preference","key":"user.tea.sugar","evidence":"喝茶不放糖","confidence":0.95,"uncertain":false,"durable":true,"asserted":true,"entities":[]}],',
    '"events":[{"kind":"meal","evidence":"刚吃过饭","occurred":true,"subject":"self","time":"now","confidence":0.95,"uncertain":false}],',
    '"intent":{"text":"打开电视","evidence":"电视给我打开","confidence":0.95,"uncertain":false,"entities":[]},"question":""}'
  ].join('\n');

  function register() {
    if (w.MILI_STORE) w.MILI_STORE.register('semantic', { keys: [], wipe: invalidate });
  }
  function invalidate() {
    epoch++;
  }
  function configure(prefix) {
    var next = String(prefix || 'mili');
    if (next !== namespace) { invalidate(); namespace = next; }
    register();
  }
  function validEvidence(candidate, raw) {
    return candidate && typeof candidate.evidence === 'string' && candidate.evidence.trim().length >= 2 &&
      raw.indexOf(candidate.evidence) >= 0 && typeof candidate.confidence === 'number' &&
      candidate.confidence >= 0.9 && candidate.confidence <= 1 && candidate.uncertain === false;
  }
  function validEntities(candidate, raw, existing, question) {
    if (!Array.isArray(candidate.entities)) return false;
    // 模型同时给出高置信度和确认问题时，以待确认为准，不能抢先保存专名。
    if (candidate.entities.length && (question || /说不准|说不清|不确定|不清楚|没听清|哪个字|可能叫|好像叫|大概叫/.test(raw))) return false;
    if (/(?:^|[._:])(?:name|phone|address|medicine|medication|title)$/i.test(candidate.key || '') && !candidate.entities.length) return false;
    return candidate.entities.every(function (entity) {
      return entity && typeof entity.value === 'string' && entity.value.length > 0 && entity.value === entity.quote &&
        (raw.indexOf(entity.quote) >= 0 || existing.some(function (fact) {
          return fact.semantic && fact.semantic.version === 1 && fact.text.indexOf(entity.quote) >= 0;
        }));
    });
  }
  function parse(value) {
    if (typeof value === 'string') {
      var text = value.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
      value = JSON.parse(text);
    }
    if (!value || typeof value !== 'object' || !Array.isArray(value.facts) || !Array.isArray(value.events)) throw Error('invalid_memory_json');
    return value;
  }
  function begin(text) {
    return { text: String(text || '').trim().slice(0, 500), at: Date.now(), epoch: epoch,
      generation: w.MILI_STORE ? w.MILI_STORE.clearedAt() : 0,
      existing: w.MILI_MEMO ? w.MILI_MEMO.memo() : [] };
  }
  function current(job) {
    return !!job && job.epoch === epoch && (!w.MILI_STORE || w.MILI_STORE.clearedAt() === job.generation);
  }
  function commit(job, proposal, opts) {
    opts = opts || {};
    var M = w.MILI_MEMO;
    var live = function () { return current(job) && (!opts.alive || opts.alive()); };
    if (!live()) return { ok: false, cancelled: true, saved: [] };
    if (!M) return { ok: false, err: 'unavailable', saved: [] };
    var existing = job.existing;
    var value;
    try { value = parse(proposal); }
    catch (e) { return { ok: false, err: 'invalid_proposal', saved: [] }; }
    if (!live()) return { ok: false, cancelled: true, saved: [] };
    var saved = [], rejected = 0, writeFailed = false;
    value.facts.slice(0, 8).forEach(function (f) {
      if (!f || typeof f !== 'object') { rejected++; return; }
      var expiry = typeof f.expiresAt === 'number' ? f.expiresAt : Date.parse(f.expiresAt || '');
      if (!validEvidence(f, job.text) || !validEntities(f, job.text, existing, value.question) ||
          f.asserted !== true || (f.durable !== true && f.kind !== 'event') || !['fact', 'preference', 'event'].includes(f.kind) ||
          (f.kind === 'event' && (!Number.isFinite(expiry) || expiry <= job.at || expiry > job.at + 366 * 86400000)) ||
          typeof f.text !== 'string' || f.text.length < 2 || f.text.length > 500 ||
          typeof f.key !== 'string' || !/^[a-z0-9_.:-]{2,80}$/i.test(f.key)) { rejected++; return; }
      // 用快照比较，不能让迟到分析覆盖刚被删除或更正的事实。
      var prior = existing.find(function (x) { return x.key === f.key || (f.replaces && x.id === f.replaces); });
      var current = M.memo().find(function (x) { return x.key === f.key || (f.replaces && x.id === f.replaces); });
      if ((prior && (!current || prior.id !== current.id)) || (!prior && current) ||
          (f.replaces && (!prior || prior.id !== f.replaces))) { rejected++; return; }
      if (!live()) return;
      var record = M.add(f.kind, f.text.trim(), '对话附带记忆', {
        key: f.key, replaces: prior ? prior.id : undefined, expiresAt: f.kind === 'event' ? expiry : undefined,
        semantic: { version: 1, origin: 'language', rawText: job.text, evidence: f.evidence, observedAt: job.at }
      });
      if (record) saved.push(record); else writeFailed = true;
    });
    var events = [], seen = {};
    value.events.forEach(function (event) {
      if (!live() || !validEvidence(event, job.text) || event.occurred !== true || event.subject !== 'self' || event.time !== 'now' ||
          !['meal', 'med', 'wake', 'sleep'].includes(event.kind) || seen[event.kind]) return;
      seen[event.kind] = true;
      if (w.MILI_RHYTHM) {
        try {
          var recorded = w.MILI_RHYTHM.note(event.kind, '', job.at, {
            origin: 'language', rawText: job.text, evidence: event.evidence
          });
          if (recorded) events.push(event.kind);
          else if (recorded === false) writeFailed = true;
        } catch (e) { writeFailed = true; }
      }
    });
    var intent = value.intent;
    if (!validEvidence(intent, job.text) || !validEntities(intent, job.text, existing, value.question) ||
        typeof intent.text !== 'string' || intent.text.length < 2 || intent.text.length > 120) intent = null;
    return { ok: !writeFailed, saved: saved, events: events, rejected: rejected,
      intent: intent ? intent.text : '', question: typeof value.question === 'string' ? value.question.slice(0, 150) : '',
      err: writeFailed ? 'write_failed' : null };
  }
  // 正文始终用接话代替尚未落盘的承诺，分片末尾的半个词先等下一片。
  var CLAIMS = {
    '记住了': '听明白了', '记住啦': '听明白啦', '记住咯': '听明白啦',
    '记下了': '听明白了', '记下啦': '听明白啦', '记下咯': '听明白啦',
    '记好了': '听明白了', '记好啦': '听明白啦', '已保存': '已听明白',
    '我记着': '我听到了', '米粒记着': '米粒听到了', '我记住': '我听到', '米粒记住': '米粒听到'
  };
  var CLAIM_KEYS = Object.keys(CLAIMS).sort(function (a, b) { return b.length - a.length; });
  var CLAIM_RE = new RegExp(CLAIM_KEYS.join('|'), 'g');
  function replyText(text, final) {
    if (!final) {
      var hold = 0;
      CLAIM_KEYS.forEach(function (key) {
        for (var n = Math.min(key.length - 1, text.length); n > hold; n--) {
          if (key.slice(0, n) === text.slice(-n)) { hold = n; break; }
        }
      });
      if (hold) text = text.slice(0, -hold);
    }
    return text.replace(CLAIM_RE, function (claim) { return CLAIMS[claim]; });
  }
  // 流式只分离正文，完整记录到收尾才解析一次。
  function splitReply(raw, final) {
    raw = String(raw || '');
    var marker = '<mili_memory>', lower = raw.toLowerCase(), opening = /<mili_memory\s*>/i.exec(raw);
    var start = opening ? opening.index : -1, proposal = null;
    if (start >= 0) {
      var body = raw.slice(start + opening[0].length), closing = /<\/mili_memory\s*>/i.exec(body);
      if (final && closing) { try { proposal = parse(body.slice(0, closing.index)); } catch (e) {} }
      return { text: replyText(raw.slice(0, start).trimEnd(), true), proposal: proposal, hasRecord: true };
    }
    var pendingTag = /<mili_memory\s*$/i.exec(raw);
    if (pendingTag) return { text: replyText(raw.slice(0, pendingTag.index), !!final), proposal: null, hasRecord: !!final };
    for (var n = Math.min(marker.length - 1, raw.length); n > 0; n--) {
      if (marker.slice(0, n) === lower.slice(-n)) return { text: replyText(raw.slice(0, -n), !!final), proposal: null, hasRecord: !!final && n >= 6 };
    }
    return { text: replyText(raw, !!final), proposal: null, hasRecord: false };
  }
  function learnSkill(text, tools, result) {
    if (!w.MILI_MEMO || !Array.isArray(tools) || !tools.length || !result || !result.ok || !result.intent || result.epoch !== epoch ||
        (w.MILI_STORE && result.generation !== w.MILI_STORE.clearedAt())) return null;
    var record = w.MILI_MEMO.note(text, tools, { intent: result.intent });
    if (record) {
      w.MILI_MEMO.bump(text);
      if (w.MILI_TOOL_ROUTER && tools[0]) w.MILI_TOOL_ROUTER.learn(result.intent, tools[0].name);
    }
    return record;
  }
  register();
  w.MILI_SEMANTIC = { configure: configure, policy: function () { return PROMPT; }, begin: begin, current: current,
    commit: function (job, proposal, opts) {
      var result = commit(job, proposal, opts);
      return Object.assign(result, { epoch: job && job.epoch, generation: job && job.generation });
    }, splitReply: splitReply, learnSkill: learnSkill };
})(typeof window !== 'undefined' ? window : globalThis);
