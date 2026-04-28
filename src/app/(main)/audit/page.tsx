"use client";

import { redirect } from 'next/navigation';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';

const PAGE_SIZE = 20;

interface Article {
  id: number;
  title: string | null;
  source: string | null;
  content: string;
  status: 'pending' | 'approved' | 'rejected';
  created_at: string;
  category_name?: string;
}

interface Category {
  id: number;
  name: string;
}

interface Pagination {
  total: number;
  page: number;
  limit: number;
  total_pages: number;
}

const DEFAULT_PAGINATION: Pagination = {
  total: 0,
  page: 1,
  limit: PAGE_SIZE,
  total_pages: 0,
};

export default function AuditPage() {
  const [articles, setArticles] = useState<Article[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [auditingId, setAuditingId] = useState<number | null>(null);
  const [comment, setComment] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pagination, setPagination] = useState<Pagination>(DEFAULT_PAGINATION);

  const fetchAuditPage = useCallback(async (targetPage: number) => {
    setLoading(true);
    setError(null);

    try {
      const token = localStorage.getItem('token');
      if (!token) {
        redirect('/login');
        return;
      }

      const meResponse = await fetch('/api/auth/me', {
        headers: { 'Authorization': `Bearer ${token}` },
      });

      if (!meResponse.ok) {
        if (meResponse.status === 401) {
          localStorage.removeItem('token');
          redirect('/login');
        } else {
          throw new Error('Authentication failed');
        }
        return;
      }

      const userData = await meResponse.json();
      if (userData.data.role !== 'admin') {
        redirect('/');
        return;
      }

      const [articlesResponse, categoriesResponse] = await Promise.all([
        fetch(`/api/audit/pending?page=${targetPage}&limit=${PAGE_SIZE}`, {
          headers: { 'Authorization': `Bearer ${token}` },
        }),
        fetch('/api/categories'),
      ]);

      if (!articlesResponse.ok) {
        throw new Error('Failed to fetch articles');
      }

      const articlesData = await articlesResponse.json();
      const categoriesData = await categoriesResponse.json();

      const articlePayload = articlesData.data || {};
      const nextArticles = Array.isArray(articlePayload.data) ? articlePayload.data as Article[] : [];
      const nextPagination = articlePayload.pagination as Pagination | undefined;
      const normalizedPagination: Pagination = nextPagination
        ? {
            total: Number(nextPagination.total) || 0,
            page: Number(nextPagination.page) || targetPage,
            limit: Number(nextPagination.limit) || PAGE_SIZE,
            total_pages: Number(nextPagination.total_pages) || 0,
          }
        : DEFAULT_PAGINATION;

      if (normalizedPagination.total_pages > 0 && targetPage > normalizedPagination.total_pages) {
        setCurrentPage(normalizedPagination.total_pages);
        return;
      }

      if (normalizedPagination.total_pages === 0 && targetPage !== 1) {
        setCurrentPage(1);
        return;
      }

      setArticles(nextArticles);
      setPagination(normalizedPagination);
      setCategories(Array.isArray(categoriesData.data) ? categoriesData.data as Category[] : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchAuditPage(currentPage);
  }, [currentPage, fetchAuditPage]);

  const handleAudit = async (articleId: number, result: 'approved' | 'rejected') => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        redirect('/login');
        return;
      }

      const response = await fetch(`/api/audit/${articleId}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          result,
          comment,
          ...(selectedCategoryId ? { category_id: parseInt(selectedCategoryId, 10) } : {}),
        }),
      });

      if (!response.ok) {
        throw new Error('Audit failed');
      }

      setAuditingId(null);
      setComment('');
      setSelectedCategoryId('');
      await fetchAuditPage(currentPage);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    }
  };

  const handleClearAll = async () => {
    if (!window.confirm('确定要清空所有文章吗？此操作不可恢复！')) return;

    const token = localStorage.getItem('token');
    if (!token) {
      redirect('/login');
      return;
    }

    const response = await fetch('/api/articles', {
      method: 'DELETE',
      headers: { 'Authorization': `Bearer ${token}` },
    });

    if (!response.ok) {
      setError('Clear all articles failed');
      return;
    }

    setCurrentPage(1);
    await fetchAuditPage(1);
  };

  const toggleAuditPanel = (articleId: number) => {
    if (auditingId === articleId) {
      setAuditingId(null);
      setComment('');
      setSelectedCategoryId('');
    } else {
      setAuditingId(articleId);
      setComment('');
      setSelectedCategoryId('');
    }
  };

  const showingStart = pagination.total === 0 ? 0 : (pagination.page - 1) * pagination.limit + 1;
  const showingEnd = pagination.total === 0
    ? 0
    : Math.min(pagination.page * pagination.limit, pagination.total);

  if (loading) {
    return (
      <div className="container mx-auto px-4 md:px-6 lg:px-12 py-8">
        <div className="flex justify-center items-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-red-700"></div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="container mx-auto px-4 md:px-6 lg:px-12 py-8">
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded">
          <strong className="font-bold">Error: </strong>
          <span>{error}</span>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 md:px-6 lg:px-12 py-8">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold">Article Review</h1>
        <div className="flex gap-4 items-center">
          <button
            onClick={handleClearAll}
            className="text-sm px-3 py-1 bg-red-600 hover:bg-red-700 text-white rounded"
          >
            Clear All Articles
          </button>
          <Link href="/admin/categories" className="text-sm text-blue-600 hover:underline">
            Manage Categories
          </Link>
          <Link href="/admin/crawler" className="text-sm text-blue-600 hover:underline">
            Crawler Token
          </Link>
          <Link href="/" className="text-sm text-gray-600 hover:underline">
            ← Back to Home
          </Link>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow-md p-6">
        <div className="flex flex-col gap-2 mb-4 md:flex-row md:items-end md:justify-between">
          <h2 className="text-xl font-semibold">
            Pending Articles
            <span className="ml-2 text-sm font-normal text-gray-500">({pagination.total} total)</span>
          </h2>
          <div className="text-sm text-gray-500">
            Showing {showingStart}-{showingEnd} of {pagination.total}
          </div>
        </div>

        {articles.length === 0 ? (
          <div className="text-center py-8 text-gray-500">No pending articles</div>
        ) : (
          <div className="space-y-4">
            {articles.map((article) => (
              <div key={article.id} className="border border-gray-200 rounded-lg p-4 hover:shadow-sm transition-shadow">
                <div className="flex justify-between items-start mb-2">
                  <div>
                    {article.source && (
                      <p className="text-xs text-gray-400 mb-1">Source: {article.source}</p>
                    )}
                    <h3 className="text-lg font-medium">
                      {article.title || article.source || 'Untitled'}
                    </h3>
                  </div>
                  {article.category_name && (
                    <span className="bg-gray-100 text-gray-800 text-xs px-2 py-1 rounded ml-2 flex-shrink-0">
                      {article.category_name}
                    </span>
                  )}
                </div>

                <div className="text-sm text-gray-500 mb-4">
                  Created: {new Date(article.created_at).toLocaleString('en-US')}
                </div>

                <div className="flex gap-2">
                  <button
                    onClick={() => toggleAuditPanel(article.id)}
                    className="px-4 py-2 bg-gray-200 hover:bg-gray-300 rounded text-sm font-medium"
                  >
                    {auditingId === article.id ? 'Cancel' : 'Review'}
                  </button>
                  <Link
                    href={`/articles/${article.id}`}
                    target="_blank"
                    className="px-4 py-2 bg-blue-100 hover:bg-blue-200 rounded text-sm font-medium text-blue-800"
                  >
                    Read Full Article
                  </Link>
                </div>

                {auditingId === article.id && (
                  <div className="mt-4 pt-4 border-t border-gray-200">
                    <div className="mb-3">
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Assign Category
                        <span className="text-gray-400 font-normal ml-1">(optional)</span>
                      </label>
                      <select
                        value={selectedCategoryId}
                        onChange={(e) => setSelectedCategoryId(e.target.value)}
                        className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm"
                      >
                        <option value="">-- No category --</option>
                        {categories.map((cat) => (
                          <option key={cat.id} value={cat.id}>{cat.name}</option>
                        ))}
                      </select>
                    </div>

                    <div className="mb-3">
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Comment
                        <span className="text-gray-400 font-normal ml-1">(optional)</span>
                      </label>
                      <textarea
                        value={comment}
                        onChange={(e) => setComment(e.target.value)}
                        className="w-full border border-gray-300 rounded-md px-3 py-2"
                        rows={3}
                        placeholder="Enter review comment..."
                      />
                    </div>

                    <div className="flex gap-2">
                      <button
                        onClick={() => handleAudit(article.id, 'approved')}
                        className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded text-sm font-medium"
                      >
                        Approve
                      </button>
                      <button
                        onClick={() => handleAudit(article.id, 'rejected')}
                        className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded text-sm font-medium"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {pagination.total_pages > 1 && (
          <div className="mt-6 flex items-center justify-between border-t border-gray-200 pt-4">
            <div className="text-sm text-gray-500">
              Page {pagination.page} of {pagination.total_pages}
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
                disabled={pagination.page <= 1}
                className="px-4 py-2 rounded border border-gray-300 text-sm disabled:cursor-not-allowed disabled:opacity-50"
              >
                Previous
              </button>
              <button
                onClick={() => setCurrentPage((page) => Math.min(pagination.total_pages, page + 1))}
                disabled={pagination.page >= pagination.total_pages}
                className="px-4 py-2 rounded border border-gray-300 text-sm disabled:cursor-not-allowed disabled:opacity-50"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
