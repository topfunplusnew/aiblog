const Database = require('better-sqlite3');
const path = require('path');

const dbPath = path.join(__dirname, '..', 'data', 'blog.db');
const db = new Database(dbPath);

console.log('='.repeat(80));
console.log('AI博客数据库查看工具');
console.log('='.repeat(80));

console.log('\n【用户表】');
console.log('ID\t用户名\t\t邮箱\t\t\t角色\t\t创建时间');
console.log('-'.repeat(80));
const users = db.prepare('SELECT * FROM users').all();
users.forEach(user => {
  console.log(`${user.id}\t${user.username}\t\t${user.email}\t${user.role}\t\t${user.created_at}`);
});

console.log('\n【分类表】');
console.log('ID\t分类名称\t描述\t\t\t排序');
console.log('-'.repeat(80));
const categories = db.prepare('SELECT * FROM categories ORDER BY sort_order').all();
categories.forEach(cat => {
  console.log(`${cat.id}\t${cat.name}\t\t${cat.description || ''}\t\t${cat.sort_order}`);
});

console.log('\n【文章表】');
console.log('ID\t标题\t\t\t\t\t状态\t\t分类\t\t提交时间');
console.log('-'.repeat(80));
const articles = db.prepare(`
  SELECT a.*, c.name as category_name 
  FROM articles a 
  LEFT JOIN categories c ON a.category_id = c.id 
  ORDER BY a.created_at DESC
`).all();
articles.forEach(article => {
  const title = article.title.length > 20 ? article.title.substring(0, 20) + '...' : article.title;
  console.log(`${article.id}\t${title}\t\t${article.status}\t\t${article.category_name || '无'}\t${article.submit_time}`);
});

console.log('\n【审核记录表】');
console.log('ID\t文章ID\t审核人ID\t审核结果\t审核时间');
console.log('-'.repeat(80));
const auditLogs = db.prepare(`
  SELECT al.*, a.title as article_title, u.username as auditor_name
  FROM audit_logs al
  LEFT JOIN articles a ON al.article_id = a.id
  LEFT JOIN users u ON al.auditor_id = u.id
  ORDER BY al.audit_time DESC
`).all();
auditLogs.forEach(log => {
  console.log(`${log.id}\t${log.article_id}\t${log.auditor_id}\t\t${log.audit_result}\t\t${log.audit_time}`);
});

console.log('\n' + '='.repeat(80));
console.log(`统计信息:`);
console.log(`- 用户总数: ${users.length}`);
console.log(`- 分类总数: ${categories.length}`);
console.log(`- 文章总数: ${articles.length}`);
console.log(`- 已发布文章: ${articles.filter(a => a.status === 'approved').length}`);
console.log(`- 待审核文章: ${articles.filter(a => a.status === 'pending').length}`);
console.log(`- 已拒绝文章: ${articles.filter(a => a.status === 'rejected').length}`);
console.log(`- 审核记录: ${auditLogs.length}`);
console.log('='.repeat(80));

db.close();