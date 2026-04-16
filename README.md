# AI Blog — 星尚传媒内容管理系统

基于 Next.js + SQLite 构建的内容发布平台。Bot 脚本自动抓取文章并提交至待审队列，管理员登录后台审核、分类、发布。

---

## 技术栈

- **框架**：Next.js 15 (App Router)
- **数据库**：SQLite（better-sqlite3）
- **认证**：JWT（管理员 24h / Bot 永久令牌）
- **样式**：Tailwind CSS

---

## 快速开始

### 1. 安装依赖

```bash
npm install
```

### 2. 初始化数据库

> **重要：运行数据库脚本前必须先停止开发服务器（Ctrl+C），否则 SQLite 文件会被锁住。**

```bash
node scripts/init-db.js
```

该脚本会：
- 创建 `data/blog.db` 数据库文件（已存在则删除重建）
- 建立所有表：`users`、`categories`、`articles`、`audit_logs`、`bot_tokens`、`crawl_jobs`、`crawl_items`
- 创建默认管理员账号

**默认管理员账号：**

| 字段 | 值 |
|------|-----|
| 用户名 | `xsadmin` |
| 密码 | `Xs@Admin2026!` |
| 登录地址 | `/login` |

### 3. 导入模拟数据（可选）

> **同样需要先停止开发服务器再运行。**

```bash
node scripts/generate-test-data.js
```

该脚本会插入 12 篇测试文章：
- 10 篇 `approved`（已发布）：涵盖 AI、技术趋势、产品评测、行业资讯等主题
- 2 篇 `pending`（待审核）：用于测试审核流程
- 所有文章 `category_id = null`，需管理员审核时手动标注分类
- 封面图使用 [picsum.photos](https://picsum.photos) 占位图

### 4. 启动开发服务器

```bash
npm run dev
```

访问 [http://localhost:3000](http://localhost:3000)

### 5. 使用 Docker 启动

本地 Docker 使用源码构建镜像：

```bash
cp .env.production.example .env.production
./startup.sh
```

首次使用 Docker 前，建议在 `.env.production` 中填入固定的 `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY`。这样在本地重新构建镜像后，旧标签页不容易触发 Next.js 的 `Failed to find Server Action` 报错。

如需同时启动定时爬虫：

```bash
cp .env.production.example .env.production
# 在 .env.production 中填写 CRAWLER_BOT_TOKEN
ENABLE_CRAWLER=true ./startup.sh
```

生产部署使用 `docker-compose.prod.yml` 拉取 GHCR 镜像，详细流程见 `DEPLOYMENT.md`。

---

## 目录结构

```
scripts/
  init-db.js              # 数据库初始化（建表 + 管理员账号）
  generate-test-data.js   # 模拟数据导入

spider/
  tmtpost_search_ids.py   # TMTPost 抓取 + 导入脚本

docker/
  crawler/
    entrypoint.sh         # crawler 容器启动时生成 crontab
    run-crawler.sh        # cron 实际执行的抓取脚本包装器

src/
  app/
    (main)/               # 需要 Header/Footer 的页面
      page.tsx            # 首页（文章网格 + 分页 + 搜索）
      articles/[id]/      # 文章详情页
      audit/              # 管理员审核页
      admin/categories/   # 分类管理页
    login/                # 管理员登录页（独立布局）
    api/                  # API 路由
  components/
    Header.tsx            # 顶部导航（搜索 + 管理员操作 + 动态分类）
    Footer.tsx            # 底部

data/
  blog.db                 # SQLite 数据库（首次启动时自动创建）
```

---

## 主要功能

### 前台
- 首页文章网格（3 列，上图下文卡片）
- URL 分页，每页 9 篇
- 右上角搜索框，支持标题/来源/正文模糊匹配
- 顶部导航动态展示已创建的分类

### 管理后台
| 地址 | 功能 |
|------|------|
| `/login` | 管理员登录 |
| `/audit` | 审核待发布文章（可同时标注分类） |
| `/admin/categories` | 创建 / 编辑 / 删除分类 |

### Bot API
Bot 脚本使用令牌调用接口批量提交文章：

```bash
# 创建单篇文章
POST /api/articles
Authorization: Bearer <bot_token>
Content-Type: application/json

{
  "title": "文章标题（可选）",
  "source": "来源媒体（可选）",
  "cover_image": "封面图URL（可选）",
  "content": "<p>正文内容（必填）</p>"
}
```

如果配置了 OpenAI 翻译，服务端会在写入数据库前通过 Chat Completions 接口将 `title` 和 `content` 自动翻译成英文，然后直接保存到 `articles.title`、`articles.content`；如果没有配置 `OPENAI_API_KEY`，则会直接按原文入库，不执行翻译。

配置所需环境变量：

```bash
OPENAI_API_KEY=your-openai-api-key
OPENAI_BASE_URL=https://api.openai.com/v1
OPENAI_TRANSLATE_MODEL=gpt-4.1
OPENAI_TRANSLATE_STARTUP_PROBE_TEXT=应用启动翻译检测
OPENAI_TRANSLATE_RETRY_COUNT=3
OPENAI_TRANSLATE_RETRY_BASE_DELAY_MS=1500
OPENAI_TRANSLATE_REQUEST_INTERVAL_MS=0
```

默认翻译系统提示词定义在 `src/lib/translate.ts` 的 `DEFAULT_OPENAI_TRANSLATION_SYSTEM_PROMPT`，可选通过 `OPENAI_TRANSLATE_SYSTEM_PROMPT` 覆盖。

### 采集导入 API

TMTPost 爬虫通过专用导入接口进入系统：

```bash
POST /api/ingest/tmtpost
Authorization: Bearer <bot_token>
Content-Type: application/json
```

服务端会：
- 记录 `crawl_jobs` 和 `crawl_items`
- 根据 `source_platform + external_id` 去重
- 将新内容写入 `articles`
- 默认状态设为 `pending`

---

## 审核流程

1. Bot 脚本提交文章 → 状态 `pending`
2. 管理员登录 `/audit`，浏览待审文章
3. 选择分类（可选）、填写备注，点击通过或拒绝
4. 通过后状态变为 `approved`，首页立即展示

---

## 重置数据库

若需要清空所有数据重新开始：

```bash
# 1. 停止开发服务器（Ctrl+C）
# 2. 重新初始化
node scripts/init-db.js
# 3. 可选：导入模拟数据
node scripts/generate-test-data.js
# 4. 重启服务
npm run dev
```

## Docker 说明

- `docker-compose.yaml` 面向本地环境，会基于当前源码 `build` 出 `ai-blog:local`
- `docker-compose.prod.yml` 面向服务器环境，`app` 使用 `${IMAGE_NAME}:${IMAGE_TAG}`，`crawler` 使用 `${CRAWLER_IMAGE_NAME}:${CRAWLER_IMAGE_TAG}`
- `crawler` 服务是可选 profile，只有在 `ENABLE_CRAWLER=true` 时才会通过 `startup.sh` 启动
- crawler 容器启动后会先立即执行一次 `spider/tmtpost_search_ids.py`，随后再按 cron 定时执行，并调用 `/api/ingest/tmtpost`
- 后续 cron 执行日志会直接写入容器标准输出，可通过 `docker logs ai-blog-crawler` 查看；同时仍会追加到容器内的 `CRAWLER_LOG_FILE`
- 应用启动时会自动创建 `data/blog.db`、建表并插入默认管理员账号；`scripts/init-db.js` 仍然用于“删除旧库并重建”的场景
