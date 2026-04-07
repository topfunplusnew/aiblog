# GeekPark 新爬虫需求文档

## 1. 背景

当前项目已经具备一套完整的内容采集链路：

- 独立 crawler 容器定时执行
- 爬虫先抓取列表，再获取文章详情
- 通过服务端导入接口写入数据库
- 入库前执行有道翻译
- 文章最终以英文内容覆盖写入 `articles.title` / `articles.content`

现需要在现有 TMTPost 爬虫之外，新增一个 GeekPark 数据源爬虫，并保持与当前项目已有爬虫一致的工作模式与部署方式。

---

## 2. 目标

新增一个 GeekPark 新闻爬虫，支持：

1. 从 GeekPark 搜索接口抓取文章列表
2. 根据列表中的文章 ID 访问文章详情页 HTML
3. 解析出标题、正文、发布时间、封面图、来源链接等信息
4. 通过项目服务端接口导入数据库
5. 入库前执行英文翻译
6. 以独立容器方式运行，并支持 Docker 定时调度

---

## 3. 数据源

### 3.1 列表接口

请求地址示例：

```text
https://mainssl.geekpark.net/api/v1/posts/es_search?query=ai&page=1
```

接口返回 JSON，核心结构如下：

```json
{
  "posts": [
    {
      "id": 362105,
      "title": ["..."],
      "abstract": ["..."],
      "content_rendered": ["..."],
      "published_timestamp": 1775185856,
      "column": {
        "id": 270,
        "title": "科技快讯"
      }
    }
  ],
  "meta": {
    "current_page": 1,
    "total_pages": 2281,
    "total_count": 45614,
    "limit_value": 20
  }
}
```

### 3.2 详情页

文章详情页 URL 规则：

```text
https://www.geekpark.net/news/{id}
```

示例：

```text
https://www.geekpark.net/news/362105
```

详情页返回 HTML 文档，需要从页面中解析文章完整信息。

---

## 4. 工作模式要求

必须与现有 `spider/tmtpost_search_ids.py` 的工作模式一致：

1. 先抓取列表页
2. 从列表结果中提取文章 ID
3. 再访问每篇文章详情页
4. 将整理后的文章数据提交给项目服务端导入接口
5. 导入接口负责去重、翻译、入库、日志记录

不允许直接绕过服务端操作数据库。

---

## 5. 爬虫功能需求

### 5.1 列表抓取

爬虫需要支持以下能力：

- 支持通过关键词 `query` 抓取 GeekPark 搜索结果
- 支持分页抓取，至少支持 `page=1..N`
- 支持限制最大抓取页数
- 支持限制本次最多导入多少篇文章
- 支持从返回 JSON 中稳定提取文章 `id`

### 5.2 详情抓取

根据列表返回的 `id`，访问详情页：

```text
https://www.geekpark.net/news/{id}
```

需要解析的字段至少包括：

- `external_id`：文章 ID，例如 `362105`
- `title`：文章标题
- `content`：文章正文 HTML
- `source_url`：详情页地址
- `source_label`：固定为 `极客公园` 或 `GeekPark`
- `cover_image`：文章封面图 URL
- `published_timestamp`：发布时间
- `raw_payload`：列表接口原始文章数据，保留以便排查

### 5.3 正文处理

详情页正文应尽量提取为可直接展示的 HTML 内容。

要求：

- 保留段落、标题、列表、图片等基础结构
- 清理无关脚本、广告、推荐内容、无关交互节点
- 避免把导航、页脚、作者推荐等内容混入正文
- 如果正文中包含图片，优先保留正文主内容结构

### 5.4 封面处理

需要从 GeekPark 详情页中提取文章封面图，并作为 `cover_image` 传入导入接口。

如果详情页没有明确封面图，则允许：

1. 从页面 meta 标签中提取 `og:image`
2. 从页面首图中提取主图
3. 若仍无法获取，则置空

### 5.5 去重策略

去重逻辑继续由服务端导入接口负责，但爬虫需要保证：

- `external_id` 稳定使用 GeekPark 文章 ID
- `source_platform` 在服务端侧应独立标识为 `geekpark`

这样系统可基于：

- `source_platform + external_id`

进行跨来源去重。

---

## 6. 服务端导入需求

需要新增一套与 TMTPost 平行的导入能力，建议形式：

```text
POST /api/ingest/geekpark
```

服务端职责应与现有 `/api/ingest/tmtpost` 基本一致：

- 校验 Bot Token
- 记录 `crawl_jobs`
- 记录 `crawl_items`
- 检查重复文章
- 调用翻译逻辑
- 将翻译后的英文标题/正文写入 `articles.title` / `articles.content`
- 保存 `cover_image`
- 更新导入统计信息
- 输出结构化日志

### 6.1 入库字段要求

导入后的文章至少要包含以下字段：

