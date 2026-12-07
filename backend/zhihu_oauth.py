# -*- coding: utf-8 -*-
"""知乎 OAuth 登录（授权码模式）后端，2026-12-06 重写对齐官方 zhihu-cli skill 实测。

关键差异（对照官方 hello-world-oauth/lib/oauth.mjs，踩坑实录）：
  1. authorize 参数名是 app_id（不是 client_id），且不带 scope
  2. 回调参数是 authorization_code（官方实测；后端兼容 code）
  3. 实测回调可能不返回 state——有 state 才校验，无则放行并记录
  4. token 响应 access_token 可能在顶层 / data / Data 三层，逐层兜底
  5. /user 请求双头鉴权：Authorization Bearer <Access Secret> + X-OAuth-Token <OAuth token>

凭据全部走环境变量，绝不进代码/仓库/日志：
  ZHIHU_OAUTH_APP_ID / ZHIHU_OAUTH_APP_KEY / ZHIHU_OAUTH_REDIRECT_URI
  ZHIHU_ACCESS_SECRET（开放平台 Secret，/user 双头之一）
"""
import json
import os
import secrets
import time
import urllib.parse
import urllib.request

_AUTHORIZE = "https://openapi.zhihu.com/authorize"
_ACCESS_TOKEN = "https://openapi.zhihu.com/access_token"
_USER = "https://openapi.zhihu.com/user"

_OPENER = urllib.request.build_opener(urllib.request.ProxyHandler({}))

_STATE = {}
_STATE_TTL = 600
# 授权成功会话：state → {profile, token, ts}。App 轮询 /api/zhihu_oauth/session 取走后 60 秒内仍可重取（防慢网重复轮询丢失）。
_SESSION = {}
_SESSION_TTL = 600

ENV_ID = "ZHIHU_OAUTH_APP_ID"
ENV_KEY = "ZHIHU_OAUTH_APP_KEY"
ENV_RURI = "ZHIHU_OAUTH_REDIRECT_URI"
ENV_SECRET = "ZHIHU_ACCESS_SECRET"


def configured():
    return all(os.environ.get(k, "").strip() for k in (ENV_ID, ENV_KEY, ENV_RURI))


def app_configured():
    return all(_env(k) for k in (ENV_ID, ENV_KEY, ENV_RURI))


def _env(k):
    return os.environ.get(k, "").strip()


def _json(code, obj):
    return code, json.dumps(obj, ensure_ascii=False).encode("utf-8"), "application/json; charset=utf-8"


def _pick(d, *paths):
    """官方响应大小写混乱，逐路径兜底取值。"""
    for p in paths:
        cur = d
        ok = True
        for k in p.split("."):
            if not isinstance(cur, dict) or cur.get(k) is None:
                ok = False
                break
            cur = cur[k]
        if ok and cur not in (None, ""):
            return cur
    return None


def authorize_redirect(json_mode=False):
    """生成 302 目标；json_mode=True 时返回 (200, {state, url}) 供 App 轮询。
    凭据缺失时返回 (503, json)。"""
    app_id, ruri = _env(ENV_ID), _env(ENV_RURI)
    if not app_id or not ruri:
        return _json(503, {"ok": False, "why": "OAuth not configured (env missing)"})
    state = secrets.token_urlsafe(24)
    _STATE[state] = time.time() + _STATE_TTL
    for k in [k for k, v in _STATE.items() if v < time.time()]:
        _STATE.pop(k, None)
    q = urllib.parse.urlencode({
        "response_type": "code", "app_id": app_id,
        "redirect_uri": ruri, "state": state,
    })
    url = _AUTHORIZE + "?" + q
    if json_mode:
        return _json(200, {"ok": True, "state": state, "url": url})
    return 302, url, "text/plain"


