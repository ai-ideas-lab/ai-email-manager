import OpenAI from 'openai';
import { Email, ActionItem } from '@prisma/client';

// OpenAI配置
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

export interface AIExtractedAction {
  title: string;
  description?: string;
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
  dueDate?: Date;
  confidence: number;
  category: 'work' | 'personal' | 'urgent' | 'follow_up' | 'informational';
}

export interface EmailAnalysis {
  sentiment: 'positive' | 'negative' | 'neutral';
  urgency: 'low' | 'medium' | 'high';
  categories: string[];
  keyPoints: string[];
  actionItems: AIExtractedAction[];
  emailType: 'meeting' | 'task' | 'information' | 'decision' | 'social';
}

/**
 * 从邮件内容中提取行动项
 */
export const extractActionItemsFromEmail = async (email: Email): Promise<AIExtractedAction[]> => {
  if (!email.body && !email.htmlBody) {
    return [];
  }

  const emailContent = email.htmlBody || email.body;

  try {
    const prompt = `
      你是一个专业的邮件分析助手。请分析以下邮件内容，提取其中的行动项。

      邮件主题: ${email.subject}
      发件人: ${email.from}
      邮件内容: ${emailContent}

      请提取所有需要执行的任务或行动项，格式为JSON数组。每个行动项应包含：
      - title: 行动项标题（简洁明了）
      - description: 详细描述（可选）
      - priority: 优先级（LOW, MEDIUM, HIGH, URGENT）
      - dueDate: 截止日期（如果提到，格式为YYYY-MM-DD，如果没有则null）
      - confidence: 置信度（0-1之间的数字，表示这是真实行动项的可能性）
      - category: 分类（work, personal, urgent, follow_up, informational）

      只返回JSON数组，不要包含任何其他文本。
    `;

    const response = await openai.chat.completions.create({
      model: 'gpt-4',
      messages: [
        {
          role: 'system',
          content: '你是一个专业的邮件分析助手，专门从邮件中提取行动项。请严格按照JSON格式返回结果。'
        },
        {
          role: 'user',
          content: prompt
        }
      ],
      temperature: 0.3,
      max_tokens: 1500
    });

    const content = response.choices[0]?.message?.content;
    
    if (!content) {
      throw new Error('AI服务未返回有效内容');
    }

    // 尝试解析JSON
    let actionItems: AIExtractedAction[] = [];
    
    try {
      // 尝试直接解析JSON
      actionItems = JSON.parse(content);
    } catch {
      // 如果直接解析失败，尝试提取JSON部分
      const jsonMatch = content.match(/\[[\s\S]*\]/);
      if (jsonMatch) {
        actionItems = JSON.parse(jsonMatch[0]);
      } else {
        console.warn('AI返回的内容无法解析为JSON:', content);
        return [];
      }
    }

    // 验证和清理数据
    return actionItems
      .filter(item => item.title && item.confidence > 0.3)
      .map(item => ({
        ...item,
        dueDate: item.dueDate ? new Date(item.dueDate) : undefined,
        priority: item.priority.toUpperCase() as any || 'MEDIUM',
        category: item.category.toLowerCase() as any || 'work'
      }));

  } catch (error) {
    console.error('AI提取行动项失败:', error);
    
    // 返回基于关键词的简单提取
    return extractActionItemsByKeywords(emailContent, email.subject);
  }
};

/**
 * 使用关键词提取行动项（备用方案）
 */
