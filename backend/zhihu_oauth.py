# -*- coding: utf-8 -*-
"""知乎 OAuth 登录（授权码模式）后端骨架，2026-12-06。

流程（RFC 6749 authorization_code）：
  App → GET /api/zhihu_oauth/authorize          302 跳知乎授权页（state 防 CSRF）
  知乎 → GET /api/zhihu_oauth/callback?code=..&state=..
       → POST https://openapi.zhihu.com/access_token 换 access_token
       → GET https://openapi.zhihu.com/user 拿用户基础信息（邮箱/手机/公开内容三类权限之一）

凭据全部走环境变量，绝不进代码/仓库/日志：
  ZHIHU_OAUTH_APP_ID / ZHIHU_OAUTH_APP_KEY / ZHIHU_OAUTH_REDIRECT_URI

提交通道开启后：项目广场【发布】→【编辑项目】→【查看分配的三方应用的 App id 和 key】，
把 App_ID / App_KEY 写入服务器环境变量，回调地址登记为
  http://47.95.28.27:9001/api/zhihu_oauth/callback
（协议、域名、路径必须与登记完全一致，尾斜杠都不能差——FAQ 明确要求）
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
# 用户数据权限只有三类：邮箱 / 手机 / 公开内容；赛事分配的应用当前未含邮箱权限，
# scope 超权时知乎静默拒绝授权——先只授权基础公开信息，邮箱权限申请通过后再加。
_SCOPE = ""

_OPENER = urllib.request.build_opener(urllib.request.ProxyHandler({}))

# state 防 CSRF：一次性、5 分钟有效。真机单用户场景，内存字典够用。
_STATE = {}
_STATE_TTL = 300

ENV_ID = "ZHIHU_OAUTH_APP_ID"
ENV_KEY = "ZHIHU_OAUTH_APP_KEY"
ENV_RURI = "ZHIHU_OAUTH_REDIRECT_URI"


def configured():
    return all(os.environ.get(k, "").strip() for k in (ENV_ID, ENV_KEY, ENV_RURI))


def _env(k):
    return os.environ.get(k, "").strip()


def _json(code, obj):
    return code, json.dumps(obj, ensure_ascii=False).encode("utf-8"), "application/json; charset=utf-8"


def authorize_redirect():
    """生成 302 目标。凭据缺失时返回 (503, json)。"""
    app_id, ruri = _env(ENV_ID), _env(ENV_RURI)
    if not app_id or not ruri:
        return _json(503, {"ok": False, "why": "OAuth not configured (env missing)"})
    state = secrets.token_urlsafe(16)
    _STATE[state] = time.time() + _STATE_TTL
    # 顺手清过期
    for k in [k for k, v in _STATE.items() if v < time.time()]:
        _STATE.pop(k, None)
    params = {"response_type": "code", "client_id": app_id,
              "redirect_uri": ruri, "state": state}
    if _SCOPE:
        params["scope"] = _SCOPE
    q = urllib.parse.urlencode(params)
    return 302, _AUTHORIZE + "?" + q, "text/plain"


def exchange_code(code, state):
    """回调：校验 state → code 换 token → 拉用户信息。返回 (status, json)。"""
    st = _STATE.pop(state, None) if state else None
    if not st or st < time.time():
        return _json(400, {"ok": False, "why": "state invalid or expired"})
    app_id, app_key, ruri = _env(ENV_ID), _env(ENV_KEY), _env(ENV_RURI)
    if not all((app_id, app_key, ruri)):
        return _json(503, {"ok": False, "why": "OAuth not configured (env missing)"})
    data = urllib.parse.urlencode({
        "app_id": app_id, "app_key": app_key,
        "grant_type": "authorization_code", "redirect_uri": ruri, "code": code,
    }).encode()
    try:
        req = urllib.request.Request(_ACCESS_TOKEN, data=data, method="POST")
        req.add_header("Content-Type", "application/x-www-form-urlencoded")
        with _OPENER.open(req, timeout=15) as r:
            tok = json.loads(r.read().decode("utf-8", "replace"))
        token = tok.get("access_token") or ""
        if not token:
            return _json(502, {"ok": False, "why": "no access_token"})
        uq = urllib.request.Request(_USER)
        uq.add_header("Authorization", "Bearer " + token)
        with _OPENER.open(uq, timeout=15) as r:
            user = json.loads(r.read().decode("utf-8", "replace"))
        # 只回前端需要的最小字段；email 单独给（scope=email 时知乎会返回）
        return _json(200, {"ok": True, "user": {
            "name": user.get("name") or "", "headline": user.get("headline") or "",
            "email": user.get("email") or "", "id": user.get("id") or "",
        }})
    except Exception:
        return _json(502, {"ok": False, "why": "oauth network error"})