def _token_request(code):
    form = urllib.parse.urlencode({
        "app_id": _env(ENV_ID), "app_key": _env(ENV_KEY),
        "grant_type": "authorization_code", "redirect_uri": _env(ENV_RURI),
        "code": code,
    }).encode()
    req = urllib.request.Request(_ACCESS_TOKEN, data=form, method="POST")
    req.add_header("Content-Type", "application/x-www-form-urlencoded")
    with _OPENER.open(req, timeout=20) as r:
        return json.loads(r.read().decode("utf-8", "replace"))


def _user_request(token, diag, headers_override=None):
    """请求 /user。headers_override 用于鉴权组合对照实验。"""
    req = urllib.request.Request(_USER)
    for k, v in (headers_override or _default_user_headers(token)).items():
        req.add_header(k, v)
    try:
        with _OPENER.open(req, timeout=20) as r:
            raw = r.read().decode("utf-8", "replace")
            return json.loads(raw)
    except urllib.error.HTTPError as e:
        return {"code": e.code, "data": e.read().decode("utf-8", "replace")[:200]}


def _default_user_headers(token):
    """官方实测姿势：Access Secret + OAuth Token 双头 + 时间戳。"""
    return {"Authorization": "Bearer " + _env(ENV_SECRET),
            "X-OAuth-Token": token,
            "X-Request-Timestamp": str(int(time.time())),
            "Content-Type": "application/json"}


