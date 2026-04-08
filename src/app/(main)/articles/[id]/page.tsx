import Link from 'next/link';
import { dbOperations } from '@/lib/db';
import { NextArticleButton } from '@/components/NextArticleButton';

interface Article {
	id: number;
	title: string | null;
	source: string | null;
	content: string;
	category_id: number | null;
	category_name?: string | null;
	cover_image: string | null;
	created_at: string;
}

async function fetchArticle(id: string) {
	const articleId = parseInt(id);
	if (Number.isNaN(articleId)) {
		return null;
	}

	const article = dbOperations.article.findById(articleId);
	if (!article) {
		return null;
	}

	const category = article.category_id
		? dbOperations.category.findById(article.category_id)
		: null;

	return {
		...article,
		category_name: category?.name || null,
	};
}

async function fetchRelatedArticles(categoryId: number, excludeId: number) {
	const articles = dbOperations.article.getWithCategory({
		status: 'approved',
		categoryId,
	});

	// 按浏览次数降序排序，然后排除当前文章，取前3个
	return articles
		.filter((article) => article.id !== excludeId)
		.sort((a, b) => (b.view_count || 0) - (a.view_count || 0))
		.slice(0, 3);
}

async function fetchNextArticle(articleId: number, categoryId: number | null) {
	let articles: any[];

	// 如果没有分类，使用所有已发布文章
	if (!categoryId) {
		articles = dbOperations.article.getWithCategory({
			status: 'approved',
		});
	} else {
		// 同分类的文章
		articles = dbOperations.article.getWithCategory({
			status: 'approved',
			categoryId,
		});
	}

	// 按浏览次数降序排序
	const sorted = articles.sort((a, b) => (b.view_count || 0) - (a.view_count || 0));

	// 找到当前文章的位置
	const currentIndex = sorted.findIndex((a) => a.id === articleId);

	// 如果找到了，返回下一个；如果是最后一个，回到第一个
	if (currentIndex !== -1) {
		const nextIndex = (currentIndex + 1) % sorted.length;
		return sorted[nextIndex];
	}

	// 如果没找到（不应该发生），返回第一个
	return sorted[0] || null;
}

function ShareButtons() {
	return (
		<div className="flex gap-3">
			<button className="p-2 border border-gray-300 hover:bg-gray-100 transition-colors">
				<svg
					className="w-5 h-5"
					fill="currentColor"
					viewBox="0 0 24 24"
				>
					<path d="M24 4.557c-.883.392-1.832.656-2.828.775 1.017-.609 1.798-1.574 2.165-2.724-.951.564-2.005.974-3.127 1.195-.897-.957-2.178-1.555-3.594-1.555-3.179 0-5.515 2.966-4.797 6.045-4.091-.205-7.719-2.165-10.148-5.144-1.29 2.213-.669 5.108 1.523 6.574-.806-.026-1.566-.247-2.229-.616-.054 2.281 1.581 4.415 3.949 4.89-.693.188-1.452.232-2.224.084.626 1.956 2.444 3.379 4.6 3.419-2.07 1.623-4.678 2.348-7.29 2.04 2.179 1.397 4.768 2.212 7.548 2.212 9.142 0 14.307-7.721 13.995-14.646.962-.695 1.797-1.562 2.457-2.549z" />
				</svg>
			</button>
			<button className="p-2 border border-gray-300 hover:bg-gray-100 transition-colors">
				<svg
					className="w-5 h-5"
					fill="currentColor"
					viewBox="0 0 24 24"
				>
					<path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z" />
				</svg>
			</button>
			<button className="p-2 border border-gray-300 hover:bg-gray-100 transition-colors">
				<svg
					className="w-5 h-5"
					fill="currentColor"
					viewBox="0 0 24 24"
				>
					<path d="M20 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 4l-8 5-8-5V6l8 5 8-5v2z" />
				</svg>
			</button>
		</div>
	);
}

