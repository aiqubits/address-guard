import OpenAI from 'openai';
import { Transaction } from './blockchain.service';

export class AIService {
  private openai: OpenAI;
  private model: string;

  constructor() {
    const apiUrl = process.env.AI_API_URL || 'https://ai-gateway.vercel.sh/v1';
    const apiKey = process.env.AI_GATEWAY_API_KEY || process.env.AI_API_KEY || '';
    const model = process.env.AI_API_MODEL || 'anthropic/claude-sonnet-4';
    
    this.openai = new OpenAI({
      apiKey,
      baseURL: apiUrl,
    });
    
    // 存储模型名称供后续使用
    this.model = model;
  }

  // 分析地址风险
  async analyzeAddressRisk(transactions: Transaction[]): Promise<number> {
    try {
      // 如果没有交易记录，返回低风险分数
      if (transactions.length === 0) {
        return 0;
      }

      // 检查是否配置了必要的API密钥
      const apiKey = process.env.AI_GATEWAY_API_KEY || process.env.AI_API_KEY;
      if (!apiKey) {
        console.warn("AI API key not configured, using default risk assessment");
        return this.fallbackRiskAssessment(transactions);
      }

      // 构建交易历史描述
      const transactionsDescription = transactions.map(tx => 
        `交易哈希: ${tx.hash}\n发送方: ${tx.from}\n接收方: ${tx.to}\n金额: ${tx.value} ETH\n时间: ${tx.timestamp.toISOString()}\n区块号: ${tx.blockNumber}`
      ).join('\n\n');

      // 根据不同的AI模型调整提示词
      let prompt: string;
        // DeepSeek模型的提示词
      prompt = `作为区块链安全专家，请分析以下交易历史记录并评估地址风险：

${transactionsDescription}

分析要点：
1. 交易频率与金额异常
2. 与已知高风险地址的交互
3. 资金流向的可疑模式
4. 合约交互的异常行为

评分标准：
- 如果存在明确的高风险活动证据（如参与诈骗、洗钱或与已知恶意地址频繁交互等）：10分
- 无明显异常：0分
- 可疑但证据不足：4分

请只返回0、4或10中的一个数字作为评分。`;

      // 调用AI API
      const completion = await this.openai.chat.completions.create({
        model: this.model,
        messages: [
          {
            role: 'user',
            content: prompt,
          },
        ],
        stream: false,
        max_tokens: 10, // 限制输出长度，因为我们只需要一个数字
      });

      // 解析AI返回的分数
      const aiResponse = completion.choices[0].message.content?.trim();
      const score = parseInt(aiResponse || '0');
      
      // 确保返回的是有效的分数值
      if ([0, 4, 10].includes(score)) {
        return score;
      }
      
      // 如果AI返回了意外的值，默认返回中等风险
      return 4;
    } catch (error) {
      console.error("Error analyzing address risk with AI:", error);
      // 在AI服务不可用时，使用降级风险评估
      return this.fallbackRiskAssessment(transactions);
    }
  }

  // 降级风险评估方法
  private fallbackRiskAssessment(transactions: Transaction[]): number {
    // 简单的基于规则的风险评估
    if (transactions.length === 0) {
      return 0; // 无交易记录，低风险
    }

    // 计算交易频率和金额
    const now = new Date();
    const oneWeekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const recentTransactions = transactions.filter(tx => tx.timestamp >= oneWeekAgo);
    
    // 如果一周内有大量交易（超过50笔），增加风险分数
    if (recentTransactions.length > 50) {
      return 4; // 中等风险
    }

    // 检查是否有大额交易（超过100 ETH）
    const hasLargeTransactions = transactions.some(tx => parseFloat(tx.value) > 100);
    if (hasLargeTransactions) {
      return 4; // 中等风险
    }

    // 默认低风险
    return 0;
  }
}