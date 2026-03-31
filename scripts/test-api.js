const API_BASE = 'http://localhost:3000/api';

async function testAPI() {
  console.log('=== 开始API测试 ===');
  
  try {
    console.log('\n1. 测试管理员登录...');
    const loginResponse = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'admin',
        password: 'admin123'
      })
    });
    
    const loginData = await loginResponse.json();
    console.log('登录响应:', JSON.stringify(loginData, null, 2));
    
    if (!loginData.success) {
      throw new Error('登录失败: ' + loginData.error);
    }
    
    const adminToken = loginData.data.token;
    console.log('管理员Token:', adminToken.substring(0, 50) + '...');
    
    console.log('\n2. 测试获取Bot Token...');
    const botTokenResponse = await fetch(`${API_BASE}/auth/bot-token`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${adminToken}`
      },
      body: JSON.stringify({
        bot_name: 'test_bot'
      })
    });
    
    const botTokenData = await botTokenResponse.json();
    console.log('Bot Token响应:', JSON.stringify(botTokenData, null, 2));
    
    if (!botTokenData.success) {
      throw new Error('获取Bot Token失败: ' + botTokenData.error);
    }
    
    const botToken = botTokenData.data.bot_token;
    console.log('Bot Token:', botToken.substring(0, 50) + '...');
    
    console.log('\n3. 测试获取分类列表...');
    const categoriesResponse = await fetch(`${API_BASE}/categories`);
    const categoriesData = await categoriesResponse.json();
    console.log('分类列表响应:', JSON.stringify(categoriesData, null, 2));
    
    if (!categoriesData.success) {
      throw new Error('获取分类失败: ' + categoriesData.error);
    }
    
    const categoryId = categoriesData.data[0]?.id;
    console.log('使用分类ID:', categoryId);
    
    console.log('\n4. 测试创建文章...');
    const createArticleResponse = await fetch(`${API_BASE}/articles`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${botToken}`
      },
      body: JSON.stringify({
        title: '测试文章',
        content: '这是一篇测试文章的内容...',
        category_id: categoryId,
        reading_time: 5
      })
    });
    
    const createArticleData = await createArticleResponse.json();
    console.log('创建文章响应:', JSON.stringify(createArticleData, null, 2));
    
    if (!createArticleData.success) {
      throw new Error('创建文章失败: ' + createArticleData.error);
    }
    
    const articleId = createArticleData.data.id;
    console.log('文章ID:', articleId);
    
    console.log('\n5. 测试获取文章详情...');
    const getArticleResponse = await fetch(`${API_BASE}/articles/${articleId}`);
    const getArticleData = await getArticleResponse.json();
    console.log('获取文章详情响应:', JSON.stringify(getArticleData, null, 2));
    
    if (!getArticleData.success) {
      throw new Error('获取文章详情失败: ' + getArticleData.error);
    }
    
    console.log('\n6. 测试更新文章...');
    const updateArticleResponse = await fetch(`${API_BASE}/articles/${articleId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${botToken}`
      },
      body: JSON.stringify({
        title: '更新后的文章标题',
        content: '更新后的文章内容...'
      })
    });
    
    const updateArticleData = await updateArticleResponse.json();
    console.log('更新文章响应:', JSON.stringify(updateArticleData, null, 2));
    
    if (!updateArticleData.success) {
      throw new Error('更新文章失败: ' + updateArticleData.error);
    }
    
    console.log('\n7. 测试删除文章...');
    const deleteArticleResponse = await fetch(`${API_BASE}/articles/${articleId}`, {
      method: 'DELETE',
      headers: {
        'Authorization': `Bearer ${botToken}`
      }
    });
    
    const deleteArticleData = await deleteArticleResponse.json();
    console.log('删除文章响应:', JSON.stringify(deleteArticleData, null, 2));
    
    if (!deleteArticleData.success) {
      throw new Error('删除文章失败: ' + deleteArticleData.error);
    }
    
    console.log('\n8. 测试获取文章列表...');
    const getArticlesResponse = await fetch(`${API_BASE}/articles`);
    const getArticlesData = await getArticlesResponse.json();
    console.log('获取文章列表响应:', JSON.stringify(getArticlesData, null, 2));
    
    if (!getArticlesData.success) {
      throw new Error('获取文章列表失败: ' + getArticlesData.error);
    }
    
    console.log('\n=== 所有测试通过！===');
    console.log('\n总结:');
    console.log('- 管理员登录: ✅');
    console.log('- 获取Bot Token: ✅');
    console.log('- 获取分类列表: ✅');
    console.log('- 创建文章: ✅');
    console.log('- 获取文章详情: ✅');
    console.log('- 更新文章: ✅');
    console.log('- 删除文章: ✅');
    console.log('- 获取文章列表: ✅');
    
  } catch (error) {
    console.error('\n❌ 测试失败:', error.message);
    console.error('错误详情:', error);
    process.exit(1);
  }
}

testAPI();