export default async function ArticlePage({
	params,
}: {
	params: Promise<{ id: string }>;
}) {
	const { id: articleId } = await params;
	const article = await fetchArticle(articleId);

	if (!article) {
		return (
			<div className="max-w-6xl mx-auto px-4 md:px-6 lg:px-12 py-16 text-center">
				<h1 className="text-3xl font-bold mb-4">Article not found</h1>
				<Link href="/" className="text-red-700 hover:underline">
					Back to Home
				</Link>
			</div>
		);
	}

	// 增加浏览次数
	dbOperations.article.incrementViewCount(article.id);

	const relatedArticles = article.category_id
		? await fetchRelatedArticles(article.category_id, article.id)
		: [];

	// 预加载下一篇文章ID
	const nextArticleId = await fetchNextArticle(article.id, article.category_id);

	return (
		<article>
			<header className="max-w-6xl mx-auto px-4 md:px-6 lg:px-12 pt-8 pb-4">
				<Link
					href="/"
					className="text-sm text-gray-600 hover:text-red-700 mb-6 inline-block"
				>
					← Back to Home
				</Link>

				{/* 分类标签 */}
				{article.category_name && (
					<div className="flex items-center gap-2 mb-4">
						<span className="text-sm font-semibold uppercase tracking-wider text-red-700">
							{article.category_name}
						</span>
					</div>
				)}

				{/* 来源作为主标题展示 */}
				{article.source && (
					<p className="text-base text-gray-500 mb-3">
						Source: {article.source}
					</p>
				)}

				<h1 className="text-3xl md:text-4xl lg:text-5xl font-bold mb-6 leading-tight">
					{article.title || article.source || 'Untitled'}
				</h1>

				{/* 元信息栏：发布时间 */}
				<div className="flex items-center justify-between flex-wrap gap-4 text-sm text-gray-600 border-t border-b border-gray-200 py-4">
					<div className="flex items-center gap-4">
						<span>
							{new Date(article.created_at).toLocaleDateString(
								'en-US',
								{
									month: 'short',
									day: 'numeric',
									year: 'numeric',
								},
							)}
						</span>
					</div>
				</div>
			</header>

			{/* 封面图 */}
			{article.cover_image && (
				<div className="max-w-6xl mx-auto px-4 md:px-6 lg:px-12 mb-8">
					<div className="aspect-[16/9] bg-gray-100">
						<img
							src={article.cover_image}
							alt={
								article.title ||
								article.source ||
								'Article cover'
							}
							className="w-full h-full object-cover"
						/>
					</div>
				</div>
			)}

			{/* 正文内容 */}
			<div className="max-w-6xl mx-auto px-4 md:px-6 lg:px-12 pb-12">
				<div
					className="prose prose-lg max-w-none"
					dangerouslySetInnerHTML={{
						__html: article.content
							.replace(
								/<h2/g,
								'<h2 class="text-2xl font-bold mt-8 mb-4"',
							)
							.replace(
								/<p/g,
								'<p class="mb-4 text-gray-700 leading-relaxed text-justify"',
							)
							.replace(
								/<img/g,
								'<img class="w-full h-auto rounded-lg my-4"',
							),
					}}
				/>
			</div>

			{/* 相关文章推荐 */}
			{relatedArticles.length > 0 && (
				<div className="max-w-6xl mx-auto px-4 md:px-6 lg:px-12 py-12 border-t border-gray-200">
					<h2 className="text-2xl font-bold mb-8">
						More
						{article.category_name
							? ` ${article.category_name}`
							: ''}{' '}
						Articles
					</h2>
					<div className="grid grid-cols-1 md:grid-cols-3 gap-8">
						{relatedArticles.map((related) => (
							<Link
								key={related.id}
								href={`/articles/${related.id}`}
								className="group"
							>
								<article>
									{related.cover_image && (
										<div className="aspect-[4/3] bg-gray-100 overflow-hidden mb-4">
											<img
												src={related.cover_image}
												alt={
													related.title ||
													related.source ||
													'Article cover'
												}
												className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
											/>
										</div>
									)}
									{related.source && (
										<span className="text-xs text-gray-400 block mb-1">
											Source: {related.source}
										</span>
									)}
									<h3 className="text-lg font-bold group-hover:text-red-700 transition-colors">
										{related.title ||
											related.source ||
											'Untitled'}
									</h3>
								</article>
							</Link>
						))}
					</div>
				</div>
			)}

			{/* "What to Read Next"按钮 */}
			<NextArticleButton nextArticle={nextArticleId} />
		</article>
	);
}
