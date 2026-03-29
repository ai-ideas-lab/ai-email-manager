#!/bin/bash

echo "🚀 启动 AI Email Manager 开发环境..."

# 检查 Node.js 版本
if ! command -v node &> /dev/null; then
    echo "❌ Node.js 未安装，请先安装 Node.js"
    exit 1
fi

# 检查 npm 版本
if ! command -v npm &> /dev/null; then
    echo "❌ npm 未安装，请先安装 npm"
    exit 1
fi

echo "✅ Node.js 版本: $(node --version)"
echo "✅ npm 版本: $(npm --version)"

# 检查是否有 .env 文件
if [ ! -f .env ]; then
    echo "⚠️  .env 文件不存在，正在从 .env.example 复制..."
    cp .env.example .env
    echo "✅ 已创建 .env 文件，请编辑其中的配置"
fi

# 安装依赖
echo "📦 安装项目依赖..."
npm install

if [ $? -ne 0 ]; then
    echo "❌ 依赖安装失败"
    exit 1
fi

# 生成 Prisma 客户端
echo "🗃️  生成 Prisma 客户端..."
npm run db:generate

if [ $? -ne 0 ]; then
    echo "⚠️  数据库客户端生成失败，请检查数据库配置"
fi

# 启动开发服务器
echo "🎯 启动开发服务器..."
echo "后端服务器: http://localhost:8000"
echo "前端开发服务器: http://localhost:3000"
echo "按 Ctrl+C 停止服务"

npm run dev