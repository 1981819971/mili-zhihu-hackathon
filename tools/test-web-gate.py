# -*- coding: utf-8 -*-
"""用无头 Edge + CDP 测试线上米粒的 roleGate 点击是否正常。
不碰手机，纯电脑本地。启动 Edge -> 加载页面 -> 检查按钮绑定 -> 模拟点击 -> 看结果。"""
import subprocess, time, requests, json, websocket, os, sys

EDGE = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
PROFILE = r"D:\mili-zhihu-hackathon\.edge-test-profile"
URL = "https://wbapp-7f7y4debens3qs6hx8ndug.app.workbuddy.host/?sharecode=PKWT2EV7KC"
PORT = 9333

os.makedirs(PROFILE, exist_ok=True)
proc = subprocess.Popen([
    EDGE, "--headless=new", f"--remote-debugging-port={PORT}",
    f"--user-data-dir={PROFILE}", "--no-first-run", "--disable-gpu",
    "--window-size=430,932", URL
], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

try:
    # 等 CDP 起来
    targets = None
    for _ in range(30):
        try:
            targets = requests.get(f"http://127.0.0.1:{PORT}/json", timeout=1).json()
            pages = [t for t in targets if t.get("type") == "page" and "workbuddy" in t.get("url", "")]
            if pages:
                break
        except Exception:
            pass
        time.sleep(1)

    pages = [t for t in (targets or []) if t.get("type") == "page" and "workbuddy" in t.get("url", "")]
    if not pages:
        print("没找到米粒页面目标")
        print("所有目标:", [(t.get("type"), t.get("url", "")[:60]) for t in (targets or [])])
        sys.exit(1)

    ws = websocket.create_connection(pages[0]["webSocketDebuggerUrl"], timeout=10)
    mid = [0]
    def cmd(method, params=None):
        mid[0] += 1
        ws.send(json.dumps({"id": mid[0], "method": method, "params": params or {}}))
        while True:
            r = json.loads(ws.recv())
            if r.get("id") == mid[0]:
                return r

    # 等页面加载
    time.sleep(3)

    # 1. 检查按钮和绑定
    expr1 = """(() => {
      const gf = document.getElementById('gateFamily');
      const rg = document.getElementById('roleGate');
      return JSON.stringify({
        url: location.href,
        readyState: document.readyState,
        gateFamily存在: !!gf,
        gateFamily_onclick: gf ? typeof gf.onclick : 'no-el',
        roleGate_hidden: rg ? rg.hidden : 'no-el',
        cloudWeb: !!window.__MILI_CLOUD_WEB,
        hasMiliCloudAcc: !!window.MiliCloudAcc,
        SDKFailed: !!window.__CLOUD_SDK_FAILED,
        hasRoleGateFn: typeof window.showRoleGate,
        hasRouteStart: typeof window.routeStart
      });
    })()"""
    r1 = cmd("Runtime.evaluate", {"expression": expr1, "returnByValue": True})
    print("=== 初始状态 ===")
    print(json.dumps(json.loads(r1["result"]["result"]["value"]), ensure_ascii=False, indent=2))

    # 2. 点 gateFamily
    expr2 = """(() => {
      const gf = document.getElementById('gateFamily');
      if (!gf) return 'no gateFamily';
      gf.click();
      const auth = document.getElementById('authScreen');
      const rg = document.getElementById('roleGate');
      return JSON.stringify({
        点击后_authScreen存在: !!auth,
        点击后_roleGate_hidden: rg ? rg.hidden : 'no-el',
        authScreen文字: auth ? auth.innerText.slice(0,100) : ''
      });
    })()"""
    r2 = cmd("Runtime.evaluate", {"expression": expr2, "returnByValue": True})
    print("\n=== 点击 gateFamily 后 ===")
    print(json.dumps(json.loads(r2["result"]["result"]["value"]), ensure_ascii=False, indent=2))

    # 3. 抓 console 错误
    cmd("Runtime.enable")
    time.sleep(1)
    errs = []
    deadline = time.time() + 2
    while time.time() < deadline:
        try:
            ws.settimeout(0.5)
            msg = json.loads(ws.recv())
            if msg.get("method") == "Runtime.exceptionThrown":
                errs.append(msg["params"]["exceptionDetails"].get("text", ""))
        except Exception:
            pass
    print("\n=== JS异常 ===")
    print(errs if errs else "无")

    ws.close()
finally:
    proc.terminate()
    try:
        proc.wait(timeout=5)
    except Exception:
        proc.kill()
