# AI Blog 生成式 AI GEO 搜索优化技术文档

## 1. 文档说明

### 1.1 文档目标

本文档面向研发、SEO、内容运营和运维团队，结合当前 AI Blog 站点的实现现状，从通用工程角度整理一份生成式 AI GEO（Generative Engine Optimization）技术方案。

目标不是讨论“传统 SEO 文案技巧”，而是建立一套适用于生成式搜索、AI 摘要、AI 引用、Agent 浏览与问答检索的技术基线，使站点内容能够：

- 更稳定地被搜索引擎与 AI 搜索系统发现；
- 更完整地被渲染、解析和抽取；
- 更容易被模型识别为可引用、可验证、可归因的内容块；
- 更容易在答案中以链接、来源、摘要、引用片段等形式出现；
- 在技术上具备后续扩展到 ChatGPT Search、Google AI 搜索体验、Bing/Copilot、Agent 浏览等场景的能力。

### 1.2 适用范围

本文档适用于本项目当前这一类内容站：

- 以文章详情页为主内容单元；
- 具备首页、分类页、搜索页、详情页；
- 有后台审核和发布流程；
- 以 Next.js SSR/服务端渲染为主；
- 数据来自抓取导入和人工审核。

### 1.3 说明边界

需要明确：

- GEO 目前不是一个像 `robots.txt` 或 `sitemap.xml` 那样有统一官方标准的单一协议。
- 当前行业更接近“搜索引擎官方规范 + 结构化数据 + 可抽取页面设计 + AI crawler 可访问策略 + 引用友好内容结构”的组合工程。
- 因此，本文中的很多建议是基于官方文档做出的工程归纳，而不是某一家平台明文规定的“唯一正确答案”。

下文中凡是“官方要求/官方支持”，均尽量基于公开官方文档；凡是“工程推断/推荐策略”，均按通用最佳实践给出。

## 2. GEO 的技术定义

### 2.1 什么是 GEO

GEO 可以理解为：让网站内容更适合被“生成式搜索系统”发现、理解、抽取、引用和链接的一组技术优化方法。

与传统 SEO 相比，GEO 关注的不只是“网页能否排名”，还关注以下问题：

- 模型是否能快速定位某个页面是关于什么的；
- 页面中是否存在可以被稳定提取的事实块、定义块、摘要块；
- 页面是否具备清晰的来源、时间、组织、作者、分类、面包屑、实体边界；
- 页面中的哪些部分适合被引用，哪些部分应该避免进入摘要；
- AI crawler、Agent 浏览器、搜索合作方是否被允许访问页面；
- 页面是否便于被引用并返回给用户一个清晰可点击的来源链接。

### 2.2 GEO 与 SEO 的关系

从技术上看，GEO 不是替代 SEO，而是在 SEO 之上增加两层要求：

1. 让页面更容易被机器抽取和结构化理解。
2. 让页面更容易成为“答案来源”而不仅仅是“排名结果”。

可以把两者关系理解为：

- SEO 解决“被收录、被排序、被点击”；
- GEO 解决“被理解、被摘要、被引用、被归因”。

### 2.3 生成式搜索的技术链路

结合公开搜索文档和当前 AI 搜索产品特征，可以把链路抽象为：

1. 发现 URL
2. 抓取页面
3. 渲染 HTML/JS
4. 解析正文、链接、元数据、结构化数据
5. 建立索引、实体和语义特征
6. 在用户查询时做检索、重排、聚合
7. 将选中的页面内容作为生成答案的来源
8. 在答案中返回来源引用、摘要片段或链接

工程结论：

- GEO 的底层仍然建立在“可抓、可渲、可索引”之上；
- 但最终能否被 AI 引用，还高度依赖“内容是否结构清晰、事实可抽取、归因信息完整、页面边界明确”。

## 3. 本站当前 GEO 现状评估

以下评估基于当前仓库源码。

### 3.1 已具备的基础条件

当前站点已经具备若干有利于 GEO 的技术基础：

