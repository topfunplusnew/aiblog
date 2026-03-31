# AI博客系统 API接口文档

## 基础信息

- **Base URL**: `http://localhost:3000/api`
- **数据格式**: JSON
- **字符编码**: UTF-8
- **认证方式**: Bearer Token (JWT)

## 系统架构说明

本系统采用自动化脚本+人工审核的模式：

1. **自动化脚本**: 负责抓取数据并通过API发布文章，使用永久Token认证
2. **普通用户**: 只能查看已发布的文章，无创建权限
3. **管理员**: 负责审核文章、管理分类等

## 通用响应格式

### 成功响应
```json
{
  "success": true,
  "data": {},
  "message": "操作成功"
}
```

### 错误响应
```json
{
  "success": false,
  "error": "错误信息",
  "code": "ERROR_CODE"
}
```

## 1. 用户认证模块

### 1.1 用户注册
- **接口**: `POST /auth/register`
- **描述**: 注册新用户（仅用于管理员创建普通用户）

**请求参数**:
```json
{
  "username": "string",
  "email": "string",
  "password": "string"
}
```

**响应示例**:
```json
{
  "success": true,
  "data": {
    "id": 1,
    "username": "testuser",
    "email": "test@example.com",
    "role": "user",
    "created_at": "2024-01-01T00:00:00.000Z"
  }
}
```

### 1.2 用户登录
- **接口**: `POST /auth/login`
- **描述**: 用户登录获取Token

**请求参数**:
```json
{
  "username": "string",
  "password": "string"
}
```

**响应示例**:
```json
{
  "success": true,
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "user": {
      "id": 1,
      "username": "admin",
      "email": "admin@example.com",
      "role": "admin"
    }
  }
}
```

### 1.3 获取当前用户信息
- **接口**: `GET /auth/me`
- **描述**: 获取当前登录用户信息
- **认证**: 需要Token

**响应示例**:
```json
{
  "success": true,
  "data": {
    "id": 1,
    "username": "admin",
    "email": "admin@example.com",
    "role": "admin",
    "created_at": "2024-01-01T00:00:00.000Z"
  }
}
```

### 1.4 获取自动化脚本Token
- **接口**: `POST /auth/bot-token`
- **描述**: 获取或更新自动化脚本的永久Token（仅管理员）
- **认证**: 需要管理员Token

**请求参数**:
```json
{
  "bot_name": "string"
}
```

**响应示例**:
```json
{
  "success": true,
  "data": {
    "bot_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "bot_name": "article_bot",
    "expires": "never"
  }
}
```

## 2. 分类管理模块

### 2.1 获取所有分类
- **接口**: `GET /categories`
- **描述**: 获取所有分类列表（公开接口）

**响应示例**:
```json
{
  "success": true,
  "data": [
    {
      "id": 1,
      "name": "人工智能",
      "description": "AI相关技术文章",
      "sort_order": 1
    }
  ]
}
```

### 2.2 获取单个分类
- **接口**: `GET /categories/:id`
- **描述**: 根据ID获取分类详情（公开接口）

**响应示例**:
```json
{
  "success": true,
  "data": {
    "id": 1,
    "name": "人工智能",
    "description": "AI相关技术文章",
    "sort_order": 1
  }
}
```

### 2.3 创建分类
- **接口**: `POST /categories`
- **描述**: 创建新分类
- **认证**: 需要管理员权限

**请求参数**:
```json
{
  "name": "string",
  "description": "string",
  "sort_order": 1
}
```

**响应示例**:
```json
{
  "success": true,
  "data": {
    "id": 5,
    "name": "新技术",
    "description": "新技术相关文章",
    "sort_order": 5
  }
}
```

### 2.4 更新分类
- **接口**: `PUT /categories/:id`
- **描述**: 更新分类信息
- **认证**: 需要管理员权限

**请求参数**:
```json
{
  "name": "string",
  "description": "string",
  "sort_order": 1
}
```

**响应示例**:
```json
{
  "success": true,
  "data": {
    "id": 1,
    "name": "更新后的分类名",
    "description": "更新后的描述",
    "sort_order": 1
  }
}
```

