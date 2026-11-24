# -*- coding: utf-8 -*-
"""
Home Assistant REST 兼容桩（2026-11-20）

为什么不用真 HA：现役 ECS 只有 1G 可用内存、安全组只放行 9001，
装完整 HA（>=2G + 8123 端口）不现实。这个桩实现 smart-home.js 用到的
最小接口集，让前端一行不改就能真发 HTTP、真改状态、真能查询确认。

兼容的接口：
  GET  /ha/                              演示说明
  GET  /ha/api/states                    所有设备状态
  GET  /ha/api/states/{entity_id}        单个设备
  POST /ha/api/services/{domain}/{svc}   控制设备（Bearer 鉴权）

实体（模拟一盏客厅灯、一个风扇、一个音箱、一个窗帘）：
  light.living / fan.bedroom / media_player.xiaoai / cover.curtain

⚠️ 这是演示桩，不接真实硬件。文档和现场话术必须说清楚。
"""
import json
import threading
import time

from fastapi import APIRouter, Request
from fastapi.responses import HTMLResponse, JSONResponse

router = APIRouter()

# 现场演示令牌。写死在这里是因为它只是演示桩，不是真家居钥匙。
DEMO_TOKEN = "mili-demo-ha-2026"

LOCK = threading.Lock()
DEVICES = {
    "light.living": {"state": "off", "attributes": {"friendly_name": "客厅灯", "supported_features": 1}},
    "fan.bedroom": {"state": "off", "attributes": {"friendly_name": "卧室风扇", "supported_features": 1}},
    "media_player.xiaoai": {
        "state": "idle",
        "attributes": {"friendly_name": "小爱音箱", "message": "", "media": ""},
    },
    "cover.curtain": {"state": "closed", "attributes": {"friendly_name": "窗帘", "supported_features": 1}},
}

# 演示事件流水，让评委能看到「米粒真的发了什么」
EVENTS = []


def _stamp():
    return time.strftime("%H:%M:%S", time.localtime())


def _auth(authorization):
    return authorization == ("Bearer " + DEMO_TOKEN)


@router.get("/ha/api/states")
def ha_states():
    with LOCK:
        return JSONResponse([
            {"entity_id": k, "state": v["state"], "attributes": v["attributes"],
             "last_changed": _stamp()}
            for k, v in DEVICES.items()
        ])


@router.get("/ha/api/states/{entity_id}")
def ha_state(entity_id: str):
    with LOCK:
        d = DEVICES.get(entity_id)
    if not d:
        return HTMLResponse("not found", status_code=404)
    return JSONResponse({"entity_id": entity_id, "state": d["state"],
                         "attributes": d["attributes"], "last_changed": _stamp()})


@router.post("/ha/api/services/{domain}/{service}")
async def ha_service(domain: str, service: str, request: Request):
    auth = request.headers.get("authorization", "")
    if not _auth(auth):
        return HTMLResponse("401 Unauthorized", status_code=401)
    try:
        body = await request.json()
    except Exception:
        body = {}
    eid = body.get("entity_id", "")

    # 没指定 entity_id 就按 domain 取第一个
    if not eid:
        eid = next((k for k in DEVICES if k.startswith(domain + ".")), "")

    with LOCK:
        d = DEVICES.get(eid)
        if not d:
            return JSONResponse([{"error": "entity_not_found", "entity_id": eid}], status_code=404)

        if service == "turn_on":
            d["state"] = "on" if domain != "media_player" else "playing"
        elif service == "turn_off":
            d["state"] = "off" if domain != "media_player" else "idle"
        elif service == "open_cover":
            d["state"] = "open"
        elif service == "close_cover":
            d["state"] = "closed"
        elif domain == "tts" and service == "speak":
            msg = body.get("message", "")
            speaker = DEVICES["media_player.xiaoai"]
            speaker["attributes"]["message"] = msg
            speaker["state"] = "playing"
            eid = "media_player.xiaoai"
        elif service == "play_media":
            d["attributes"]["media"] = body.get("media_content_id", "")
            d["state"] = "playing"
        else:
            return JSONResponse([{"error": "unknown_service", "service": service}], status_code=404)

        EVENTS.insert(0, {"at": _stamp(), "call": domain + "/" + service,
                          "entity": eid, "body": body})
        del EVENTS[40:]
        result = {"entity_id": eid, "state": d["state"], "attributes": dict(d["attributes"])}
    return JSONResponse([result])


