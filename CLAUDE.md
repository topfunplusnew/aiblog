@AGENTS.md

# 规则

- 运行 `scripts/init-db.js` 或 `scripts/generate-test-data.js` 前，必须先停止开发服务器（`npm run dev`），否则 SQLite 数据库文件会被锁住（EBUSY 错误）。
