/* 米粒 · 深链直达工具（独立注册，不改 agent-tools.js 主体）
 * 数据源：tofrankie/url-scheme-collection（MIT，195 条）
 * 语音说「软件名+功能」→ 直接跳进 App 具体界面，省去节点树点击。
 * 加载顺序：deeplink-data.js → agent-tools.js → 本文件
 */
(function(){
  if (!window.MILI_TOOLS || !window.MILI_DEEPLINK) return;
  function fromJava(raw){
    var r; try { r = typeof raw==='string'?JSON.parse(raw):raw; } catch(e){ return {ok:false,detail:'没拿到结果。'}; }
    if (!r) return {ok:false,detail:'没拿到结果。'};
    var ok = true===r.ok;
    return {ok:ok, detail:(r.say&&String(r.say))||(ok?'办好了':'没办成'), did:r.did||null, why:r.why||null};
  }
  window.MILI_TOOLS.register('goto_app',
    '直接跳进某个软件的具体功能界面，不用一步步点。' +
    '老人说「打开支付宝付款码」「微信扫一扫」「抖音搜广场舞」「小红书搜菜谱」这类「软件名+要干什么」时用。' +
    '只做跳转和搜索，不替老人付款、不点确认。和 open_app 的区别：open_app 只开首页，这个直达具体功能。',
    {
      app: { type: 'string', description: '软件名，如 微信、支付宝、抖音、淘宝、知乎。照老人说的填' },
      feature: { type: 'string', description: '要用的功能，如 付款码、扫一扫、搜索、朋友圈、购物车' },
      keyword: { type: 'string', description: '可选，搜索或填表时要输入的内容，如 广场舞、羽绒服' },
    },
    ['app', 'feature'],
    function (a, E) {
      const nn = E && E.native ? E.native() : null; if (!nn || !nn.deeplink) return { ok:false, detail:'这个功能要在这台手机上用。' };
      const DL = globalThis.MILI_DEEPLINK;
      if (!DL) return { ok: false, detail: '深链表还没加载好，等一下再说。' };
      const app = String(a.app || '').trim();
      const feat = String(a.feature || '').trim();
      const kw = String(a.keyword || '').trim();
      const hit = DL.find(app, feat);
      if (!hit) return { ok: false, detail: '这个软件的功能我还不会直接跳，先帮你打开软件吧。' };
      // 需要参数但没给：如实问，不瞎编
      if (hit.needs && hit.needs.length && !kw) {
        return { ok: false, detail: '要直接跳到「' + hit.name + '」，得先告诉我' + hit.needs.join('、') + '。' };
      }
      let url = hit.scheme;
      if (kw) {
        const K = hit.needs && hit.needs.length ? hit.needs[0] : 'keyword';
        url = DL.fill(url, { [K]: kw });
      }
      let r;
      try { r = fromJava(nn.deeplink(url)); } catch (e) { r = { ok: false, detail: '' }; }
      const say = '已经跳到' + app + '的' + hit.name + '了。';
      if (r && r.ok) {
        try { if (nn.dismissCovers) nn.dismissCovers(); } catch (e) {}
        return { ok: true, detail: say, fastReply: say, deeplink: url };
      }
      // 深链不通：退回打开 App 首页，如实说（不谎称办成）
      try { if (nn.launchApp) nn.launchApp(hit.key); } catch (e) {}
      const say2 = '这个软件没认开那个功能，我把' + app + '打开了，您自己点一下' + hit.name + '。';
      return { ok: true, detail: say2, fastReply: say2, partial: true, deeplink: url };
    });


})();
