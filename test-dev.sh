#!/bin/bash

# AI Email Manager - 开发环境测试脚本
# 用于快速验证AI功能是否正常工作

echo "🚀 AI Email Manager - 开发环境测试"
echo "=================================="

# 检查依赖
echo "📦 检查依赖..."
if [ ! -d "node_modules" ]; then
    echo "⚠️  node_modules不存在，正在安装依赖..."
    npm install
fi

# 检查环境变量
echo "🔑 检查环境变量..."
if [ ! -f ".env" ]; then
    echo "⚠️  .env文件不存在，正在创建..."
    cp .env.example .env
    echo "✅ 已创建.env文件，请确保配置了OpenAI API密钥"
fi

# 检查数据库连接
echo "🗄️  检查数据库配置..."
if ! grep -q "DATABASE_URL" .env; then
    echo "⚠️  请在.env文件中配置DATABASE_URL"
fi

# 检查OpenAI API密钥
if ! grep -q "OPENAI_API_KEY" .env; then
    echo "⚠️  请在.env文件中配置OPENAI_API_KEY"
fi

# 生成Prisma客户端
echo "🔧 生成Prisma客户端..."
npm run db:generate

# 运行开发服务器
echo "🚀 启动开发服务器..."
echo "后端服务: http://localhost:8000"
echo "前端服务: http://localhost:3000"
echo ""
echo "💡 提示："
echo "1. 确保PostgreSQL数据库正在运行"
echo "2. 配置正确的数据库连接字符串"
echo "3. 配置OpenAI API密钥"
echo "4. 启动后访问前端界面进行测试"
echo ""
echo "🧪 测试功能："
echo "- 邮件同步（需要配置IMAP）"
echo "- AI行动项提取"
echo "- 智能邮件分类"
echo "- 邮件内容分析"
echo ""
echo "按Ctrl+C停止服务器"

# 启动开发服务器
npm run dev