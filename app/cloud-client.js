/* ============================================================================
 * 米粒 · 家人端云服务客户端（核心三件套：登录 / 配对 / 药箱+体征）
 *
 * 2026-11-17：ECS 释放后，家人端后端迁到 WorkBuddy 云服务。
 * 本文件是网页版家人端与老人端共用的数据层，走官方云 SDK（CDN IIFE）。
 *
 * 铁律（来自 cloud-service skill）：
 *   - endpoint / publishableKey 只能来自 publicConfig，禁硬编码
 *   - 用户数据必须过 auth gate（getSession）才读写
 *   - 不发 owner_id / elder_uid 伪造身份，配对权限由 RLS 函数 is_peer() 判定
 *   - 所有调用返回 { ok, data?, detail }，失败照实说，不假装成功
 *
 * 用法：
 *   <script src="https://cdn.jsdelivr.net/npm/@tencent-ai/workbuddy-cloud-sdk@dev/lib/index.global.js"></script>
 *   <script src="cloud-client.js"></script>
 *   const cloud = MiliCloud.init(PUBLIC_CONFIG);   // PUBLIC_CONFIG 由页面注入
 * ========================================================================== */
(function (global) {
  'use strict';

  var client = null;
  var SDK = null;

  function getSDK() {
    if (global.WorkBuddyCloud) return global.WorkBuddyCloud;
    return null;
  }

  /** 初始化一次。publicConfig 来自云服务激活返回值，由页面注入，不写死在源码里。 */
  function init(publicConfig) {
    SDK = getSDK();
    if (!SDK || typeof SDK.createWorkBuddyCloud !== 'function') {
      return { ok: false, detail: '云服务组件没加载出来，检查网络后重试。' };
    }
    if (!publicConfig || !publicConfig.endpoint || !publicConfig.publishableKey) {
      return { ok: false, detail: '云服务配置缺失，请联系管理员。' };
    }
    client = SDK.createWorkBuddyCloud({
      endpoint: publicConfig.endpoint,
      oauthRelayBaseUrl: publicConfig.oauthRelayBaseUrl,
      publishableKey: publicConfig.publishableKey
    });
    return { ok: true };
  }

  function requireClient() {
    if (!client) return { ok: false, detail: '云服务还没初始化。' };
    return null;
  }

  /** 当前是否已登录。用户数据读写前必须先过这一关。 */
  async function session() {
    var e = requireClient(); if (e) return e;
    var r = await client.auth.getSession();
    if (r.error || !r.data || !r.data.session) {
      return { ok: false, detail: '请先登录。' };
    }
    return { ok: true, user: r.data.session.user };
  }

  /* ---------- 手机号验证码登录（云 SDK 管发码/验证/建会话，无需密码） ---------- */

  async function sendCode(phone) {
    var e = requireClient(); if (e) return e;
    if (!/^1\d{10}$/.test(String(phone || ''))) {
      return { ok: false, detail: '请输入正确的 11 位手机号。' };
    }
    var r = await client.auth.sendOtp({ phone: phone });
    if (r.error) return { ok: false, detail: r.error.message || '验证码没发出去。' };
    // 保存 challenge 供 verify 用；不放 localStorage 的长期身份，只是本次待验证状态
    pending = { phone: phone, verificationId: r.data.verificationId, isExistingUser: r.data.isExistingUser };
    return { ok: true, detail: '验证码已发送。' };
  }

  var pending = null;

  async function verifyCode(phone, code) {
    var e = requireClient(); if (e) return e;
    if (!pending || pending.phone !== phone) {
      return { ok: false, detail: '请先获取这个手机号的验证码。' };
    }
    var r = await client.auth.verifyOtp({
      phone: pending.phone,
      verificationId: pending.verificationId,
      isExistingUser: pending.isExistingUser,
      token: String(code || '')
    });
    if (r.error) return { ok: false, detail: r.error.message || '验证码不对。' };
    pending = null;
    return { ok: true, user: r.data.user };
  }

  async function signOut() {
    var e = requireClient(); if (e) return e;
    await client.auth.signOut();
    return { ok: true };
  }

  /* ---------- 配对：6 位码（老人出码，家属填码绑定） ---------- */

  /** 当前用户 uid：走数据库函数 my_uid()，不猜 SDK 的 user 字段名 */
  async function currentUid() {
    var e = requireClient(); if (e) return e;
    var r = await client.database.rpc('my_uid');
    if (r.error || !r.data) return { ok: false, detail: '拿不到当前身份，请重新登录。' };
    return { ok: true, uid: String(r.data) };
  }

  function random6() {
    return String(Math.floor(100000 + Math.random() * 900000));
  }

  /** 老人端：生成一个 6 位配对码写进 pairs（elder_uid=自己） */
  async function createPairCode() {
    var e = requireClient(); if (e) return e;
    var s = await session(); if (!s.ok) return s;
    var u = await currentUid(); if (!u.ok) return u;
    var code = random6();
    var r = await client.database.from('pairs').insert({
      elder_uid: u.uid,   // auth.uid() 返回 text
      code: code
    }).select();
    if (r.error || !r.data || !r.data.length) {
      return { ok: false, detail: (r.error && r.error.message) || '配对码没生成，重试一次。' };
    }
    return { ok: true, code: code, id: r.data[0].id };
  }

  /** 家属端：填 6 位码绑定（pairs 行的 fam_uid 写成自己） */
  async function bindPair(code) {
    var e = requireClient(); if (e) return e;
    var s = await session(); if (!s.ok) return s;
    var u = await currentUid(); if (!u.ok) return u;
    var r = await client.database.from('pairs')
      .select('id, elder_uid, fam_uid')
      .eq('code', String(code || '').trim())
      .maybeSingle();
    if (r.error || !r.data) return { ok: false, detail: '没找到这个配对码，让老人重新出一个。' };
    if (r.data.fam_uid) return { ok: false, detail: '这个码已经被家属绑过了。' };
    var upd = await client.database.from('pairs')
      .update({ fam_uid: u.uid })
      .eq('id', r.data.id).select();
    if (upd.error || !upd.data || !upd.data.length) {
      return { ok: false, detail: '绑定失败，可能是权限不足或码已失效。' };
    }
    return { ok: true, elderUid: r.data.elder_uid };
  }

  /** 查我绑定的老人（家属端）或绑定我的家属（老人端） */
  async function myPair() {
    var e = requireClient(); if (e) return e;
    var s = await session(); if (!s.ok) return s;
    var u = await currentUid(); if (!u.ok) return u;
    var r = await client.database.from('pairs').select('*')
      .or('elder_uid.eq.' + u.uid + ',fam_uid.eq.' + u.uid)
      .maybeSingle();
    if (r.error) return { ok: false, detail: r.error.message };
    return { ok: true, pair: r.data || null, me: s.user };
  }

  /* ---------- 药箱 / 体征（配对双方按 elder_uid 共享） ---------- */

  /** 写入前先确认 elder_uid：家属用配对方的 uid，老人用自己 uid */
  async function elderUid() {
    var p = await myPair();
    if (!p.ok) return p;
    if (!p.pair) return { ok: false, detail: '还没配对，先绑定家人。' };
    var s = await session();
    return { ok: true, elderUid: p.pair.elder_uid, me: p.me };
  }

  async function putMed(med) {
    var eu = await elderUid(); if (!eu.ok) return eu;
    var r = await client.database.from('meds').insert({
      elder_uid: eu.elderUid,
      name: med.name || '', dose: med.dose || '', times: med.times || '', note: med.note || ''
    }).select();
    if (r.error || !r.data || !r.data.length) return { ok: false, detail: '药没存上。' };
    return { ok: true, med: r.data[0] };
  }

  async function getMeds() {
    var eu = await elderUid(); if (!eu.ok) return eu;
    var r = await client.database.from('meds').select('*')
      .eq('elder_uid', eu.elderUid).order('created_at', { ascending: false });
    if (r.error) return { ok: false, detail: r.error.message };
    return { ok: true, meds: r.data || [] };
  }

  async function putVital(kind, obj) {
    var eu = await elderUid(); if (!eu.ok) return eu;
    var row = { elder_uid: eu.elderUid, kind: kind, sys: obj.sys || null, dia: obj.dia || null,
                val: obj.val || null, unit: obj.unit || '', note: obj.note || '' };
    var r = await client.database.from('vitals').insert(row).select();
    if (r.error || !r.data || !r.data.length) return { ok: false, detail: '数据没存上。' };
    return { ok: true, vital: r.data[0] };
  }

  async function getVitals(kind, limit) {
    var eu = await elderUid(); if (!eu.ok) return eu;
    var q = client.database.from('vitals').select('*')
      .eq('elder_uid', eu.elderUid).order('created_at', { ascending: false })
      .limit(limit || 20);
    if (kind) q = q.eq('kind', kind);
    var r = await q;
    if (r.error) return { ok: false, detail: r.error.message };
    return { ok: true, vitals: r.data || [] };
  }

  global.MiliCloud = {
    init: init,
    session: session,
    sendCode: sendCode, verifyCode: verifyCode, signOut: signOut,
    createPairCode: createPairCode, bindPair: bindPair, myPair: myPair,
    putMed: putMed, getMeds: getMeds,
    putVital: putVital, getVitals: getVitals
  };
})(window);
