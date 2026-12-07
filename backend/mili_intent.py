# -*- coding: utf-8 -*-
"""米粒意图 API —— 把「一句话」变成「可执行计划」。

对外只暴露一个语义入口，而不是 70 个工具端点：

    POST /v1/intent   {"text": "给女儿打个视频", "who": "外婆"}
    -> {"speech": "这就给她拨", "plan": [{tool, args, why}], "mode": "device|sandbox", "run_id": ...}

    GET  /v1/runs/{run_id}/trace   每一步的执行轨迹（评审看得懂的「它真的在动手机」）
    GET  /v1/tools                 70 个能力的清单（给别人接活用）
    GET  /v1/health                自检

设计纪律（与端侧一致，不许在这里松）：
  1. 工具 schema 直接复用 App 里那份（mili_tools.json 由 app/agent-tools.js 导出），
     不手写第二份 —— 两处定义必然漂移。
  2. 模型给不出工具调用就如实返回 mode=chat，不伪造 plan。
  3. 上游失败返回明确错误码，不返回假成功。
  4. 密钥只从环境变量读（DEEPSEEK_KEY），绝不进代码/日志/前端。
"""
import json
import os
import threading
import time
import urllib.error
import urllib.request
import uuid

from fastapi import APIRouter
from fastapi.responses import JSONResponse
from pydantic import BaseModel

router = APIRouter()

_HERE = os.path.dirname(os.path.abspath(__file__))
_TOOLS_PATH = os.path.join(_HERE, "mili_tools.json")

DS_BASE = os.environ.get("MILI_DS_BASE", "https://api.deepseek.com").rstrip("/")
DS_MODEL = os.environ.get("MILI_DS_MODEL", "deepseek-chat")
DS_KEY_ENV = "DEEPSEEK_KEY"

_OPENER = urllib.request.build_opener(urllib.request.ProxyHandler({}))

# 轨迹只留最近 200 条，进程内即可（重启即清，演示够用）
_TRACES = {}
_TRACE_MAX = 200
_LOCK = threading.Lock()

SYSTEM = """你是米粒，住在一位中国老人手机里的语音助手。你要同时产出两样东西：
① 对老人说的那句话（简短、口语、不超过 28 字，绝不提工具名、绝不说"我没有这个功能"）
② 要执行的工具调用（有就调，别只用嘴说"我这就去"）

硬纪律：
- 老人让你办事就调工具；工具报失败就照实说，不许编「已经办好了」。
- 发微信只有一条路：wechat_message(who=称呼, text=内容)，一步到位；打视频/语音用 wechat_call(kind=video/voice)。
- 扫一扫用 wechat_scan()，付款码用 wechat_pay_code()，收款码用 receive_code()。这三个不碰钱，最后一下永远归老人。
- 通讯录里没这个人 → 直接问老人「他在通讯录里叫啥名」，不要换名字重试。
- 涉及身体、症状、用药：不查知乎、不给医嘱，只回「这个得让家里人知道」并调 emergency 或通知家人。
- 不知道外面的事就调 search_web；答不准就查，别干瞪眼。
- 不要自称 AI 或语言模型。
"""


def _tools():
    with open(_TOOLS_PATH, "r", encoding="utf-8") as f:
        return json.load(f)


def _key():
    return os.environ.get(DS_KEY_ENV, "").strip()


def _post(url, payload, headers, timeout=40):
    data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
    req = urllib.request.Request(url, data=data, method="POST")
    for k, v in headers.items():
        req.add_header(k, v)
    req.add_header("Content-Type", "application/json")
    with _OPENER.open(req, timeout=timeout) as r:
        return json.loads(r.read().decode("utf-8"))


# 模型有时只给工具调用不给话（实测「给女儿打个视频」speech 为空），
# 这时按工具补一句米粒会说的话，而不是干巴巴地回「这就办」。
_SAY = {
    "wechat_call": "这就给她拨过去。",
    "wechat_message": "这就发过去。",
    "wechat_scan": "我这就打开扫一扫。",
    "wechat_pay_code": "付款码这就调出来，最后一下您自己按。",
    "receive_code": "收款码这就开。",
    "call_phone": "这就拨。",
    "send_sms": "短信这就发。",
    "open_app": "这就给您打开。",
    "open_url": "这就打开。",
    "get_weather": "我看看外面什么天。",
    "play_video": "这就放。",
    "volume": "这就给您调。",
    "set_brightness": "这就调亮点。",
    "check_meds": "我看看今天的药。",
    "set_alarm": "给您定上了。",
    "add_task": "记下了。",
    "search_web": "我查一下。",
    "search_zhihu": "我去看看别人怎么说。",
    "emergency": "别急，我这就叫家里人。",
    "take_photo": "这就拍。",
    "torch": "手电给您打开。",
    "today_info": "我看看今天几号。",
}


