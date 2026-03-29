import { Router } from 'express';
import { 
  getActionItems, 
  createActionItem, 
  updateActionItem, 
  deleteActionItem, 
  extractActionItems 
} from '../controllers/actionController';
import { authenticate } from '../middleware/auth';

const router = Router();

// 所有路由都需要认证
router.use(authenticate);

// 获取行动项列表
router.get('/', getActionItems);

// 创建行动项
router.post('/', createActionItem);

// 更新行动项
router.put('/:id', updateActionItem);

// 删除行动项
router.delete('/:id', deleteActionItem);

// 从邮件提取行动项
router.post('/extract', extractActionItems);

export default router;