- 首页与文章详情页为服务端输出，不是纯前端 SPA。
- 文章详情页有明确 `h1` 主标题。
- 文章正文为 HTML，可被直接渲染，不依赖前端异步再拼接正文。
- 文章页已展示日期、来源、分类标签、封面图。
- 页面内部使用标准 `<a href>` 链接跳转，基础可爬性较好。
- 内容库有 `category`、`source`、`created_at`、`updated_at`、`view_count` 等字段，可支持后续结构化输出。

### 3.2 当前主要缺口

从 GEO 角度看，当前站点存在以下关键缺口：

| 维度 | 当前状态 | 问题 |
| --- | --- | --- |
| 站点级 metadata | 仅根 layout 有静态 title/description | 缺少按页面动态生成 metadata |
| 文章页 metadata | 无 `generateMetadata` | 无唯一 title/description/canonical/og/twitter |
| 结构化数据 | 未发现 JSON-LD | 缺少 `Article`、`BreadcrumbList`、`Organization`、`WebSite` |
| sitemap | 未实现 | 不利于稳定发现内容 |
| robots | 未实现 | 无法明确管理抓取策略与 AI crawler 策略 |
| canonical | 未实现 | 参数页、分页页、分类页未来容易出现重复 URL 信号 |
| 面包屑 | 仅“Back to Home” | 无语义化层级导航，不利于结构理解 |
| 页面实体信息 | 缺作者、发布者、原文链接、更新时间 | 不利于来源可信度与引用归因 |
| URL 设计 | 文章为 `/articles/[id]` | 仅 ID，语义弱，不利于链接可读性与分享 |
| 搜索结果页策略 | `/?q=...` 与首页共用 | 内部搜索页可能产生低质量索引噪音 |
| 图片语义 | 有 `alt`，但无统一 og:image 策略 | 预览一致性不足 |
| AI crawler 策略 | 未配置 | 无法分别控制 OAI-SearchBot、GPTBot 等 |
| 观测与归因 | 未见针对 LLM 来源的埋点 | 无法评估 GEO 成效 |

### 3.3 本站对 GEO 最关键的三个短板

如果只看优先级，当前最重要的问题是：

1. 没有页面级 metadata 与 canonical。
2. 没有结构化数据与 sitemap/robots。
3. 文章页面虽可读，但“来源、组织、面包屑、发布日期、更新时间、原始链接、摘要块”仍不够完整。

这三个问题会直接影响：

- 发现与索引效率；
- 标题和摘要生成质量；
- AI 摘要中的引用稳定性；
- 页面作为来源时的可信度和可解释性。

## 4. GEO 的通用技术原则

### 4.1 原则一：页面必须可抓取、可渲染、可索引

这是 GEO 的底层前提。

如果页面不能被稳定抓取和解析，那么后续任何“AI 搜索优化”都没有意义。

技术要求：

- 使用可爬取的 `<a href>` 内链；
- SSR/静态输出优先，避免正文只存在于浏览器二次请求中；
- 关键内容不依赖登录态；
- 不要用 fragment `#` 承载主内容切换；
- 保持 URL 稳定、规范、可 canonical 化；
- 提供 sitemap 和 robots；
- 对不希望索引的页面显式 `noindex`。

### 4.2 原则二：页面必须有清晰的单页主题边界

生成式系统更偏好“一个 URL 对应一个清晰主题单元”。

文章页理想状态是：

- 一个明确主题；
- 一个唯一主标题；
- 一个清晰正文；
- 若干结构化子主题；
- 完整来源和上下文。

不推荐：

- 同一 URL 混合多个不相关主题；
- 标题、主视觉标题、OG 标题、正文第一段彼此冲突；
- 页面装饰元素过多，正文语义密度过低。

### 4.3 原则三：页面必须可被“片段化引用”

GEO 不是只为整页点击服务，还要为“片段引用”服务。

因此页面需要具备：

- 开头摘要段；
- 明确的 `h2/h3` 层级；
- 可被独立引用的短段落；
- 尽量减少模糊指代；
- 事实、定义、结论、时间、组织、来源尽量与段落靠近。

### 4.4 原则四：页面必须有归因与可信度信号

对 AI 搜索而言，一个页面不只是“文本块”，还是“谁说的、什么时候说的、属于哪个站点、来自哪里”的组合。

因此建议页面显式提供：

- 站点名称；
- 发布组织；
- 作者或编辑角色；
- 发布时间；
- 更新时间；
- 分类；
- 原始来源链接；
- 版权与联系信息；
- 编辑原则或关于页入口。