export const extractActionItemsByKeywords = (content: string, subject: string): AIExtractedAction[] => {
  const actionItems: AIExtractedAction[] = [];
  const contentLower = (content + ' ' + subject).toLowerCase();

  // 行动关键词
  const actionKeywords = [
    '请', '需要', '要求', '安排', '准备', '完成', '发送', '回复', '联系', '会议',
    '讨论', '报告', '审核', '确认', '提交', '处理', '解决', '跟进', '检查'
  ];

  // 时间关键词
  const timeKeywords = [
    '今天', '明天', '本周', '下周', '下月', '月底', '月初', '季度',
    '今天之前', '明天之前', '本周内', '下周内'
  ];

  // 优先级关键词
  const urgentKeywords = ['紧急', '马上', '立即', '今天', '尽快', '马上完成'];
  const highKeywords = ['重要', '关键', '优先', '首要'];
  const lowKeywords = ['有空', '方便', '有时间', '不急'];

  // 检测优先级
  let priority: AIExtractedAction['priority'] = 'MEDIUM';
  if (urgentKeywords.some(keyword => contentLower.includes(keyword))) {
    priority = 'URGENT';
  } else if (highKeywords.some(keyword => contentLower.includes(keyword))) {
    priority = 'HIGH';
  } else if (lowKeywords.some(keyword => contentLower.includes(keyword))) {
    priority = 'LOW';
  }

  // 提取可能的行动项
  const sentences = content.split(/[.!?。！？]/);
  
  sentences.forEach(sentence => {
    const sentenceLower = sentence.toLowerCase();
    
    if (actionKeywords.some(keyword => sentenceLower.includes(keyword))) {
      // 简单清理句子作为行动项标题
      const title = sentence
        .trim()
        .replace(/^[0-9]+\.\s*/, '') // 移除序号
        .replace(/^[\s-•*#]+\s*/, '') // 移除标记
        .substring(0, 100); // 限制长度

      if (title.length > 5) {
        actionItems.push({
          title,
          description: '',
          priority,
          confidence: 0.6,
          category: 'work'
        });
      }
    }
  });

  // 如果没有找到行动项，添加一个通用的
  if (actionItems.length === 0) {
    actionItems.push({
      title: '处理邮件相关事项',
      description: '',
      priority: 'MEDIUM',
      confidence: 0.5,
      category: 'follow_up'
    });
  }

  return actionItems.slice(0, 5); // 限制最多5个行动项
};

/**
 * 分析邮件内容和情感
 */
export const analyzeEmail = async (email: Email): Promise<EmailAnalysis> => {
  const emailContent = email.htmlBody || email.body || '';

  try {
    const prompt = `
      你是一个邮件分析专家。请分析以下邮件，提供详细的分析结果。

      邮件主题: ${email.subject}
      发件人: ${email.from}
      邮件内容: ${emailContent}

      请以JSON格式返回分析结果，包含：
      - sentiment: 情感倾向（positive, negative, neutral）
      - urgency: 紧急程度（low, medium, high）
      - categories: 分类标签数组
      - keyPoints: 关键要点数组
      - actionItems: 行动项数组（同上）
      - emailType: 邮件类型（meeting, task, information, decision, social）

      只返回JSON，不要其他文本。
    `;

    const response = await openai.chat.completions.create({
      model: 'gpt-4',
      messages: [
        {
          role: 'system',
          content: '你是一个专业的邮件分析专家。请严格按照JSON格式返回分析结果。'
        },
        {
          role: 'user',
          content: prompt
        }
      ],
      temperature: 0.3,
      max_tokens: 1500
    });

    const content = response.choices[0]?.message?.content;
    
    if (!content) {
      throw new Error('AI分析服务未返回有效内容');
    }

    // 尝试解析JSON
    try {
      return JSON.parse(content);
    } catch {
      // 如果解析失败，返回基础分析
      return {
        sentiment: 'neutral',
        urgency: 'medium',
        categories: ['general'],
        keyPoints: [],
        actionItems: [],
        emailType: 'information'
      };
    }

  } catch (error) {
    console.error('AI邮件分析失败:', error);
    
    // 返回基础分析
    return {
      sentiment: 'neutral',
      urgency: 'medium',
      categories: ['general'],
      keyPoints: [],
      actionItems: [],
      emailType: 'information'
    };
  }
};

/**
 * 智能分类邮件
 */
export const categorizeEmail = async (email: Email, categories: string[]): Promise<string> => {
  const emailContent = email.htmlBody || email.body || '';

  try {
    const prompt = `
      你是一个邮件分类助手。请根据以下邮件内容和可选分类，选择最合适的分类。

      邮件主题: ${email.subject}
      发件人: ${email.from}
      邮件内容: ${emailContent}

      可选分类: ${categories.join(', ')}

      请只返回最合适的分类名称，不要其他文本。
    `;

    const response = await openai.chat.completions.create({
      model: 'gpt-4',
      messages: [
        {
          role: 'system',
          content: '你是一个专业的邮件分类助手。只返回最合适的分类名称，不要其他文本。'
        },
        {
          role: 'user',
          content: prompt
        }
      ],
      temperature: 0.1,
      max_tokens: 50
    });

    const category = response.choices[0]?.message?.content?.trim();
    
    return category || categories[0] || 'general';
  } catch (error) {
    console.error('AI邮件分类失败:', error);
    return categories[0] || 'general';
  }
};