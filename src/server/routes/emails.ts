import { Router } from 'express';
import { getEmails, syncEmails, categorizeEmailHandler, deleteEmail, analyzeEmailContent } from '../controllers/emailController';
import { authenticate } from '../middleware/auth';

const router = Router();

// 所有路由都需要认证
router.use(authenticate);

// 获取邮件列表
router.get('/', getEmails);

// 同步邮件
router.post('/sync', syncEmails);

// 分类邮件
router.post('/categorize', categorizeEmailHandler);

// 删除邮件
router.delete('/:id', deleteEmail);

// 分析邮件内容（AI）
router.get('/:id/analyze', analyzeEmailContent);

export default router;