### 2.5 删除分类
- **接口**: `DELETE /categories/:id`
- **描述**: 删除分类
- **认证**: 需要管理员权限

**响应示例**:
```json
{
  "success": true,
  "message": "分类删除成功"
}
```

## 3. 文章管理模块

### 3.1 获取文章列表
- **接口**: `GET /articles`
- **描述**: 获取文章列表，支持状态筛选（公开接口，但只能查看已发布的文章）

**查询参数**:
- `status` (可选): `pending` | `approved` | `rejected`
- `category_id` (可选): 分类ID
- `page` (可选): 页码，默认1
- `limit` (可选): 每页数量，默认20

**响应示例**:
```json
{
  "success": true,
  "data": [
    {
      "id": 1,
      "title": "AI技术发展趋势",
      "subtitle": "2024年AI技术展望",
      "content": "文章内容...",
      "category_id": 1,
      "category_name": "人工智能",
      "author_id": 1,
      "cover_image": "/images/cover.jpg",
      "status": "approved",
      "submit_time": "2024-01-01T00:00:00.000Z",
      "publish_time": "2024-01-02T00:00:00.000Z",
      "reading_time": 5,
      "created_at": "2024-01-01T00:00:00.000Z",
      "updated_at": "2024-01-01T00:00:00.000Z"
    }
  ],
  "pagination": {
    "total": 100,
    "page": 1,
    "limit": 20,
    "total_pages": 5
  }
}
```

### 3.2 获取文章详情
- **接口**: `GET /articles/:id`
- **描述**: 根据ID获取文章详情（公开接口，但只能查看已发布的文章）

**响应示例**:
```json
{
  "success": true,
  "data": {
    "id": 1,
    "title": "AI技术发展趋势",
    "subtitle": "2024年AI技术展望",
    "content": "文章内容...",
    "category_id": 1,
    "category_name": "人工智能",
    "author_id": 1,
    "cover_image": "/images/cover.jpg",
    "status": "approved",
    "submit_time": "2024-01-01T00:00:00.000Z",
    "publish_time": "2024-01-02T00:00:00.000Z",
    "reading_time": 5,
    "created_at": "2024-01-01T00:00:00.000Z",
    "updated_at": "2024-01-01T00:00:00.000Z"
  }
}
```

### 3.3 创建文章
- **接口**: `POST /articles`
- **描述**: 创建新文章（仅自动化脚本可调用）
- **认证**: 需要自动化脚本Token

**请求参数**:
```json
{
  "title": "string",
  "subtitle": "string",
  "content": "string",
  "category_id": 1,
  "cover_image": "string",
  "reading_time": 5
}
```

**响应示例**:
```json
{
  "success": true,
  "data": {
    "id": 10,
    "title": "新文章标题",
    "subtitle": "副标题",
    "content": "文章内容...",
    "category_id": 1,
    "author_id": 0,
    "cover_image": "/images/cover.jpg",
    "status": "pending",
    "submit_time": "2024-01-01T00:00:00.000Z",
    "reading_time": 5,
    "created_at": "2024-01-01T00:00:00.000Z"
  }
}
```

### 3.4 批量创建文章
- **接口**: `POST /articles/batch`
- **描述**: 批量创建文章（仅自动化脚本可调用）
- **认证**: 需要自动化脚本Token

**请求参数**:
```json
{
  "articles": [
    {
      "title": "string",
      "subtitle": "string",
      "content": "string",
      "category_id": 1,
      "cover_image": "string",
      "reading_time": 5
    }
  ]
}
```

**响应示例**:
```json
{
  "success": true,
  "data": {
    "total": 10,
    "success": 10,
    "failed": 0,
    "article_ids": [10, 11, 12, 13, 14, 15, 16, 17, 18, 19]
  }
}
```

### 3.5 更新文章
- **接口**: `PUT /articles/:id`
- **描述**: 更新文章信息（仅自动化脚本可调用）
- **认证**: 需要自动化脚本Token

**请求参数**:
```json
{
  "title": "string",
  "subtitle": "string",
  "content": "string",
  "category_id": 1,
  "cover_image": "string",
  "reading_time": 5
}
```

