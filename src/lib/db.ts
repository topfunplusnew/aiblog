import Database from 'better-sqlite3';
import path from 'path';
import bcrypt from 'bcryptjs';

const dbPath = path.join(process.cwd(), 'data', 'blog.db');
const db = new Database(dbPath);

db.pragma('journal_mode = WAL');

export interface User {
  id: number;
  username: string;
  email: string;
  password: string;
  role: string;
  created_at: string;
}

export interface Category {
  id: number;
  name: string;
  description: string | null;
  sort_order: number;
}

export interface Article {
  id: number;
  category_id: number | null;
  title: string;
  subtitle: string | null;
  content: string;
  author_id: number | null;
  cover_image: string | null;
  status: 'pending' | 'approved' | 'rejected';
  submit_time: string;
  publish_time: string | null;
  reading_time: number;
  created_at: string;
  updated_at: string;
}

export interface AuditLog {
  id: number;
  article_id: number;
  auditor_id: number;
  audit_result: 'approved' | 'rejected';
  audit_comment: string | null;
  audit_time: string;
}

export interface BotToken {
  id: number;
  bot_name: string;
  token: string;
  created_at: string;
  is_active: boolean;
}

export const dbOperations = {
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

  article: {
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

    create: (data: {
      category_id?: number;
      title: string;
      subtitle?: string;
      content: string;
      author_id?: number;
      cover_image?: string;
      reading_time?: number;
    }): Article => {
      const stmt = db.prepare(`
        INSERT INTO articles (category_id, title, subtitle, content, author_id, cover_image, reading_time)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `);
      const result = stmt.run(
        data.category_id || null,
        data.title,
        data.subtitle || null,
        data.content,
        data.author_id || null,
        data.cover_image || null,
        data.reading_time || 0
      );
      return dbOperations.article.findById(result.lastInsertRowid as number)!;
    },

    update: (id: number, data: Partial<Article>): boolean => {
      const fields: string[] = [];
      const params: any[] = [];

      Object.keys(data).forEach(key => {
        if (key !== 'id' && key !== 'created_at') {
          fields.push(`${key} = ?`);
          params.push(data[key as keyof Article]);
        }
      });

      if (fields.length === 0) return false;

      params.push(id);
      const stmt = db.prepare(`UPDATE articles SET ${fields.join(', ')} WHERE id = ?`);
      const result = stmt.run(...params);
      return result.changes > 0;
    },

    updateStatus: (id: number, status: 'approved' | 'rejected', publishTime?: string): boolean => {
      const stmt = db.prepare(`
        UPDATE articles 
        SET status = ?, publish_time = ?
        WHERE id = ?
      `);
      const result = stmt.run(status, publishTime || null, id);
      return result.changes > 0;
    },

    delete: (id: number): boolean => {
      const stmt = db.prepare('DELETE FROM articles WHERE id = ?');
      const result = stmt.run(id);
      return result.changes > 0;
    },

    getWithCategory: (status?: 'approved' | 'pending' | 'rejected'): (Article & { category_name?: string })[] => {
      let query = `
        SELECT a.*, c.name as category_name 
        FROM articles a 
        LEFT JOIN categories c ON a.category_id = c.id
      `;
      const params: any[] = [];

      if (status) {
        query += ' WHERE a.status = ?';
        params.push(status);
      }

      query += ' ORDER BY a.created_at DESC';

      const stmt = db.prepare(query);
      return stmt.all(...params) as (Article & { category_name?: string })[];
    }
  },

  audit: {
    create: (articleId: number, auditorId: number, auditResult: 'approved' | 'rejected', comment?: string): AuditLog => {
      const stmt = db.prepare(`
        INSERT INTO audit_logs (article_id, auditor_id, audit_result, audit_comment)
        VALUES (?, ?, ?, ?)
      `);
      const result = stmt.run(articleId, auditorId, auditResult, comment || null);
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
  }
};

export default db;