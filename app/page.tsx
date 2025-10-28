'use client';

import { useState } from 'react';
import { AddressCheckResult } from '@/types';

export default function Home() {
  const [address, setAddress] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<AddressCheckResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  // 检查地址
  const handleCheckAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!address.trim()) {
      setError('请输入地址');
      return;
    }

    // 简单验证地址格式
    if (!address.startsWith('0x') || address.length !== 42) {
      setError('无效的地址格式，请输入有效的以太坊地址');
      return;
    }

    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const response = await fetch('/api/address/check', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ address }),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.error || '检测失败');
        return;
      }

      setResult(data);
    } catch (err) {
      setError('网络错误，请稍后重试');
    } finally {
      setLoading(false);
    }
  };

  // 获取风险等级的样式类
  const getRiskLevelClass = (level?: string) => {
    switch (level) {
      case 'high':
        return 'bg-red-100 text-red-800 border-red-200';
      case 'medium':
        return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'low':
        return 'bg-green-100 text-green-800 border-green-200';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  // 获取状态的样式类
  const getStatusClass = (status?: string) => {
    switch (status) {
      case 'blocked':
        return 'bg-red-100 text-red-800 border-red-200';
      case 'warning':
        return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'normal':
        return 'bg-green-100 text-green-800 border-green-200';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  // 格式化日期
  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString('zh-CN');
  };

  return (
    <div className="min-h-screen bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Address Guard</h1>
          <p className="text-gray-600">智能链上地址安全检测系统</p>
        </div>

        <div className="bg-white shadow-md rounded-lg p-6 mb-8">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">地址检测</h2>
          <form onSubmit={handleCheckAddress}>
            <div className="mb-4">
              <label htmlFor="address" className="block text-sm font-medium text-gray-700 mb-2">
                区块链地址
              </label>
              <input
                type="text"
                id="address"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="请输入以太坊地址 (例如: 0x742d35Cc6634C0532925a3b844Bc454e4438f44e)"
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-blue-600 text-white py-2 px-4 rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:bg-blue-300 disabled:cursor-not-allowed"
            >
              {loading ? '检测中...' : '检测地址'}
            </button>
          </form>

          {error && (
            <div className="mt-4 p-3 bg-red-100 border border-red-200 text-red-700 rounded-md">
              {error}
            </div>
          )}
        </div>

        {result && (
          <div className="bg-white shadow-md rounded-lg p-6">
            <h2 className="text-xl font-semibold text-gray-900 mb-4">检测结果</h2>
            
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-gray-600">地址:</span>
                <span className="font-mono text-sm">{result.address}</span>
              </div>
              
              <div className="flex items-center justify-between">
                <span className="text-gray-600">地址类型:</span>
                <span className="font-medium">{result.address_type === 'wallet' ? '钱包地址' : '合约地址'}</span>
              </div>
              
              <div className="flex items-center justify-between">
                <span className="text-gray-600">状态:</span>
                <span className={`px-2 py-1 rounded-full text-xs font-medium border ${getStatusClass(result.status)}`}>
                  {result.status === 'blocked' ? '已阻止' : result.status === 'warning' ? '警告' : '正常'}
                </span>
              </div>
              
              {result.risk_level && (
                <div className="flex items-center justify-between">
                  <span className="text-gray-600">风险等级:</span>
                  <span className={`px-2 py-1 rounded-full text-xs font-medium border ${getRiskLevelClass(result.risk_level)}`}>
                    {result.risk_level === 'high' ? '高风险' : result.risk_level === 'medium' ? '中风险' : '低风险'}
                  </span>
                </div>
              )}
              
              {result.last_checked_at && (
                <div className="flex items-center justify-between">
                  <span className="text-gray-600">最后检测时间:</span>
                  <span className="text-sm">{formatDate(result.last_checked_at.toString())}</span>
                </div>
              )}
              
              {result.blacklisted_at && (
                <div className="flex items-center justify-between">
                  <span className="text-gray-600">加入黑名单时间:</span>
                  <span className="text-sm">{formatDate(result.blacklisted_at.toString())}</span>
                </div>
              )}
              
              {result.added_by && (
                <div className="flex items-center justify-between">
                  <span className="text-gray-600">添加方式:</span>
                  <span className="text-sm">{result.added_by === 'manual' ? '手动添加' : '自动添加'}</span>
                </div>
              )}
              
              {result.reason && (
                <div className="flex items-start">
                  <span className="text-gray-600 mr-2">原因:</span>
                  <span className="text-sm">{result.reason}</span>
                </div>
              )}
              
              {result.abnormal_activities && result.abnormal_activities.length > 0 && (
                <div className="mt-4">
                  <h3 className="text-sm font-medium text-gray-700 mb-2">异常活动记录:</h3>
                  <ul className="list-disc list-inside text-sm text-gray-600 space-y-1">
                    {result.abnormal_activities.map((date, index) => (
                      <li key={index}>{formatDate(date.toString())}</li>
                    ))}
                  </ul>
                </div>
              )}
              
              {result.abnormal_transactions && result.abnormal_transactions.length > 0 && (
                <div className="mt-4">
                  <h3 className="text-sm font-medium text-gray-700 mb-2">异常交易记录:</h3>
                  <ul className="list-disc list-inside text-sm text-gray-600 space-y-1">
                    {result.abnormal_transactions.map((hash, index) => (
                      <li key={index} className="font-mono break-all">{hash}</li>
                    ))}
                  </ul>
                </div>
              )}
              
              <div className="mt-6 p-4 rounded-md border">
                <h3 className="text-sm font-medium text-gray-700 mb-2">建议操作:</h3>
                <p className="text-sm text-gray-600">
                  {result.action === 'block' 
                    ? '该地址存在高风险，建议立即停止所有交互并拉黑。' 
                    : result.action === 'warn' 
                    ? '该地址存在可疑的异常活动行为，建议谨慎操作，待进一步核实后再进行交互。' 
                    : '该地址目前安全，可以进行正常交互。'
                  }
                </p>
              </div>
            </div>
          </div>
        )}
        
        <div className="mt-8 text-center">
          <a 
            href="/blacklist" 
            className="text-blue-600 hover:text-blue-800 font-medium"
          >
            管理黑名单 →
          </a>
        </div>
      </div>
    </div>
  );
}