**响应示例**:
```json
{
  "success": true,
  "data": {
    "id": 1,
    "title": "更新后的标题",
    "subtitle": "更新后的副标题",
    "content": "更新后的内容...",
    "category_id": 1,
    "author_id": 0,
    "cover_image": "/images/cover.jpg",
    "status": "pending",
    "submit_time": "2024-01-01T00:00:00.000Z",
    "reading_time": 5,
    "updated_at": "2024-01-01T00:00:00.000Z"
  }
}
```

### 3.6 删除文章
- **接口**: `DELETE /articles/:id`
- **描述**: 删除文章（仅自动化脚本可调用）
- **认证**: 需要自动化脚本Token

**响应示例**:
```json
{
  "success": true,
  "message": "文章删除成功"
}
```

## 4. 审核管理模块

### 4.1 获取待审核文章
- **接口**: `GET /audit/pending`
- **描述**: 获取所有待审核的文章
- **认证**: 需要管理员权限

**查询参数**:
- `page` (可选): 页码，默认1
- `limit` (可选): 每页数量，默认20

**响应示例**:
```json
{
  "success": true,
  "data": [
    {
      "id": 5,
      "title": "待审核文章",
      "content": "文章内容...",
      "author_id": 0,
      "submit_time": "2024-01-01T00:00:00.000Z",
      "status": "pending"
    }
  ],
  "pagination": {
    "total": 50,
    "page": 1,
    "limit": 20,
    "total_pages": 3
  }
}
```

### 4.2 审核文章
- **接口**: `POST /audit/:articleId`
- **描述**: 审核文章（通过或拒绝）
- **认证**: 需要管理员权限

**请求参数**:
```json
{
  "result": "approved",
  "comment": "审核意见"
}
```

**响应示例**:
```json
{
  "success": true,
  "data": {
    "id": 1,
    "article_id": 5,
    "auditor_id": 1,
    "audit_result": "approved",
    "audit_comment": "审核通过",
    "audit_time": "2024-01-01T00:00:00.000Z"
  }
}
```

### 4.3 批量审核文章
- **接口**: `POST /audit/batch`
- **描述**: 批量审核文章
- **认证**: 需要管理员权限

**请求参数**:
```json
{
  "article_ids": [1, 2, 3, 4, 5],
  "result": "approved",
  "comment": "批量审核通过"
}
```

**响应示例**:
```json
{
  "success": true,
  "data": {
    "total": 5,
    "success": 5,
    "failed": 0
  }
}
```

### 4.4 获取文章审核记录
- **接口**: `GET /audit/:articleId/logs`
- **描述**: 获取指定文章的所有审核记录
- **认证**: 需要管理员权限

**响应示例**:
```json
{
  "success": true,
  "data": [
    {
      "id": 1,
      "article_id": 5,
      "auditor_id": 1,
      "audit_result": "approved",
      "audit_comment": "审核通过",
      "audit_time": "2024-01-01T00:00:00.000Z"
    }
  ]
}
```

## 5. 错误码说明

| 错误码 | 说明 |
|--------|------|
| `UNAUTHORIZED` | 未授权，需要登录 |
| `FORBIDDEN` | 权限不足 |
| `NOT_FOUND` | 资源不存在 |
| `INVALID_PARAMS` | 参数错误 |
| `USER_EXISTS` | 用户已存在 |
| `USER_NOT_FOUND` | 用户不存在 |
| `INVALID_CREDENTIALS` | 用户名或密码错误 |
| `CATEGORY_EXISTS` | 分类已存在 |
| `ARTICLE_NOT_FOUND` | 文章不存在 |
| `DATABASE_ERROR` | 数据库错误 |
| `BOT_TOKEN_INVALID` | 自动化脚本Token无效 |
| `BOT_TOKEN_EXPIRED` | 自动化脚本Token已过期 |

## 6. 认证说明

### Token使用方式
在需要认证的接口中，需要在请求头中添加Token：

```
Authorization: Bearer <token>
```

