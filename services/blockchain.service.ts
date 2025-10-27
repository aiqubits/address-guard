import { ethers } from 'ethers';

// 模拟交易数据类型
export interface Transaction {
  hash: string;
  from: string;
  to: string;
  value: string;
  timestamp: Date;
  blockNumber: number;
}

export class BlockchainService {
  private provider: ethers.JsonRpcProvider;
  private timeoutMs: number = 5000; // 5秒超时

  constructor() {
    const rpcUrl = process.env.BLOCKCHAIN_RPC_URL || "https://mainnet.infura.io/v3/YOUR_INFURA_PROJECT_ID";
    this.provider = new ethers.JsonRpcProvider(rpcUrl);
  }

  // 获取地址余额（以太币）
  async getBalance(address: string): Promise<number> {
    try {
      // 添加超时处理
      const balancePromise = this.provider.getBalance(address);
      const timeoutPromise = new Promise((_, reject) => 
        setTimeout(() => reject(new Error('Request timeout')), this.timeoutMs)
      );
      
      const balance = await Promise.race([balancePromise, timeoutPromise]) as bigint;
      return parseFloat(ethers.formatEther(balance));
    } catch (error) {
      console.error("Error getting balance:", error);
      // 在实际应用中，这里应该有更好的错误处理
      return 0;
    }
  }

  // 获取地址的交易历史
  async getTransactions(address: string, startDate?: Date): Promise<Transaction[]> {
    try {
      // 注意：在实际应用中，获取完整交易历史可能需要使用 Etherscan API 或其他服务
      // 这里提供一个简化的模拟实现
      
      // 在实际应用中，这里应该调用区块链 API 获取交易历史
      // 例如使用 Etherscan API:
      // const apiKey = process.env.ETHERSCAN_API_KEY;
      // const url = `https://api.etherscan.io/api?module=account&action=txlist&address=${address}&startblock=${startBlock}&endblock=${endBlock}&sort=desc&apikey=${apiKey}`;
      
      // 为了演示，我们返回一个模拟的交易列表
      // 在实际应用中，应该替换为真实的 API 调用
      const mockTransactions: Transaction[] = [
        {
          hash: "0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef",
          from: "0x742d35Cc6634C0532925a3b844Bc454e4438f44e",
          to: "0x8ba1f109551bD432803012645Hac136c",
          value: "0.5",
          timestamp: new Date("2023-07-15T10:30:00Z"),
          blockNumber: 17563210
        },
        {
          hash: "0xabcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890",
          from: "0x8ba1f109551bD432803012645Hac136c",
          to: "0x742d35Cc6634C0532925a3b844Bc454e4438f44e",
          value: "1.2",
          timestamp: new Date("2023-07-10T14:45:00Z"),
          blockNumber: 17559876
        }
      ];

      // 如果提供了开始日期，则过滤交易
      if (startDate) {
        return mockTransactions.filter(tx => tx.timestamp >= startDate);
      }

      return mockTransactions;
    } catch (error) {
      console.error("Error getting transactions:", error);
      return [];
    }
  }

  // 检查地址是否为合约地址
  async isContract(address: string): Promise<boolean> {
    try {
      // 添加超时处理
      const codePromise = this.provider.getCode(address);
      const timeoutPromise = new Promise((_, reject) => 
        setTimeout(() => reject(new Error('Request timeout')), this.timeoutMs)
      );
      
      const code = await Promise.race([codePromise, timeoutPromise]) as string;
      return code !== '0x';
    } catch (error) {
      console.error("Error checking if address is contract:", error);
      return false;
    }
  }

  // 确定地址类型
  async determineAddressType(address: string): Promise<'wallet' | 'contract'> {
    const isContract = await this.isContract(address);
    return isContract ? 'contract' : 'wallet';
  }
}