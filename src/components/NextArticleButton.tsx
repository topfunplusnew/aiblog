'use client';

import { useRouter } from 'next/navigation';

interface NextArticle {
	id: number;
	title: string | null;
	source: string | null;
}

export function NextArticleButton({ nextArticle }: { nextArticle: NextArticle | null }) {
	const router = useRouter();

	if (!nextArticle) {
		return null;
	}

	const handleGetNext = () => {
		router.push(`/articles/${nextArticle.id}`);
	};

	// 获取显示文本（标题优先，没有则用来源）
	const displayText = nextArticle.title || nextArticle.source || 'Next Article';

	// 限制文本长度，超过长度则用...省略
	const maxLength = 60;
	const truncatedText = displayText.length > maxLength
		? displayText.substring(0, maxLength) + '...'
		: displayText;

	return (
		<div className="max-w-6xl mx-auto px-4 md:px-6 lg:px-12 py-12 border-t border-gray-200">
			<div className="flex items-center justify-between gap-6">
				{/* 左侧：下一篇文章标题缩略 */}
				<div className="flex-1 min-w-0">
					<p className="text-sm text-gray-600 mb-2">What to Read Next</p>
					<p className="text-lg font-semibold text-gray-900 truncate hover:text-red-700 transition-colors cursor-pointer" onClick={handleGetNext}>
						{truncatedText}
					</p>
				</div>

				{/* 右侧：按钮 */}
				<button
					onClick={handleGetNext}
					className="flex-shrink-0 px-6 py-3 bg-red-700 text-white font-semibold hover:bg-red-800 transition-colors rounded whitespace-nowrap"
				>
					Read →
				</button>
			</div>
		</div>
	);
}
