"use client";

import { redirect } from 'next/navigation';
import { useEffect, useState } from 'react';
import Link from 'next/link';

interface Article {
  id: number;
  title: string;
  subtitle: string | null;
  content: string;
  status: 'pending' | 'approved' | 'rejected';
  submit_time: string;
  category_name?: string;
}

interface AuditLog {
  id: number;
  article_id: number;
  auditor_id: number;
  audit_result: 'approved' | 'rejected';
  audit_comment: string | null;
  audit_time: string;
}

export default function AuditPage() {
  const [articles, setArticles] = useState<Article[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [auditingId, setAuditingId] = useState<number | null>(null);
  const [comment, setComment] = useState('');

  useEffect(() => {
    checkAuthAndFetchArticles();
  }, []);

  const checkAuthAndFetchArticles = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        redirect('/login');
        return;
      }

      // Check if user is admin
      const meResponse = await fetch('/api/auth/me', {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (!meResponse.ok) {
        if (meResponse.status === 401) {
          localStorage.removeItem('token');
          redirect('/login');
        } else {
          throw new Error('Failed to check user role');
        }
        return;
      }

      const userData = await meResponse.json();
      if (userData.data.role !== 'admin') {
        redirect('/');
        return;
      }

      // Fetch pending articles
      const articlesResponse = await fetch('/api/audit/pending', {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (!articlesResponse.ok) {
        throw new Error('Failed to fetch articles');
      }

      const articlesData = await articlesResponse.json();
      setArticles(articlesData.data || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An unknown error occurred');
    } finally {
      setLoading(false);
    }
  };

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
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to submit audit');
      }

      // Refresh articles list
      checkAuthAndFetchArticles();
      setAuditingId(null);
      setComment('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An unknown error occurred');
    }
  };

  if (loading) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="flex justify-center items-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-red-700"></div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded" role="alert">
          <strong className="font-bold">Error:</strong>
          <span className="block sm:inline"> {error}</span>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold">Article Audit</h1>
        <Link href="/" className="text-blue-600 hover:underline">
          Back to Home
        </Link>
      </div>

      <div className="bg-white rounded-lg shadow-md p-6">
        <h2 className="text-xl font-semibold mb-4">Pending Articles</h2>
        
        {articles.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            No pending articles to audit
          </div>
        ) : (
          <div className="space-y-4">
            {articles.map((article) => (
              <div key={article.id} className="border border-gray-200 rounded-lg p-4 hover:shadow-sm transition-shadow">
                <div className="flex justify-between items-start mb-2">
                  <h3 className="text-lg font-medium">{article.title}</h3>
                  {article.category_name && (
                    <span className="bg-gray-100 text-gray-800 text-xs px-2 py-1 rounded">
                      {article.category_name}
                    </span>
                  )}
                </div>
                
                {article.subtitle && (
                  <p className="text-gray-600 mb-2">{article.subtitle}</p>
                )}
                
                <div className="text-sm text-gray-500 mb-4">
                  Submitted: {new Date(article.submit_time).toLocaleString()}
                </div>
                
                <div className="flex gap-2">
                  <button
                    onClick={() => setAuditingId(auditingId === article.id ? null : article.id)}
                    className="px-4 py-2 bg-gray-200 hover:bg-gray-300 rounded text-sm font-medium"
                  >
                    {auditingId === article.id ? 'Cancel' : 'Audit'}
                  </button>
                  
                  <Link
                    href={`/articles/${article.id}`}
                    target="_blank"
                    className="px-4 py-2 bg-blue-100 hover:bg-blue-200 rounded text-sm font-medium text-blue-800"
                  >
                    View Article
                  </Link>
                </div>
                
                {auditingId === article.id && (
                  <div className="mt-4 pt-4 border-t border-gray-200">
                    <div className="mb-3">
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Audit Comment
                      </label>
                      <textarea
                        value={comment}
                        onChange={(e) => setComment(e.target.value)}
                        className="w-full border border-gray-300 rounded-md px-3 py-2"
                        rows={3}
                        placeholder="Enter your audit comment..."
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
      </div>
    </div>
  );
}
