import Imap from 'imap';
import { simpleParser } from 'mailparser';
import { PrismaClient } from '@prisma/client';
import { analyzeEmail, categorizeEmail } from './aiService';

const prisma = new PrismaClient();

export interface EmailSyncConfig {
  host: string;
  port: number;
  user: string;
  password: string;
  secure: boolean;
}

export interface SyncResult {
  success: boolean;
  syncedCount: number;
  errorCount: number;
  errors: string[];
  newEmails: string[];
}

/**
 * IMAP邮件同步服务
 */
export class EmailSyncService {
  private imap: Imap;
  private config: EmailSyncConfig;

  constructor(config: EmailSyncConfig) {
    this.config = config;
    this.imap = new Imap({
      user: config.user,
      password: config.password,
      host: config.host,
      port: config.port,
      tls: config.secure,
      connTimeout: 10000,
      autodetectEncoding: true
    });

    this.imap.on('error', (err) => {
      console.error('IMAP错误:', err);
    });

    this.imap.on('end', () => {
      console.log('IMAP连接结束');
    });
  }

  /**
   * 同步邮件
   */
  public async syncEmails(userId: string, folder: string = 'INBOX'): Promise<SyncResult> {
    return new Promise((resolve, reject) => {
      const result: SyncResult = {
        success: true,
        syncedCount: 0,
        errorCount: 0,
        errors: [],
        newEmails: []
      };

      try {
        this.imap.connect();
      } catch (error) {
        result.success = false;
        result.errors.push('IMAP连接失败');
        resolve(result);
        return;
      }

      this.imap.once('ready', () => {
        console.log('IMAP连接就绪');
        
        this.imap.openBox(folder, false, (err, box) => {
          if (err) {
            result.success = false;
            result.errors.push(`打开文件夹失败: ${err.message}`);
            this.imap.end();
            resolve(result);
            return;
          }

          // 搜索未读邮件
          const searchCriteria = ['UNSEEN'];
          
          this.imap.search(searchCriteria, (searchErr, results) => {
            if (searchErr) {
              result.success = false;
              result.errors.push(`搜索邮件失败: ${searchErr.message}`);
              this.imap.end();
              resolve(result);
              return;
            }

            if (results.length === 0) {
              console.log('没有新邮件');
              this.imap.end();
              resolve(result);
              return;
            }

            console.log(`找到 ${results.length} 封新邮件`);
            
            // 处理每封邮件
            let processed = 0;
            const processNext = () => {
              if (processed >= results.length) {
                this.imap.end();
                resolve(result);
                return;
              }

              const uid = results[processed];
              this.fetchEmail(uid, userId, result)
                .then(() => {
                  processed++;
                  processNext();
                })
                .catch((error) => {
                  result.errorCount++;
                  result.errors.push(`处理邮件UID ${uid} 失败: ${error.message}`);
                  processed++;
                  processNext();
                });
            };

            processNext();
          });
        });
      });

      this.imap.once('error', (err) => {
        result.success = false;
        result.errors.push(`IMAP错误: ${err.message}`);
        resolve(result);
      });

      this.imap.once('end', () => {
        console.log('邮件同步完成');
        resolve(result);
      });
    });
  }

  /**
   * 获取单封邮件
   */
  private async fetchEmail(uid: number, userId: string, result: SyncResult): Promise<void> {
    return new Promise((resolve, reject) => {
      this.imap.fetch(uid, { bodies: '', markSeen: true }, (fetchErr, fetch) => {
        if (fetchErr) {
          reject(new Error(`获取邮件失败: ${fetchErr.message}`));
          return;
        }

        fetch.on('message', (msg) => {
          let buffer = '';

          msg.on('body', (stream) => {
            stream.on('data', (chunk) => {
              buffer += chunk.toString();
            });
            stream.once('end', async () => {
              try {
                // 解析邮件内容
                await this.parseEmail(buffer, userId, result);
                resolve();
              } catch (error) {
                reject(error);
              }
            });
          });
        });

        fetch.once('error', (err) => {
          reject(new Error(`邮件解析错误: ${err.message}`));
        });
      });
    });
  }

