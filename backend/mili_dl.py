# -*- coding: utf-8 -*-
"""
米粒官网 + 下载（2026-11-19 重建）

旧官网 123.56.202.41 随旧 ECS 释放一起没了，这里把 mili-site 的构建产物
（React 官网：宣传片、真机演示、可交互模拟器、下载）挂到现役机器 9001 端口，
并保留 /dl/{apk} 下载通道。

路由顺序很重要：
  1. 先注册 /dl/{name}（白名单文件名）
  2. 再注册通配 /{path:path} 兜底静态站
FastAPI 按注册顺序匹配，所以 asr_server 里先定义的 /auth/* 不会被抢走。

文件放 /root/site（MILI_SITE_DIR 可覆盖），拒绝目录穿越。
"""
import mimetypes
import os

from fastapi import Request, APIRouter
from fastapi.responses import FileResponse, HTMLResponse

router = APIRouter()

DL_DIR = os.environ.get("MILI_DL_DIR", "/root/downloads")
SITE_DIR = os.environ.get("MILI_SITE_DIR", "/root/site")
WORLD_DIR = os.environ.get("MILI_WORLD_DIR", "/root/world")
APK_NAME = os.environ.get("MILI_APK_NAME", "mili-1115.apk")


def _apk_path():
    return os.path.join(DL_DIR, APK_NAME)


def _serve(p, cache="no-cache"):
    mt = mimetypes.guess_type(p)[0] or "application/octet-stream"
    return FileResponse(p, media_type=mt, headers={"Cache-Control": cache})


@router.get("/dl/{name}")
def download_apk(name: str):
    # 只认这一个文件名：别的名字一律 404，不做目录遍历
    if name != APK_NAME:
        return HTMLResponse("<h3>没有这个文件。</h3>", status_code=404)
    p = _apk_path()
    if not os.path.isfile(p):
        return HTMLResponse("<h3>安装包还没传上来。</h3>", status_code=404)
    return FileResponse(
        p,
        media_type="application/vnd.android.package-archive",
        filename="mili.apk",
        headers={"Cache-Control": "public, max-age=3600"},
    )


@router.get("/world/{wpath:path}")
def world(wpath: str):
    """3D 无形态演示场景（真实 GLB 模型 + HA 兼容桩控制）。"""
    rel = wpath or "index.html"
    if ".." in rel or "\\" in rel:
        return HTMLResponse("<h3>404</h3>", status_code=404)
    p = os.path.normpath(os.path.join(WORLD_DIR, rel))
    if not os.path.abspath(p).startswith(os.path.abspath(WORLD_DIR) + os.sep):
        return HTMLResponse("<h3>404</h3>", status_code=404)
    if not os.path.isfile(p):
        return HTMLResponse("<h3>404</h3>", status_code=404)
    return _serve(p, "public, max-age=3600")


@router.get("/api/zhihu_search")
def zhihu_search(q: str = "", count: int = 10):
    """知乎官方 API 搜索代理。必须注册在通配 /{path:path} 之前，否则会被官网首页吃掉。"""
    try:
        from zhihu_proxy import proxy_get
        import urllib.parse
        query = "Query=" + urllib.parse.quote(q) + "&Count=" + str(count)
        code, body, ctype = proxy_get(query)
        return HTMLResponse(body, status_code=code, media_type=ctype)
    except Exception as e:
        return HTMLResponse('{"error":"zhihu_fail","msg":"' + str(e) + '"}',
                            status_code=503, media_type="application/json")


@router.post("/api/zhihu_zhida")
async def zhihu_zhida(request: Request):
    """知乎直答代理（zhida-fast-1p5，支持 stream）。body = {messages:[...], stream?}"""
    try:
        from zhihu_proxy import proxy_zhida
        payload = await request.json()
        code, body, ctype = proxy_zhida(payload)
        return HTMLResponse(body, status_code=code, media_type=ctype)
    except Exception as e:
        return HTMLResponse('{"error":"zhida_fail","msg":"' + str(e) + '"}',
                            status_code=503, media_type="application/json")


@router.get("/api/zhihu_oauth/authorize")
def zhihu_oauth_authorize(request: Request):
    """302 跳知乎授权页。凭据缺失时返回 503 JSON。"""
    try:
        from zhihu_oauth import authorize_redirect
        from fastapi.responses import RedirectResponse
        import urllib.parse as _up
        json_mode = (_up.parse_qs(request.url.query).get("json") or [""])[0] == "1"
        code, body, ctype = authorize_redirect(json_mode=json_mode)
        if code == 302:
            return RedirectResponse(body, status_code=302)
        return HTMLResponse(body, status_code=code, media_type=ctype)
    except Exception as e:
        return HTMLResponse('{"error":"oauth_fail","msg":"' + str(e) + '"}',
                            status_code=503, media_type="application/json")


@router.get("/api/zhihu_oauth/session")
def zhihu_oauth_session(state: str = ""):
    """App 轮询授权结果：state → {ready, profile}。"""
    try:
        from zhihu_oauth import session as zh_session
        c, body, ctype = zh_session(state)
        return HTMLResponse(body, status_code=c, media_type=ctype)
    except Exception as e:
        return HTMLResponse('{"error":"oauth_fail","msg":"' + str(e) + '"}',
                            status_code=503, media_type="application/json")


@router.get("/api/zhihu_oauth/callback")
def zhihu_oauth_callback(authorization_code: str = "", code: str = "", state: str = ""):
    """授权回调：code 换 token 并取回用户基础信息（邮箱/公开内容 scope）。"""
    try:
        from zhihu_oauth import exchange_code
        c, body, ctype = exchange_code({"code": [authorization_code or code], "state": [state] if state else []})
        return HTMLResponse(body, status_code=c, media_type=ctype)
    except Exception as e:
        return HTMLResponse('{"error":"oauth_fail","msg":"' + str(e) + '"}',
                            status_code=503, media_type="application/json")


@router.get("/{path:path}")
def site(path: str):
    index = os.path.join(SITE_DIR, "index.html")

    if not path or path == "dl":
        if os.path.isfile(index):
            return _serve(index)
        return HTMLResponse("<h3>站点还没传上来。</h3>", status_code=503)

    # 只读 site_dir 内的文件；带 .. / 反斜杠 / 绝对路径的一律当不存在
    rel = path.strip("/")
    if ".." not in rel and "\\" not in rel:
        p = os.path.normpath(os.path.join(SITE_DIR, rel))
        if os.path.abspath(p).startswith(os.path.abspath(SITE_DIR) + os.sep):
            if os.path.isdir(p):
                p = os.path.join(p, "index.html")
            if os.path.isfile(p):
                cache = ("public, max-age=2592000, immutable"
                         if rel.startswith("assets/") else "public, max-age=3600")
                return _serve(p, cache)

    # 单页应用：没扩展名的路径回首页；带扩展名的真没有就 404
    if "." not in os.path.basename(rel) and os.path.isfile(index):
        return _serve(index)

    return HTMLResponse("<h3>404</h3>", status_code=404)