### 权限说明
- **user**: 普通用户，只能查看已发布的文章
- **admin**: 管理员，拥有所有权限，包括审核文章、管理分类等
- **bot**: 自动化脚本，可以创建、更新、删除文章，但不能审核

### 自动化脚本Token
- **获取方式**: 管理员通过 `/auth/bot-token` 接口获取
- **有效期**: 永久有效，除非手动撤销
- **权限**: 仅限文章创建、更新、删除
- **使用场景**: 长期运行的自动化脚本，无需频繁更新Token

### Token类型说明
1. **用户Token**: 有过期时间（默认24小时），用于普通用户和管理员登录
2. **Bot Token**: 永久有效，用于自动化脚本

## 7. 数据模型

### User
```typescript
interface User {
  id: number;
  username: string;
  email: string;
  password: string;  // 加密存储
  role: 'user' | 'admin';
  created_at: string;
}
```

### Category
```typescript
interface Category {
  id: number;
  name: string;
  description: string | null;
  sort_order: number;
}
```

### Article
```typescript
interface Article {
  id: number;
  category_id: number | null;
  title: string;
  subtitle: string | null;
  content: string;
  author_id: number | null;  // 0表示自动化脚本创建
  cover_image: string | null;
  status: 'pending' | 'approved' | 'rejected';
  submit_time: string;
  publish_time: string | null;
  reading_time: number;
  created_at: string;
  updated_at: string;
}
```

### AuditLog
```typescript
interface AuditLog {
  id: number;
  article_id: number;
  auditor_id: number;
  audit_result: 'approved' | 'rejected';
  audit_comment: string | null;
  audit_time: string;
}
```

### BotToken
```typescript
interface BotToken {
  id: number;
  bot_name: string;
  token: string;
  created_at: string;
  expires: 'never' | string;
  is_active: boolean;
}
```

## 8. 使用示例

### 使用curl测试接口

```bash
# 管理员登录获取Token
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"admin123"}'

# 获取自动化脚本Token（需要管理员Token）
curl -X POST http://localhost:3000/api/auth/bot-token \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer ADMIN_TOKEN" \
  -d '{"bot_name":"article_bot"}'

# 获取文章列表（公开接口）
curl http://localhost:3000/api/articles

# 获取已发布文章（公开接口）
curl http://localhost:3000/api/articles?status=approved

# 创建文章（需要Bot Token）
curl -X POST http://localhost:3000/api/articles \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer BOT_TOKEN" \
  -d '{"title":"新文章","content":"文章内容...","category_id":1}'

# 批量创建文章（需要Bot Token）
curl -X POST http://localhost:3000/api/articles/batch \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer BOT_TOKEN" \
  -d '{"articles":[{"title":"文章1","content":"内容1","category_id":1},{"title":"文章2","content":"内容2","category_id":1}]}'

# 审核文章（需要管理员Token）
curl -X POST http://localhost:3000/api/audit/1 \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer ADMIN_TOKEN" \
  -d '{"result":"approved","comment":"审核通过"}'
```

### 使用JavaScript fetch

```javascript
// 管理员登录
const adminLogin = async () => {
  const response = await fetch('http://localhost:3000/api/auth/login', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      username: 'admin',
      password: 'admin123'
    })
  });
  const data = await response.json();
  return data.data.token;
};

// 获取自动化脚本Token
const getBotToken = async (adminToken) => {
  const response = await fetch('http://localhost:3000/api/auth/bot-token', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${adminToken}`
    },
    body: JSON.stringify({
      bot_name: 'article_bot'
    })
  });
  const data = await response.json();
  return data.data.bot_token;
};

// 获取文章列表（公开接口）
const getArticles = async (status, page = 1, limit = 20) => {
  const params = new URLSearchParams({
    page: page.toString(),
    limit: limit.toString()
  });
  if (status) params.append('status', status);
  
  const response = await fetch(`http://localhost:3000/api/articles?${params}`);
  return await response.json();
};

// 创建文章（自动化脚本使用）
const createArticle = async (botToken, articleData) => {
  const response = await fetch('http://localhost:3000/api/articles', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${botToken}`
    },
    body: JSON.stringify(articleData)
  });
  return await response.json();
};

// 批量创建文章（自动化脚本使用）
const batchCreateArticles = async (botToken, articles) => {
  const response = await fetch('http://localhost:3000/api/articles/batch', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${botToken}`
    },
    body: JSON.stringify({ articles })
  });
  return await response.json();
};

