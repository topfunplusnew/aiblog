const Database = require('better-sqlite3');
const path = require('path');
const bcrypt = require('bcryptjs');
const fs = require('fs');

const dbPath = path.join(__dirname, '..', 'data', 'blog.db');

console.log('数据库路径:', dbPath);

const walPath = dbPath + '-wal';
const shmPath = dbPath + '-shm';

const cleanupFiles = () => {
  const files = [walPath, shmPath];
  files.forEach(filePath => {
    if (fs.existsSync(filePath)) {
      try {
        fs.unlinkSync(filePath);
        console.log(`已删除: ${filePath}`);
      } catch (error) {
        console.log(`删除失败 ${filePath}:`, error.message);
      }
    }
  });
};

cleanupFiles();

const db = new Database(dbPath);

db.pragma('journal_mode', 'DELETE');

db.exec(`
  PRAGMA foreign_keys = OFF;

  DROP TABLE IF EXISTS users;
  DROP TABLE IF EXISTS categories;
  DROP TABLE IF EXISTS articles;
  DROP TABLE IF EXISTS audit_logs;
  DROP TABLE IF EXISTS bot_tokens;

  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE,
    email TEXT NOT NULL UNIQUE,
    password TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'user',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS categories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    description TEXT,
    sort_order INTEGER DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS articles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    category_id INTEGER,
    title TEXT NOT NULL,
    subtitle TEXT,
    content TEXT NOT NULL,
    author_id INTEGER,
    cover_image TEXT,
    status TEXT NOT NULL DEFAULT 'pending',
    submit_time DATETIME DEFAULT CURRENT_TIMESTAMP,
    publish_time DATETIME,
    reading_time INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS audit_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    article_id INTEGER NOT NULL,
    auditor_id INTEGER NOT NULL,
    audit_result TEXT NOT NULL,
    audit_comment TEXT,
    audit_time DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS bot_tokens (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    bot_name TEXT NOT NULL UNIQUE,
    token TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    is_active BOOLEAN DEFAULT 1
  );
`);

const hashedPassword = bcrypt.hashSync('admin123', 10);

const insertUser = db.prepare(`
  INSERT OR IGNORE INTO users (username, email, password, role)
  VALUES (?, ?, ?, ?)
`);

insertUser.run('admin', 'admin@example.com', hashedPassword, 'admin');

const insertCategory = db.prepare(`
  INSERT OR IGNORE INTO categories (name, description, sort_order)
  VALUES (?, ?, ?)
`);

insertCategory.run('人工智能', 'AI相关技术文章', 1);
insertCategory.run('技术趋势', '最新技术趋势分析', 2);
insertCategory.run('产品评测', '科技产品评测', 3);
insertCategory.run('行业资讯', '行业动态和新闻', 4);

console.log('数据库重建完成！');
console.log('默认管理员账号: admin');
console.log('默认密码: admin123');

db.close();
