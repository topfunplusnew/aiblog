import { dbOperations } from '@/lib/db';

export async function GET(
	request: Request,
	{ params }: { params: Promise<{ id: string }> }
) {
	try {
		const { id } = await params;
		const articleId = parseInt(id);

		if (Number.isNaN(articleId)) {
			return Response.json(
				{ error: 'Invalid article ID' },
				{ status: 400 }
			);
		}

		const article = dbOperations.article.findById(articleId);
		if (!article) {
			return Response.json(
				{ error: 'Article not found' },
				{ status: 404 }
			);
		}

		let articles: any[];

		// 如果没有分类，使用所有已发布文章
		if (!article.category_id) {
			articles = dbOperations.article.getWithCategory({
				status: 'approved',
			});
		} else {
			// 同分类的文章
			articles = dbOperations.article.getWithCategory({
				status: 'approved',
				categoryId: article.category_id,
			});
		}

		// 按浏览次数降序排序
		const sorted = articles.sort((a, b) => (b.view_count || 0) - (a.view_count || 0));

		// 找到当前文章的位置
		const currentIndex = sorted.findIndex((a) => a.id === articleId);

		// 如果找到了，返回下一个；如果是最后一个，回到第一个
		if (currentIndex !== -1) {
			const nextIndex = (currentIndex + 1) % sorted.length;
			const nextArticle = sorted[nextIndex];
			return Response.json(nextArticle);
		}

		// 如果没找到（不应该发生），返回第一个
		return Response.json(sorted[0] || article);
	} catch (error) {
		console.error('Error fetching recommended article:', error);
		return Response.json(
			{ error: 'Internal server error' },
			{ status: 500 }
		);
	}
}
