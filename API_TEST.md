# API测试指南

## 1. 管理员登录

```bash
curl -X POST http://localhost:3000/api/auth/login `
  -H "Content-Type: application/json" `
  -d '{"username":"admin","password":"admin123"}'
```

响应示例：
```json
{
  "success": true,
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "user": {
      "id": 1,
      "username": "admin",
      "email": "admin@example.com",
      "role": "admin",
      "created_at": "2024-01-01T00:00:00.000Z"
    }
  }
}
```

## 2. 获取Bot Token

```bash
curl -X POST http://localhost:3000/api/auth/bot-token `
  -H "Content-Type: application/json" `
  -H "Authorization: Bearer YOUR_ADMIN_TOKEN" `
  -d '{"bot_name":"article_bot"}'
```

响应示例：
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

## 3. 获取分类列表

```bash
curl http://localhost:3000/api/categories
```

## 4. 创建文章（使用Bot Token）

```bash
curl -X POST http://localhost:3000/api/articles `
  -H "Content-Type: application/json" `
  -H "Authorization: Bearer YOUR_BOT_TOKEN" `
  -d '{
    "title": "AI技术发展趋势",
    "subtitle": "2024年AI技术展望",
    "content": "这是一篇关于AI技术发展趋势的文章...",
    "category_id": 1,
    "reading_time": 5
  }'
```

## 5. 批量创建文章

```bash
curl -X POST http://localhost:3000/api/articles/batch `
  -H "Content-Type: application/json" `
  -H "Authorization: Bearer YOUR_BOT_TOKEN" `
  -d '{
    "articles": [
      {
        "title": "文章1",
        "content": "内容1",
        "category_id": 1
      },
      {
        "title": "文章2",
        "content": "内容2",
        "category_id": 1
      }
    ]
  }'
```

## 6. 获取文章列表

```bash
curl "http://localhost:3000/api/articles?status=approved&page=1&limit=10"
```

## 7. 获取待审核文章（管理员）

```bash
curl http://localhost:3000/api/audit/pending `
  -H "Authorization: Bearer YOUR_ADMIN_TOKEN"
```

## 8. 审核文章（管理员）

```bash
curl -X POST http://localhost:3000/api/audit/1 `
  -H "Content-Type: application/json" `
  -H "Authorization: Bearer YOUR_ADMIN_TOKEN" `
  -d '{
    "result": "approved",
    "comment": "审核通过"
  }'
```

## 9. 批量审核文章（管理员）

```bash
curl -X POST http://localhost:3000/api/audit/batch `
  -H "Content-Type: application/json" `
  -H "Authorization: Bearer YOUR_ADMIN_TOKEN" `
  -d '{
    "article_ids": [1, 2, 3],
    "result": "approved",
    "comment": "批量审核通过"
  }'
```

## 10. 获取文章详情

```bash
curl http://localhost:3000/api/articles/1
```

## 11. 更新文章（Bot）

```bash
curl -X PUT http://localhost:3000/api/articles/1 `
  -H "Content-Type: application/json" `
  -H "Authorization: Bearer YOUR_BOT_TOKEN" `
  -d '{
    "title": "更新后的标题",
    "content": "更新后的内容"
  }'
```

## 12. 删除文章（Bot）

```bash
curl -X DELETE http://localhost:3000/api/articles/1 `
  -H "Authorization: Bearer YOUR_BOT_TOKEN"
```

## 13. 获取当前用户信息

```bash
curl http://localhost:3000/api/auth/me `
  -H "Authorization: Bearer YOUR_TOKEN"
```

## 14. 创建分类（管理员）

```bash
curl -X POST http://localhost:3000/api/categories `
  -H "Content-Type: application/json" `
  -H "Authorization: Bearer YOUR_ADMIN_TOKEN" `
  -d '{
    "name": "新分类",
    "description": "分类描述",
    "sort_order": 5
  }'
```

## 15. 更新分类（管理员）

```bash
curl -X PUT http://localhost:3000/api/categories/1 `
  -H "Content-Type: application/json" `
  -H "Authorization: Bearer YOUR_ADMIN_TOKEN" `
  -d '{
    "name": "更新后的分类名",
    "description": "更新后的描述"
  }'
```

## 16. 删除分类（管理员）

```bash
curl -X DELETE http://localhost:3000/api/categories/1 `
  -H "Authorization: Bearer YOUR_ADMIN_TOKEN"
```

## 17. 获取文章审核记录（管理员）

```bash
curl http://localhost:3000/api/audit/1/logs `
  -H "Authorization: Bearer YOUR_ADMIN_TOKEN"
```

## 注意事项

1. 替换 `YOUR_ADMIN_TOKEN` 和 `YOUR_BOT_TOKEN` 为实际的token值
2. PowerShell使用反引号 ` 来换行
3. 所有时间戳都是ISO 8601格式
4. 文章状态：`pending`（待审核）、`approved`（已发布）、`rejected`（已拒绝）
5. Bot Token永久有效，适合长期运行的自动化脚本
