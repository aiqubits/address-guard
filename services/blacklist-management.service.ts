import { BlacklistService } from './blacklist.service';
import { BlockchainService } from './blockchain.service';
import { BlacklistedAddress } from '../types';

export class BlacklistManagementService {
  private blockchainService: BlockchainService;

  constructor() {
    this.blockchainService = new BlockchainService();
  }

  // 添加地址到黑名单
  async addToBlacklist(address: string, addedBy: 'manual' | 'auto', reason?: string): Promise<BlacklistedAddress> {
    try {
      // 检查地址是否已在黑名单中
      const existing = await BlacklistService.findByAddress(address);
      if (existing) {
        return existing; // 已存在则直接返回
      }
      
      // 确定地址类型
      const addressType = await this.blockchainService.determineAddressType(address);
      
      // 创建新的黑名单记录
      return await BlacklistService.create({
        address,
        address_type: addressType,
        added_by: addedBy,
        added_at: new Date(),
        reason: reason || (addedBy === 'auto' ? '自动检测为高风险地址' : '手动添加')
      });
    } catch (error) {
      console.error("Error adding address to blacklist:", error);
      throw error;
    }
  }

  // 从黑名单中移除地址
  async removeFromBlacklist(address: string): Promise<boolean> {
    try {
      return await BlacklistService.removeByAddress(address);
    } catch (error) {
      console.error("Error removing address from blacklist:", error);
      throw error;
    }
  }

  // 获取黑名单列表
  async getBlacklist(page: number = 1, pageSize: number = 50) {
    try {
      return await BlacklistService.findAll(page, pageSize);
    } catch (error) {
      console.error("Error getting blacklist:", error);
      throw error;
    }
  }

  // 检查地址是否在黑名单中
  async isBlacklisted(address: string): Promise<boolean> {
    try {
      return await BlacklistService.isBlacklisted(address);
    } catch (error) {
      console.error("Error checking if address is blacklisted:", error);
      throw error;
    }
  }

  // 批量添加地址到黑名单
  async batchAddToBlacklist(addresses: string[], addedBy: 'manual' | 'auto', reason?: string): Promise<{ success: string[], failed: string[] }> {
    const success: string[] = [];
    const failed: string[] = [];

    for (const address of addresses) {
      try {
        await this.addToBlacklist(address, addedBy, reason);
        success.push(address);
      } catch (error) {
        console.error(`Failed to add address ${address} to blacklist:`, error);
        failed.push(address);
      }
    }

    return { success, failed };
  }

  // 批量从黑名单中移除地址
  async batchRemoveFromBlacklist(addresses: string[]): Promise<{ success: string[], failed: string[] }> {
    const success: string[] = [];
    const failed: string[] = [];

    for (const address of addresses) {
      try {
        await this.removeFromBlacklist(address);
        success.push(address);
      } catch (error) {
        console.error(`Failed to remove address ${address} from blacklist:`, error);
        failed.push(address);
      }
    }

    return { success, failed };
  }

  // 获取黑名单地址信息
  async getBlacklistInfo(address: string): Promise<BlacklistedAddress> {
    try {
      const result = await BlacklistService.findByAddress(address);
      if (!result) {
        throw new Error(`地址 ${address} 不在黑名单中`);
      }
      return result;
    } catch (error) {
      console.error("Error getting blacklist info:", error);
      throw error;
    }
  }

  // 获取黑名单统计信息
  async getBlacklistStats(): Promise<{ total: number, manual: number, auto: number }> {
    try {
      const total = await BlacklistService.count();
      
      // 获取手动添加的数量
      const manualResult = await BlacklistService.findAll(1, 1); // 这里简化实现，实际应该添加专门的查询方法
      const manual = 0; // 简化实现
      
      // 获取自动添加的数量
      const auto = 0; // 简化实现
      
      return { total, manual, auto };
    } catch (error) {
      console.error("Error getting blacklist stats:", error);
      throw error;
    }
  }
}