def exchange_code(params):
    """回调入口：params 是已解析的 query dict。
    兼容知乎实测：code 参数名是 authorization_code（兼容 code）；state 可能缺省。"""
    qs = params or {}
    code = (qs.get("authorization_code") or qs.get("code") or [""])[0]
    returned_state = (qs.get("state") or [None])[0]
    if not code:
        return _json(400, {"ok": False, "why": "回调缺少 authorization_code"})
    st = _STATE.pop(returned_state, None) if returned_state else None
    if returned_state and (not st or st < time.time()):
        return _json(400, {"ok": False, "why": "state 校验失败"})
    if not app_configured():
        return _json(503, {"ok": False, "why": "OAuth not configured (env missing)"})
    try:
        tok = _token_request(code)
        tok_keys = sorted(tok.keys()) if isinstance(tok, dict) else str(type(tok))
        token = _pick(tok, "access_token", "data.access_token", "Data.access_token")
        if not token:
            raw = json.dumps(tok, ensure_ascii=False)[:400] if isinstance(tok, dict) else str(tok)[:400]
            return _json(502, {"ok": False, "why": "未获得 OAuth access_token",
                               "upstream_keys": tok_keys, "upstream_raw": raw})
        diag = {"token_keys": tok_keys,
                "token_len": len(str(token)), "token_head": str(token)[:10]}
        # 鉴权组合对照实验：一次授权跑 4 种头组合，哪个通过一目了然
        t = str(token)
        combos = {
            "A_secret_plus_oauth": {"Authorization": "Bearer " + _env(ENV_SECRET),
                                    "X-OAuth-Token": t,
                                    "X-Request-Timestamp": str(int(time.time()))},
            "B_oauth_only": {"X-OAuth-Token": t,
                             "X-Request-Timestamp": str(int(time.time()))},
            "C_oauth_as_bearer": {"Authorization": "Bearer " + t,
                                  "X-Request-Timestamp": str(int(time.time()))},
            "D_secret_only": {"Authorization": "Bearer " + _env(ENV_SECRET),
                              "X-Request-Timestamp": str(int(time.time()))},
        }
        combo_results = {}
        profile_raw = None
        ok_codes = {0, 200, 20000}  # 官方：code 20000 表示成功，不当作错误
        for name, hdrs in combos.items():
            r = _user_request(t, diag, hdrs)
            errish = r.get("code") in (20004, 20005)
            combo_results[name] = {"code": r.get("code"),
                                   "data_head": str(r.get("data") or r.get("name") or "")[:80]}
            if not errish and profile_raw is None:
                profile_raw = r  # HTTP 200 且非鉴权错误 → 用户对象就在这个 body 里
        diag["combo_results"] = combo_results
        # 定稿：C 组合（Authorization: Bearer <OAuth token>）是 /user 的正确鉴权
        _user_request.__defaults__ = ({"Authorization": "Bearer {token}",
                                       "X-Request-Timestamp": "{ts}"},)
        # 2026-12-06 实测字段名（官方文档无 schema）：fullname/avatar_path/uid/hash_id/url/gender/email
        # email 空属正常——赛事分配的应用未含邮箱权限，申请通过后才有值
        user = {
            "name": _pick(profile_raw or {}, "fullname", "name", "Fullname"),
            "headline": _pick(profile_raw or {}, "headline"),
            "email": _pick(profile_raw or {}, "email"),
            "avatar_url": _pick(profile_raw or {}, "avatar_path", "avatar_url"),
            "uid": _pick(profile_raw or {}, "uid", "hash_id"),
            "home_url": _pick(profile_raw or {}, "url"),
            "gender": _pick(profile_raw or {}, "gender"),
            "state_verified": bool(returned_state),
            "profile_raw": json.dumps(profile_raw, ensure_ascii=False)[:600] if profile_raw is not None else "",
            # 诊断：官方文档没有 /user 的正式 schema，把真实返回的字段名带回来对齐
            "_diag": diag,
            "_user_raw_keys": sorted((profile_raw or {}).keys()) if isinstance(profile_raw, dict) else str(type(profile_raw)),
            "_user_raw": json.dumps(profile_raw, ensure_ascii=False)[:400] if isinstance(profile_raw, dict) else "",
        }
        user = {k: v for k, v in user.items() if v is not None}
        # 存会话供 App 轮询（App 端不持有 app_key，token 交换只在后端）
        if returned_state:
            _SESSION[returned_state] = {"profile": user, "token": str(token), "ts": time.time()}
        # 浏览器侧显示成功页并自动跳回米粒 App（mili:// 深链，Manifest 已注册）
        who = str(user.get("name") or "").strip() or "知乎账号"
        html = ("<!doctype html><meta charset='utf-8'><meta name='viewport' content='width=device-width,initial-scale=1'>"
                "<body style='font-family:system-ui;background:#F4F5FF;text-align:center;padding-top:38vh'>"
                "<div style='font-size:22px;font-weight:700;color:#1B1D2E'>授权成功 ✓</div>"
                "<div style='margin-top:10px;font-size:15px;color:#6B6E86'>已登录 " + who +
                "，正在返回米粒…</div>"
                "<div style='margin-top:18px;font-size:13px;color:#9AA0B5'>若没有自动返回，请手动切回米粒 App</div>"
                "<script>setTimeout(function(){location.href='mili://oauth?ok=1';},1200);</script>"
                "</body>")
        return 200, html.encode("utf-8"), "text/html; charset=utf-8"
    except urllib.error.HTTPError as e:
        try:
            j = json.loads(e.read().decode("utf-8", "replace"))
            return _json(502, {"ok": False, "why": j.get("Message") or ("upstream_http_%d" % e.code),
                               "upstream": j})
        except Exception:
            return _json(502, {"ok": False, "why": "upstream_http_%d" % e.code})
    except Exception as e:
        return _json(502, {"ok": False, "why": "oauth network error", "detail": str(e)[:120]})


def session(state):
    """App 轮询：state → 授权结果。10 分钟有效；App 拿到即完成登录。"""
    if not state:
        return _json(400, {"ok": False, "why": "state required"})
    for k in [k for k, v in _SESSION.items() if v["ts"] < time.time() - _SESSION_TTL]:
        _SESSION.pop(k, None)
    sess = _SESSION.get(state)
    if not sess:
        return _json(200, {"ok": True, "ready": False})
    return _json(200, {"ok": True, "ready": True,
                       "profile": sess["profile"], "expires_in": max(0, int(_SESSION_TTL - (time.time() - sess["ts"])))})