def _fallback_speech(plan):
    if not plan:
        return "嗯，我在。"
    return _SAY.get(plan[0]["tool"], "这就办。")


# ---------------------------------------------------------------- 知乎热榜
# 独居老人最缺的不是资讯，是「有人在跟他说话」。
# 知乎热榜是「大家在聊什么」，米粒负责把它讲成老人听得懂的一句。
# 只做话题素材，不做新闻播报；健康类、灾难类条目直接跳过（不吓人）。

_HOT = {"t": 0.0, "items": []}
_HOT_TTL = 600
_HOT_SKIP = ("去世", "身亡", "事故", "遇难", "感染", "癌", "猝死", "确诊")


def hot_list(n=5, want_all=False):
    if time.time() - _HOT["t"] < _HOT_TTL and _HOT["items"]:
        return _HOT["items"][:n]
    secret = os.environ.get("ZHIHU_ACCESS_SECRET", "").strip()
    if not secret:
        return []
    url = "https://developer.zhihu.com/api/v1/content/hot_list"
    req = urllib.request.Request(url, method="GET")
    req.add_header("Authorization", "Bearer " + secret)
    req.add_header("X-Request-Timestamp", str(int(time.time())))
    req.add_header("Content-Type", "application/json")
    try:
        with _OPENER.open(req, timeout=15) as r:
            d = json.loads(r.read().decode("utf-8"))
    except Exception:
        return []
    items = []
    for x in ((d.get("Data") or {}).get("Items") or []):
        t = (x.get("Title") or "").strip()
        if not t:
            continue
        if not want_all and any(k in t for k in _HOT_SKIP):
            continue
        items.append({"title": t, "url": x.get("Url") or "",
                      "summary": (x.get("Summary") or "")[:200]})
    if items:
        _HOT.update(t=time.time(), items=items)
    return items[:n]


def _wants_topics(text):
    keys = ("新闻", "热榜", "新鲜", "外面", "网上", "大家", "有什么好玩", "在聊什么", "最近发生")
    return any(k in text for k in keys)


@router.get("/v1/topic")
def topic(n: int = 3):
    items = hot_list(max(1, min(10, n)))
    if not items:
        return JSONResponse({"ok": False, "why": "hot_list_unavailable"}, status_code=502)
    return {"ok": True, "count": len(items), "topics": items}


def _trace_put(run_id, rec):
    with _LOCK:
        _TRACES[run_id] = rec
        if len(_TRACES) > _TRACE_MAX:
            for k in list(_TRACES.keys())[:50]:
                _TRACES.pop(k, None)


class IntentIn(BaseModel):
    text: str
    who: str = "外婆"
    mode: str = "auto"


@router.get("/v1/health")
def health():
    try:
        n = len(_tools())
    except Exception as e:
        return JSONResponse({"ok": False, "why": "tools_load_failed: %s" % e}, status_code=500)
    return {
        "ok": True,
        "tools": n,
        "model": DS_MODEL,
        "key_configured": bool(_key()),
        "traces_kept": len(_TRACES),
    }


@router.get("/v1/tools")
def list_tools():
    t = _tools()
    return {
        "count": len(t),
        "tools": [
            {"name": x["function"]["name"],
             "desc": x["function"]["description"],
             "required": x["function"]["parameters"].get("required", [])}
            for x in t
        ],
    }


