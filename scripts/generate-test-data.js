const Database = require('better-sqlite3');
const path = require('path');

const dbPath = path.join(__dirname, '..', 'data', 'blog.db');
const db = new Database(dbPath);

const articles = [
  {
    title: "人工智能在医疗领域的应用与前景",
    subtitle: "AI如何改变现代医疗诊断和治疗",
    content: `
      <p>人工智能技术正在革命性地改变医疗行业。从疾病诊断到个性化治疗方案，AI系统正在为医生提供强大的辅助工具。</p>
      
      <h2>AI辅助诊断</h2>
      <p>通过分析医学影像，AI算法能够比人类医生更快速、更准确地识别肿瘤、骨折等异常情况。例如，基于深度学习的系统在识别肺癌方面已经达到或超过了专业放射科医生的水平。</p>
      
      <h2>个性化医疗</h2>
      <p>AI可以分析患者的基因组数据、病史和生活习惯，为每个患者制定个性化的治疗方案。这种精准医疗方法正在显著提高治疗效果，减少副作用。</p>
      
      <h2>药物研发</h2>
      <p>传统药物研发需要数年时间和数亿美元，而AI可以大大加速这一过程。通过模拟分子结构和预测药物与靶点的相互作用，AI正在帮助科学家更快地发现新药。</p>
      
      <h2>挑战与伦理</h2>
      <p>尽管AI在医疗领域前景广阔，但也面临数据隐私、算法偏见和责任归属等挑战。如何确保AI系统的可靠性和公平性，是未来需要解决的重要问题。</p>
    `,
    category_id: 1,
    cover_image: "https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=artificial%20intelligence%20healthcare%20medical%20technology%20hospital%20futuristic&image_size=landscape_16_9",
    reading_time: 8,
    status: "approved"
  },
  {
    title: "元宇宙：下一个数字革命",
    subtitle: "探索虚拟世界的无限可能",
    content: `
      <p>元宇宙概念正在从科幻小说走向现实，各大科技公司都在投入巨资开发这一领域。</p>
      
      <h2>什么是元宇宙？</h2>
      <p>元宇宙是一个由多个虚拟世界组成的网络，用户可以通过数字身份在其中自由交互、工作和娱乐。它不仅是游戏和社交的平台，更是一个全新的数字经济生态系统。</p>
      
      <h2>技术基础</h2>
      <p>元宇宙的实现依赖于多种前沿技术：虚拟现实(VR)、增强现实(AR)、区块链、人工智能等。这些技术的融合将创造出一个沉浸式、持久的数字世界。</p>
      
      <h2>应用场景</h2>
      <p>从远程办公、在线教育到虚拟旅游、数字艺术，元宇宙的应用场景几乎无限。企业可以在虚拟空间中举办会议，学生可以在虚拟教室中学习，艺术家可以在数字画廊中展示作品。</p>
      
      <h2>挑战与机遇</h2>
      <p>元宇宙的发展面临技术、监管和社会等多方面的挑战。但它也为创新和经济增长提供了巨大机遇，有望创造新的就业岗位和商业模式。</p>
    `,
    category_id: 2,
    cover_image: "https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=metaverse%20virtual%20reality%20digital%20world%20futuristic%20technology&image_size=landscape_16_9",
    reading_time: 7,
    status: "approved"
  },
  {
    title: "2026年最值得期待的科技产品",
    subtitle: "从智能手机到智能汽车的创新产品",
    content: `
      <p>2026年，科技行业将推出一系列令人兴奋的新产品，从折叠屏手机到自动驾驶汽车，这些创新将改变我们的生活方式。</p>
      
      <h2>智能手机的未来</h2>
      <p>折叠屏技术将更加成熟，屏幕尺寸更大，折叠更加流畅。同时，屏下摄像头和无线充电技术也将得到进一步提升，带来更加一体化的设计。</p>
      
      <h2>智能汽车</h2>
      <p>自动驾驶技术将达到L4级别，部分车型将实现完全自动驾驶。同时，车联网和智能座舱技术也将让驾驶体验更加舒适和安全。</p>
      
      <h2>可穿戴设备</h2>
      <p>智能手表和健康监测设备将具备更强大的功能，不仅能监测心率、睡眠，还能进行血糖监测和情绪分析，成为个人健康管理的重要工具。</p>
      
      <h2>智能家居</h2>
      <p>全屋智能系统将更加普及，通过AI助手实现设备之间的无缝协作，为用户创造更加便捷、舒适的居住环境。</p>
    `,
    category_id: 3,
    cover_image: "https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=future%20technology%20gadgets%20smart%20devices%20innovation&image_size=landscape_16_9",
    reading_time: 6,
    status: "approved"
  },
  {
    title: "区块链技术在供应链管理中的应用",
    subtitle: "如何利用区块链提高供应链的透明度和效率",
    content: `
      <p>区块链技术正在为供应链管理带来革命性的变化，通过去中心化、不可篡改的特性，解决了传统供应链中的信任和透明度问题。</p>
      
      <h2>透明度与可追溯性</h2>
      <p>通过区块链，每一个产品的生产、运输和销售环节都可以被记录在分布式账本中，消费者可以轻松追溯产品的来源和流转过程，确保产品的真实性。</p>
      
      <h2>效率提升</h2>
      <p>智能合约可以自动执行供应链中的各种协议，减少人工干预和 paperwork，提高供应链的运行效率。同时，实时数据共享也让供应链各环节的协调更加顺畅。</p>
      
      <h2>风险防范</h2>
      <p>区块链的不可篡改特性可以有效防止供应链中的欺诈行为，同时智能合约可以自动触发风险应对措施，提高供应链的韧性。</p>
      
      <h2>案例分析</h2>
      <p>多家大型企业已经开始在供应链中应用区块链技术，例如沃尔玛利用区块链追踪食品来源，IBM的区块链平台帮助物流企业优化配送路线。</p>
    `,
    category_id: 4,
    cover_image: "https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=blockchain%20supply%20chain%20logistics%20technology%20business&image_size=landscape_16_9",
    reading_time: 5,
    status: "approved"
  },
  {
    title: "量子计算：突破传统计算的极限",
    subtitle: "量子计算机如何解决传统计算机无法解决的问题",
    content: `
      <p>量子计算是计算领域的一次革命，它利用量子力学的原理，能够以指数级速度解决某些传统计算机难以处理的复杂问题。</p>
      
      <h2>量子计算的原理</h2>
      <p>与传统计算机使用二进制位(0或1)不同，量子计算机使用量子比特(qubit)，可以同时处于多种状态的叠加。这种特性使得量子计算机在处理某些问题时具有巨大的优势。</p>
      
      <h2>应用领域</h2>
      <p>量子计算在密码学、材料科学、药物研发、金融建模等领域都有广阔的应用前景。例如，量子算法可以快速破解现有的加密系统，同时也可以开发更安全的量子密码。</p>
      
      <h2>当前挑战</h2>
      <p>量子计算机的开发面临着技术挑战，如量子比特的稳定性、错误校正等问题。目前的量子计算机还处于早期阶段，需要进一步的技术突破。</p>
      
      <h2>未来展望</h2>
      <p>随着技术的不断进步，量子计算机将逐渐从小规模原型发展到实用的大规模系统，为人类解决更多复杂问题提供强大工具。</p>
    `,
    category_id: 1,
    cover_image: "https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=quantum%20computing%20technology%20science%20futuristic%20research&image_size=landscape_16_9",
    reading_time: 9,
    status: "approved"
  },
  {
    title: "可持续科技：绿色技术的发展趋势",
    subtitle: "如何利用科技推动可持续发展",
    content: `
      <p>在全球气候变化的背景下，可持续科技正在成为科技发展的重要方向，通过创新技术减少环境影响，实现经济与环境的双赢。</p>
      
      <h2>可再生能源技术</h2>
      <p>太阳能、风能、氢能等可再生能源技术不断突破，成本持续下降。新型太阳能电池效率提高，风力发电技术更加成熟，氢能存储和运输技术取得进展。</p>
      
      <h2>智能能源管理</h2>
      <p>智能电网、智能家居能源管理系统等技术，通过AI优化能源使用，减少能源浪费。实时监控和智能调度使得能源分配更加高效。</p>
      
      <h2>绿色制造</h2>
      <p>3D打印、循环经济技术等正在改变传统制造业，减少材料浪费和碳排放。数字化设计和仿真技术也帮助企业优化产品设计，减少环境影响。</p>
      
      <h2>可持续交通</h2>
      <p>电动汽车、智能交通系统、共享出行等技术正在改变交通方式，减少化石燃料的使用。自动驾驶技术也将进一步提高交通效率，减少拥堵和排放。</p>
    `,
    category_id: 2,
    cover_image: "https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=sustainable%20technology%20renewable%20energy%20green%20future&image_size=landscape_16_9",
    reading_time: 7,
    status: "approved"
  },
  {
    title: "AI大模型：从ChatGPT到未来",
    subtitle: "大型语言模型的发展与应用",
    content: `
      <p>从ChatGPT到GPT-4，大型语言模型正在以惊人的速度发展，改变着我们与技术的交互方式。</p>
      
      <h2>技术突破</h2>
      <p>大型语言模型通过海量数据训练，具备了理解和生成人类语言的能力。它们不仅能回答问题、写文章，还能进行代码编写、创意写作等复杂任务。</p>
      
      <h2>应用场景</h2>
      <p>从客服、教育到内容创作、科研辅助，大模型的应用场景不断扩展。企业可以利用大模型提高工作效率，个人可以获得个性化的智能助手。</p>
      
      <h2>挑战与风险</h2>
      <p>大模型也面临着数据偏见、信息安全、伦理等挑战。如何确保大模型的输出准确、安全、符合伦理标准，是当前需要解决的重要问题。</p>
      
      <h2>未来发展</h2>
      <p>未来的大模型将更加智能、更加个性化，能够更好地理解和满足用户需求。多模态大模型的发展也将使得AI能够处理文本、图像、音频等多种形式的信息。</p>
    `,
    category_id: 1,
    cover_image: "https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=AI%20large%20language%20model%20ChatGPT%20artificial%20intelligence%20technology&image_size=landscape_16_9",
    reading_time: 8,
    status: "approved"
  },
  {
    title: "5G技术如何改变我们的生活",
    subtitle: "超高速网络带来的新机遇",
    content: `
      <p>5G技术的普及正在为我们的生活和工作带来前所未有的变化，从智能家居到自动驾驶，5G的高速度、低延迟特性开启了许多新的可能性。</p>
      
      <h2>智能家居的升级</h2>
      <p>5G网络使得智能家居设备之间的通信更加流畅，响应更加迅速。智能摄像头、智能音箱、智能家电等设备可以实时交互，为用户创造更加便捷的生活环境。</p>
      
      <h2>远程工作与教育</h2>
      <p>5G的高带宽和低延迟使得远程视频会议更加清晰流畅，虚拟课堂更加沉浸，为远程工作和在线教育提供了更好的体验。</p>
      
      <h2>智慧城市</h2>
      <p>5G技术为智慧城市建设提供了基础，智能交通系统、环境监测、公共安全等领域都将受益于5G网络的支持，提高城市管理效率。</p>
      
      <h2>新兴应用</h2>
      <p>虚拟现实、增强现实、云游戏等新兴应用在5G网络的支持下将获得更好的用户体验，为娱乐和教育领域带来新的可能性。</p>
    `,
    category_id: 2,
    cover_image: "https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=5G%20technology%20network%20speed%20smart%20city%20future&image_size=landscape_16_9",
    reading_time: 6,
    status: "approved"
  },
  {
    title: "智能手表评测：2026年最新款对比",
    subtitle: "从功能到设计的全面分析",
    content: `
      <p>2026年，智能手表市场迎来了多款新品，从苹果、三星到华为，各大厂商都推出了具有创新功能的产品。</p>
      
      <h2>Apple Watch Series 10</h2>
      <p>最新的Apple Watch Series 10带来了更大的屏幕、更长的续航和更强大的健康监测功能。它支持血压监测、血糖趋势分析，成为真正的健康助手。</p>
      
      <h2>Samsung Galaxy Watch 7</h2>
      <p>Samsung Galaxy Watch 7采用了更轻薄的设计，同时保持了强大的功能。它的旋转触控表圈设计更加流畅，电池续航达到了3天以上。</p>
      
      <h2>华为Watch GT 5</h2>
      <p>华为Watch GT 5以其超长的电池续航著称，单次充电可以使用两周以上。它的运动模式更加丰富，支持100+种运动类型的监测。</p>
      
      <h2>综合评价</h2>
      <p>不同品牌的智能手表各有特色，消费者可以根据自己的需求和使用习惯选择最适合自己的产品。无论是注重健康监测、运动追踪还是日常使用，都能找到合适的选择。</p>
    `,
    category_id: 3,
    cover_image: "https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=smart%20watch%20tech%20gadget%20fitness%20tracking%20modern&image_size=landscape_16_9",
    reading_time: 5,
    status: "approved"
  },
  {
    title: "科技行业并购潮：2026年趋势分析",
    subtitle: "大型科技公司的战略布局",
    content: `
      <p>2026年，科技行业的并购活动持续活跃，大型科技公司通过收购来扩展业务领域、获取技术和人才。</p>
      
      <h2>AI领域的并购</h2>
      <p>AI成为并购的热点领域，大型科技公司纷纷收购AI startups，以增强自己的AI能力。从自然语言处理到计算机视觉，各种AI技术都成为收购的目标。</p>
      
      <h2>元宇宙相关收购</h2>
      <p>元宇宙概念的兴起带动了相关技术和内容公司的并购。虚拟现实、增强现实、游戏引擎等领域的公司成为收购的热门目标。</p>
      
      <h2>企业服务领域</h2>
      <p>企业服务软件和SaaS公司也成为并购的重点，大型科技公司通过收购来完善自己的企业服务生态，提供更加全面的解决方案。</p>
      
      <h2>影响与趋势</h2>
      <p>这些并购活动不仅改变了科技行业的格局，也影响了创新生态。大型公司通过并购获取创新技术，同时创业公司也有了更多的退出渠道，形成了良性循环。</p>
    `,
    category_id: 4,
    cover_image: "https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=technology%20merger%20acquisition%20business%20finance%20strategy&image_size=landscape_16_9",
    reading_time: 6,
    status: "approved"
  }
];

const insertArticle = db.prepare(`
  INSERT INTO articles (title, subtitle, content, category_id, cover_image, reading_time, status, author_id, publish_time)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
`);

console.log('开始插入测试数据...');

articles.forEach((article, index) => {
  try {
    insertArticle.run(
      article.title,
      article.subtitle,
      article.content,
      article.category_id,
      article.cover_image,
      article.reading_time,
      article.status,
      1 // admin user id
    );
    console.log(`成功插入文章 ${index + 1}: ${article.title}`);
  } catch (error) {
    console.error(`插入文章 ${index + 1} 失败:`, error.message);
  }
});

console.log('测试数据插入完成！');
db.close();
