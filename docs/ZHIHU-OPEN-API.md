# 知乎开放平台 API · 通用接入手册

> 这份文档**不绑定米粒项目**。以后任何调研、工具、Agent 要用知乎官方数据，照这份接即可。
> 核实日期：2026-11-17。接口字段来自官方接口文档（提问者提供的知乎搜索 API 原文），
> 申请流程与额度来自官方 Skill 仓库 `zhihu/references/open-platform.md` 及公开教程交叉验证。
> ⚠️ 额度与邀测规则会调整，对额度敏感的任务以个人中心「用量统计」实时数据为准。

---

> 完整 Secret 见凭证库 `~/.workbuddy/knowledge/CREDENTIALS.md`「知乎开放平台」条目，代码/文档里一律用 `ZHIHU_ACCESS_SECRET` 环境变量或 `<your_access_secret>` 占位符。

## 0. 一句话

知乎数据开放平台给开发者/Agent 提供官方数据能力（搜索、热榜、直答），
统一用 **Access Secret** 鉴权（`Authorization: Bearer <secret>` + 秒级时间戳）。
**Secret 等同完整 API 权限，绝不能进前端、仓库、日志、截图、群聊。**

## 1. 申请 Access Secret（约 2 分钟）

1. 打开个人中心 <https://developer.zhihu.com/profile>
2. 用知乎账号登录。⚠️ 是否必须实名认证：官方 Skill 原文只写"用知乎账号登录"，未提实名；第三方教程称"需实名认证否则拿不到 Secret"。两处口径不一致，以个人中心页面实际提示为准（2026-11-17 待实测）
3. 点「申请新 Access Secret」，复制保存
4. Secret **只显示一次**，当场存进凭证库（本项目规范：写 `~/.workbuddy/knowledge/CREDENTIALS.md`）
5. 若要开通更多权限：邮件联系开放平台 <openplatform@zhihu.com>（工作日 09:00–18:00），提供使用场景与预估调用量，官方称 1 个工作日内处理

**额度规则（邀测期）**：单账号最多 20 个 Secret，同账号所有 Secret 共享额度池。

| 能力 | 每日额度 |
|---|---|
| 全网搜索 global_search | 5,000 次 |
| 知乎站内搜索 zhihu_search | 5,000 次 |
| 知乎热榜 hot_list | 100 次 |
| 知乎直答（chat completions，支持流式） | 100 次 |

## 2. 能力清单

| 能力 | 方法 | 端点 |
|---|---|---|
| 知乎站内搜索 | GET | `https://developer.zhihu.com/api/v1/content/zhihu_search` |
| 全网搜索 | GET | `https://developer.zhihu.com/api/v1/content/global_search` |
| 知乎热榜 | GET | `https://developer.zhihu.com/api/v1/content/hot_list` |
| 知乎直答 | POST | `https://developer.zhihu.com/v1/chat/completions`（模型 `zhida-fast-1p5` / `zhida-thinking-1p5` / `zhida-agent`） |

搜索/热榜**不支持流式**；直答支持（`stream: true`）。

## 3. 鉴权（三个请求头，缺一不可）

```
Authorization: Bearer <your_access_secret>
X-Request-Timestamp: <秒级 Unix 时间戳>
Content-Type: application/json
```

时间戳用 `date +%s`（秒级，不是毫秒）。

## 4. 站内搜索接口（zhihu_search）字段速查

**Query 参数**

| 名称 | 类型 | 必填 | 说明 |
|---|---|---|---|
| Query | String | 是 | 关键词，不能为空 |
| Count | Int32 | 否 | 默认 10，最大 10；≤0 取默认，>10 截断 |
| SortBy | String | 否 | `字段:方向:(最小值,最大值)` |

`SortBy` 字段（**区分大小写**）：`CommentCount` / `VoteUpCount` / `EditTime` / `CreateTime`；
方向（不区分大小写）：`asc` / `desc` / `none`（仅过滤保序），省略默认降序；
范围含两端、可省略、边界须非负整数，时间字段用秒级 Unix 时间戳。
例：`VoteUpCount:desc`、`CommentCount:none:(10,)`、`VoteUpCount:asc:(10,100)`。

**响应** `Data.Items[]` 每项常用字段：
`Title`、`ContentType`、`ContentID`、`ContentText`（摘要）、`Url`（带溯源 UTM）、
`VoteUpCount`、`CommentCount`、`AuthorName`、`EditTime`、`AuthorityLevel`、`RankingScore`、
可选 `CommentInfoList`（精选评论，每条只有 `Content`）。
`HasMore` 当前实现固定 `false`。

**错误码**：`0` 成功 / `10001` 参数错误 / `20001` 鉴权失败 / `30001` 频率限制 / `90001` 内部错误。

**curl 示例**

```bash
curl -G 'https://developer.zhihu.com/api/v1/content/zhihu_search' \
  --data-urlencode 'Query=怎么理解rave文化' \
  -d 'Count=5' \
  -d 'SortBy=VoteUpCount:desc' \
  -H "Authorization: Bearer $ZHIHU_ACCESS_SECRET" \
  -H "X-Request-Timestamp: $(date +%s)" \
  -H 'Content-Type: application/json'
```

## 5. 调用架构：一律后端代理

```
前端/App  ──(不带密钥)──▶  自己的后端 /api/zhihu_search
                                │ 注入 secret + 时间戳
                                ▼
                        developer.zhihu.com
```

理由：
- 前端 WebView / 静态页是公开的，secret 放进去等于公开
- 后端集中管控额度、缓存、限流、审计
- 换密钥只改后端环境变量，不动客户端

本项目实现见 `backend/zhihu_proxy.py`（Flask 风格 WSGI，可挂到任意 Python HTTP 服务）。

## 6. 凭证管理红线

1. Secret **只存凭证库**（`~/.workbuddy/knowledge/CREDENTIALS.md`），不进代码/仓库/.env 提交
2. 代码里只读环境变量 `ZHIHU_ACCESS_SECRET`，缺失时返回明确错误而非静默降级
3. 日志只打印「已配置/未配置」，不打印 secret 本体
4. 泄露立即在个人中心删除该 Secret 并重新申请（删除后不可恢复）
5. 文档/示例里一律写 `<your_access_secret>` 或 `$ZHIHU_ACCESS_SECRET` 占位

## 7. 复用清单（以后调研怎么接）

- [ ] 个人中心申请 Secret → 当场写凭证库
- [ ] 后端设环境变量 `ZHIHU_ACCESS_SECRET`
- [ ] 挂 `backend/zhihu_proxy.py` 的 `/api/zhihu_search`（或 /hot_list /global_search）
- [ ] 客户端只调自己的后端，不带密钥
- [ ] 结果用 `Url`（带 UTM）做溯源，摘要用 `ContentText`
- [ ] 关注 `30001` 限流码，做退避
