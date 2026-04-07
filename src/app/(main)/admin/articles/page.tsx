'use client';

import { redirect } from 'next/navigation';
import { useEffect, useState } from 'react';
import Link from 'next/link';

interface Article {
  id: number;
  title: string | null;
  source: string | null;
  category_id: number | null;
  cover_image: string | null;
  content: string;
  category_name?: string | null;
  status: 'pending' | 'approved' | 'rejected';
  created_at: string;
  updated_at: string;
}

interface Category {
  id: number;
  name: string;
}

export default function ArticlesAdminPage() {
  const [articles, setArticles] = useState<Article[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [filterCategory, setFilterCategory] = useState<'all' | number>('all');

  // 编辑模态框
  const [editingArticle, setEditingArticle] = useState<Article | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editSource, setEditSource] = useState('');
  const [editCategoryId, setEditCategoryId] = useState<number | null>(null);
  const [editCoverImage, setEditCoverImage] = useState('');
  const [editContent, setEditContent] = useState('');
  const [saving, setSaving] = useState(false);

  // 删除确认
  const [deletingId, setDeletingId] = useState<number | null>(null);

  useEffect(() => {
    checkAuthAndFetch();
  }, []);

  const getToken = () => localStorage.getItem('token');

  const checkAuthAndFetch = async () => {
    try {
      const token = getToken();
      if (!token) {
        redirect('/login');
        return;
      }

      const meRes = await fetch('/api/auth/me', {
        headers: { 'Authorization': `Bearer ${token}` },
      });

      if (!meRes.ok) {
        localStorage.removeItem('token');
        redirect('/login');
        return;
      }

      const me = await meRes.json();
      if (me.data.role !== 'admin') {
        redirect('/');
        return;
      }

      await fetchArticles();
      await fetchCategories();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  };

  const fetchArticles = async () => {
    try {
      const res = await fetch('/api/articles?limit=100');
      const data = await res.json();
      setArticles(data.data?.data || data.data || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch articles');
    }
  };

  const fetchCategories = async () => {
    try {
      const res = await fetch('/api/categories');
      const data = await res.json();
      setCategories(data.data || []);
    } catch (err) {
      console.error('Failed to fetch categories');
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Are you sure you want to delete this article?')) return;

    try {
      const res = await fetch(`/api/articles/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${getToken()}` },
      });

      if (!res.ok) throw new Error('Failed to delete');

      setArticles(articles.filter(a => a.id !== id));
      setDeletingId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete article');
    }
  };

  const startEdit = (article: Article) => {
    setEditingArticle(article);
    setEditTitle(article.title || '');
    setEditSource(article.source || '');
    setEditCategoryId(article.category_id);
    setEditCoverImage(article.cover_image || '');
    setEditContent(article.content);
  };

  const handleSave = async () => {
    if (!editingArticle) return;

    setSaving(true);
    try {
      const res = await fetch(`/api/articles/${editingArticle.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${getToken()}`,
        },
        body: JSON.stringify({
          title: editTitle || null,
          source: editSource || null,
          cover_image: editCoverImage || null,
          content: editContent,
        }),
      });

      if (!res.ok) throw new Error('Failed to save');

      const updated = await res.json();
      setArticles(articles.map(a => a.id === editingArticle.id ? updated.data : a));
      setEditingArticle(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save article');
    } finally {
      setSaving(false);
    }
  };

  const filteredArticles = articles.filter(a => {
    const matchSearch = !searchQuery.trim() ||
      (a.title?.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (a.source?.toLowerCase().includes(searchQuery.toLowerCase()));
    const matchStatus = filterStatus === 'all' || a.status === filterStatus;
    const matchCategory = filterCategory === 'all' || a.category_id === filterCategory;
    return matchSearch && matchStatus && matchCategory;
  });

  if (loading) return <div className="p-8">Loading...</div>;

  return (
    <div className="max-w-7xl mx-auto px-4 md:px-6 lg:px-12 py-8">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold">Article Management</h1>
        <Link href="/audit" className="text-red-700 hover:underline">← Back to Audit</Link>
      </div>

      {error && <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4">{error}</div>}

      {/* 搜索和过滤 */}
      <div className="bg-gray-50 p-4 rounded-lg mb-6 grid grid-cols-1 md:grid-cols-4 gap-4">
        <input
          type="text"
          placeholder="Search by title or source..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="border border-gray-300 rounded px-3 py-2"
        />

        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value as any)}
          className="border border-gray-300 rounded px-3 py-2"
        >
          <option value="all">All Status</option>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
        </select>

        <select
          value={filterCategory}
          onChange={(e) => setFilterCategory(e.target.value === 'all' ? 'all' : parseInt(e.target.value))}
          className="border border-gray-300 rounded px-3 py-2"
        >
          <option value="all">All Categories</option>
          {categories.map(cat => (
            <option key={cat.id} value={cat.id}>{cat.name}</option>
          ))}
        </select>

        <div className="text-sm text-gray-600 flex items-center">
          {filteredArticles.length} article{filteredArticles.length !== 1 ? 's' : ''}
        </div>
      </div>

      {/* 文章列表 */}
      {filteredArticles.length === 0 ? (
        <div className="text-center py-8 text-gray-500">No articles found</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse border border-gray-300">
            <thead className="bg-gray-100">
              <tr>
                <th className="border border-gray-300 px-4 py-2 text-left">ID</th>
                <th className="border border-gray-300 px-4 py-2 text-left">Title / Source</th>
                <th className="border border-gray-300 px-4 py-2 text-left">Category</th>
                <th className="border border-gray-300 px-4 py-2 text-left">Status</th>
                <th className="border border-gray-300 px-4 py-2 text-left">Created</th>
                <th className="border border-gray-300 px-4 py-2 text-center">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredArticles.map(article => (
                <tr key={article.id} className="hover:bg-gray-50">
                  <td className="border border-gray-300 px-4 py-2 text-sm">{article.id}</td>
                  <td className="border border-gray-300 px-4 py-2 text-sm">
                    <div className="font-semibold">{article.title || '(No title)'}</div>
                    <div className="text-gray-600 text-xs">{article.source}</div>
                  </td>
                  <td className="border border-gray-300 px-4 py-2 text-sm">{article.category_name || '-'}</td>
                  <td className="border border-gray-300 px-4 py-2 text-sm">
                    <span className={`px-2 py-1 rounded text-xs font-semibold ${
                      article.status === 'approved' ? 'bg-green-100 text-green-800' :
                      article.status === 'pending' ? 'bg-yellow-100 text-yellow-800' :
                      'bg-red-100 text-red-800'
                    }`}>
                      {article.status}
                    </span>
                  </td>
                  <td className="border border-gray-300 px-4 py-2 text-sm text-gray-600">
                    {new Date(article.created_at).toLocaleDateString('en-US')}
                  </td>
                  <td className="border border-gray-300 px-4 py-2 text-center">
                    <button
                      onClick={() => startEdit(article)}
                      className="text-blue-600 hover:underline text-sm mr-2"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => handleDelete(article.id)}
                      className="text-red-600 hover:underline text-sm"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* 编辑模态框 */}
      {editingArticle && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg max-w-3xl w-full max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex justify-between items-center">
              <h2 className="text-xl font-bold">Edit Article #{editingArticle.id}</h2>
              <button
                onClick={() => setEditingArticle(null)}
                className="text-gray-600 hover:text-gray-900 text-2xl"
              >
                ✕
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-semibold mb-2">Title</label>
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full border border-gray-300 rounded px-3 py-2"
                  placeholder="Article title (optional)"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold mb-2">Source</label>
                <input
                  type="text"
                  value={editSource}
                  onChange={(e) => setEditSource(e.target.value)}
                  className="w-full border border-gray-300 rounded px-3 py-2"
                  placeholder="Article source (optional)"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold mb-2">Category</label>
                  <select
                    value={editCategoryId || ''}
                    onChange={(e) => setEditCategoryId(e.target.value ? parseInt(e.target.value) : null)}
                    className="w-full border border-gray-300 rounded px-3 py-2"
                  >
                    <option value="">No Category</option>
                    {categories.map(cat => (
                      <option key={cat.id} value={cat.id}>{cat.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-semibold mb-2">Cover Image URL</label>
                  <input
                    type="text"
                    value={editCoverImage}
                    onChange={(e) => setEditCoverImage(e.target.value)}
                    className="w-full border border-gray-300 rounded px-3 py-2"
                    placeholder="https://..."
                  />
                </div>
              </div>

              {editCoverImage && (
                <div className="mt-2">
                  <img
                    src={editCoverImage}
                    alt="Cover preview"
                    className="w-full max-h-48 object-cover rounded"
                    onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                  />
                </div>
              )}

              <div>
                <label className="block text-sm font-semibold mb-2">Content (HTML)</label>
                <textarea
                  value={editContent}
                  onChange={(e) => setEditContent(e.target.value)}
                  className="w-full border border-gray-300 rounded px-3 py-2 font-mono text-sm"
                  rows={10}
                  placeholder="Article content (required)"
                />
              </div>
            </div>

            <div className="sticky bottom-0 bg-gray-50 border-t border-gray-200 px-6 py-4 flex justify-end gap-3">
              <button
                onClick={() => setEditingArticle(null)}
                className="px-4 py-2 border border-gray-300 rounded hover:bg-gray-100"
              >
                Cancel
              </button>
              <button
                onClick={handleSave}
                disabled={saving}
                className="px-4 py-2 bg-red-700 text-white rounded hover:bg-red-800 disabled:opacity-50"
              >
                {saving ? 'Saving...' : 'Save'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
