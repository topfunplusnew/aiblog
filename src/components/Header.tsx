'use client';

import Link from 'next/link';
import { useState, useEffect } from 'react';

export default function Header() {
	const [user, setUser] = useState<any>(null);
	const [loading, setLoading] = useState(true);

	useEffect(() => {
		const checkUser = async () => {
			try {
				const token = localStorage.getItem('token');
				if (token) {
					const response = await fetch('/api/auth/me', {
						headers: {
							Authorization: `Bearer ${token}`,
						},
					});

					if (response.ok) {
						const data = await response.json();
						setUser(data.data);
					} else {
						localStorage.removeItem('token');
					}
				}
			} catch (error) {
				console.error('Error checking user:', error);
				localStorage.removeItem('token');
			} finally {
				setLoading(false);
			}
		};

		checkUser();
	}, []);

	const handleLogout = () => {
		localStorage.removeItem('token');
		setUser(null);
	};

	if (loading) {
		return (
			<header className="border-b border-gray-200">
				<div className="bg-red-700 text-white py-2">
					<div className="max-w-6xl mx-auto px-4 flex justify-between items-center">
						<div className="flex items-center gap-4">
							<Link href="/" className="flex items-center">
								<img
									src="/logo/星尚logo 20210914-06.png"
									alt="星尚传媒集团"
									className="h-10"
								/>
							</Link>
						</div>
						<div className="flex items-center gap-4">
							<span className="text-sm">Loading...</span>
						</div>
					</div>
				</div>
			</header>
		);
	}

	return (
		<header className="border-b border-gray-200">
			<div className="bg-red-700 text-white py-2">
				<div className="max-w-6xl mx-auto px-4 flex justify-between items-center">
					<div className="flex items-center gap-4">
						<Link href="/" className="flex items-center">
							<img
								src="/logo/星尚logo 20210914-06.png"
								alt="星尚传媒集团"
								className="h-10"
							/>
						</Link>
					</div>
					<div className="flex items-center gap-4">
						{user ? (
							<>
								{user.role === 'admin' && (
									<Link
										href="/admin/audit"
										className="hover:underline text-sm"
									>
										Audit
									</Link>
								)}
								<span className="text-sm">
									Welcome, {user.username}
								</span>
								<button
									onClick={handleLogout}
									className="hover:underline text-sm cursor-pointer"
								>
									Log out
								</button>
							</>
						) : (
							<>
								<Link
									href="/subscribe"
									className="hover:underline text-sm"
								>
									Subscribe
								</Link>
								<Link
									href="/login"
									className="hover:underline text-sm"
								>
									Log in
								</Link>
							</>
						)}
					</div>
				</div>
			</div>
			<nav className="bg-white">
				<div className="max-w-6xl mx-auto px-4">
					<ul className="flex gap-8 py-4 overflow-x-auto">
						<li>
							<Link
								href="/"
								className="text-sm font-medium hover:text-red-700"
							>
								Home
							</Link>
						</li>
						<li>
							<Link
								href="/world"
								className="text-sm font-medium hover:text-red-700"
							>
								World
							</Link>
						</li>
						<li>
							<Link
								href="/business"
								className="text-sm font-medium hover:text-red-700"
							>
								Business
							</Link>
						</li>
						<li>
							<Link
								href="/technology"
								className="text-sm font-medium hover:text-red-700"
							>
								Technology
							</Link>
						</li>
						<li>
							<Link
								href="/culture"
								className="text-sm font-medium hover:text-red-700"
							>
								Culture
							</Link>
						</li>
						<li>
							<Link
								href="/opinion"
								className="text-sm font-medium hover:text-red-700"
							>
								Opinion
							</Link>
						</li>
					</ul>
				</div>
			</nav>
		</header>
	);
}
