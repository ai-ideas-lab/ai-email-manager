import { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { authenticate } from '../middleware/auth';

const prisma = new PrismaClient();

export const getActionItems = async (req: Request, res: Response) => {
  try {
    const { page = 1, limit = 20, status, priority } = req.query;
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({ error: '用户未认证' });
    }

    const skip = (Number(page) - 1) * Number(limit);
    
    const where: any = { userId };
    if (status) where.status = status as any;
    if (priority) where.priority = priority as any;

    const actionItems = await prisma.actionItem.findMany({
      where,
      include: {
        email: {
          select: {
            id: true,
            subject: true,
            from: true
          }
        }
      },
      skip,
      take: Number(limit),
      orderBy: {
        createdAt: 'desc'
      }
    });

    const total = await prisma.actionItem.count({ where });

    res.json({
      success: true,
      actionItems,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        pages: Math.ceil(total / Number(limit))
      }
    });
  } catch (error) {
    console.error('获取行动项列表失败:', error);
    res.status(500).json({ error: '获取行动项列表失败' });
  }
};

export const createActionItem = async (req: Request, res: Response) => {
  try {
    const { emailId, title, description, dueDate, priority = 'MEDIUM' } = req.body;
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({ error: '用户未认证' });
    }

    const actionItem = await prisma.actionItem.create({
      data: {
        title,
        description,
        dueDate: dueDate ? new Date(dueDate) : null,
        priority,
        emailId,
        userId
      },
      include: {
        email: {
          select: {
            id: true,
            subject: true,
            from: true
          }
        }
      }
    });

    res.json({
      success: true,
      actionItem
    });
  } catch (error) {
    console.error('创建行动项失败:', error);
    res.status(500).json({ error: '创建行动项失败' });
  }
};

export const updateActionItem = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { title, description, dueDate, priority, status } = req.body;
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({ error: '用户未认证' });
    }

    const existingItem = await prisma.actionItem.findFirst({
      where: {
        id,
        userId
      }
    });

    if (!existingItem) {
      return res.status(404).json({ error: '行动项未找到' });
    }

    const updatedItem = await prisma.actionItem.update({
      where: { id },
      data: {
        title,
        description,
        dueDate: dueDate ? new Date(dueDate) : undefined,
        priority,
        status
      },
      include: {
        email: {
          select: {
            id: true,
            subject: true,
            from: true
          }
        }
      }
    });

    res.json({
      success: true,
      actionItem: updatedItem
    });
  } catch (error) {
    console.error('更新行动项失败:', error);
    res.status(500).json({ error: '更新行动项失败' });
  }
};

export const deleteActionItem = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({ error: '用户未认证' });
    }

    const existingItem = await prisma.actionItem.findFirst({
      where: {
        id,
        userId
      }
    });

    if (!existingItem) {
      return res.status(404).json({ error: '行动项未找到' });
    }

    await prisma.actionItem.delete({
      where: { id }
    });

    res.json({
      success: true,
      message: '行动项删除成功'
    });
  } catch (error) {
    console.error('删除行动项失败:', error);
    res.status(500).json({ error: '删除行动项失败' });
  }
};

import { extractActionItemsFromEmail } from '../services/aiService';

export const extractActionItems = async (req: Request, res: Response) => {
  try {
    const { emailId } = req.body;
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

    // 使用AI服务提取行动项
    const aiActionItems = await extractActionItemsFromEmail(email);

    // 将AI提取的行动项保存到数据库
    const createdItems = await Promise.all(
      aiActionItems.map(item => 
        prisma.actionItem.create({
          data: {
            title: item.title,
            description: item.description || '',
            dueDate: item.dueDate,
            priority: item.priority,
            status: 'PENDING',
            emailId,
            userId
          }
        })
      )
    );

    res.json({
      success: true,
      actionItems: createdItems,
      extractedCount: createdItems.length,
      aiAnalysis: {
        totalFound: aiActionItems.length,
        confidence: aiActionItems.reduce((sum, item) => sum + item.confidence, 0) / aiActionItems.length || 0
      }
    });
  } catch (error) {
    console.error('提取行动项失败:', error);
    res.status(500).json({ error: '提取行动项失败' });
  }
};