"use client";

import { redirect } from 'next/navigation';
import { useEffect, useState } from 'react';
import Link from 'next/link';

const DEFAULT_BOT_NAME = 'tmtpost_ingest';

export default function CrawlerAdminPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [botName, setBotName] = useState(DEFAULT_BOT_NAME);
  const [generating, setGenerating] = useState(false);
  const [copying, setCopying] = useState(false);
  const [generatedToken, setGeneratedToken] = useState('');
  const [generatedBotName, setGeneratedBotName] = useState('');

  useEffect(() => {
    checkAuth();
  }, []);

  const getToken = () => localStorage.getItem('token');

  const checkAuth = async () => {
    try {
      const token = getToken();
      if (!token) {
        redirect('/login');
        return;
      }

      const meRes = await fetch('/api/auth/me', {
        headers: { Authorization: `Bearer ${token}` },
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
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  };

  const handleGenerate = async () => {
    if (!botName.trim()) {
      setError('Bot name is required');
      return;
    }

    setGenerating(true);
    setError(null);

    try {
      const res = await fetch('/api/auth/bot-token', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${getToken()}`,
        },
        body: JSON.stringify({ bot_name: botName.trim() }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || data.message || 'Failed to generate bot token');
      }

      setGeneratedBotName(data.data.bot_name);
      setGeneratedToken(data.data.bot_token);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setGenerating(false);
    }
  };

  const handleCopy = async () => {
    if (!generatedToken) return;

    try {
      setCopying(true);
      await navigator.clipboard.writeText(generatedToken);
    } catch {
      setError('Copy failed, please copy it manually');
    } finally {
      window.setTimeout(() => setCopying(false), 1200);
    }
  };

  if (loading) {
    return (
      <div className="container mx-auto px-4 md:px-6 lg:px-12 py-8 flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-red-700"></div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 md:px-6 lg:px-12 py-8 max-w-3xl">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold">Crawler Token</h1>
        <div className="flex gap-4">
          <Link href="/audit" className="text-sm text-blue-600 hover:underline">
            Article Review
          </Link>
          <Link href="/admin/categories" className="text-sm text-blue-600 hover:underline">
            Manage Categories
          </Link>
          <Link href="/" className="text-sm text-gray-600 hover:underline">
            ← Back to Home
          </Link>
        </div>
      </div>

      {error && (
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4">
          <strong>Error: </strong>{error}
          <button onClick={() => setError(null)} className="ml-2 underline text-sm">
            Dismiss
          </button>
        </div>
      )}

      <div className="bg-white rounded-lg shadow-md p-6 mb-6">
        <h2 className="text-lg font-semibold mb-4">Generate Bot Token</h2>
        <p className="text-sm text-gray-600 mb-4">
          Generate a dedicated bot token for the crawler container. The latest generated token should be placed in
          <code className="mx-1 rounded bg-gray-100 px-1.5 py-0.5 text-xs">CRAWLER_BOT_TOKEN</code>
          in
          <code className="ml-1 rounded bg-gray-100 px-1.5 py-0.5 text-xs">.env.production</code>.
        </p>

        <div className="flex gap-3">
          <input
            type="text"
            value={botName}
            onChange={(e) => setBotName(e.target.value)}
            className="flex-1 border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
            placeholder="Bot name"
          />
          <button
            onClick={handleGenerate}
            disabled={generating || !botName.trim()}
            className="px-5 py-2 bg-red-600 hover:bg-red-700 text-white rounded-md text-sm font-medium disabled:opacity-50"
          >
            {generating ? 'Generating...' : 'Generate'}
          </button>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow-md p-6">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-lg font-semibold">Latest Token</h2>
          <button
            onClick={handleCopy}
            disabled={!generatedToken}
            className="px-4 py-2 bg-gray-900 hover:bg-black text-white rounded-md text-sm font-medium disabled:opacity-50"
          >
            {copying ? 'Copied' : 'Copy Token'}
          </button>
        </div>

        {generatedToken ? (
          <div className="space-y-3">
            <div className="text-sm text-gray-600">
              Bot name:
              <span className="ml-2 rounded bg-gray-100 px-2 py-1 font-medium text-gray-900">
                {generatedBotName}
              </span>
            </div>

            <textarea
              readOnly
              value={generatedToken}
              className="w-full min-h-40 border border-gray-300 rounded-md px-3 py-2 text-sm font-mono text-gray-800 bg-gray-50"
            />

            <div className="rounded-md bg-gray-50 border border-gray-200 px-4 py-3">
              <p className="text-xs text-gray-500 mb-2">Example .env.production entry</p>
              <code className="block text-xs break-all text-gray-700">
                CRAWLER_BOT_TOKEN={generatedToken}
              </code>
            </div>
          </div>
        ) : (
          <p className="text-sm text-gray-500">No token generated in this session yet.</p>
        )}
      </div>
    </div>
  );
}
