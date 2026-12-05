# -*- coding: utf-8 -*-
"""真机语音等效测试：通过 CDP 把句子喂进 window.__onSpeech（原生 ASR 的同一个回调）。
用法：python tools/voicetest.py "帮我把空调开到26度"
"""
import json, sys, time, urllib.request
import websocket

WS = None
_id = [0]


def connect():
    global WS
    d = json.load(urllib.request.urlopen('http://127.0.0.1:9222/json'))
    page = [p for p in d if p.get('type') == 'page'][0]
    WS = websocket.create_connection(page['webSocketDebuggerUrl'], timeout=120)


def call(method, **params):
    _id[0] += 1
    WS.send(json.dumps({'id': _id[0], 'method': method, 'params': params}))
    while True:
        m = json.loads(WS.recv())
        if m.get('id') == _id[0]:
            return m


def ev(expr, awaitp=False):
    r = call('Runtime.evaluate', expression=expr, returnByValue=True,
             awaitPromise=awaitp, userGesture=True)
    res = r.get('result', {})
    if 'exceptionDetails' in r:
        return 'ERR: ' + json.dumps(r['exceptionDetails'], ensure_ascii=False)[:300]
    return res.get('result', {}).get('value')


def say(text, wait_final=14):
    """喂一句话，等页面进入「想」的状态。"""
    return ev('window.__onSpeech && window.__onSpeech(%s, true), "sent"' % json.dumps(text, ensure_ascii=False))


def state():
    return ev('''JSON.stringify({
      cv: !!window.__cvOn, listen: !!window.__listening,
      live: (document.getElementById('liveText')||{}).textContent||'',
      bot: (document.getElementById('botText')||document.getElementById('cvText')||{}).textContent||'',
      wait: (function(){var w=document.getElementById('miliWait');return w?(w.className+' | '+(w.querySelector('.wbig')||{}).textContent+' / '+(w.querySelector('.wsub')||{}).textContent):'no-card'})(),
      say: window.__sayText||''
    })''')


if __name__ == '__main__':
    connect()
    call('Runtime.enable')
    if len(sys.argv) < 2:
        print(state())
        sys.exit(0)
    print('probe:', ev('typeof window.__onSpeech + "|" + typeof window.__cvOn + "|" + (window.__cvOn?"cv-on":"cv-off")'))
    print('say:', say(sys.argv[1]))
    for i in range(14):
        time.sleep(1)
        s = state()
        print(i + 1, s)
        try:
            j = json.loads(s)
            if j.get('bot') and j.get('bot') != '':
                pass
        except Exception:
            pass
