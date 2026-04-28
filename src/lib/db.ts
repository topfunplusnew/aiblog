import Database from 'better-sqlite3';
import bcrypt from 'bcryptjs';
import {
  ensureDatabaseDirectory,
  initializeDatabase,
  prepareDatabaseForOpen,
  resolveDbPath,
  withDatabaseInitializationLock,
} from './db-bootstrap';

const SQLITE_BUSY_TIMEOUT_MS = Number.parseInt(process.env.SQLITE_BUSY_TIMEOUT_MS || '10000', 10);
const dbPath = resolveDbPath();
ensureDatabaseDirectory(dbPath);
prepareDatabaseForOpen(dbPath);

const db = new Database(dbPath, {
  timeout: Number.isFinite(SQLITE_BUSY_TIMEOUT_MS) && SQLITE_BUSY_TIMEOUT_MS > 0
    ? SQLITE_BUSY_TIMEOUT_MS
    : 10000,
});
db.pragma(`busy_timeout = ${Number.isFinite(SQLITE_BUSY_TIMEOUT_MS) && SQLITE_BUSY_TIMEOUT_MS > 0 ? SQLITE_BUSY_TIMEOUT_MS : 10000}`);
withDatabaseInitializationLock(dbPath, () => {
  initializeDatabase(db);
});

// =============================================
// 数据结构定义
// =============================================

/** 用户信息 */
export interface User {
  /** 用户唯一ID */
  id: number;
  /** 用户名 */
  username: string;
  /** 邮箱 */
  email: string;
  /** 密码（bcrypt加密） */
  password: string;
  /** 角色：user=普通用户 / admin=管理员 */
  role: string;
  /** 账号创建时间 */
  created_at: string;
}

/** 文章分类 */
export interface Category {
  /** 分类唯一ID */
  id: number;
  /** 分类名称 */
  name: string;
  /** 分类描述 */
  description: string | null;
  /** 排序权重，数字越小越靠前 */
  sort_order: number;
}

/** 文章信息 */
export interface Article {
  /** 文章唯一ID */
  id: number;
  /** 所属分类ID，创建时为空，审核时由管理员标注 */
  category_id: number | null;
  /** 文章标题（可为空） */
  title: string | null;
  /** 文章英文标题 */
  title_en: string | null;
  /** 文章来源（如：新浪科技、36氪等），页面展示时作为主要标识 */
  source: string | null;
  /** 外部来源平台标识，如 tmtpost */
  source_platform: string | null;
  /** 外部来源原始链接 */
  source_url: string | null;
  /** 外部来源唯一 ID */
  external_id: string | null;
  /** 对应的采集任务 ID */
  import_job_id: number | null;
  /** 封面图片URL */
  cover_image: string | null;
  /** 文章正文内容（支持HTML格式） */
  content: string;
  /** 文章英文正文内容（支持HTML格式） */
  content_en: string | null;
  /** 审核状态：pending=待审核 / approved=已发布 / rejected=已拒绝 */
  status: 'pending' | 'approved' | 'rejected';
  /** 浏览次数 */
  view_count: number;
  /** 文章创建时间 */
  created_at: string;
  /** 最后更新时间 */
  updated_at: string;
}

/** 审核日志 */
export interface AuditLog {
  /** 日志唯一ID */
  id: number;
  /** 被审核的文章ID */
  article_id: number;
  /** 审核人员的用户ID */
  auditor_id: number;
  /** 审核时标注的分类ID */
  category_id: number | null;
  /** 审核结果：approved=通过 / rejected=拒绝 */
  audit_result: 'approved' | 'rejected';
  /** 审核备注 */
  audit_comment: string | null;
  /** 审核操作时间 */
  audit_time: string;
}

/** Bot令牌（自动化脚本访问凭证） */
export interface BotToken {
  /** 令牌唯一ID */
  id: number;
  /** Bot名称，用于区分不同的自动化脚本 */
  bot_name: string;
  /** 访问令牌（永久有效，除非手动停用） */
  token: string;
  /** 令牌创建时间 */
  created_at: string;
  /** 是否启用 */
  is_active: boolean;
}

