const Database = require('better-sqlite3');
const db = new Database('data/blog.db');

console.log('=== 检查bot_tokens表结构 ===');
const schema = db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='bot_tokens'").get();
console.log('bot_tokens表结构:');
console.log(schema.sql);

const sampleData = db.prepare("SELECT * FROM bot_tokens LIMIT 5").all();
console.log('bot_tokens表数据:');
sampleData.forEach(row => {
  console.log(`  ID: ${row.id}, bot_name: ${row.bot_name}, token: ${row.token}, is_active: ${row.is_active}`);
});

db.close();
