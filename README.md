# AI Email Manager (AI 邮件智能管家)

一个基于AI的邮件管理助手，能够自动提取邮件中的行动项，智能分类邮件，并提供隐私友好的设计。

## 功能特性

- 📧 **邮件同步**: 支持 IMAP 协议同步邮件
- 🤖 **AI智能分析**: 使用 OpenAI GPT-4 提取邮件中的行动项
- 📊 **智能分类**: 自动分类邮件（工作、个人、促销等）
- ✅ **行动项管理**: 从邮件中自动提取和管理行动项
- 🔐 **安全认证**: JWT 用户认证系统
- 📱 **响应式设计**: 支持桌面和移动设备
- 🚀 **实时同步**: 邮件和行动项实时同步

## 技术栈

### 后端
- **Node.js + Express.js**: 服务器框架
- **TypeScript**: 类型安全的JavaScript
- **Prisma**: 数据库ORM
- **PostgreSQL**: 主数据库
- **OpenAI API**: AI服务集成
- **JWT**: 用户认证
- **IMAP**: 邮件同步
- **Nodemailer**: 邮件发送

### 前端
- **React 18**: 用户界面库
- **Material-UI**: UI组件库
- **Vite**: 构建工具
- **TypeScript**: 类型安全

## 快速开始

### 环境要求

- Node.js 18+
- npm 8+
- PostgreSQL 12+

### 安装步骤

1. **克隆项目**
```bash
git clone https://github.com/ai-ideas-lab/ai-email-manager.git
cd ai-email-manager
```

2. **安装依赖**
```bash
npm install
```

3. **环境配置**
```bash
cp .env.example .env
```

编辑 `.env` 文件，配置以下变量：
```env
# 数据库配置
DATABASE_URL="postgresql://username:password@localhost:5432/ai_email_manager"

# OpenAI API密钥
OPENAI_API_KEY="your_openai_api_key_here"

# JWT密钥
JWT_SECRET="your_jwt_secret_here"

# 服务器配置
PORT=8000
NODE_ENV=development

# 前端配置
CORS_ORIGIN="http://localhost:3000"

# 邮件配置（可选）
SMTP_HOST="smtp.gmail.com"
SMTP_PORT=587
SMTP_USER="your_email@gmail.com"
SMTP_PASS="your_app_password"

# IMAP配置（可选）
IMAP_HOST="imap.gmail.com"
IMAP_PORT=993
IMAP_USER="your_email@gmail.com"
IMAP_PASS="your_app_password"
```

4. **数据库设置**
```bash
# 生成Prisma客户端
npm run db:generate

# 运行数据库迁移（如果需要）
npm run db:migrate
```

5. **启动开发服务器**
```bash
# 使用开发脚本（推荐）
chmod +x dev.sh
./dev.sh

# 或手动启动
npm run dev
```

这将启动：
- 后端服务器: http://localhost:8000
- 前端开发服务器: http://localhost:3000

## 项目结构

```
ai-email-manager/
├── src/
│   ├── server/
│   │   ├── controllers/     # 控制器
│   │   ├── routes/         # 路由
│   │   ├── middleware/     # 中间件
│   │   └── index.ts        # 服务器入口
│   ├── App.tsx             # React主组件
│   └── index.tsx           # React入口
├── prisma/
│   └── schema.prisma      # 数据库模型
├── package.json
├── tsconfig.json
├── vite.config.ts
├── dev.sh                 # 开发脚本
└── README.md
```

## API 接口

### 认证接口
- `POST /api/users/register` - 用户注册
- `POST /api/users/login` - 用户登录
- `GET /api/users/profile` - 获取用户信息
- `PUT /api/users/profile` - 更新用户信息

### 邮件接口
- `GET /api/emails` - 获取邮件列表
- `POST /api/emails/sync` - 同步邮件
- `POST /api/emails/categorize` - 分类邮件
- `DELETE /api/emails/:id` - 删除邮件

### 行动项接口
- `GET /api/actions` - 获取行动项列表
- `POST /api/actions` - 创建行动项
- `PUT /api/actions/:id` - 更新行动项
- `DELETE /api/actions/:id` - 删除行动项
- `POST /api/actions/extract` - 从邮件提取行动项

## 开发说明

### 数据库操作

```bash
# 生成 Prisma 客户端
npm run db:generate

# 运行数据库迁移
npm run db:migrate

# 打开数据库管理界面
npm run db:studio
```

### 构建

```bash
# 构建项目
npm run build

# 启动生产服务器
npm start
```

### 测试

```bash
# 运行测试
npm test

# 监听模式运行测试
npm run test:watch
```

## 隐私保护

本项目重视用户隐私：

- 🔒 **本地处理**: 尽可能在本地处理邮件内容
- 🔐 **加密存储**: 敏感信息加密存储
- 🚫 **数据最小化**: 只收集必要的信息
- 👤 **用户控制**: 用户可以完全控制自己的数据

## 贡献

欢迎提交 Issue 和 Pull Request！

## 许可证

MIT License