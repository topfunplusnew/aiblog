import Link from 'next/link';
import { dbOperations } from '@/lib/db';

const PAGE_SIZE = 9; // 每页文章数，3×3 网格

interface Article {
  id: number;
  title: string | null;
  source: string | null;
  category_name: string | null;
  cover_image: string | null;
  created_at: string;
}

interface PageProps {
  searchParams: Promise<{
    category_id?: string;
    q?: string;
    page?: string;
  }>;
}

async function fetchArticles(params: {
  categoryId?: string;
  q?: string;
  page: number;
}) {
  const articles = dbOperations.article.getWithCategory({
    status: 'approved',
    categoryId: params.categoryId ? parseInt(params.categoryId) : undefined,
    searchQuery: params.q,
  });

  const total = articles.length;
  const start = (params.page - 1) * PAGE_SIZE;
  const paginatedArticles = articles.slice(start, start + PAGE_SIZE);

  return {
    articles: paginatedArticles as Article[],
    pagination: {
      total,
      page: params.page,
      limit: PAGE_SIZE,
      total_pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    },
  };
}

// ── 单篇文章卡片：上图下文 ──────────────────────────────────────────────────
function ArticleCard({ article }: { article: Article }) {
  return (
    <Link href={`/articles/${article.id}`} className="group flex flex-col bg-white border border-gray-100 rounded-lg overflow-hidden hover:shadow-md transition-shadow duration-200">
      {/* 封面图 */}
      <div className="aspect-[16/9] bg-gray-100 overflow-hidden flex-shrink-0">
        {article.cover_image ? (
          <img
            src={article.cover_image}
            alt={article.title || article.source || 'Article cover'}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-gray-100 to-gray-200">
            <svg className="w-10 h-10 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
          </div>
        )}
      </div>

      {/* 文章信息 */}
      <div className="flex flex-col flex-1 p-4 gap-2">
        {/* 分类标签 */}
        {article.category_name && (
          <span className="text-xs font-semibold uppercase tracking-wider text-red-700">
            {article.category_name}
          </span>
        )}

        {/* 标题 / 来源作为主标识 */}
        <h2 className="font-bold text-base leading-snug group-hover:text-red-700 transition-colors line-clamp-2">
          {article.title || article.source || 'Untitled'}
        </h2>

        {/* 来源 + 日期 */}
        <div className="flex items-center gap-2 text-xs text-gray-400 mt-auto pt-2 border-t border-gray-50">
          {article.source && (
            <span className="truncate">{article.source}</span>
          )}
          {article.source && <span>·</span>}
          <span className="flex-shrink-0">
            {new Date(article.created_at).toLocaleDateString('en-US', {
              month: 'short', day: 'numeric', year: 'numeric',
            })}
          </span>
        </div>
      </div>
    </Link>
  );
}

// ── 分页控件 ────────────────────────────────────────────────────────────────
function Pagination({
  currentPage,
  totalPages,
  baseParams,
}: {
  currentPage: number;
  totalPages: number;
  baseParams: Record<string, string>;
}) {
  if (totalPages <= 1) return null;

  const buildUrl = (page: number) => {
    const p = new URLSearchParams({ ...baseParams, page: String(page) });
    return `/?${p.toString()}`;
  };

  // 显示当前页前后各 2 页
  const pages: number[] = [];
  for (let i = Math.max(1, currentPage - 2); i <= Math.min(totalPages, currentPage + 2); i++) {
    pages.push(i);
  }

  return (
    <nav className="flex items-center justify-center gap-1 mt-10" aria-label="Pagination">
      {/* Prev */}
      {currentPage > 1 ? (
        <Link
          href={buildUrl(currentPage - 1)}
          className="px-3 py-2 text-sm rounded border border-gray-200 hover:bg-gray-50 text-gray-600"
        >
          ← Prev
        </Link>
      ) : (
        <span className="px-3 py-2 text-sm rounded border border-gray-100 text-gray-300 cursor-not-allowed">← Prev</span>
      )}

      {/* 首页省略号 */}
      {pages[0] > 1 && (
        <>
          <Link href={buildUrl(1)} className="px-3 py-2 text-sm rounded border border-gray-200 hover:bg-gray-50">1</Link>
          {pages[0] > 2 && <span className="px-2 text-gray-400">…</span>}
        </>
      )}

      {/* 页码 */}
      {pages.map((p) => (
        <Link
          key={p}
          href={buildUrl(p)}
          className={`px-3 py-2 text-sm rounded border transition-colors ${
            p === currentPage
              ? 'bg-red-600 text-white border-red-600'
              : 'border-gray-200 hover:bg-gray-50 text-gray-700'
          }`}
        >
          {p}
        </Link>
      ))}

      {/* 末页省略号 */}
      {pages[pages.length - 1] < totalPages && (
        <>
          {pages[pages.length - 1] < totalPages - 1 && <span className="px-2 text-gray-400">…</span>}
          <Link href={buildUrl(totalPages)} className="px-3 py-2 text-sm rounded border border-gray-200 hover:bg-gray-50">{totalPages}</Link>
        </>
      )}

      {/* Next */}
      {currentPage < totalPages ? (
        <Link
          href={buildUrl(currentPage + 1)}
          className="px-3 py-2 text-sm rounded border border-gray-200 hover:bg-gray-50 text-gray-600"
        >
          Next →
        </Link>
      ) : (
        <span className="px-3 py-2 text-sm rounded border border-gray-100 text-gray-300 cursor-not-allowed">Next →</span>
      )}
    </nav>
  );
}

// ── 页面主体 ────────────────────────────────────────────────────────────────
export default async function Home({ searchParams }: PageProps) {
  const { category_id, q, page: pageStr } = await searchParams;
  const currentPage = Math.max(1, parseInt(pageStr || '1'));

  const { articles, pagination } = await fetchArticles({
    categoryId: category_id,
    q,
    page: currentPage,
  });

  // 将当前过滤条件传给分页组件，使翻页时保留搜索/分类状态
  const baseParams: Record<string, string> = {};
  if (category_id) baseParams.category_id = category_id;
  if (q) baseParams.q = q;

  return (
    <div className="max-w-6xl mx-auto px-4 md:px-6 lg:px-12 py-8">
      {/* 页面标题行 */}
      <div className="border-t-4 border-black pt-4 mb-8 flex items-baseline justify-between">
        <h1 className="text-2xl font-bold">
          {q ? `Search: "${q}"` : 'Latest Stories'}
        </h1>
        {pagination.total > 0 && (
          <span className="text-sm text-gray-400">
            {pagination.total} article{pagination.total !== 1 ? 's' : ''}
          </span>
        )}
      </div>

      {/* 无结果提示 */}
      {articles.length === 0 && (
        <div className="text-center py-20 text-gray-400">
          <svg className="w-12 h-12 mx-auto mb-4 text-gray-200" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <p className="text-lg">No articles found</p>
          {q && (
            <Link href="/" className="mt-3 inline-block text-sm text-red-600 hover:underline">
              Clear search
            </Link>
          )}
        </div>
      )}

      {/* 文章网格：3 列 */}
      {articles.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {articles.map((article) => (
            <ArticleCard key={article.id} article={article} />
          ))}
        </div>
      )}

      {/* 分页 */}
      <Pagination
        currentPage={currentPage}
        totalPages={pagination.total_pages}
        baseParams={baseParams}
      />
    </div>
  );
}
