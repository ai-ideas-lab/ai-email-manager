import { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { authenticate } from '../middleware/auth';

const prisma = new PrismaClient();

export const getEmails = async (req: Request, res: Response) => {
  try {
    const { page = 1, limit = 20, category, status } = req.query;
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({ error: '用户未认证' });
    }

    const skip = (Number(page) - 1) * Number(limit);
    
    const where: any = { userId };
    if (category) where.category = category;
    if (status) where.actionItems = { some: { status: status as any } };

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
    console.error('获取邮件列表失败:', error);
    res.status(500).json({ error: '获取邮件列表失败' });
  }
};

import { EmailSyncService, createEmailSyncConfig, validateEmailConfig } from '../services/emailSyncService';

export const syncEmails = async (req: Request, res: Response) => {
  try {
    const { folder = 'INBOX' } = req.body;
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({ error: '用户未认证' });
    }

    // 从用户配置获取邮箱设置
    const userConfig = await prisma.user.findUnique({
      where: { id: userId },
      select: { email: true }
    });

    if (!userConfig) {
      return res.status(404).json({ error: '用户未找到' });
    }

    // 这里应该从用户配置获取实际的邮箱设置
    // 为了演示，使用默认配置
    const emailConfig = {
      email: userConfig.email,
      imap_host: 'imap.gmail.com',
      imap_port: 993,
      imap_secure: true,
      password: process.env.IMAP_PASSWORD // 应该从安全存储获取
    };

    // 验证配置
    const validation = validateEmailConfig(createEmailSyncConfig(emailConfig));
    if (!validation.valid) {
      return res.status(400).json({ 
        success: false, 
        error: '邮箱配置无效',
        errors: validation.errors 
      });
    }

    // 创建同步服务
    const syncService = new EmailSyncService(createEmailSyncConfig(emailConfig));

    try {
      // 执行同步
      const result = await syncService.syncEmails(userId, folder);

      res.json({
        success: true,
        message: '邮件同步完成',
        syncedCount: result.syncedCount,
        errorCount: result.errorCount,
        newEmails: result.newEmails,
        errors: result.errors
      });

    } catch (syncError) {
      console.error('邮件同步失败:', syncError);
      res.status(500).json({ 
        success: false, 
        error: '邮件同步失败',
        details: syncError.message 
      });
    } finally {
      syncService.disconnect();
    }

  } catch (error) {
    console.error('邮件同步失败:', error);
    res.status(500).json({ error: '邮件同步失败' });
  }
};

import { categorizeEmail } from '../services/aiService';

export const categorizeEmail = async (req: Request, res: Response) => {
  try {
    const { emailId, forceAi = false } = req.body;
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({ error: '用户未认证' });
    }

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
      return res.status(404).json({ error: '邮件未找到' });
    }

    let category = email.category;

    // 如果没有分类或强制AI分类，使用AI分类
    if (!category || forceAi) {
      const userCategories = await prisma.emailCategory.findMany({
        where: { userId }
      });

      if (userCategories.length > 0) {
        const categoryName = await categorizeEmail(email, userCategories.map(cat => cat.name));
        category = userCategories.find(cat => cat.name === categoryName);
        
        if (category) {
          await prisma.email.update({
            where: { id: emailId },
            data: { categoryId: category.id }
          });
        }
      } else {
        // 如果用户没有自定义分类，创建默认分类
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
    console.error('邮件分类失败:', error);
    res.status(500).json({ error: '邮件分类失败' });
  }
};

import { analyzeEmail } from '../services/aiService';

export const deleteEmail = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({ error: '用户未认证' });
    }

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
    console.error('删除邮件失败:', error);
    res.status(500).json({ error: '删除邮件失败' });
  }
};

export const analyzeEmailContent = async (req: Request, res: Response) => {
  try {
    const { emailId } = req.params;
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({ error: '用户未认证' });
    }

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
    console.error('邮件分析失败:', error);
    res.status(500).json({ error: '邮件分析失败' });
  }
};