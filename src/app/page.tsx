import Link from 'next/link';

export const dynamic = 'force-dynamic';

interface Article {
  id: number;
  title: string;
  subtitle: string;
  category: string;
  reading_time: number;
  cover_image: string;
}

async function fetchArticles(): Promise<Article[]> {
  const res = await fetch('http://localhost:3000/api/articles?status=approved');
  const data = await res.json();
  return data.data.data || [];
}

function ArticleCard({ article }: { article: Article }) {
  return (
    <Link href={`/articles/${article.id}`} className="group">
      <article className="border-b border-gray-200 pb-8 mb-8 last:border-b-0 last:pb-0 last:mb-0">
        <div className="flex flex-col md:flex-row gap-6">
          <div className="flex-1 order-2 md:order-1">
            <div className="flex items-center gap-2 mb-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-red-700">
                {article.category}
              </span>
            </div>
            <h2 className="text-xl md:text-2xl font-bold mb-3 group-hover:text-red-700 transition-colors">
              {article.title}
            </h2>
            <p className="text-gray-600 mb-3 line-clamp-2">
              {article.subtitle}
            </p>
            <div className="text-sm text-gray-500">
              {article.reading_time} min read
            </div>
          </div>
          <div className="w-full md:w-64 flex-shrink-0 order-1 md:order-2">
            <div className="aspect-[4/3] bg-gray-100 overflow-hidden">
              <img
                src={article.cover_image}
                alt={article.title}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
              />
            </div>
          </div>
        </div>
      </article>
    </Link>
  );
}

function FeaturedArticle({ article }: { article: Article }) {
  return (
    <Link href={`/articles/${article.id}`} className="group">
      <article className="border-b border-gray-200 pb-12 mb-12">
        <div className="mb-6">
          <div className="aspect-[16/9] bg-gray-100 overflow-hidden">
            <img
              src={article.cover_image}
              alt={article.title}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            />
          </div>
        </div>
        <div className="max-w-3xl">
          <div className="flex items-center gap-2 mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-red-700">
              {article.category}
            </span>
          </div>
          <h1 className="text-3xl md:text-4xl lg:text-5xl font-bold mb-4 group-hover:text-red-700 transition-colors">
            {article.title}
          </h1>
          <p className="text-lg text-gray-600 mb-4">
            {article.subtitle}
          </p>
          <div className="text-sm text-gray-500">
            {article.reading_time} min read
          </div>
        </div>
      </article>
    </Link>
  );
}

function SectionHeader({ title }: { title: string }) {
  return (
    <div className="border-t-4 border-black pt-4 mb-6">
      <h2 className="text-2xl font-bold">{title}</h2>
    </div>
  );
}

export default async function Home() {
  const articles = await fetchArticles();
  const featuredArticle = articles[0];
  const regularArticles = articles.slice(1);

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      {featuredArticle && <FeaturedArticle article={featuredArticle} />}

      <SectionHeader title="Latest Stories" />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-12">
        <div className="lg:col-span-2">
          {regularArticles.slice(0, 3).map((article: Article) => (
            <ArticleCard key={article.id} article={article} />
          ))}
        </div>

        <div className="lg:col-span-1">
          <div className="bg-gray-50 p-6 mb-8">
            <SectionHeader title="Most Read" />
            <ul className="space-y-4">
              {regularArticles.slice(3).map((article: Article, index: number) => (
                <li key={article.id}>
                  <Link
                    href={`/articles/${article.id}`}
                    className="group flex gap-4"
                  >
                    <span className="text-3xl font-bold text-gray-300 font-serif">
                      {index + 1}
                    </span>
                    <div>
                      <span className="text-xs font-semibold uppercase tracking-wider text-red-700 block mb-1">
                        {article.category}
                      </span>
                      <h3 className="font-medium group-hover:text-red-700 transition-colors line-clamp-2">
                        {article.title}
                      </h3>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="bg-gray-900 text-white p-6">
            <h3 className="text-xl font-bold mb-3 font-serif">
              Subscribe Now
            </h3>
            <p className="text-gray-300 mb-4 text-sm">
              Get unlimited access to all our articles, podcasts,
              and special reports.
            </p>
            <Link
              href="/subscribe"
              className="inline-block bg-red-700 hover:bg-red-800 text-white font-semibold px-6 py-3 transition-colors"
            >
              Subscribe
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