- `title`：翻译后的英文标题
- `content`：翻译后的英文正文
- `source`：`极客公园` 或 `GeekPark`
- `source_platform`：`geekpark`
- `source_url`：原始详情页 URL
- `external_id`：GeekPark 文章 ID
- `cover_image`：封面图 URL
- `import_job_id`：采集任务 ID

### 6.2 翻译要求

沿用当前项目已有翻译策略：

- 如果配置了有道翻译凭据，则先翻译再入库
- 翻译成功时，英文结果覆盖写入 `title` / `content`
- 如果翻译失败或未启用翻译，则允许直接按原文入库
- 翻译请求需要保留频控、重试、降级能力

---

## 7. 爬虫脚本需求

建议新增独立脚本，例如：

```text
spider/geekpark_search_posts.py
```

脚本应支持命令行参数，风格与 `tmtpost_search_ids.py` 保持一致，至少包括：

- `--query`
- `--page-start`
- `--max-pages`
- `--limit`
- `--detail-count`
- `--import-url`
- `--bot-token`

脚本输出建议保持 JSON 风格，便于容器日志直接查看。

建议输出内容包括：

- query
- 抓取页数
- 命中数量
- 请求文章 ID 列表
- 详情抓取结果
- 导入结果

---

## 8. Docker 与运行方式

需要作为单独的 crawler container 运行，不能复用当前 TMTPost crawler 的 source 逻辑。

建议新增：

- 独立的 Docker 启动参数
- 独立的 cron 配置
- 独立的导入目标

可选实现方式有两种：

### 方案 A

新增一套独立服务，例如：

- `crawler-geekpark`

优点：

- 与 TMTPost 完全解耦
- 日志更清晰
- 参数更独立

### 方案 B

保留一个 crawler 镜像，但允许通过环境变量切换 source

例如：

- `CRAWLER_SOURCE=geekpark`

优点：

- 镜像和脚本复用更多

当前更推荐方案 A，因为你明确要求“作为单独的 container 在 docker 中运行”。

---

## 9. 环境变量需求

新增 GeekPark crawler 相关环境变量，建议包括：

```env
GEEKPARK_CRAWLER_BOT_TOKEN=
GEEKPARK_CRAWLER_IMPORT_URL=http://app:3000/api/ingest/geekpark
GEEKPARK_CRAWLER_CRON_SCHEDULE=*/5 * * * *
GEEKPARK_CRAWLER_QUERY=ai
GEEKPARK_CRAWLER_MAX_PAGES=10
GEEKPARK_CRAWLER_LIMIT=10
GEEKPARK_CRAWLER_DETAIL_COUNT=5
GEEKPARK_CRAWLER_LOG_FILE=/var/log/crawler/geekpark-cron.log
```

如需区分日志或容器名，也应一并支持。

---

## 10. 日志要求

日志风格应与当前项目一致，至少包含：

- crawler 启动日志
- app readiness 检查日志
- 列表抓取日志
- 详情抓取日志
- 翻译日志
- 跳过重复日志
- 导入成功/失败日志
- 最终统计日志

对于每篇文章，建议日志中至少输出：

- `jobId`
- `externalId`
- `title`
- 是否翻译成功
- 是否导入成功
- 是否因重复跳过

---

## 11. 自测要求

开发前需要先验证以下两点：

1. 列表接口可访问
   - `https://mainssl.geekpark.net/api/v1/posts/es_search?query=ai&page=1`
2. 详情页可访问
   - `https://www.geekpark.net/news/362105`

开发完成后需要至少完成以下自测：

1. 能正常抓取列表并提取文章 ID
2. 能正常访问详情页并解析正文
3. 能正常提取封面图
4. 能通过导入接口写入数据库
5. 翻译成功时，数据库中的 `title/content` 为英文
6. 重复文章会被跳过
7. Docker 独立容器可启动并定时运行
8. 日志中能看到完整的抓取、翻译、导入链路

---

## 12. 验收标准

验收通过需满足以下条件：

1. 新增 GeekPark 爬虫脚本可独立运行
2. 新增 GeekPark 导入接口可正常接收数据
3. 能从 GeekPark 列表接口抓取文章 ID
4. 能从 GeekPark 详情页解析正文与封面
5. 新文章能导入数据库
6. 入库主字段 `title/content` 为英文翻译结果
7. 文章可在现有前台页面正常展示
8. Docker 中存在独立 crawler 容器，并可按 cron 定时执行
9. 日志可用于判断抓取、翻译、去重、导入每一步状态

---

## 13. 非目标

本次需求不要求：

- 改造现有前端页面样式
- 改造现有审核流程
- 迁移历史旧文章
- 将 GeekPark 与 TMTPost 混成同一个 source 标识

---

## 14. 建议实施顺序

1. 先验证 GeekPark 列表接口与详情页可抓取
2. 编写独立爬虫脚本
3. 新增 `/api/ingest/geekpark`
4. 完成字段映射与去重接入
5. 打通翻译覆盖入库流程
6. 接入 Docker 独立容器与 cron
7. 增强日志与验收测试