  /**
   * 解析邮件内容
   */
  private async parseEmail(
    rawEmail: string, 
    userId: string, 
    result: SyncResult
  ): Promise<void> {
    try {
      // 使用mailparser解析邮件
      const parsed = await simpleParser(rawEmail);
      
      // 准备邮件数据
      const emailData = {
        messageId: parsed.headers.get('message-id') || parsed.id || Date.now().toString(),
        subject: parsed.subject || '无主题',
        from: parsed.from?.text || 'unknown@example.com',
        to: parsed.to?.value?.map((addr: any) => addr.address) || [],
        cc: parsed.cc?.value?.map((addr: any) => addr.address) || [],
        bcc: parsed.bcc?.value?.map((addr: any) => addr.address) || [],
        date: parsed.date || new Date(),
        body: parsed.text || '',
        htmlBody: parsed.html || '',
        attachments: parsed.attachments?.map((attachment: any) => ({
          filename: attachment.filename,
          contentType: attachment.contentType,
          size: attachment.size,
          cid: attachment.cid
        })) || []
      };

      // 检查邮件是否已存在
      const existingEmail = await prisma.email.findFirst({
        where: {
          messageId: emailData.messageId,
          userId
        }
      });

      if (existingEmail) {
        return; // 邮件已存在，跳过
      }

      // 创建邮件记录
      const email = await prisma.email.create({
        data: {
          messageId: emailData.messageId,
          subject: emailData.subject,
          from: emailData.from,
          to: emailData.to,
          cc: emailData.cc,
          bcc: emailData.bcc,
          body: emailData.body,
          htmlBody: emailData.htmlBody,
          date: emailData.date,
          size: rawEmail.length,
          userId,
          attachments: JSON.stringify(emailData.attachments)
        }
      });

      result.newEmails.push(email.id);
      result.syncedCount++;

      // 使用AI分析邮件
      try {
        const analysis = await analyzeEmail(email);
        
        // 更新邮件分类
        const userCategories = await prisma.emailCategory.findMany({
          where: { userId }
        });

        if (userCategories.length > 0) {
          const bestCategory = await categorizeEmail(email, userCategories.map(cat => cat.name));
          const category = userCategories.find(cat => cat.name === bestCategory);
          
          if (category) {
            await prisma.email.update({
              where: { id: email.id },
              data: { categoryId: category.id }
            });
          }
        }

        // 如果有行动项，创建行动项
        if (analysis.actionItems && analysis.actionItems.length > 0) {
          for (const action of analysis.actionItems) {
            await prisma.actionItem.create({
              data: {
                title: action.title,
                description: action.description || '',
                dueDate: action.dueDate,
                priority: action.priority,
                status: 'PENDING',
                emailId: email.id,
                userId
              }
            });
          }
        }

        console.log(`成功处理邮件: ${email.subject}`);

      } catch (aiError) {
        console.warn(`AI分析邮件失败: ${aiError}`);
        // AI分析失败不影响邮件同步
      }

    } catch (error) {
      throw new Error(`邮件解析失败: ${error.message}`);
    }
  }

  /**
   * 断开连接
   */
  public disconnect(): void {
    if (this.imap.state !== 'disconnected') {
      this.imap.end();
    }
  }
}

/**
 * 邮箱配置验证
 */
export const validateEmailConfig = (config: EmailSyncConfig): { valid: boolean; errors: string[] } => {
  const errors: string[] = [];

  if (!config.user || !config.user.includes('@')) {
    errors.push('邮箱地址格式不正确');
  }

  if (!config.password || config.password.length < 6) {
    errors.push('密码不能为空且长度至少6位');
  }

  if (!config.host) {
    errors.push('邮件服务器地址不能为空');
  }

  if (!config.port || config.port < 1 || config.port > 65535) {
    errors.push('端口号必须在1-65535之间');
  }

  return {
    valid: errors.length === 0,
    errors
  };
};

/**
 * 创建邮箱配置
 */
export const createEmailSyncConfig = (emailConfig: any): EmailSyncConfig => {
  return {
    host: emailConfig.imap_host || 'imap.gmail.com',
    port: emailConfig.imap_port || 993,
    user: emailConfig.email,
    password: emailConfig.password,
    secure: emailConfig.imap_secure !== false
  };
};