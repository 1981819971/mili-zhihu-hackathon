# ============================================================================
# 电视频道中继 v2 · 2026-12-04 重建
#
# 11-18 服务器重建时把 /tv/ 路由弄丢了，手机端所有 RL('xxx') 全 404。
# 这里不做分片代理（旧方案带宽吃满还慢），直接 302 到国内 CDN 直链：
#   · WebView/hls.js 会跟随重定向，行为与直连一致
#   · cztv CDN 自带 CORS 头，前端直连本来就在用（TV_MAP 里 CZ() 那几条）
#
# 编号来源：ffmpeg 逐台截帧认台标（2026-11-12 首验，2026-12-04 复验 sheet2）。
# 没有源的频道返回 503 + 一句人话，不要让前端拿到 404 干转圈。
# ============================================================================
from fastapi import APIRouter
from fastapi.responses import RedirectResponse, JSONResponse

router = APIRouter()

CZ = lambda n: "http://ali-m-l.cztv.com/channels/lantian/channel" + n + "/1080p.m3u8"

# name -> 按优先级排列的直链
MAP = {
    "cctv1hd":  [CZ("15")],              # 11-12 验 CCTV-1
    "cctv13hd": [CZ("21"), CZ("20")],    # 11-12 验 CCTV-13；12-04 复验 21 号存疑，留 20 兜底
    "cctv5hd":  [CZ("10")],              # 10 号实为 CCTV-5+ 体育赛事，顶体育位
    "zjws":     [CZ("17")],              # 12-04 验 浙江卫视（台标清晰）
    "zjxw":     [CZ("19")],              # 浙江新闻（存疑，画面带蓝媒水印）
}

NO_SRC = {
    "cctv8hd": "CCTV-8 电视剧", "cctv11hd": "CCTV-11 戏曲",
    "cctv14hd": "CCTV-14 少儿", "cctv15hd": "CCTV-15 音乐",
    "cctv6hd": "CCTV-6 电影",
}


@router.get("/tv/{name}")
def tv_redirect(name: str):
    key = name.lower()
    if key.endswith(".m3u8"):
        key = key[:-5]
    srcs = MAP.get(key)
    if srcs:
        return RedirectResponse(srcs[0], status_code=302)
    if key in NO_SRC:
        return JSONResponse({"ok": False, "detail": NO_SRC[key] + " 暂无可用直播源"},
                            status_code=503)
    return JSONResponse({"ok": False, "detail": "没有这个频道：" + key}, status_code=404)


@router.get("/tv/")
def tv_list():
    return {"ok": True, "available": sorted(MAP.keys()), "no_source": sorted(NO_SRC.keys())}
