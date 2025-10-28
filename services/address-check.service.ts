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
      console.log(`开始检查地址: ${address}`);
      
      // 检查地址是否在黑名单中
      const blacklisted = await this.blacklistService.isBlacklisted(address);
      if (blacklisted) {
        console.log(`地址 ${address} 在黑名单中`);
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
      console.log(`地址 ${address} 的现有记录:`, existingRecord ? JSON.stringify(existingRecord, null, 2) : '无');
      
      // 如果今日已检查，则直接返回风险信息
      if (existingRecord && this.isSameDay(existingRecord.last_checked_at, new Date())) {
        console.log(`地址 ${address} 今日已检查，直接返回结果`);
        // 确保返回的结果符合Spec.md要求：低风险地址不应有异常活动记录
        const filteredAbnormalActivities = existingRecord.risk_level === 'low' ? [] : existingRecord.abnormal_activities;
        console.log(`地址 ${address} 风险等级为${existingRecord.risk_level}，过滤后异常活动记录: ${filteredAbnormalActivities.length}`);
        
        return {
          status: existingRecord.risk_level === 'low' ? 'normal' : 'warning',
          address,
          address_type: existingRecord.address_type,
          risk_level: existingRecord.risk_level,
          abnormal_activities: filteredAbnormalActivities,
          abnormal_transactions: existingRecord.abnormal_transactions,
          last_checked_at: existingRecord.last_checked_at,
          action: existingRecord.risk_level === 'high' ? 'block' : 
                  existingRecord.risk_level === 'medium' ? 'warn' : 'allow'
        };
      }
      
      // 如果需要进一步分析，进入交易分析模块
      console.log(`地址 ${address} 需要进一步分析`);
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
      console.log(`开始分析地址 ${address} 的交易`);
      
      // 步骤1: 检查地址余额
      const balance = await this.blockchainService.getBalance(address);
      let input_address_risk = balance < 0.1 ? 1 : 0;
      console.log(`地址 ${address} 余额: ${balance}, 输入地址风险: ${input_address_risk}`);
      
      // 步骤2: 确定需要分析的交易历史范围
      const startBlock = existingRiskAddress ? existingRiskAddress.last_checked_blocks : 1;
      const transactions = await this.blockchainService.getTransactions(address, startBlock);
      console.log(`地址 ${address} 的交易数量: ${transactions.length}`);
      
      // 步骤3: AI 风险分析
      const aiScore = await this.aiService.analyzeAddressRisk(transactions);
      console.log(`地址 ${address} AI评分: ${aiScore}`);
      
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
      console.log(`地址 ${address} 最终评分: ${finalScore}, 风险等级: ${riskLevel}`);
      
      // 步骤5: 更新数据库记录
      const now = new Date();
      const addressType = await this.determineAddressType(address);
      console.log(`地址 ${address} 类型: ${addressType}`);
      
      // 检查是否需要添加新的异常活动记录
      // 根据Spec.md，只有当AI检测到风险时（aiScore > 0）才添加异常活动记录
      let abnormal_activities: Date[];
      if (aiScore > 0) {
        const currentAbnormalActivities = existingRiskAddress?.abnormal_activities || [];
        console.log(`地址 ${address} 当前异常活动记录: ${currentAbnormalActivities.length}`);
        
        // 检查今天是否已经有异常活动记录
        const todayRecord = currentAbnormalActivities.some(date => 
          this.isSameDay(new Date(date), now)
        );
        
        // 如果今天没有记录，则添加一条
        if (!todayRecord) {
          abnormal_activities = [...currentAbnormalActivities, now];
          console.log(`地址 ${address} 添加新的异常活动记录: ${now.toISOString()}`);
        } else {
          abnormal_activities = currentAbnormalActivities;
          console.log(`地址 ${address} 今日已有异常活动记录，不添加新记录`);
        }
      } else {
        // 如果AI未检测到风险，保留原有异常记录或使用空数组
        abnormal_activities = existingRiskAddress?.abnormal_activities || [];
        console.log(`地址 ${address} AI未检测到风险，保留原有异常记录: ${abnormal_activities.length}`);
      }
      
      // 添加日志记录
      console.log(`地址 ${address} AI评分: ${aiScore}, 风险等级: ${riskLevel}, 异常活动记录: ${abnormal_activities.length}`);
      
      // 异常交易哈希处理逻辑：采用增量追加模式
      // 从交易历史中提取最近的交易哈希作为异常交易记录
      const abnormal_transactions = aiScore > 0 && transactions.length > 0
        ? [...(existingRiskAddress?.abnormal_transactions || []), transactions[0].hash] // 添加最新交易的哈希
        : (existingRiskAddress?.abnormal_transactions || []); // 保持原有记录或空数组
      
      console.log(`地址 ${address} 异常交易记录: ${abnormal_transactions.length}`);
      
      if (existingRiskAddress) {
        // 更新现有记录 - 采用增量追加模式
        console.log(`地址 ${address} 更新现有记录`);
        await RiskAddressService.update(Number(existingRiskAddress.id), {
          address_type: addressType,
          risk_level: riskLevel,
          abnormal_activities: abnormal_activities,
          abnormal_transactions: abnormal_transactions,
          last_checked_at: now,
        });
      } else {
        // 创建新记录 - 采用直接写入模式
        console.log(`地址 ${address} 创建新记录`);
        await RiskAddressService.create({
          address,
          address_type: addressType,
          risk_level: riskLevel,
          abnormal_activities, // 直接写入包含当前异常日期(如有)的数组
          abnormal_transactions, // 直接写入包含当前异常交易哈希(如有)的数组
          created_at: now,
          last_checked_at: now,
          last_checked_blocks: startBlock
        });
      }
      
      // 步骤6: 高风险地址自动加入黑名单
      if (riskLevel === 'high') {
        console.log(`地址 ${address} 风险等级为高，自动加入黑名单`);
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
      
      console.log(`地址 ${address} 返回结果: status=${riskLevel === 'low' ? 'normal' : 'warning'}, action=${riskLevel === 'medium' ? 'warn' : 'allow'}`);
      // 确保返回的结果符合Spec.md要求：低风险地址不应有异常活动记录
      const filteredAbnormalActivities = riskLevel === 'low' ? [] : abnormal_activities;
      console.log(`地址 ${address} 风险等级为${riskLevel}，过滤后异常活动记录: ${filteredAbnormalActivities.length}`);
      
      return {
        status: riskLevel === 'low' ? 'normal' : 'warning',
        address,
        address_type: addressType,
        risk_level: riskLevel,
        abnormal_activities: filteredAbnormalActivities,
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
  private isSameDay(date1: Date | string, date2: Date): boolean {
    // 如果date1是字符串，先转换为Date对象
    const d1 = typeof date1 === 'string' ? new Date(date1) : date1;
    
    // 检查日期是否有效
    if (isNaN(d1.getTime())) {
      console.error('无效的日期:', date1);
      return false;
    }
    
    return d1.getFullYear() === date2.getFullYear() &&
      d1.getMonth() === date2.getMonth() &&
      d1.getDate() === date2.getDate();
  }

  // 确定地址类型
  private async determineAddressType(address: string): Promise<'wallet' | 'contract'> {
    const isContract = await this.blockchainService.isContract(address);
    return isContract ? 'contract' : 'wallet';
  }
}