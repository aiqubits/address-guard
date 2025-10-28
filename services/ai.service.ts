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
      prompt = `As a senior blockchain security expert, you need to analyze the following transaction history and assess address risks:

${transactionsDescription}

Analysis points:
1. Abnormal transaction frequency and amount
2. Interaction with known high-risk addresses
3. Suspicious patterns of fund flow
4. Abnormal behavior in contract interaction

Scoring standard:
- If there are clear high-risk activity evidences (e.g., participating in scams, money laundering, or frequent interaction with known malicious addresses): 10 points
- No obvious exceptions: 0 points
- Suspicious but insufficient evidence: 4 points

Your response should be a JSON string in the following format:
  \n{{\"risk_score\": \"0-10\", \"explanation\": \"Detailed explanation of the risk assessment\"}}

Where risk_score can only be one of the following values: 0, 4, or 10. explanation is a detailed explanation of the risk assessment based on the risk_score.`;
      console.log('Prompt:', prompt);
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
        // max_tokens: 10, // 限制输出长度，因为我们只需要一个数字
      });
        console.log('AI Response:', completion.choices[0].message.content);
      // 解析AI返回的分数
      const aiResponse = completion.choices[0].message.content?.trim();

      // 尝试解析JSON字符串
      let riskScore = 0;
      let explanation = '';

      try {
        // 提取JSON内容，处理可能的Markdown代码块
        let jsonContent = aiResponse || '{}';
        
        // 如果响应包含Markdown代码块，提取其中的JSON内容
        if (jsonContent.includes('```json')) {
          const start = jsonContent.indexOf('```json') + 7;
          const end = jsonContent.indexOf('```', start);
          if (end > start) {
            jsonContent = jsonContent.substring(start, end).trim();
          } else {
            // 如果没有找到结束标记，取从开始到末尾的内容
            jsonContent = jsonContent.substring(start).trim();
          }
        } else if (jsonContent.includes('```')) {
          // 处理没有指定语言标记的代码块
          const start = jsonContent.indexOf('```') + 3;
          const end = jsonContent.indexOf('```', start);
          if (end > start) {
            jsonContent = jsonContent.substring(start, end).trim();
          } else {
            // 如果没有找到结束标记，取从开始到末尾的内容
            jsonContent = jsonContent.substring(start).trim();
          }
        }
        
        // console.log('Extracted JSON content:', jsonContent);
        
        // 尝试直接解析JSON
        try {
          const jsonResponse = JSON.parse(jsonContent);
          riskScore = parseInt(jsonResponse.risk_score) || 0;
          explanation = jsonResponse.explanation || '';
        } catch (directParseError) {
          // 如果直接解析失败，尝试修复JSON
          console.log('Direct JSON parse failed, attempting to fix JSON');
          
          // 尝试补全不完整的JSON
          if (jsonContent.includes('"risk_score":') && !jsonContent.includes('"risk_score": "')) {
            // 如果有risk_score但没有值，添加默认值
            jsonContent = jsonContent.replace('"risk_score":', '"risk_score": "0"');
          }
          
          // 如果JSON不完整，尝试补全
          if (jsonContent.startsWith('{') && !jsonContent.endsWith('}')) {
            // 检查是否以逗号或引号结尾
            if (jsonContent.endsWith(',') || jsonContent.endsWith('"')) {
              jsonContent = jsonContent.slice(0, -1);
            }
            jsonContent += '}';
          }
          
          // 尝试添加缺失的引号
          if (jsonContent.includes('"risk_score":') && !jsonContent.includes('"risk_score": "')) {
            jsonContent = jsonContent.replace('"risk_score":', '"risk_score": "0"');
          }
          
          // 尝试修复常见的JSON格式问题
          if (jsonContent.includes('"risk_score": "') && !jsonContent.includes('"risk_score": "0"') && 
              !jsonContent.includes('"risk_score": "4"') && !jsonContent.includes('"risk_score": "10"')) {
            // 如果有risk_score但没有有效值，添加默认值
            jsonContent = jsonContent.replace(/"risk_score":\s*"[^"]*"/, '"risk_score": "0"');
          }
          
          // 再次尝试解析
          try {
            const jsonResponse = JSON.parse(jsonContent);
            riskScore = parseInt(jsonResponse.risk_score) || 0;
            explanation = jsonResponse.explanation || '';
          } catch (fixParseError) {
            console.log('Fixed JSON parse also failed, using regex extraction');
            // 如果修复后的JSON仍然无法解析，使用正则表达式提取
            const scoreMatch = jsonContent.match(/risk_score["\s]*:["\s]*(\d+)/);
            if (scoreMatch) {
              riskScore = parseInt(scoreMatch[1]);
              console.log(`Extracted risk score from fixed JSON: ${riskScore}`);
            }
          }
        }
      } catch (error) {
        console.error("Error parsing AI response JSON:", error);
        
        // 尝试从响应中直接提取数字
        const scoreMatch = aiResponse?.match(/risk_score["\s]*:["\s]*(\d+)/);
        if (scoreMatch) {
          riskScore = parseInt(scoreMatch[1]);
          console.log(`Extracted risk score from text: ${riskScore}`);
        }
      }
      
      // 确保返回的是有效的分数值
      if ([0, 4, 10].includes(riskScore)) {
        return riskScore;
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