### 4.5 原则五：页面必须控制“允许引用什么”

不是页面上的所有内容都适合进入 AI 摘要。

因此要区分：

- 应该被引用的核心正文；
- 不应该被引用的导航、按钮、广告、相关推荐、后台说明；
- 不应该被索引的后台和搜索变体页；
- 不应该被训练但可以被搜索发现的页面。

技术上可以通过：

- `robots.txt`
- `<meta name="robots">`
- `max-snippet`
- `data-nosnippet`
- 针对特定 crawler 的策略

进行精细控制。

## 5. GEO 技术方案

### 5.1 站点可发现性与索引控制

#### 5.1.1 必须提供 sitemap

建议新增：

- `src/app/sitemap.ts`

要求：

- 仅输出可公开访问、允许索引的页面；
- 文章页只输出 `approved` 状态内容；
- `lastModified` 使用文章 `updated_at`；
- 首页、分类页、文章页分别列出；
- 若后续内容规模扩大，再拆分 sitemap index。

本站建议：

- 首页：`/`
- 分类页：后续建议改造成独立路径，如 `/category/[slug]`
- 文章页：`/articles/[id]-[slug]` 或保留 ID + slug

#### 5.1.2 必须提供 robots

建议新增：

- `src/app/robots.ts`

目标：

- 允许公开页面被抓取；
- 禁止后台、登录、审核运营页被索引；
- 针对 AI crawler 单独声明策略；
- 显式声明 sitemap 地址。

推荐策略示意：

```ts
import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/'],
        disallow: ['/login', '/audit', '/admin', '/api/'],
      },
      {
        userAgent: 'OAI-SearchBot',
        allow: ['/'],
        disallow: ['/login', '/audit', '/admin', '/api/'],
      },
      {
        userAgent: 'GPTBot',
        allow: ['/'],
        disallow: ['/login', '/audit', '/admin', '/api/'],
      },
    ],
    sitemap: 'https://example.com/sitemap.xml',
  };
}
```

说明：

- 如果业务目标是“允许 ChatGPT Search 引用，但不允许训练”，应允许 `OAI-SearchBot`，同时禁止 `GPTBot`。
- 如果业务希望完全不进入 OpenAI 搜索和训练，再同时禁止两者。
- 若使用 `noindex`，必须确保页面没有先被 `robots.txt` 阻止抓取，否则 crawler 无法读到 `noindex`。

#### 5.1.3 对内部搜索结果页使用 noindex

当前首页使用 `?q=` 承载站内搜索结果。

从 GEO 和 crawl budget 角度，内部搜索结果页通常不是优质落地页，建议：

- 对 `?q=` 页面使用 `noindex, follow`；
- 对有实际编辑语义的分类页保留可索引；
- 避免大量参数 URL 被索引。

实现方式：

- 在首页 `generateMetadata` 中判断存在 `q` 时输出 `robots: { index: false, follow: true }`。

### 5.2 页面级 metadata

#### 5.2.1 根布局 metadata 不足

当前仅有站点级静态 title 和 description，这远远不够。

建议在根布局中补充：

- `metadataBase`
- 默认 `openGraph`
- 默认 `twitter`
- `alternates.canonical`
- 站点名、组织名、图标、默认分享图

示意：

```ts
export const metadata: Metadata = {
  metadataBase: new URL('https://example.com'),
  title: {
    default: 'AI Blog | Intelligent Insights',
    template: '%s | AI Blog',
  },
  description: 'AI, business and technology insights curated for publishing.',
  alternates: {
    canonical: '/',
  },
  openGraph: {
    type: 'website',
    siteName: 'AI Blog',
    title: 'AI Blog',
    description: 'AI, business and technology insights curated for publishing.',
    url: 'https://example.com',
  },
  twitter: {
    card: 'summary_large_image',
  },
};
```

#### 5.2.2 文章详情页必须动态生成 metadata

建议在：

- `src/app/(main)/articles/[id]/page.tsx`

中增加 `generateMetadata`。

至少输出：

- 唯一 title
- 唯一 description
- canonical
- `og:title`
- `og:description`
- `og:image`
- `article:published_time`
- `article:modified_time`

