# -*- coding: utf-8 -*-
"""知乎代理纯逻辑测试（无需真 secret、不触发网络）。
跑法：cd backend && python -m unittest test_zhihu_proxy -v
"""
import os
import unittest
import urllib.parse

import zhihu_proxy as z


class BuildRequestTest(unittest.TestCase):
    def test_headers(self):
        req = z.build_request("血压", 5, "VoteUpCount:desc", secret="FAKE", ts=1700000000)
        h = dict(req.header_items())
        self.assertEqual(h["Authorization"], "Bearer FAKE")
        self.assertEqual(h["X-request-timestamp"], "1700000000")
        self.assertEqual(h["Content-type"], "application/json")

    def test_count_clamp(self):
        # 文档：<=0 取默认 10，>10 截断 10
        for given, want in [(0, "10"), (-3, "10"), (3, "3"), (99, "10")]:
            req = z.build_request("x", given, secret="F")
            q = urllib.parse.parse_qs(urllib.parse.urlparse(req.full_url).query)
            self.assertEqual(q["Count"][0], want, f"Count {given}")

    def test_query_encoded(self):
        req = z.build_request("怎么理解 rave", secret="F")
        q = urllib.parse.parse_qs(urllib.parse.urlparse(req.full_url).query)
        self.assertEqual(q["Query"][0], "怎么理解 rave")


class NormalizeTest(unittest.TestCase):
    def test_fields(self):
        data = {"Data": {"HasMore": False, "Items": [{
            "Title": "T", "ContentText": "摘要", "Url": "https://x?utm=x",
            "VoteUpCount": 128, "CommentCount": 15, "AuthorName": "张三",
            "EditTime": 1710000000,
            "CommentInfoList": [{"Content": "好"}],
        }]}}
        out = z.normalize_items(data)
        self.assertEqual(len(out), 1)
        self.assertEqual(out[0]["title"], "T")
        self.assertEqual(out[0]["summary"], "摘要")
        self.assertEqual(out[0]["url"], "https://x?utm=x")   # 溯源保留
        self.assertEqual(out[0]["votes"], 128)
        self.assertEqual(out[0]["comment_texts"], ["好"])

    def test_empty(self):
        self.assertEqual(z.normalize_items({}), [])


class ProxyGetTest(unittest.TestCase):
    def test_missing_secret(self):
        os.environ.pop(z.ENV_SECRET, None)
        code, body, _ = z.proxy_get("Query=%E8%A1%80%E5%8E%8B")
        self.assertEqual(code, 503)

    def test_empty_query(self):
        code, body, _ = z.proxy_get("Query=")
        self.assertEqual(code, 400)

    def test_secret_not_leaked_in_source(self):
        with open(os.path.join(os.path.dirname(__file__), "zhihu_proxy.py"), encoding="utf-8") as f:
            src = f.read()
        self.assertNotIn("SUPERSECRET_SHOULD_NOT_APPEAR", src)


if __name__ == "__main__":
    unittest.main()
