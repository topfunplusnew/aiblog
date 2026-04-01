/**
 * 测试数据生成脚本
 * 使用方法：node scripts/generate-test-data.js
 *
 * 图片使用 picsum.photos 提供的免费占位图（公开可用，无需注册）
 * 格式：https://picsum.photos/seed/{关键词}/{宽}/{高}
 * 每个 seed 值固定对应同一张图，保证每次运行结果一致
 */

const Database = require('better-sqlite3');
const path = require('path');

const dbPath = path.join(__dirname, '..', 'data', 'blog.db');
const db = new Database(dbPath);

// ── 文章数据（适配新表结构：source/content/cover_image，无 subtitle/reading_time）──

const articles = [
  // ---------- 人工智能 ----------
  {
    category_id: null,
    title: 'AI in Healthcare: Transforming Diagnosis and Treatment',
    source: 'MIT Technology Review',
    cover_image: 'https://picsum.photos/seed/ai-health/800/450',
    status: 'approved',
    content: `
      <p>Artificial intelligence is revolutionizing the healthcare industry. From disease diagnosis to personalized treatment plans, AI systems are providing powerful tools for physicians.</p>

      <h2>AI-Assisted Diagnosis</h2>
      <p>By analyzing medical images, AI algorithms can identify tumors, fractures, and other abnormalities faster and more accurately than human doctors in many cases. Deep learning systems for lung cancer detection have reached or exceeded the performance of specialist radiologists.</p>

      <h2>Personalized Medicine</h2>
      <p>AI can analyze a patient's genomic data, medical history, and lifestyle to create individualized treatment plans. This precision medicine approach is significantly improving treatment outcomes and reducing side effects.</p>

      <h2>Drug Discovery</h2>
      <p>Traditional drug development takes years and hundreds of millions of dollars. AI is dramatically accelerating this process by simulating molecular structures and predicting drug–target interactions, helping scientists discover new medicines faster.</p>

      <h2>Challenges and Ethics</h2>
      <p>Despite its promise, AI in healthcare faces challenges around data privacy, algorithmic bias, and accountability. Ensuring the reliability and fairness of AI systems remains a critical open question.</p>
    `,
  },
  {
    category_id: null,
    title: 'Large Language Models: From GPT to the Next Generation',
    source: 'The Verge',
    cover_image: 'https://picsum.photos/seed/llm-tech/800/450',
    status: 'approved',
    content: `
      <p>From ChatGPT to GPT-4 and beyond, large language models are evolving at a stunning pace, reshaping how we interact with technology.</p>

      <h2>Technical Breakthroughs</h2>
      <p>Trained on massive datasets, modern LLMs can understand and generate human language with remarkable fluency. They handle tasks ranging from answering questions and writing articles to coding and creative work.</p>

      <h2>Real-World Applications</h2>
      <p>From customer support and education to content creation and research assistance, LLM applications are expanding rapidly. Businesses are using them to boost productivity while individuals gain access to personalized AI assistants.</p>

      <h2>Risks and Challenges</h2>
      <p>LLMs face issues of data bias, information security, and ethical use. Ensuring accurate, safe, and ethically aligned outputs is one of the most pressing challenges in the field today.</p>

      <h2>Looking Ahead</h2>
      <p>Future models will be more intelligent and more personalized. The rise of multimodal models—capable of handling text, images, and audio—will unlock entirely new categories of application.</p>
    `,
  },
  {
    category_id: null,
    title: 'Quantum Computing: Breaking the Limits of Classical Machines',
    source: 'Nature',
    cover_image: 'https://picsum.photos/seed/quantum-comp/800/450',
    status: 'approved',
    content: `
      <p>Quantum computing represents a paradigm shift, using the principles of quantum mechanics to solve certain complex problems exponentially faster than classical computers.</p>

      <h2>How It Works</h2>
      <p>Unlike classical bits that are either 0 or 1, quantum bits (qubits) can exist in superposition—simultaneously representing multiple states. This property gives quantum computers a massive advantage for specific problem classes.</p>

      <h2>Application Domains</h2>
      <p>Quantum computing has transformative potential in cryptography, materials science, drug discovery, and financial modeling. Quantum algorithms can rapidly factor large numbers, enabling both new attack vectors and stronger encryption schemes.</p>

      <h2>Current Limitations</h2>
      <p>Building reliable quantum computers is enormously difficult. Maintaining qubit coherence and correcting quantum errors remain major engineering hurdles. Today's systems are still early-stage prototypes.</p>

      <h2>The Road Forward</h2>
      <p>As the technology matures, quantum computers will evolve from laboratory curiosities into practical tools capable of tackling problems that are entirely intractable for classical hardware.</p>
    `,
  },

  // ---------- 技术趋势 ----------
  {
    category_id: null,
    title: 'The Metaverse: Hype, Reality, and What Comes Next',
    source: 'Wired',
    cover_image: 'https://picsum.photos/seed/metaverse-vr/800/450',
    status: 'approved',
    content: `
      <p>The metaverse has moved from science fiction into boardroom strategy, with major tech companies committing billions to building interconnected virtual worlds.</p>

      <h2>Defining the Metaverse</h2>
      <p>The metaverse is a network of persistent, shared virtual spaces where users interact via digital avatars. It encompasses gaming, social interaction, commerce, and work—all within an immersive digital layer overlaid on physical reality.</p>

      <h2>Enabling Technologies</h2>
      <p>VR headsets, AR glasses, blockchain-based asset ownership, and AI-driven world-building are the pillars of the metaverse. Their convergence is what makes persistent digital economies possible.</p>

      <h2>Practical Use Cases</h2>
      <p>Remote work collaboration, virtual concerts, digital fashion, and online education are among the first meaningful applications. Enterprises are hosting meetings in virtual offices; artists are selling work in digital galleries.</p>

      <h2>Obstacles Ahead</h2>
      <p>Regulatory uncertainty, hardware limitations, and questions of data privacy stand between today's prototypes and a mainstream metaverse. The timeline for widespread adoption remains genuinely uncertain.</p>
    `,
  },
  {
    category_id: null,
    title: '5G and Beyond: How Ultra-Fast Networks Are Rewiring Society',
    source: 'IEEE Spectrum',
    cover_image: 'https://picsum.photos/seed/5g-network/800/450',
    status: 'approved',
    content: `
      <p>5G's combination of high bandwidth, ultra-low latency, and massive device density is enabling applications that were impossible just five years ago.</p>

      <h2>Smarter Homes</h2>
      <p>5G eliminates the latency bottleneck that once made smart-home devices feel sluggish. Real-time coordination between cameras, speakers, locks, and appliances finally feels seamless.</p>

      <h2>Remote Work and Learning</h2>
      <p>Crystal-clear 4K video conferencing, immersive virtual classrooms, and lag-free cloud desktops are all byproducts of 5G's high throughput. The geography of work is changing as a result.</p>

      <h2>Smart Cities</h2>
      <p>Traffic management, air-quality monitoring, and public-safety networks all benefit from 5G's ability to connect millions of sensors simultaneously. City operations become data-driven in real time.</p>

      <h2>What 6G Promises</h2>
      <p>Research into 6G—targeting speeds 100× faster than 5G—is already underway at universities and government labs worldwide, promising sub-millisecond latency and integrated sensing capabilities.</p>
    `,
  },
  {
    category_id: null,
    title: 'Sustainable Tech: Green Innovation in a Carbon-Constrained World',
    source: 'Bloomberg Green',
    cover_image: 'https://picsum.photos/seed/green-tech/800/450',
    status: 'approved',
    content: `
      <p>Against the backdrop of accelerating climate change, sustainable technology has moved from niche to necessity, attracting record levels of investment.</p>

      <h2>Renewable Energy Breakthroughs</h2>
      <p>Solar panel efficiency records are broken almost annually. Offshore wind capacity is expanding rapidly. Green hydrogen is emerging as a viable long-duration energy storage medium for industry and heavy transport.</p>

      <h2>Intelligent Energy Management</h2>
      <p>AI-driven smart grids optimize electricity distribution across entire regions, reducing waste and integrating intermittent renewables more effectively. Demand-response systems automatically shift loads to off-peak hours.</p>

      <h2>Circular Manufacturing</h2>
      <p>3D printing and digital-twin simulation are helping manufacturers design products for disassembly and reuse from the start, dramatically cutting material waste across supply chains.</p>

      <h2>Electric Mobility</h2>
      <p>Battery costs have fallen 90% over the past decade. EV adoption is accelerating globally, and charging infrastructure is scaling fast. Autonomous electric freight could decarbonize logistics within this decade.</p>
    `,
  },

  // ---------- 产品评测 ----------
  {
    category_id: null,
    title: 'Smartwatch Showdown 2026: Apple, Samsung, and Huawei Compared',
    source: 'TechRadar',
    cover_image: 'https://picsum.photos/seed/smartwatch-2026/800/450',
    status: 'approved',
    content: `
      <p>The 2026 smartwatch market is fiercely competitive. We put the latest flagships from Apple, Samsung, and Huawei through their paces over four weeks of daily use.</p>

      <h2>Apple Watch Series 11</h2>
      <p>The new titanium chassis is noticeably lighter. Blood-glucose trend monitoring—long rumored—finally debuts in a mainstream wearable. Battery life has improved to 36 hours with the always-on display enabled, a meaningful jump over its predecessor.</p>

      <h2>Samsung Galaxy Watch 8</h2>
      <p>Samsung's rotating bezel returns, and it's as satisfying as ever. The Galaxy Watch 8 excels at Android integration, and its sleep-coaching feature, powered by on-device AI, is genuinely insightful. Three-day battery life is impressive at this form factor.</p>

      <h2>Huawei Watch GT 6</h2>
      <p>Huawei's standout remains its extraordinary battery life—up to 16 days in basic mode. The GT 6 supports over 100 workout modes and introduces an optical skin-temperature sensor accurate to ±0.1 °C.</p>

      <h2>Verdict</h2>
      <p>Choose the Apple Watch for deep iOS integration and cutting-edge health sensors. Go Samsung for the best Android experience. Pick Huawei if battery life is your primary concern and you don't need app ecosystem depth.</p>
    `,
  },
  {
    category_id: null,
    title: 'Foldable Phones in 2026: Finally Ready for the Mainstream?',
    source: 'GSMArena',
    cover_image: 'https://picsum.photos/seed/foldable-phone/800/450',
    status: 'approved',
    content: `
      <p>After several years of premium-niche positioning, foldable smartphones are approaching price points and durability levels that make them a genuine option for everyday users.</p>

      <h2>Durability Improvements</h2>
      <p>The latest generation of ultra-thin glass and improved hinge mechanisms have dramatically reduced crease visibility and failure rates. IPX8 water resistance is now standard across all major foldables.</p>

      <h2>Software Maturity</h2>
      <p>Both Android and iOS (on the rumored Apple foldable) have matured considerably in their support for adaptive layouts. Split-screen multitasking on a book-style foldable finally rivals a small tablet.</p>

      <h2>Camera Performance</h2>
      <p>Computational photography has largely closed the gap with traditional flagship cameras. The inner selfie camera remains a weak point on most models—optical under-display cameras are improving but not yet excellent.</p>

      <h2>Value Proposition</h2>
      <p>Prices have dropped to the $900–$1,200 range for mid-tier foldables, a significant improvement. For power users who value portability, the tablet-in-pocket concept is finally worth serious consideration.</p>
    `,
  },

  // ---------- 行业资讯 ----------
  {
    category_id: null,
    title: 'Tech M&A in 2026: Who Is Buying Whom and Why',
    source: 'Financial Times',
    cover_image: 'https://picsum.photos/seed/tech-ma-2026/800/450',
    status: 'approved',
    content: `
      <p>Merger and acquisition activity in the technology sector remains intense in 2026, with AI capabilities, data assets, and cloud infrastructure at the center of most deals.</p>

      <h2>The AI Arms Race</h2>
      <p>Established tech giants are aggressively acquiring AI startups to supplement internal R&D. Foundation-model capabilities, proprietary training data, and specialized AI chips are the most prized assets in current deal-making.</p>

      <h2>Cloud Consolidation</h2>
      <p>Hyperscalers are snapping up enterprise SaaS companies to expand their ecosystems and lock in workloads. Vertical-specific cloud platforms—healthcare, manufacturing, legal—are particularly attractive targets.</p>

      <h2>Regulatory Headwinds</h2>
      <p>Antitrust regulators in the US, EU, and UK are scrutinizing large tech acquisitions more aggressively than at any point in the past two decades. Several high-profile deals have been blocked or unwound under pressure.</p>

      <h2>Impact on Innovation</h2>
      <p>The acquisition frenzy creates both opportunities and risks for the broader ecosystem. Startups gain clearer exit paths; competitors worry about market concentration. The long-term effect on the pace of innovation is still being debated.</p>
    `,
  },
  {
    category_id: null,
    title: 'Semiconductor Supply Chain: Lessons Learned and the Road Ahead',
    source: 'Reuters',
    cover_image: 'https://picsum.photos/seed/semiconductor-supply/800/450',
    status: 'approved',
    content: `
      <p>The global chip shortage that disrupted manufacturing across industries has left lasting imprints on supply chain strategy, government policy, and capital allocation.</p>

      <h2>Geopolitical Reshaping</h2>
      <p>The US CHIPS Act, the EU Chips Act, and similar programs in Japan, South Korea, and India are catalyzing the construction of new fabrication facilities on multiple continents, deliberately reducing dependence on Taiwan.</p>

      <h2>Inventory Management</h2>
      <p>Companies have moved away from just-in-time chip procurement toward strategic stockpiling. AI-driven demand forecasting is becoming a core competency for procurement teams at hardware manufacturers.</p>

      <h2>Advanced Packaging</h2>
      <p>As transistor shrinkage approaches physical limits, chipmakers are turning to advanced packaging—3D stacking, chiplets, heterogeneous integration—to deliver performance gains without requiring cutting-edge nodes.</p>

      <h2>What to Watch</h2>
      <p>The race to 2 nm and below, the commercial viability of RISC-V, and the emergence of neuromorphic chips optimized for AI inference are the three developments most likely to reshape the semiconductor landscape over the next five years.</p>
    `,
  },

  // ---------- 待审核（用于测试审核流程）----------
  {
    category_id: null,
    title: null,
    source: 'TechCrunch',
    cover_image: 'https://picsum.photos/seed/pending-tech/800/450',
    status: 'pending',
    content: `
      <p>This is a sample article awaiting editorial review. It was submitted automatically by the content pipeline and has not yet been assigned a category.</p>

      <h2>Background</h2>
      <p>Automated content pipelines can ingest articles from RSS feeds, news APIs, or web scrapers and deposit them into the review queue. An editor then reads each piece, assigns a category, and decides whether to publish or reject it.</p>

      <h2>Why Human Review Matters</h2>
      <p>Even the most carefully tuned automated pipeline occasionally surfaces irrelevant, low-quality, or factually dubious content. Human editors act as the final quality gate before articles reach readers.</p>
    `,
  },
  {
    category_id: null,
    title: 'AI Regulation Update: What the New EU Framework Means for Developers',
    source: 'Ars Technica',
    cover_image: null,
    status: 'pending',
    content: `
      <p>The European Union's AI Act has entered its enforcement phase, and developers building products for EU markets need to understand its risk-based tier system.</p>

      <h2>High-Risk Systems</h2>
      <p>Systems used in critical infrastructure, education, employment, essential services, law enforcement, migration, and justice administration are classified as high-risk and subject to mandatory conformity assessments before deployment.</p>

      <h2>Compliance Requirements</h2>
      <p>High-risk AI systems must maintain detailed technical documentation, implement human-oversight mechanisms, and register in a public EU database. Penalties for non-compliance can reach €30 million or 6% of global annual revenue.</p>

      <h2>What This Means for Developers</h2>
      <p>Developers should audit their systems now, classify them under the Act's risk tiers, and begin building compliance documentation. The window for voluntary remediation is narrowing as enforcement begins in earnest.</p>
    `,
  },
];

// ── 插入数据 ──

const insertArticle = db.prepare(`
  INSERT INTO articles (category_id, title, source, cover_image, content, status)
  VALUES (?, ?, ?, ?, ?, ?)
`);

console.log('Inserting test articles...\n');

let successCount = 0;
let failCount = 0;

articles.forEach((article, index) => {
  try {
    insertArticle.run(
      article.category_id ?? null,
      article.title ?? null,
      article.source ?? null,
      article.cover_image ?? null,
      article.content.trim(),
      article.status
    );
    console.log(`[OK] #${index + 1}  ${article.title || '(no title)'}  —  ${article.source}`);
    successCount++;
  } catch (error) {
    console.error(`[FAIL] #${index + 1}  ${error.message}`);
    failCount++;
  }
});

console.log(`\nDone. ${successCount} inserted, ${failCount} failed.`);
db.close();
