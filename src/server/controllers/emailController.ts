import { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { authenticate } from '../middleware/auth';

const prisma = new PrismaClient();

// 通用用户认证检查
const requireAuth = (req: Request): { success: boolean; error?: string; userId?: string } => {
  if (!req.user?.id) {
    return { success: false, error: '用户未认证' };
  }
  return { success: true, userId: req.user.id };
};

// 通用错误处理
const handleError = (res: Response, error: any, message: string) => {
  console.error(`${message}:`, error);
  res.status(500).json({ error: message });
};

export const getEmails = async (req: Request, res: Response) => {
  try {
    const { page = 1, limit = 20, category, status } = req.query;
    const authResult = requireAuth(req);
    
    if (!authResult.success) {
      return res.status(401).json({ error: authResult.error });
    }

    const userId = authResult.userId!;
    const skip = (Number(page) - 1) * Number(limit);
    
    // 定义明确的类型而不是使用 any
    const where = {
      userId,
      ...(category && { category: category as string }),
      ...(status && { actionItems: { some: { status: status as string } } })
    };

    const emails = await prisma.email.findMany({
      where,
      include: {
        category: true,
        actionItems: {
          orderBy: { createdAt: 'desc' }
        }
      },
      skip,
      take: Number(limit),
      orderBy: {
        date: 'desc'
      }
    });

    const total = await prisma.email.count({ where });

    res.json({
      success: true,
      emails,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        pages: Math.ceil(total / Number(limit))
      }
    });
  } catch (error) {
    handleError(res, error, '获取邮件列表失败');
  }
};

import { EmailSyncService, createEmailSyncConfig, validateEmailConfig } from '../services/emailSyncService';

export const syncEmails = async (req: Request, res: Response) => {
  try {
    const { folder = 'INBOX' } = req.body;
    const authResult = requireAuth(req);
    
    if (!authResult.success) {
      return res.status(401).json({ error: authResult.error });
    }

    const userId = authResult.userId!;

    // 获取用户配置
    const userConfig = await prisma.user.findUnique({
      where: { id: userId },
      select: { email: true }
    });

    if (!userConfig) {
      return res.status(404).json({ error: '用户未找到' });
    }

    // 创建邮箱配置
    const emailConfig = {
      email: userConfig.email,
      imap_host: 'imap.gmail.com',
      imap_port: 993,
      imap_secure: true,
      password: process.env.IMAP_PASSWORD
    };

    // 验证配置
    const syncConfig = createEmailSyncConfig(emailConfig);
    const validation = validateEmailConfig(syncConfig);
    
    if (!validation.valid) {
      return res.status(400).json({ 
        success: false, 
        error: '邮箱配置无效',
        errors: validation.errors 
      });
    }

    // 执行同步
    const syncService = new EmailSyncService(syncConfig);
    const result = await syncService.syncEmails(userId, folder);

    res.json({
      success: true,
      message: '邮件同步完成',
      syncedCount: result.syncedCount,
      errorCount: result.errorCount,
      newEmails: result.newEmails,
      errors: result.errors
    });

  } catch (error) {
    handleError(res, error, '邮件同步失败');
  }
};

import { categorizeEmail } from '../services/aiService';

// 获取或创建邮件分类的辅助函数
const ensureEmailCategory = async (userId: string, emailId: string, forceAi = false) => {
  const email = await prisma.email.findFirst({
    where: {
      id: emailId,
      userId
    },
    include: {
      category: true
    }
  });

  if (!email) {
    throw new Error('邮件未找到');
  }

  let category = email.category;

  // 如果没有分类或强制AI分类，使用AI分类
  if (!category || forceAi) {
    const userCategories = await prisma.emailCategory.findMany({
      where: { userId }
    });

    if (userCategories.length > 0) {
      // 注意：这里需要从 aiService 导入 categorizeEmail 函数
      // 由于函数名冲突，我们需要重命名一下
      const categoryName = await categorizeEmail(email, userCategories.map(cat => cat.name));
      category = userCategories.find(cat => cat.name === categoryName);
      
      if (category) {
        await prisma.email.update({
          where: { id: emailId },
          data: { categoryId: category.id }
        });
      }
    } else {
      // 创建默认分类
      const defaultCategory = await prisma.emailCategory.findFirst({
        where: { 
          userId,
          name: '未分类' 
        }
      });

      if (!defaultCategory) {
        const newCategory = await prisma.emailCategory.create({
          data: {
            name: '未分类',
            description: '默认分类',
            userId
          }
        });
        
        await prisma.email.update({
          where: { id: emailId },
          data: { categoryId: newCategory.id }
        });
        
        category = newCategory;
      } else {
        await prisma.email.update({
          where: { id: emailId },
          data: { categoryId: defaultCategory.id }
        });
        
        category = defaultCategory;
      }
    }
  }

  return { email, category };
};

export const categorizeEmailHandler = async (req: Request, res: Response) => {
  try {
    const { emailId, forceAi = false } = req.body;
    const authResult = requireAuth(req);
    
    if (!authResult.success) {
      return res.status(401).json({ error: authResult.error });
    }

    const userId = authResult.userId!;
    const { email, category } = await ensureEmailCategory(userId, emailId, forceAi);

    res.json({
      success: true,
      email: {
        ...email,
        category
      },
      categorized: true,
      method: category?.name === '未分类' && !forceAi ? 'default' : 'ai'
    });
  } catch (error) {
    handleError(res, error, '邮件分类失败');
  }
};

import { analyzeEmail } from '../services/aiService';

export const deleteEmail = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const authResult = requireAuth(req);
    
    if (!authResult.success) {
      return res.status(401).json({ error: authResult.error });
    }

    const userId = authResult.userId!;

    const email = await prisma.email.findFirst({
      where: {
        id,
        userId
      }
    });

    if (!email) {
      return res.status(404).json({ error: '邮件未找到' });
    }

    await prisma.email.delete({
      where: { id }
    });

    res.json({
      success: true,
      message: '邮件删除成功'
    });
  } catch (error) {
    handleError(res, error, '删除邮件失败');
  }
};

export const analyzeEmailContent = async (req: Request, res: Response) => {
  try {
    const { emailId } = req.params;
    const authResult = requireAuth(req);
    
    if (!authResult.success) {
      return res.status(401).json({ error: authResult.error });
    }

    const userId = authResult.userId!;

    const email = await prisma.email.findFirst({
      where: {
        id: emailId,
        userId
      }
    });

    if (!email) {
      return res.status(404).json({ error: '邮件未找到' });
    }

    // 使用AI分析邮件
    const analysis = await analyzeEmail(email);

    res.json({
      success: true,
      analysis,
      emailId
    });
  } catch (error) {
    handleError(res, error, '邮件分析失败');
  }
};