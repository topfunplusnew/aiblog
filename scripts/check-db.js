const Database = require('better-sqlite3');
const db = new Database('data/blog.db');

console.log('=== 数据库表结构检查 ===');

const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all();
console.log('所有表:', tables.map(t => t.name));

const articlesSchema = db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='articles'").get();
console.log('Articles表结构:');
console.log(articlesSchema.sql);

const usersSchema = db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='users'").get();
console.log('Users表结构:');
console.log(usersSchema.sql);

const auditLogsSchema = db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='audit_logs'").get();
console.log('Audit_logs表结构:');
console.log(auditLogsSchema.sql);

const botTokensSchema = db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='bot_tokens'").get();
console.log('Bot_tokens表结构:');
console.log(botTokensSchema.sql);

const sampleArticles = db.prepare("SELECT id, title, author_id FROM articles LIMIT 5").all();
console.log('示例文章数据:');
sampleArticles.forEach(a => {
  console.log(`  ID: ${a.id}, 标题: ${a.title}, 作者ID: ${a.author_id}`);
});

db.close();
