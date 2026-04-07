'use client';

import Link from 'next/link';
import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';

interface Category {
	id: number;
	name: string;
}

export default function Header() {
	const router = useRouter();
	const [user, setUser] = useState<{ role: string; username: string } | null>(
		null,
	);
	const [categories, setCategories] = useState<Category[]>([]);
	const [searchOpen, setSearchOpen] = useState(false);
	const [searchQuery, setSearchQuery] = useState('');
	const searchInputRef = useRef<HTMLInputElement>(null);

	useEffect(() => {
		// 验证管理员 token
		const checkAdmin = async () => {
			try {
				const token = localStorage.getItem('token');
				if (token) {
					const res = await fetch('/api/auth/me', {
						headers: { Authorization: `Bearer ${token}` },
					});
					if (res.ok) {
						const data = await res.json();
						setUser(data.data);
					} else {
						localStorage.removeItem('token');
					}
				}
			} catch {
				localStorage.removeItem('token');
			}
		};

		// 动态加载分类
		const fetchCategories = async () => {
			try {
				const res = await fetch('/api/categories');
				if (res.ok) {
					const data = await res.json();
					setCategories(data.data || []);
				}
			} catch {
				/* 分类加载失败时导航只显示 Home */
			}
		};

		checkAdmin();
		fetchCategories();
	}, []);

	// 打开搜索框时自动聚焦
	useEffect(() => {
		if (searchOpen) {
			searchInputRef.current?.focus();
		}
	}, [searchOpen]);

	const handleLogout = () => {
		localStorage.removeItem('token');
		setUser(null);
	};

	const handleSearch = (e: React.FormEvent) => {
		e.preventDefault();
		const q = searchQuery.trim();
		setSearchOpen(false);
		setSearchQuery('');
		router.push(q ? `/?q=${encodeURIComponent(q)}` : '/');
	};

	// ESC 关闭搜索框
	const handleSearchKeyDown = (e: React.KeyboardEvent) => {
		if (e.key === 'Escape') {
			setSearchOpen(false);
			setSearchQuery('');
		}
	};

	return (
		<header className="border-b border-gray-200">
			{/* ── 顶部栏 ── */}
			<div className="bg-red-700 text-white py-2">
				<div className="max-w-6xl mx-auto px-4 md:px-6 lg:px-12 flex justify-between items-center gap-4">
					{/* Logo */}
					<Link href="/" className="flex items-center flex-shrink-0">
						<img
							src="/logo/xingshang-logo.png"
							alt="Logo"
							className="h-10"
						/>
					</Link>

					{/* 右侧：搜索 + 管理员操作 */}
					<div className="flex items-center gap-3">
						{/* 搜索区域 */}
						<div className="relative flex items-center">
							{searchOpen ? (
								<form
									onSubmit={handleSearch}
									className="flex items-center"
								>
									<input
										ref={searchInputRef}
										type="text"
										value={searchQuery}
										onChange={(e) =>
											setSearchQuery(e.target.value)
										}
										onKeyDown={handleSearchKeyDown}
										placeholder="Search articles..."
										className="w-48 sm:w-64 bg-red-800 text-white placeholder-red-300 border border-red-500 rounded-l px-3 py-1 text-sm focus:outline-none focus:border-white"
									/>
									<button
										type="submit"
										className="bg-red-800 border border-red-500 border-l-0 rounded-r px-3 py-1 hover:bg-red-900 transition-colors"
										aria-label="Search"
									>
										<svg
											className="w-4 h-4"
											fill="none"
											stroke="currentColor"
											viewBox="0 0 24 24"
										>
											<path
												strokeLinecap="round"
												strokeLinejoin="round"
												strokeWidth={2}
												d="M21 21l-4.35-4.35M17 11A6 6 0 115 11a6 6 0 0112 0z"
											/>
										</svg>
									</button>
									<button
										type="button"
										onClick={() => {
											setSearchOpen(false);
											setSearchQuery('');
										}}
										className="ml-1 p-1 hover:text-red-200 transition-colors text-xs"
										aria-label="Close search"
									>
										✕
									</button>
								</form>
							) : (
								<button
									onClick={() => setSearchOpen(true)}
									className="p-1.5 hover:text-red-200 transition-colors"
									aria-label="Open search"
								>
									<svg
										className="w-5 h-5"
										fill="none"
										stroke="currentColor"
										viewBox="0 0 24 24"
									>
										<path
											strokeLinecap="round"
											strokeLinejoin="round"
											strokeWidth={2}
											d="M21 21l-4.35-4.35M17 11A6 6 0 115 11a6 6 0 0112 0z"
										/>
									</svg>
								</button>
							)}
						</div>

						{/* 管理员操作（仅登录后显示） */}
						{user?.role === 'admin' && (
							<div className="flex items-center gap-3 border-l border-red-500 pl-3">
								<Link
									href="/audit"
									className="text-base font-bold hover:underline whitespace-nowrap"
								>
									Review
								</Link>
								<Link
									href="/admin/articles"
									className="text-base font-bold hover:underline whitespace-nowrap"
								>
									Manage
								</Link>
								<Link
									href="/admin/categories"
									className="text-base font-bold hover:underline whitespace-nowrap"
								>
									Categories
								</Link>
								<Link
									href="/admin/crawler"
									className="text-base font-bold hover:underline whitespace-nowrap"
								>
									Crawler
								</Link>
								<button
									onClick={handleLogout}
									className="text-base font-bold hover:underline cursor-pointer"
								>
									Sign Out
								</button>
							</div>
						)}
					</div>
				</div>
			</div>

			{/* ── 导航栏：Home + 动态分类 ── */}
			<nav className="bg-white">
				<div className="max-w-6xl mx-auto px-4 md:px-6 lg:px-12">
					<ul className="flex gap-6 py-3 overflow-x-auto scrollbar-none">
						<li>
							<Link
								href="/"
								className="text-[1.5rem] font-bold hover:text-red-700 whitespace-nowrap"
							>
								Home
							</Link>
						</li>
						{categories.map((cat) => (
							<li key={cat.id}>
								<Link
									href={`/?category_id=${cat.id}`}
									className="text-[1.5rem] font-bold hover:text-red-700 whitespace-nowrap"
								>
									{cat.name}
								</Link>
							</li>
						))}
					</ul>
				</div>
			</nav>
		</header>
	);
}
