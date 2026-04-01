const Database = require('better-sqlite3');
const path = require('path');
const bcrypt = require('bcryptjs');
const fs = require('fs');

const dbPath = path.join(__dirname, '..', 'data', 'blog.db');
fs.mkdirSync(path.dirname(dbPath), { recursive: true });

console.log('数据库路径:', dbPath);

if (fs.existsSync(dbPath)) {
  console.log('删除旧数据库文件...');
  fs.unlinkSync(dbPath);
}

const db = new Database(dbPath);

// 启用 WAL 模式，提升并发读写性能
db.pragma('journal_mode = WAL');

db.exec(`
  -- =============================================
  -- 用户表：存储管理员账号信息
  -- =============================================
  CREATE TABLE IF NOT EXISTS users (
    id         INTEGER PRIMARY KEY AUTOINCREMENT, -- 用户唯一ID，自增主键
    username   TEXT NOT NULL UNIQUE,              -- 用户名，不允许重复
    email      TEXT NOT NULL UNIQUE,              -- 邮箱，不允许重复
    password   TEXT NOT NULL,                     -- 密码（bcrypt加密存储）
    role       TEXT NOT NULL DEFAULT 'user',      -- 角色：user=普通用户 / admin=管理员
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP -- 账号创建时间
  );

  -- =============================================
  -- 分类表：文章所属的内容分类
  -- =============================================
  CREATE TABLE IF NOT EXISTS categories (
    id          INTEGER PRIMARY KEY AUTOINCREMENT, -- 分类唯一ID，自增主键
    name        TEXT NOT NULL UNIQUE,              -- 分类名称，不允许重复
    description TEXT,                              -- 分类描述（可为空）
    sort_order  INTEGER DEFAULT 0                  -- 排序权重，数字越小越靠前
  );

  -- =============================================
  -- 文章表：存储自动化脚本抓取的文章
  -- 创建流程：Bot脚本创建 → pending待审核 → 管理员审核 → approved已发布 / rejected已拒绝
  -- =============================================
  CREATE TABLE IF NOT EXISTS articles (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,   -- 文章唯一ID，自增主键
    category_id INTEGER,                             -- 所属分类ID，创建时为空，审核时由管理员标注
    title       TEXT,                                -- 文章标题（可为空）
    source      TEXT,                                -- 文章来源（如：新浪科技、36氪等），页面展示时作为主要标识
    cover_image TEXT,                                -- 封面图片URL（可为空）
    content     TEXT NOT NULL,                       -- 文章正文内容（必填，支持HTML格式）
    status      TEXT NOT NULL DEFAULT 'pending',     -- 审核状态：pending=待审核 / approved=已发布 / rejected=已拒绝
    created_at  DATETIME DEFAULT CURRENT_TIMESTAMP,  -- 文章创建时间
    updated_at  DATETIME DEFAULT CURRENT_TIMESTAMP   -- 最后更新时间
  );

  -- =============================================
  -- 审核日志表：记录每次审核操作的详细信息
  -- =============================================
  CREATE TABLE IF NOT EXISTS audit_logs (
    id             INTEGER PRIMARY KEY AUTOINCREMENT, -- 日志唯一ID，自增主键
    article_id     INTEGER NOT NULL,                  -- 被审核的文章ID
    auditor_id     INTEGER NOT NULL,                  -- 审核人员的用户ID
    category_id    INTEGER,                           -- 审核时标注的分类ID（可为空）
    audit_result   TEXT NOT NULL,                     -- 审核结果：approved=通过 / rejected=拒绝
    audit_comment  TEXT,                              -- 审核备注（可为空）
    audit_time     DATETIME DEFAULT CURRENT_TIMESTAMP -- 审核操作时间
  );

  -- =============================================
  -- Bot令牌表：自动化脚本的访问凭证
  -- Bot脚本使用此令牌调用API来批量创建文章
  -- =============================================
  CREATE TABLE IF NOT EXISTS bot_tokens (
    id         INTEGER PRIMARY KEY AUTOINCREMENT, -- 令牌唯一ID，自增主键
    bot_name   TEXT NOT NULL UNIQUE,              -- Bot名称，用于区分不同的自动化脚本
    token      TEXT NOT NULL,                     -- 访问令牌（永久有效，除非手动停用）
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,-- 令牌创建时间
    is_active  BOOLEAN DEFAULT 1                  -- 是否启用：1=启用 / 0=停用
  );
`);

// ── 管理员账号（强密码：大小写 + 数字 + 特殊字符，≥12位）──
const ADMIN_USERNAME = 'xsadmin';
const ADMIN_PASSWORD = 'Xs@Admin2026!';

const hashedPassword = bcrypt.hashSync(ADMIN_PASSWORD, 12); // 盐值 12，更安全

const insertUser = db.prepare(`
  INSERT OR IGNORE INTO users (username, email, password, role)
  VALUES (?, ?, ?, ?)
`);
insertUser.run(ADMIN_USERNAME, 'admin@xinshang.com', hashedPassword, 'admin');

// 注意：不再预置任何分类，分类由管理员通过后台界面自行创建
// 访问 /admin/categories 进行分类管理

console.log('数据库初始化完成！');
console.log('┌─────────────────────────────────┐');
console.log('│  管理员账号  :', ADMIN_USERNAME, '        │');
console.log('│  管理员密码  :', ADMIN_PASSWORD, '   │');
console.log('│  登录地址    : /login           │');
console.log('└─────────────────────────────────┘');
console.log('提示：首次登录后请前往 /admin/categories 创建文章分类');

db.close();