技术要点：

- description 优先使用正文前 120-160 字的纯文本摘要；
- 若没有摘要字段，则从 HTML 正文中抽取前若干段文本；
- canonical 应使用唯一稳定 URL；
- 若后续改造 slug URL，要统一 canonical 到 slug 版本。

示意：

```ts
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const article = await fetchArticle(id);

  if (!article) {
    return {
      title: 'Article not found',
      robots: { index: false, follow: false },
    };
  }

  const title = article.title || article.source || 'Untitled';
  const description = extractDescription(article.content);
  const canonical = `/articles/${article.id}`;

  return {
    title,
    description,
    alternates: { canonical },
    openGraph: {
      type: 'article',
      title,
      description,
      url: canonical,
      images: article.cover_image ? [{ url: article.cover_image }] : undefined,
      publishedTime: article.created_at,
      modifiedTime: article.updated_at,
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: article.cover_image ? [article.cover_image] : undefined,
    },
  };
}
```

### 5.3 结构化数据（JSON-LD）

#### 5.3.1 必须补齐的结构化数据类型

对于本站，建议最低实现以下几类：

- 首页：`WebSite`
- 首页或关于页：`Organization`
- 文章页：`Article` 或 `NewsArticle`
- 文章页：`BreadcrumbList`

#### 5.3.2 首页输出 WebSite + Organization

首页建议输出：

- 站点名；
- 站点 URL；
- 所属组织；
- Logo；
- sameAs；
- 联系方式或品牌信息；
- 站点描述。

示意：

```tsx
<script
  type="application/ld+json"
  dangerouslySetInnerHTML={{
    __html: JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: 'AI Blog',
      url: 'https://example.com',
      publisher: {
        '@type': 'Organization',
        name: '星尚传媒集团',
        url: 'https://example.com',
        logo: {
          '@type': 'ImageObject',
          url: 'https://example.com/logo/xingshang-logo.png',
        },
      },
    }),
  }}
/>
```

#### 5.3.3 文章页输出 Article / NewsArticle

建议字段：

- `headline`
- `description`
- `image`
- `datePublished`
- `dateModified`
- `articleSection`
- `articleBody`
- `author`
- `publisher`
- `mainEntityOfPage`
- `isPartOf`
- `about`
- `sameAs`（如果有来源原始链接）

如果本站内容主要是资讯和媒体转载，优先考虑 `NewsArticle`。

实现时注意：

- 结构化数据必须和页面可见内容一致；
- 不要在 JSON-LD 中写页面上不存在的作者、评分、评论、组织信息；
- `articleBody` 不必塞入全部 HTML，可放摘要或正文文本；
- 转载内容建议显式带上 `source_url` 作为原始来源。

示意：