/** 采集任务 */
export interface CrawlJob {
  id: number;
  source_name: string;
  query: string | null;
  subtype: string | null;
  requested_count: number;
  discovered_count: number;
  imported_count: number;
  skipped_count: number;
  failed_count: number;
  status: 'running' | 'completed' | 'failed';
  error_message: string | null;
  created_at: string;
  finished_at: string | null;
}

/** 采集明细 */
export interface CrawlItem {
  id: number;
  job_id: number;
  source_name: string;
  external_id: string;
  source_url: string | null;
  title: string | null;
  raw_payload: string;
  status: 'processing' | 'imported' | 'failed';
  article_id: number | null;
  error_message: string | null;
  created_at: string;
}

// =============================================
// 数据库操作方法
// =============================================

export const dbOperations = {
  // ---------- 用户相关操作 ----------
  user: {
    findByUsername: (username: string): User | undefined => {
      const stmt = db.prepare('SELECT * FROM users WHERE username = ?');
      return stmt.get(username) as User | undefined;
    },

    findByEmail: (email: string): User | undefined => {
      const stmt = db.prepare('SELECT * FROM users WHERE email = ?');
      return stmt.get(email) as User | undefined;
    },

    create: (username: string, email: string, password: string, role: string = 'user'): User => {
      const hashedPassword = bcrypt.hashSync(password, 10);
      const stmt = db.prepare(`
        INSERT INTO users (username, email, password, role)
        VALUES (?, ?, ?, ?)
      `);
      const result = stmt.run(username, email, hashedPassword, role);
      return dbOperations.user.findById(result.lastInsertRowid as number)!;
    },

    findById: (id: number): User | undefined => {
      const stmt = db.prepare('SELECT * FROM users WHERE id = ?');
      return stmt.get(id) as User | undefined;
    },

    verifyPassword: (password: string, hashedPassword: string): boolean => {
      return bcrypt.compareSync(password, hashedPassword);
    }
  },

  // ---------- 分类相关操作 ----------
  category: {
    getAll: (): Category[] => {
      const stmt = db.prepare('SELECT * FROM categories ORDER BY sort_order');
      return stmt.all() as Category[];
    },

    findById: (id: number): Category | undefined => {
      const stmt = db.prepare('SELECT * FROM categories WHERE id = ?');
      return stmt.get(id) as Category | undefined;
    },

    create: (name: string, description?: string, sortOrder?: number): Category => {
      const stmt = db.prepare(`
        INSERT INTO categories (name, description, sort_order)
        VALUES (?, ?, ?)
      `);
      const result = stmt.run(name, description || null, sortOrder || 0);
      return dbOperations.category.findById(result.lastInsertRowid as number)!;
    },

    update: (id: number, name?: string, description?: string, sortOrder?: number): boolean => {
      const fields: string[] = [];
      const params: any[] = [];

      if (name !== undefined) {
        fields.push('name = ?');
        params.push(name);
      }
      if (description !== undefined) {
        fields.push('description = ?');
        params.push(description);
      }
      if (sortOrder !== undefined) {
        fields.push('sort_order = ?');
        params.push(sortOrder);
      }

      if (fields.length === 0) return false;

      params.push(id);
      const stmt = db.prepare(`UPDATE categories SET ${fields.join(', ')} WHERE id = ?`);
      const result = stmt.run(...params);
      return result.changes > 0;
    },

    delete: (id: number): boolean => {
      const stmt = db.prepare('DELETE FROM categories WHERE id = ?');
      const result = stmt.run(id);
      return result.changes > 0;
    }
  },

  // ---------- 文章相关操作 ----------
  article: {
    /** 获取文章列表，可按状态筛选 */
    getAll: (status?: 'approved' | 'pending' | 'rejected'): Article[] => {
      let query = 'SELECT * FROM articles';
      const params: any[] = [];

      if (status) {
        query += ' WHERE status = ?';
        params.push(status);
      }

      query += ' ORDER BY created_at DESC';

      const stmt = db.prepare(query);
      return stmt.all(...params) as Article[];
    },

    findById: (id: number): Article | undefined => {
      const stmt = db.prepare('SELECT * FROM articles WHERE id = ?');
      return stmt.get(id) as Article | undefined;
    },

    findBySourceExternal: (sourcePlatform: string, externalId: string): Article | undefined => {
      const stmt = db.prepare(`
        SELECT * FROM articles
        WHERE source_platform = ? AND external_id = ?
      `);
      return stmt.get(sourcePlatform, externalId) as Article | undefined;
    },

    /** 创建文章（Bot脚本调用，content 必填，其余可选） */
    create: (data: {
      title?: string;
      title_en?: string | null;
      source?: string;
      source_platform?: string;
      source_url?: string;
      external_id?: string;
      import_job_id?: number;
      cover_image?: string;
      content: string;
      content_en?: string | null;
    }): Article => {
      const stmt = db.prepare(`
        INSERT INTO articles (
          title,
          title_en,
          source,
          source_platform,
          source_url,
          external_id,
          import_job_id,
          cover_image,
          content,
          content_en
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      const result = stmt.run(
        data.title || null,
        data.title_en || null,
        data.source || null,
        data.source_platform || null,
        data.source_url || null,
        data.external_id || null,
        data.import_job_id || null,
        data.cover_image || null,
        data.content,
        data.content_en || null,
      );
      return dbOperations.article.findById(result.lastInsertRowid as number)!;
    },

    /** 更新文章内容 */
    update: (id: number, data: {
      title?: string;
      title_en?: string | null;
      source?: string;
      source_platform?: string;
      source_url?: string;
      external_id?: string;
      import_job_id?: number;
      cover_image?: string;
      content?: string;
      content_en?: string | null;
      category_id?: number;
    }): boolean => {
      const fields: string[] = [];
      const params: any[] = [];

      if (data.title !== undefined) { fields.push('title = ?'); params.push(data.title); }
      if (data.title_en !== undefined) { fields.push('title_en = ?'); params.push(data.title_en); }
      if (data.source !== undefined) { fields.push('source = ?'); params.push(data.source); }
      if (data.source_platform !== undefined) { fields.push('source_platform = ?'); params.push(data.source_platform); }
      if (data.source_url !== undefined) { fields.push('source_url = ?'); params.push(data.source_url); }
      if (data.external_id !== undefined) { fields.push('external_id = ?'); params.push(data.external_id); }
      if (data.import_job_id !== undefined) { fields.push('import_job_id = ?'); params.push(data.import_job_id); }
      if (data.cover_image !== undefined) { fields.push('cover_image = ?'); params.push(data.cover_image); }
      if (data.content !== undefined) { fields.push('content = ?'); params.push(data.content); }
      if (data.content_en !== undefined) { fields.push('content_en = ?'); params.push(data.content_en); }
      if (data.category_id !== undefined) { fields.push('category_id = ?'); params.push(data.category_id); }

      if (fields.length === 0) return false;

      // 同步更新 updated_at 时间戳
      fields.push('updated_at = CURRENT_TIMESTAMP');
      params.push(id);

      const stmt = db.prepare(`UPDATE articles SET ${fields.join(', ')} WHERE id = ?`);
      const result = stmt.run(...params);
      return result.changes > 0;
    },

    /** 更新文章审核状态 */
    updateStatus: (id: number, status: 'approved' | 'rejected'): boolean => {
      const stmt = db.prepare(`
        UPDATE articles
        SET status = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `);
      const result = stmt.run(status, id);
      return result.changes > 0;
    },

    delete: (id: number): boolean => {
      const stmt = db.prepare('DELETE FROM articles WHERE id = ?');
      const result = stmt.run(id);
      return result.changes > 0;
    },

    /** 清空所有文章（同时清理审核日志与爬取项的文章引用） */
    deleteAll: (): number => {
      const clear = db.transaction(() => {
        db.prepare('DELETE FROM audit_logs').run();
        db.prepare('UPDATE crawl_items SET article_id = NULL').run();
        return db.prepare('DELETE FROM articles').run().changes;
      });
      return clear() as number;
    },

    /** 增加文章浏览次数 */
    incrementViewCount: (id: number): boolean => {
      const stmt = db.prepare(`
        UPDATE articles
        SET view_count = view_count + 1
        WHERE id = ?
      `);
      const result = stmt.run(id);
      return result.changes > 0;
    },

    /** 获取文章列表，同时附带分类名称（用于前端展示）
     *  支持按状态、分类、关键词过滤
     */
    getWithCategory: (options?: {
      /** 审核状态过滤 */
      status?: 'approved' | 'pending' | 'rejected';
      /** 分类 ID 过滤 */
      categoryId?: number;
      /** 模糊搜索关键词（匹配标题、来源、正文） */
      searchQuery?: string;
    }): (Article & { category_name?: string })[] => {
      let query = `
        SELECT a.*, c.name as category_name
        FROM articles a
        LEFT JOIN categories c ON a.category_id = c.id
      `;
      const params: any[] = [];
      const conditions: string[] = [];

      if (options?.status) {
        conditions.push('a.status = ?');
        params.push(options.status);
      }

      if (options?.categoryId) {
        conditions.push('a.category_id = ?');
        params.push(options.categoryId);
      }

      if (options?.searchQuery?.trim()) {
        // 对标题、来源、正文做模糊匹配（LIKE 忽略大小写）
        conditions.push('(a.title LIKE ? OR a.source LIKE ? OR a.content LIKE ?)');
        const like = `%${options.searchQuery.trim()}%`;
        params.push(like, like, like);
      }

      if (conditions.length > 0) {
        query += ' WHERE ' + conditions.join(' AND ');
      }

      query += ' ORDER BY a.updated_at DESC';

      const stmt = db.prepare(query);
      return stmt.all(...params) as (Article & { category_name?: string })[];
    }
  },

  // ---------- 审核日志相关操作 ----------
  audit: {
    /** 创建审核记录，同时可设置文章分类 */
    create: (
      articleId: number,
      auditorId: number,
      auditResult: 'approved' | 'rejected',
      comment?: string,
      categoryId?: number
    ): AuditLog => {
      const stmt = db.prepare(`
        INSERT INTO audit_logs (article_id, auditor_id, category_id, audit_result, audit_comment)
        VALUES (?, ?, ?, ?, ?)
      `);
      const result = stmt.run(articleId, auditorId, categoryId || null, auditResult, comment || null);
      return dbOperations.audit.findById(result.lastInsertRowid as number)!;
    },

    findById: (id: number): AuditLog | undefined => {
      const stmt = db.prepare('SELECT * FROM audit_logs WHERE id = ?');
      return stmt.get(id) as AuditLog | undefined;
    },

    getByArticleId: (articleId: number): AuditLog[] => {
      const stmt = db.prepare('SELECT * FROM audit_logs WHERE article_id = ? ORDER BY audit_time DESC');
      return stmt.all(articleId) as AuditLog[];
    }
  },

  // ---------- Bot令牌相关操作 ----------
  bot: {
    findByToken: (token: string): BotToken | undefined => {
      const stmt = db.prepare('SELECT * FROM bot_tokens WHERE token = ? AND is_active = 1');
      return stmt.get(token) as BotToken | undefined;
    },

    findByBotName: (botName: string): BotToken | undefined => {
      const stmt = db.prepare('SELECT * FROM bot_tokens WHERE bot_name = ?');
      return stmt.get(botName) as BotToken | undefined;
    },

    create: (botName: string, token: string): BotToken => {
      const stmt = db.prepare(`
        INSERT INTO bot_tokens (bot_name, token)
        VALUES (?, ?)
      `);
      const result = stmt.run(botName, token);
      return dbOperations.bot.findById(result.lastInsertRowid as number)!;
    },

    updateToken: (botName: string, token: string): boolean => {
      const stmt = db.prepare(`
        UPDATE bot_tokens
        SET token = ?, is_active = 1
        WHERE bot_name = ?
      `);
      const result = stmt.run(token, botName);
      return result.changes > 0;
    },

    deactivate: (botName: string): boolean => {
      const stmt = db.prepare('UPDATE bot_tokens SET is_active = 0 WHERE bot_name = ?');
      const result = stmt.run(botName);
      return result.changes > 0;
    },

    findById: (id: number): BotToken | undefined => {
      const stmt = db.prepare('SELECT * FROM bot_tokens WHERE id = ?');
      return stmt.get(id) as BotToken | undefined;
    }
  },

  // ---------- 采集任务相关操作 ----------
  crawlJob: {
    create: (data: {
      sourceName: string;
      query?: string;
      subtype?: string;
      requestedCount?: number;
    }): CrawlJob => {
      const stmt = db.prepare(`
        INSERT INTO crawl_jobs (source_name, query, subtype, requested_count)
        VALUES (?, ?, ?, ?)
      `);
      const result = stmt.run(
        data.sourceName,
        data.query || null,
        data.subtype || null,
        data.requestedCount || 0
      );
      return dbOperations.crawlJob.findById(result.lastInsertRowid as number)!;
    },

    finish: (id: number, data: {
      discoveredCount: number;
      importedCount: number;
      skippedCount: number;
      failedCount: number;
      status: 'completed' | 'failed';
      errorMessage?: string;
    }): boolean => {
      const stmt = db.prepare(`
        UPDATE crawl_jobs
        SET discovered_count = ?,
            imported_count = ?,
            skipped_count = ?,
            failed_count = ?,
            status = ?,
            error_message = ?,
            finished_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `);
      const result = stmt.run(
        data.discoveredCount,
        data.importedCount,
        data.skippedCount,
        data.failedCount,
        data.status,
        data.errorMessage || null,
        id
      );
      return result.changes > 0;
    },

    findById: (id: number): CrawlJob | undefined => {
      const stmt = db.prepare('SELECT * FROM crawl_jobs WHERE id = ?');
      return stmt.get(id) as CrawlJob | undefined;
    },

    getRecentBySource: (sourceName: string, limit: number = 20): CrawlJob[] => {
      const stmt = db.prepare(`
        SELECT * FROM crawl_jobs
        WHERE source_name = ?
        ORDER BY created_at DESC
        LIMIT ?
      `);
      return stmt.all(sourceName, limit) as CrawlJob[];
    }
  },

  // ---------- 采集明细相关操作 ----------
  crawlItem: {
    create: (data: {
      jobId: number;
      sourceName: string;
      externalId: string;
      sourceUrl?: string;
      title?: string;
      rawPayload: string;
    }): CrawlItem => {
      const stmt = db.prepare(`
        INSERT INTO crawl_items (job_id, source_name, external_id, source_url, title, raw_payload, status)
        VALUES (?, ?, ?, ?, ?, ?, 'processing')
      `);
      const result = stmt.run(
        data.jobId,
        data.sourceName,
        data.externalId,
        data.sourceUrl || null,
        data.title || null,
        data.rawPayload
      );
      return dbOperations.crawlItem.findById(result.lastInsertRowid as number)!;
    },

    findById: (id: number): CrawlItem | undefined => {
      const stmt = db.prepare('SELECT * FROM crawl_items WHERE id = ?');
      return stmt.get(id) as CrawlItem | undefined;
    },

    findBySourceAndExternalId: (sourceName: string, externalId: string): CrawlItem | undefined => {
      const stmt = db.prepare(`
        SELECT * FROM crawl_items
        WHERE source_name = ? AND external_id = ?
      `);
      return stmt.get(sourceName, externalId) as CrawlItem | undefined;
    },

    markProcessing: (id: number, data: {
      jobId: number;
      sourceUrl?: string;
      title?: string;
      rawPayload: string;
    }): boolean => {
      const stmt = db.prepare(`
        UPDATE crawl_items
        SET job_id = ?,
            source_url = ?,
            title = ?,
            raw_payload = ?,
            status = 'processing',
            article_id = NULL,
            error_message = NULL
        WHERE id = ?
      `);
      const result = stmt.run(
        data.jobId,
        data.sourceUrl || null,
        data.title || null,
        data.rawPayload,
        id
      );
      return result.changes > 0;
    },

    markImported: (id: number, articleId: number): boolean => {
      const stmt = db.prepare(`
        UPDATE crawl_items
        SET status = 'imported',
            article_id = ?,
            error_message = NULL
        WHERE id = ?
      `);
      const result = stmt.run(articleId, id);
      return result.changes > 0;
    },

    markFailed: (id: number, errorMessage: string): boolean => {
      const stmt = db.prepare(`
        UPDATE crawl_items
        SET status = 'failed',
            error_message = ?
        WHERE id = ?
      `);
      const result = stmt.run(errorMessage, id);
      return result.changes > 0;
    }
  }
};

export default db;
