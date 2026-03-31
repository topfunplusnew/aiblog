import Link from 'next/link';

export default function Footer() {
	return (
		<footer className="bg-gray-900 text-gray-300 mt-16">
			<div className="max-w-6xl mx-auto px-4 py-12">
				<div className="grid grid-cols-1 md:grid-cols-4 gap-8">
					<div>
						<h3 className="text-white font-serif text-xl font-bold mb-4">
							星尚传敏集团
						</h3>
						<p className="text-sm">
							Intelligent insights for the modern world
						</p>
					</div>
					<div>
						<h4 className="text-white font-semibold mb-4">
							Sections
						</h4>
						<ul className="space-y-2 text-sm">
							<li>
								<Link
									href="/world"
									className="hover:text-white"
								>
									World
								</Link>
							</li>
							<li>
								<Link
									href="/business"
									className="hover:text-white"
								>
									Business
								</Link>
							</li>
							<li>
								<Link
									href="/technology"
									className="hover:text-white"
								>
									Technology
								</Link>
							</li>
							<li>
								<Link
									href="/culture"
									className="hover:text-white"
								>
									Culture
								</Link>
							</li>
						</ul>
					</div>
					<div>
						<h4 className="text-white font-semibold mb-4">
							Company
						</h4>
						<ul className="space-y-2 text-sm">
							<li>
								<Link
									href="/about"
									className="hover:text-white"
								>
									About
								</Link>
							</li>
							<li>
								<Link
									href="/careers"
									className="hover:text-white"
								>
									Careers
								</Link>
							</li>
							<li>
								<Link
									href="/contact"
									className="hover:text-white"
								>
									Contact
								</Link>
							</li>
						</ul>
					</div>
					<div>
						<h4 className="text-white font-semibold mb-4">Legal</h4>
						<ul className="space-y-2 text-sm">
							<li>
								<Link
									href="/privacy"
									className="hover:text-white"
								>
									Privacy Policy
								</Link>
							</li>
							<li>
								<Link
									href="/terms"
									className="hover:text-white"
								>
									Terms of Use
								</Link>
							</li>
						</ul>
					</div>
				</div>
				<div className="border-t border-gray-700 mt-8 pt-8 text-sm text-center">
					<p>&copy; 2026 AI Blog. All rights reserved.</p>
				</div>
			</div>
		</footer>
	);
}