// 审核文章（管理员使用）
const auditArticle = async (adminToken, articleId, result, comment) => {
  const response = await fetch(`http://localhost:3000/api/audit/${articleId}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${adminToken}`
    },
    body: JSON.stringify({ result, comment })
  });
  return await response.json();
};
```

### 自动化脚本使用示例（Python）

```python
import requests
import json

class ArticleBot:
    def __init__(self, base_url, bot_token):
        self.base_url = base_url
        self.bot_token = bot_token
        self.headers = {
            'Content-Type': 'application/json',
            'Authorization': f'Bearer {bot_token}'
        }
    
    def create_article(self, article_data):
        """创建单篇文章"""
        url = f"{self.base_url}/api/articles"
        response = requests.post(url, headers=self.headers, json=article_data)
        return response.json()
    
    def batch_create_articles(self, articles):
        """批量创建文章"""
        url = f"{self.base_url}/api/articles/batch"
        response = requests.post(url, headers=self.headers, json={'articles': articles})
        return response.json()
    
    def update_article(self, article_id, article_data):
        """更新文章"""
        url = f"{self.base_url}/api/articles/{article_id}"
        response = requests.put(url, headers=self.headers, json=article_data)
        return response.json()
    
    def delete_article(self, article_id):
        """删除文章"""
        url = f"{self.base_url}/api/articles/{article_id}"
        response = requests.delete(url, headers=self.headers)
        return response.json()

# 使用示例
bot = ArticleBot('http://localhost:3000', 'YOUR_BOT_TOKEN')

# 创建文章
article = {
    'title': 'AI技术发展趋势',
    'subtitle': '2024年AI技术展望',
    'content': '文章内容...',
    'category_id': 1,
    'reading_time': 5
}
result = bot.create_article(article)
print(result)

# 批量创建文章
articles = [
    {'title': '文章1', 'content': '内容1', 'category_id': 1},
    {'title': '文章2', 'content': '内容2', 'category_id': 1},
    {'title': '文章3', 'content': '内容3', 'category_id': 1}
]
result = bot.batch_create_articles(articles)
print(result)
```

## 9. 注意事项

1. **密码安全**: 所有密码使用bcrypt加密存储，盐值为10
2. **SQL注入防护**: 使用参数化查询，防止SQL注入
3. **XSS防护**: 前端需要对用户输入进行转义处理
4. **Bot Token安全**: Bot Token应该妥善保管，不要泄露
5. **Token管理**: Bot Token永久有效，建议定期更换以提高安全性
6. **文件上传**: 图片上传功能需要额外实现
7. **分页**: 文章列表已实现分页功能
8. **搜索**: 建议添加文章搜索功能
9. **缓存**: 可以考虑添加Redis缓存提高性能
10. **日志**: 建议添加操作日志记录

## 10. 自动化脚本最佳实践

### 10.1 Token管理
- 将Bot Token存储在环境变量或配置文件中
- 不要将Token硬编码在代码中
- 定期更换Token以提高安全性

### 10.2 错误处理
- 实现重试机制，处理网络错误
- 记录失败的文章，便于后续重试
- 监控API调用频率，避免触发限流

### 10.3 性能优化
- 使用批量创建接口，减少API调用次数
- 实现队列机制，控制并发请求
- 缓存分类数据，减少重复查询

### 10.4 数据质量
- 添加数据验证，确保文章内容完整
- 实现去重机制，避免重复发布
- 添加内容过滤，去除无效或低质量内容

## 11. 后续扩展建议

- 文章评论功能
- 文章点赞功能
- 用户关注功能
- 标签系统
- 文章归档
- 数据统计
- 邮件通知
- 第三方登录（GitHub、Google等）
- 文章导出（PDF、Markdown等）
- 文章搜索功能
- 文章推荐系统
- 访问统计和分析
- 自动化脚本监控面板
- 文章定时发布功能
