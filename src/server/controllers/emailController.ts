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

export const syncEmails = async (req: Request, res: Response) => {
  try {
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({ error: '用户未认证' });
    }

    // 这里应该实现IMAP邮件同步逻辑
    // 为了演示，返回模拟数据
    res.json({
      success: true,
      message: '邮件同步功能开发中',
      syncedCount: 0
    });
  } catch (error) {
    console.error('邮件同步失败:', error);
    res.status(500).json({ error: '邮件同步失败' });
  }
};

export const categorizeEmail = async (req: Request, res: Response) => {
  try {
    const { emailId, categoryId } = req.body;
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

    const updatedEmail = await prisma.email.update({
      where: { id: emailId },
      data: { categoryId },
      include: {
        category: true
      }
    });

    res.json({
      success: true,
      email: updatedEmail
    });
  } catch (error) {
    console.error('邮件分类失败:', error);
    res.status(500).json({ error: '邮件分类失败' });
  }
};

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