```tsx
const articleJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'NewsArticle',
  headline: title,
  description,
  image: article.cover_image ? [article.cover_image] : undefined,
  datePublished: article.created_at,
  dateModified: article.updated_at,
  articleSection: article.category_name || undefined,
  mainEntityOfPage: {
    '@type': 'WebPage',
    '@id': `https://example.com/articles/${article.id}`,
  },
  publisher: {
    '@type': 'Organization',
    name: '星尚传媒集团',
    logo: {
      '@type': 'ImageObject',
      url: 'https://example.com/logo/xingshang-logo.png',
    },
  },
  isPartOf: {
    '@type': 'WebSite',
    name: 'AI Blog',
    url: 'https://example.com',
  },
  sameAs: article.source_url || undefined,
};
```

#### 5.3.4 文章页输出 BreadcrumbList

当前页面只有 “Back to Home”，没有结构化层级。

建议同时做两件事：

1. 页面上展示真实面包屑；
2. 输出 `BreadcrumbList` JSON-LD。

例如：

- Home
- Category
- Article

### 5.4 内容抽取友好性

#### 5.4.1 文章页必须有“答案前置摘要”

对 GEO 来说，正文第一屏非常重要。

建议每篇文章在正文前增加：

- 1 段 60-120 字的导语摘要；
- 如有条件，再增加 3-5 条 key takeaways。

作用：

- 提高摘要生成质量；
- 提高 snippet 质量；
- 提高 AI 搜索对页面主题的首屏识别能力。

#### 5.4.2 正文必须具备稳定层级

建议：

- 一页仅一个 `h1`
- 一级主题用 `h2`
- 二级主题用 `h3`
- 尽量避免只靠视觉样式伪装标题

本站当前正文是 HTML 片段替换样式，若原始导入内容里 `h2` 很弱或混乱，后续可以考虑在审核环节加入结构检查。

#### 5.4.3 事实块、定义块、列表块要显式化

AI 搜索更容易引用以下结构：

- 定义段
- 时间线
- 对比表
- FAQ
- 编号步骤
- TL;DR
- “是什么 / 为什么 / 怎么做”分节

对于资讯型页面，建议增加以下标准块：

- 摘要
- 关键信息
- 正文
- 原始来源
- 相关主题

#### 5.4.4 尽量减少代词悬空

不要让段落高度依赖“它、这个、该公司、上述内容”等前文指代才能成立。

更适合 AI 引用的写法是：

- 段落开头直接写实体名；
- 时间、组织、人物、产品名尽量就近出现；
- 不要把关键事实只放在图片里。

### 5.5 图片与多模态信号

#### 5.5.1 图片必须具备描述性 alt

本站已有 `alt`，但目前多为标题或默认文案。

建议：

- 标题图 `alt` 尽量体现主题，而不是单纯 “Article cover”；
- 如果图片包含信息密度较高内容，增加图注；
- 图片链接若作为锚文本，应确保 `alt` 可独立说明跳转内容。

#### 5.5.2 统一分享图策略

对每篇文章建议保证：

- 存在稳定的 `og:image`
- 图像尺寸满足分享预览要求
- 默认图和文章图分开管理

#### 5.5.3 正文图片信息不要只存在于视觉层

如果关键信息只存在图片像素里而没有文字说明，AI 搜索引用时会损失大量语义。

因此：

- 图表要配标题；
- 关键结论要在正文重述；
- 重要图片要有简洁说明文本。

### 5.6 链接、站内图谱与主题聚合

#### 5.6.1 内链必须是 crawlable `<a href>`

本站当前基础上是合格的。

后续优化重点在于“链接语义”，而不是“是否能跳转”。

#### 5.6.2 内链锚文本要语义化

避免：

- “点击这里”
- “阅读全文”
- “更多”

更好的做法：

- 使用文章标题或明确主题词；
- 在相关推荐中展示具体主题；
- 在分类页与详情页之间形成主题聚类。

#### 5.6.3 构造主题 hub

从 GEO 角度，单篇文章很重要，但“主题聚合页”同样重要。

建议后续新增：

- 分类独立页；
- 专题页；
- 来源页；
- 热门主题页。

这样可以形成：

- 主题页作为“实体中心”
- 文章页作为“事实与案例页”

更利于模型理解站点知识结构。

### 5.7 URL、canonical 与页面类型治理

#### 5.7.1 URL 应具备可读性

当前文章 URL 为：

- `/articles/[id]`

这能工作，但语义不足。

建议改造方向：

- `/articles/[id]-[slug]`
- 或 `/category/[slug]/[id]-[slug]`

这样做的价值：

- 更利于分享和人工识别；
- 有利于外部链接锚文本自然形成；
- 有利于 AI 从 URL 获得弱语义信号。

#### 5.7.2 canonical 必须统一

若将来同时存在：

- ID URL
- slug URL
- 分类参数 URL
- 搜索参数 URL

则必须统一 canonical，避免重复内容信号分散。

#### 5.7.3 参数页治理

建议：

- 搜索结果页：`noindex, follow`
- 无实际独立价值的参数组合页：不纳入 sitemap
- 真正有编辑意义的分页或分类页：可保留索引

### 5.8 发布时效性与主动通知

#### 5.8.1 sitemap lastmod

文章发布、更新、审核通过时，`lastmod` 必须随之变化。

#### 5.8.2 引入 IndexNow

虽然不是 Google 标准，但对采用该协议的搜索引擎与合作方有帮助，属于低成本增益项。

建议：

- 在文章审核通过、更新、删除时主动提交 URL；
- 批量更新时按 URL 列表推送；
- 在站点根目录放置 key 文件。

可新增：

- `src/lib/indexnow.ts`
- `src/app/api/internal/indexnow/route.ts` 或直接在服务端操作中调用

示意：

```ts
async function submitIndexNow(urlList: string[]) {
  await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
    },
    body: JSON.stringify({
      host: 'example.com',
      key: process.env.INDEXNOW_KEY,
      keyLocation: 'https://example.com/your-indexnow-key.txt',
      urlList,
    }),
  });
}
```

#### 5.8.3 可选增加 RSS / Atom

这不是 GEO 的核心要求，但对内容分发、订阅器、第三方聚合系统和 Agent 工具是增益项。

### 5.9 站点与 AI crawler 的访问策略

#### 5.9.1 OpenAI crawler 策略

当前最有实际价值的用户代理区分是：

- `OAI-SearchBot`：影响 ChatGPT Search 的公开内容发现
- `GPTBot`：影响训练用途
- `ChatGPT-User`：更多用于用户触发动作，不属于传统自动抓取策略

推荐思路：

- 希望出现在 ChatGPT Search：允许 `OAI-SearchBot`
- 不希望用于训练：禁止 `GPTBot`

#### 5.9.2 Google 摘要与 AI features 的片段控制

Google 已明确：

- `nosnippet` 会阻止内容作为 AI Overviews / AI Mode 的直接输入；
- `max-snippet` 会限制可用于摘要的文本长度；
- `data-nosnippet` 可细粒度控制局部内容不被摘要引用。

因此本站建议：

- 正文内容允许摘要；
- 导航、页脚、相关推荐、登录操作等 UI 区域可使用 `data-nosnippet`；
- 后台页、登录页直接 `noindex`；
- 如后续出现不希望进入 AI 摘要的敏感模块，再按块控制。

### 5.10 可访问性与 Agent 兼容

#### 5.10.1 WAI-ARIA 不是只为无障碍，也利于 Agent 理解

OpenAI 已公开建议：更好的可访问性有助于 ChatGPT Agent 理解页面。

这对本站意味着：

- 表单、按钮、菜单、分页组件应有清晰语义；
- 搜索框、关闭按钮、展开操作应有准确 `aria-label`；
- 面包屑、导航、主内容、页脚可使用 landmark 语义；
- 键盘可达性更好，也通常意味着 agent 可操作性更高。

#### 5.10.2 本站优先修复项

建议优先检查：

- 搜索打开/关闭按钮的 accessible name
- 分页导航语义
- 文章页的 `main` / `article` / `nav` 结构
- 图片 `alt`
- 未来若增加弹窗、下拉菜单、富交互组件，按 APG 模式实现

### 5.11 观测、分析与归因

#### 5.11.1 GEO 不能只做不测

建议建立最少一套指标：

- Google Search Console：收录、展示、点击
- Bing Webmaster / IndexNow：提交与发现情况
- 站点日志：AI crawler 命中情况
- 分析平台：来自 `chatgpt.com` 的流量与行为

#### 5.11.2 识别 ChatGPT 来源流量

OpenAI 已说明：

- ChatGPT 搜索来源链接会携带 `utm_source=chatgpt.com`

因此建议：

- 在分析系统中建立 `utm_source=chatgpt.com` 专项看板；
- 统计 landing page、跳出率、阅读深度、转化行为；
- 将 LLM 来源与传统 organic 分开分析。

#### 5.11.3 站点日志建议

建议记录：

- User-Agent
- Referer
- UTM 参数
- 命中文章 ID
- 状态码
- 首字节时间

后续可建立：

- `geo_referral_source`
- `llm_bot_access`
- `llm_referred_page`

等观测维度。

## 6. 本站技术改造建议

### 6.1 P0：必须做

### 6.1.1 新增 `robots.ts`

目标：

- 站点对搜索引擎与 AI crawler 的策略可控；
- 禁止后台与登录页进入索引；
- 显式输出 sitemap 地址。

### 6.1.2 新增 `sitemap.ts`

目标：

- 提升文章页被发现与更新感知效率；
- 只提交 `approved` 内容。

### 6.1.3 为文章页新增 `generateMetadata`

目标：

- 每篇文章有独立 title/description/canonical/og/twitter；
- 解决当前所有文章共用站点级 metadata 的问题。

### 6.1.4 为文章页新增 `Article` + `BreadcrumbList` JSON-LD

目标：

- 让页面具备可机器理解的结构化语义；
- 增强作为来源页的可解释性。

### 6.1.5 页面上补充来源与更新时间

建议在文章页显式展示：

- 发布时间；
- 更新时间；
- 原始来源链接；
- 来源站点名称。

### 6.1.6 对搜索结果页加 `noindex`

目标：

- 降低内部搜索参数页的索引噪音；
- 集中抓取预算到文章与分类页。

### 6.2 P1：应该做

### 6.2.1 首页增加 `WebSite` + `Organization`

### 6.2.2 文章 URL 从纯 ID 改为 `id + slug`

### 6.2.3 新增真实分类页路由

建议未来从：

- `/?category_id=1`

改为：

- `/category/ai`

这样有利于：

- canonical 管理；
- sitemap 输出；
- 主题页沉淀；
- 外部链接与内部链接语义化。

### 6.2.4 引入 IndexNow

### 6.2.5 把非正文区块加上 `data-nosnippet`

例如：

- Header
- Footer
- 相关推荐
- “Read next” 按钮区

### 6.3 P2：增强项

### 6.3.1 增加 `llms.txt`

`llms.txt` 目前不是官方统一标准，但已成为一个值得试验的 LLM 友好入口。

对本站建议：

- 在站点根目录增加 `/llms.txt`
- 站点简介
- 说明内容范围
- 列出首页、分类页、文章入口、关于页、联系页、编辑政策页
- 可选提供 Markdown 版正文 URL

建议将其视为：

- 辅助入口
- 可选增强
- 不是 ranking signal，也不是替代 sitemap 的基础设施

### 6.3.2 增加编辑政策与关于页

对 AI 引用质量非常有帮助的页面：

- About
- Editorial policy
- Contact
- Copyright / source policy

它们本身未必高流量，但会提升站点级可信度。

### 6.3.3 增加专题页与 FAQ 页

这些页面更适合被回答式搜索直接引用。

## 7. 建议的文件级实施映射

| 文件 | 建议改造 |
| --- | --- |
| `src/app/layout.tsx` | 增加 `metadataBase`、默认 OG/Twitter、站点级 metadata |
| `src/app/sitemap.ts` | 新增 sitemap 输出 |
| `src/app/robots.ts` | 新增 robots 输出 |
| `src/app/(main)/page.tsx` | 增加首页/搜索页 metadata 策略，搜索结果页 `noindex` |
| `src/app/(main)/articles/[id]/page.tsx` | `generateMetadata`、JSON-LD、摘要、来源、更新时间、面包屑 |
| `src/components/Header.tsx` | 搜索语义、可访问性、可选 `data-nosnippet` |
| `src/components/Footer.tsx` | 可选 `data-nosnippet` |
| `src/lib/geo.ts` | 抽取 description、slug、JSON-LD 工具函数 |
| `src/lib/indexnow.ts` | IndexNow 提交封装 |
| `public/llms.txt` 或路由输出 | 可选新增 llms.txt |

## 8. 验证与验收清单

### 8.1 搜索与索引层

- `robots.txt` 可访问
- `sitemap.xml` 可访问
- sitemap 中只包含允许公开索引页面
- 文章 canonical 正确
- 搜索页输出 `noindex`
- 后台页不被索引

### 8.2 metadata 层

- 每篇文章 title 唯一
- 每篇文章 description 唯一
- OG/Twitter 可预览
- 分享图有效且可抓取

### 8.3 结构化数据层

- 首页 `WebSite`
- 首页 `Organization`
- 文章页 `Article/NewsArticle`
- 文章页 `BreadcrumbList`
- 结构化数据与页面可见信息一致

### 8.4 内容抽取层

- 一页仅一个主标题
- 正文有稳定 h2/h3
- 首屏有摘要段
- 原始来源可见
- 更新时间可见
- 关键图片有 alt

### 8.5 GEO 观测层

- 可统计 `utm_source=chatgpt.com`
- 可识别 OAI-SearchBot/GPTBot 访问
- 可识别文章级 landing page

## 9. 成效指标建议

建议将 GEO 评估拆为四类指标：

### 9.1 可发现性指标

- 被索引文章数
- sitemap 中 URL 被抓取比例
- 新发布文章进入索引的平均时延

### 9.2 搜索呈现指标

- 标题改写率
- snippet 命中质量
- 富结果覆盖率

### 9.3 AI 来源指标

- `utm_source=chatgpt.com` 会话数
- LLM 来源 landing page 数量
- LLM 来源文章平均停留时长

### 9.4 内容引用质量指标

- 被引用页面是否集中在高质量文章页
- 被引用页面是否拥有完整来源信息
- 被引用页面的跳出率是否异常

## 10. 反模式与风险

以下做法对 GEO 不利：

- 所有页面共用同一套 metadata
- 页面只有视觉结构，没有语义结构
- 文章页缺来源、缺时间、缺组织信息
- 站内搜索结果页大量可索引
- 只靠 JavaScript 拼正文
- 同一内容有多套 URL 而无 canonical
- JSON-LD 与页面内容不一致
- 导航、页脚、相关推荐成为主要可摘要内容
- 允许训练/搜索策略混在一起，未按 crawler 分开控制

## 11. 结论

对本项目而言，GEO 的核心不是“给页面增加几句 AI 关键词”，而是建立一套面向机器理解与引用的技术基础设施。

如果只抓重点，本站应优先完成：

1. 页面级 metadata
2. sitemap + robots
3. Article / Breadcrumb / Organization / WebSite 结构化数据
4. 搜索页 noindex、后台页禁索引
5. 文章页补齐来源、摘要、更新时间、原始链接
6. LLM 来源流量观测

在这些基础上，再逐步推进：

- slug URL
- 分类独立页
- IndexNow
- llms.txt
- 编辑政策页

这样得到的结果不是“某个平台保证给你流量”，而是让这个站点在生成式搜索生态中具备更好的可见性、可引用性、可归因性和可持续迭代能力。

## 12. 参考资料

以下资料作为本文档的技术依据与背景来源，访问时间基于 2026-04-23：

- Google Search Central: Robots Meta Tag, `data-nosnippet`, `max-snippet`
  - https://developers.google.com/search/docs/crawling-indexing/robots-meta-tag
- Google Search Central: JavaScript SEO Basics
  - https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics
- Google Search Central: Canonical URL
  - https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls
- Google Search Central: Build and Submit a Sitemap
  - https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap
- Google Search Central: Breadcrumb structured data
  - https://developers.google.com/search/docs/appearance/structured-data/breadcrumb
- Google Search Central: Article structured data
  - https://developers.google.com/search/docs/appearance/structured-data/article
- Google Search Central: Organization structured data
  - https://developers.google.com/search/docs/appearance/structured-data/logo
- Google Search Central: Site Names
  - https://developers.google.com/search/docs/appearance/site-names
- Google Search Central: Snippets / Meta Description
  - https://developers.google.com/search/docs/appearance/snippet
- Google Search Central: Link Best Practices
  - https://developers.google.com/search/docs/crawling-indexing/links-crawlable
- Google Search Central: URL Structure Best Practices
  - https://developers.google.com/search/docs/crawling-indexing/url-structure
- Google Search Central: Structured Data Policies
  - https://developers.google.com/search/docs/appearance/structured-data/sd-policies
- OpenAI: Overview of OpenAI Crawlers
  - https://platform.openai.com/docs/bots/overview-of-
- OpenAI Help Center: Publishers and Developers FAQ
  - https://help.openai.com/en/articles/12627856-publishers-and-developers-faq
- OpenAI Help Center: ChatGPT Search
  - https://help.openai.com/en/articles/9237897-chatgpt-search
- W3C WAI-ARIA Overview
  - https://www.w3.org/WAI/standards-guidelines/aria/
- W3C ARIA Authoring Practices Guide
  - https://www.w3.org/WAI/ARIA/apg/
- IndexNow Documentation
  - https://www.indexnow.org/documentation
- Schema.org `Article`
  - https://schema.org/Article
- Schema.org `BreadcrumbList`
  - https://schema.org/BreadcrumbList
- Schema.org `WebSite`
  - https://schema.org/WebSite
- llms.txt Proposal
  - https://llmstxt.org/index.html