@router.post("/v1/intent")
def intent(body: IntentIn):
    text = (body.text or "").strip()
    if not text:
        return JSONResponse({"ok": False, "why": "empty_text"}, status_code=400)
    if len(text) > 200:
        return JSONResponse({"ok": False, "why": "text_too_long"}, status_code=400)
    if not _key():
        return JSONResponse({"ok": False, "why": "no_key",
                             "hint": "服务端未配置 %s" % DS_KEY_ENV}, status_code=503)

    run_id = uuid.uuid4().hex[:12]
    t0 = time.time()

    user_msg = "老人叫「%s」。老人说：%s" % (body.who or "外婆", text)
    if _wants_topics(text):
        items = hot_list(4)
        if items:
            user_msg += (
                "\n\n【今天知乎热榜上的几条，可以挑一条讲给老人听】\n"
                + "\n".join("- " + x["title"] for x in items)
                + "\n这几条就是今天的，**直接用其中一条回答，不要调 search_web**。"
                  "挑一条离老人近的（家里的、吃饭的、天气的、儿女的），"
                  "用他能听懂的话说一句，别念标题、别提「知乎」「热榜」。"
            )

    payload = {
        "model": DS_MODEL,
        "messages": [
            {"role": "system", "content": SYSTEM},
            {"role": "user", "content": user_msg},
        ],
        "tools": _tools(),
        "tool_choice": "auto",
        "temperature": 0.2,
        "max_tokens": 600,
        "reasoning": {"enabled": False},   # 2026-12-07：关思考链，2.3s→1.2s 出 tool_calls
    }
    try:
        resp = _post(DS_BASE + "/chat/completions", payload,
                     {"Authorization": "Bearer " + _key()})
    except urllib.error.HTTPError as e:
        detail = ""
        try:
            detail = e.read().decode("utf-8")[:300]
        except Exception:
            pass
        return JSONResponse({"ok": False, "why": "upstream_%s" % e.code,
                             "detail": detail}, status_code=502)
    except Exception as e:
        return JSONResponse({"ok": False, "why": "upstream_error", "detail": str(e)[:200]},
                            status_code=502)

    msg = (resp.get("choices") or [{}])[0].get("message") or {}
    calls = msg.get("tool_calls") or []
    speech = (msg.get("content") or "").strip()

    plan = []
    for c in calls:
        fn = c.get("function") or {}
        raw = fn.get("arguments") or "{}"
        try:
            args = json.loads(raw)
        except Exception:
            args = {"_raw": raw}
        plan.append({"tool": fn.get("name"), "args": args})

    out = {
        "ok": True,
        "run_id": run_id,
        "speech": speech or _fallback_speech(plan),
        "plan": plan,
        "mode": "device" if plan else "chat",
        "latency_ms": int((time.time() - t0) * 1000),
        "usage": resp.get("usage") or {},
    }
    _trace_put(run_id, {
        "run_id": run_id,
        "text": text,
        "created_ms": int(time.time() * 1000),
        "steps": [{"i": i + 1, "tool": p["tool"], "args": p["args"],
                   "status": "planned"} for i, p in enumerate(plan)],
        "speech": out["speech"],
    })
    return out


@router.get("/v1/runs/{run_id}/trace")
def trace(run_id: str):
    with _LOCK:
        rec = _TRACES.get(run_id)
    if not rec:
        return JSONResponse({"ok": False, "why": "run_not_found"}, status_code=404)
    return {"ok": True, **rec}


# ---------------------------------------------------------------- 振动采样
# 实验用：手机静止放在桌面，加速度计采 50~60Hz。
# 走路 / 跺脚 / 重物落地的冲击会通过地板传导到手机，看三类波形能不能分开。
# 只存数据，不做结论 —— 分不分得开要看完原始序列再定。

_SHAKE_DIR = os.environ.get("MILI_SHAKE_DIR", "/root/mili-data/shake")


class ShakeIn(BaseModel):
    label: str = "unknown"
    hz: float = 0
    samples: list


@router.post("/api/shake")
def shake_in(body: ShakeIn):
    os.makedirs(_SHAKE_DIR, exist_ok=True)
    ts = time.strftime("%Y%m%d-%H%M%S")
    safe = "".join(c for c in (body.label or "unknown") if c.isalnum() or c in "-_")[:24]
    path = os.path.join(_SHAKE_DIR, "%s-%s.json" % (ts, safe))
    with open(path, "w", encoding="utf-8") as f:
        json.dump({"label": body.label, "hz": body.hz,
                   "samples": body.samples[:20000]}, f, ensure_ascii=False)
    return {"ok": True, "n": len(body.samples), "file": os.path.basename(path)}


@router.get("/api/shake/list")
def shake_list():
    if not os.path.isdir(_SHAKE_DIR):
        return {"ok": True, "files": []}
    fs = sorted(os.listdir(_SHAKE_DIR))
    return {"ok": True, "files": [{"name": f, "size": os.path.getsize(os.path.join(_SHAKE_DIR, f))}
                                  for f in fs[-40:]]}