@router.get("/ha/api/events")
def ha_events():
    with LOCK:
        return JSONResponse(EVENTS[:20])


@router.get("/ha", response_class=HTMLResponse)
def ha_demo_page():
    return """<!doctype html><meta charset=utf-8>
<meta name=viewport content="width=device-width,initial-scale=1">
<title>米粒 · 设备中枢（演示桩）</title>
<style>
body{margin:0;background:#F4F5FF;color:#1B1D2E;font-family:-apple-system,"PingFang SC",sans-serif;padding:24px 16px}
.wrap{max-width:520px;margin:auto}h1{font-size:22px;margin:0 0 6px}p.sub{color:#6B708C;font-size:14px;line-height:1.7;margin:0 0 20px}
.card{background:#fff;border-radius:20px;padding:18px;margin:12px 0}
.row{display:flex;justify-content:space-between;align-items:center;padding:10px 0;border-bottom:1px solid #EFF0F7}
.row:last-child{border:0}.nm{font-weight:600}.st{font-size:13px;color:#5B4DF0;font-weight:700}
code{background:#F4F5FF;padding:2px 6px;border-radius:6px;font-size:12px;word-break:break-all}
button{background:#5B4DF0;color:#fff;border:0;border-radius:12px;padding:10px 16px;font-size:14px;font-weight:700;margin:4px 4px 4px 0}
.note{font-size:12.5px;color:#8A8DA3;line-height:1.7;margin-top:16px}
</style><div class=wrap>
<h1>米粒 · 设备中枢</h1>
<p class=sub>这是演示用的 Home Assistant REST 兼容桩，不接真实硬件。米粒 App 设置页填下面的地址和令牌，就能真的开关灯、真的查到状态。</p>
<div class=card><div>地址 <code>__URL__/ha</code></div><div style="margin-top:8px">令牌 <code>__TOKEN__</code></div></div>
<div class=card id=devs><div class=nm>读取设备状态…</div></div>
<div class=card><button onclick="call('light','turn_on','light.living')">开客厅灯</button>
<button onclick="call('light','turn_off','light.living')">关客厅灯</button>
<button onclick="call('tts','speak','media_player.xiaoai','该吃药了')">音箱说话</button></div>
<div class=card id=ev><div class=nm>最近调用</div></div>
<p class=note>现场话术：这不是假接口——米粒真的发了 HTTP，服务器真的改了状态，再查一次确实变了。只是灯是虚拟的。</p>
</div><script>
async function load(){var s=await (await fetch('/ha/api/states')).json();
document.getElementById('devs').innerHTML='<div class=nm style="margin-bottom:8px">设备状态</div>'+s.map(x=>'<div class=row><span class=nm>'+x.attributes.friendly_name+'</span><span class=st>'+x.state+'</span></div>').join('');
var e=await (await fetch('/ha/api/events')).json();
document.getElementById('ev').innerHTML='<div class=nm style="margin-bottom:8px">最近调用</div>'+(e.length?e.map(x=>'<div class=row><span>'+x.at+' '+x.call+'</span><span class=st>'+x.entity+'</span></div>').join(''):'<div>还没有调用</div>');}
async function call(d,svc,eid,msg){await fetch('/ha/api/services/'+d+'/'+svc,{method:'POST',headers:{'Authorization':'Bearer __TOKEN__','Content-Type':'application/json'},body:JSON.stringify(Object.assign({entity_id:eid},msg?{message:msg}:{}))});load();}
load();setInterval(load,3000);
</script>""".replace("__TOKEN__", DEMO_TOKEN).replace("__URL__", "http://47.95.28.27:9001")
