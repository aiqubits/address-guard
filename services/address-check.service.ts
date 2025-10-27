import { AIService } from './ai.service';
import { BlockchainService } from './blockchain.service';
import { RiskAddressService } from './risk-address.service';
import { BlacklistManagementService } from './blacklist-management.service';
import { RiskAddress, AddressCheckResult } from '../types';

export class AddressCheckService {
  private aiService: AIService;
  private blockchainService: BlockchainService;
  private blacklistService: BlacklistManagementService;

  constructor() {
    this.aiService = new AIService();
    this.blockchainService = new BlockchainService();
    this.blacklistService = new BlacklistManagementService();
  }

  // 检查地址风险
  async checkAddress(address: string): Promise<AddressCheckResult> {
    try {
      // 检查地址是否在黑名单中
      const blacklisted = await this.blacklistService.isBlacklisted(address);
      if (blacklisted) {
        const blacklistInfo = await this.blacklistService.getBlacklistInfo(address);
        return {
          status: 'blocked',
          address,
          address_type: blacklistInfo.address_type,
          risk_level: 'high',
          blacklisted_at: blacklistInfo.added_at,
          added_by: blacklistInfo.added_by,
          reason: blacklistInfo.reason || '地址存在于黑名单中',
          action: 'block'
        };
      }
      
      // 检查数据库中是否已有该地址的记录
      const existingRecord = await RiskAddressService.findByAddress(address);
      
      // 如果今日已检查，则直接返回风险信息
      if (existingRecord && this.isSameDay(existingRecord.last_checked_at, new Date())) {
        return {
          status: existingRecord.risk_level === 'low' ? 'normal' : 'warning',
          address,
          address_type: existingRecord.address_type,
          risk_level: existingRecord.risk_level,
          abnormal_activities: existingRecord.abnormal_activities,
          abnormal_transactions: existingRecord.abnormal_transactions,
          last_checked_at: existingRecord.last_checked_at,
          action: existingRecord.risk_level === 'high' ? 'block' : 'warn'
        };
      }
      
      // 如果需要进一步分析，进入交易分析模块
      return await this.analyzeTransactions(address, existingRecord || undefined);
    } catch (error) {
      console.error('地址检查失败:', error);
      throw error;
    }
  }

  // 分析交易并评估风险
  private async analyzeTransactions(
    address: string,
    existingRiskAddress?: RiskAddress
  ): Promise<AddressCheckResult> {
    try {
      // 步骤1: 检查地址余额
      const balance = await this.blockchainService.getBalance(address);
      let input_address_risk = balance < 0.1 ? 1 : 0;
      
      // 步骤2: 确定需要分析的交易历史范围
      const startDate = existingRiskAddress ? existingRiskAddress.last_checked_at : undefined;
      const transactions = await this.blockchainService.getTransactions(address, startDate);
      
      // 步骤3: AI 风险分析
      const aiScore = await this.aiService.analyzeAddressRisk(transactions);
      
      // 步骤4: 计算最终风险分数并确定等级
      const finalScore = aiScore + input_address_risk;
      let riskLevel: 'low' | 'medium' | 'high';
      
      if (finalScore >= 10) {
        riskLevel = 'high';
      } else if (finalScore >= 5) {
        riskLevel = 'medium';
      } else {
        riskLevel = 'low';
      }
      
      // 步骤5: 更新数据库记录
      const now = new Date();
      const addressType = await this.determineAddressType(address);
      
      // 异常活动日期处理逻辑：采用增量追加模式
      const abnormal_activities = aiScore > 0 
        ? [...(existingRiskAddress?.abnormal_activities || []), now] // 增量追加模式
        : (existingRiskAddress?.abnormal_activities || []); // 保持原有记录或空数组
      
      // 异常交易哈希处理逻辑：采用增量追加模式
      // 从交易历史中提取最近的交易哈希作为异常交易记录
      const abnormal_transactions = aiScore > 0 && transactions.length > 0
        ? [...(existingRiskAddress?.abnormal_transactions || []), transactions[0].hash] // 添加最新交易的哈希
        : (existingRiskAddress?.abnormal_transactions || []); // 保持原有记录或空数组
      
      if (existingRiskAddress) {
        // 更新现有记录 - 采用增量追加模式
        await RiskAddressService.update(Number(existingRiskAddress.id), {
          address_type: addressType,
          risk_level: riskLevel,
          abnormal_activities: abnormal_activities,
          abnormal_transactions: abnormal_transactions,
          last_checked_at: now,
        });
      } else {
        // 创建新记录 - 采用直接写入模式
        await RiskAddressService.create({
          address,
          address_type: addressType,
          risk_level: riskLevel,
          abnormal_activities, // 直接写入包含当前异常日期(如有)的数组
          abnormal_transactions, // 直接写入包含当前异常交易哈希(如有)的数组
          created_at: now,
          last_checked_at: now
        });
      }
      
      // 步骤6: 高风险地址自动加入黑名单
      if (riskLevel === 'high') {
        await this.blacklistService.addToBlacklist(address, 'auto', 'AI检测为高风险地址');
        return {
          status: 'blocked',
          address,
          address_type: addressType,
          risk_level: 'high',
          blacklisted_at: now,
          added_by: 'auto',
          reason: 'AI检测为高风险地址',
          action: 'block'
        };
      }
      
      return {
        status: riskLevel === 'low' ? 'normal' : 'warning',
        address,
        address_type: addressType,
        risk_level: riskLevel,
        abnormal_activities,
        abnormal_transactions,
        last_checked_at: now,
        action: riskLevel === 'medium' ? 'warn' : 'allow'
      };
    } catch (error) {
      console.error('交易分析失败:', error);
      throw error;
    }
  }

  // 判断是否为同一天
  private isSameDay(date1: Date, date2: Date): boolean {
    return date1.getFullYear() === date2.getFullYear() &&
      date1.getMonth() === date2.getMonth() &&
      date1.getDate() === date2.getDate();
  }

  // 确定地址类型
  private async determineAddressType(address: string): Promise<'wallet' | 'contract'> {
    const isContract = await this.blockchainService.isContract(address);
    return isContract ? 'contract' : 'wallet';
  }
}