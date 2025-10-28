import { ethers } from 'ethers';
import axios from 'axios';
import { Transaction } from '../types';

// 模拟的区块链服务类
export class BlockchainService {
  private provider: ethers.JsonRpcProvider;

  constructor(rpcUrl?: string) {
    // 使用环境变量中的RPC URL或默认URL
    const defaultRpcUrl = process.env.BLOCKCHAIN_RPC_URL || 'https://sepolia.infura.io/v3/9aa3d95b3bc440fa88ea12eaa4456161';
    this.provider = new ethers.JsonRpcProvider(defaultRpcUrl);
  }

  /**
   * 获取地址余额
   */
  async getBalance(address: string): Promise<string> {
    try {
      const balance = await this.provider.getBalance(address);
      return ethers.formatEther(balance);
    } catch (error) {
      console.error('获取余额失败:', error);
      throw new Error('无法获取地址余额');
    }
  }

  /**
   * 获取地址的交易记录
   */
  async getTransactions(address: string, startBlock: number = 1): Promise<Transaction[]> {
    // 从环境变量获取配置
    const apiUrl = process.env.BLOCKCHAIN_EXPLORER_API_URL;
    const apiKey = process.env.BLOCKCHAIN_EXPLORER_API_KEY;
    const chainId = process.env.CHAIN_ID || '1';

    if (!apiUrl || !apiKey) {
      throw new Error('区块链 API 密钥未配置，请联系管理员');
    }

    // 验证地址格式
    if (!ethers.isAddress(address)) {
      throw new Error('无效的以太坊地址格式');
    }

    // 构建请求URL，检查是否已包含chainid参数
    let url = apiUrl;
    const hasChainId = apiUrl.includes('chainid=');
    
    if (hasChainId) {
      url = `${apiUrl}&module=account&action=txlist&address=${address}&startblock=${startBlock}&endblock=99999999&sort=desc&apikey=${apiKey}`;
    } else {
      url = `${apiUrl}?chainid=${chainId}&module=account&action=txlist&address=${address}&startblock=${startBlock}&endblock=99999999&sort=desc&apikey=${apiKey}`;
    }

    console.log('Request URL:', url);

    try {
      console.log('获取交易数据中...');
      
      const data = await this.makeHttpRequest(url);
      
      // 检查API响应状态
      if (data.status !== '1') {
        throw new Error(`获取交易数据失败: ${data.message || '未知错误'}`);
      }

      // 转换为我们的Transaction格式
      const transactions: Transaction[] = data.result.map((tx: any) => ({
        hash: tx.hash,
        from: tx.from,
        to: tx.to || '',
        value: ethers.formatEther(tx.value),
        blockNumber: parseInt(tx.blockNumber),
        timestamp: parseInt(tx.timeStamp) * 1000, // 转换为毫秒
        gasUsed: parseInt(tx.gasUsed),
        gasPrice: tx.gasPrice ? ethers.formatUnits(tx.gasPrice, 'gwei') : '0',
        status: tx.isError === '0' ? 'success' : 'failed',
        input: tx.input,
      }));

      console.log(`成功获取 ${transactions.length} 条交易记录`);
      return transactions;
    } catch (error) {
      console.error('获取交易数据失败:', error);
      
      // 根据错误类型提供更友好的错误信息
      if ((error as Error).message.includes('ETIMEDOUT') || (error as Error).message.includes('timeout')) {
        throw new Error('请求超时，网络连接不稳定，请稍后再试');
      } else if ((error as Error).message.includes('ECONNRESET') || (error as Error).message.includes('ENOTFOUND')) {
        throw new Error('网络连接失败，请检查网络连接后重试');
      } else {
        throw error;
      }
    }
  }

  /**
   * 发起HTTP请求的辅助方法
   */
  private async makeHttpRequest(url: string): Promise<any> {
    try {
      console.log('正在请求API:', url);
      
      const response = await axios.get(url, {
        timeout: 1000000, // 1000秒超时
        headers: {
          'User-Agent': 'Address-Guard/1.0',
          'Accept': 'application/json',
          'Accept-Encoding': 'gzip, deflate',
          'Connection': 'keep-alive',
        }
      });
      
      return response.data;
    } catch (error) {
      if (axios.isAxiosError(error)) {
        if (error.code === 'ETIMEDOUT' || error.message.includes('timeout')) {
          throw new Error('请求超时，网络连接不稳定，请稍后再试');
        } else if (error.code === 'ECONNRESET' || error.code === 'ENOTFOUND') {
          throw new Error('网络连接失败，请检查网络连接后重试');
        } else {
          throw new Error(`请求失败: ${error.message}`);
        }
      } else {
        throw error;
      }
    }
  }

  /**
   * 获取交易的详细信息
   */
  async getTransactionDetails(txHash: string): Promise<any> {
    try {
      const tx = await this.provider.getTransaction(txHash);
      const receipt = await this.provider.getTransactionReceipt(txHash);
      
      return {
        transaction: tx,
        receipt: receipt
      };
    } catch (error) {
      console.error('获取交易详情失败:', error);
      throw new Error('无法获取交易详情');
    }
  }
}

// 导出单例实例
export const blockchainService = new BlockchainService();