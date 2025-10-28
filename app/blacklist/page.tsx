'use client';

import { useState, useEffect } from 'react';
import { BlacklistedAddress } from '@/types';

export default function BlacklistPage() {
  const [blacklist, setBlacklist] = useState<BlacklistedAddress[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [newAddress, setNewAddress] = useState('');
  const [newReason, setNewReason] = useState('');
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);

  // 获取黑名单列表
  const fetchBlacklist = async () => {
    try {
      const response = await fetch('/api/blacklist');
      const data = await response.json();

      if (!response.ok) {
        setError(data.error || '获取黑名单失败');
        return;
      }

      // 修复：API返回的是PaginatedResult结构，应该使用data.data而不是data.addresses
      setBlacklist(data.data || []);
    } catch (err) {
      setError('网络错误，请稍后重试');
    } finally {
      setLoading(false);
    }
  };

  // 添加地址到黑名单
  const handleAddToBlacklist = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!newAddress.trim()) {
      setError('请输入地址');
      return;
    }

    // 简单验证地址格式
    if (!newAddress.startsWith('0x') || newAddress.length !== 42) {
      setError('无效的地址格式，请输入有效的以太坊地址');
      return;
    }

    setAdding(true);
    setError(null);

    try {
      const response = await fetch('/api/blacklist', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ 
          address: newAddress, 
          reason: newReason || '手动添加' 
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.error || '添加失败');
        return;
      }

      // 重置表单
      setNewAddress('');
      setNewReason('');
      
      // 刷新黑名单
      await fetchBlacklist();
    } catch (err) {
      setError('网络错误，请稍后重试');
    } finally {
      setAdding(false);
    }
  };

  // 从黑名单移除地址
  const handleRemoveFromBlacklist = async (address: string) => {
    setRemoving(address);
    setError(null);

    try {
      const response = await fetch(`/api/blacklist/${address}`, {
        method: 'DELETE',
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.error || '移除失败');
        return;
      }

      // 刷新黑名单
      await fetchBlacklist();
    } catch (err) {
      setError('网络错误，请稍后重试');
    } finally {
      setRemoving(null);
    }
  };

  // 格式化日期
  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString('zh-CN');
  };

  // 组件挂载时获取黑名单
  useEffect(() => {
    fetchBlacklist();
  }, []);

  return (
    <div className="min-h-screen bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">黑名单管理</h1>
          <p className="text-gray-600">管理不安全的区块链地址</p>
        </div>

        <div className="bg-white shadow-md rounded-lg p-6 mb-8">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">添加地址到黑名单</h2>
          <form onSubmit={handleAddToBlacklist}>
            <div className="mb-4">
              <label htmlFor="address" className="block text-sm font-medium text-gray-700 mb-2">
                区块链地址
              </label>
              <input
                type="text"
                id="address"
                value={newAddress}
                onChange={(e) => setNewAddress(e.target.value)}
                placeholder="请输入以太坊地址 (例如: 0x742d35Cc6634C0532925a3b844Bc454e4438f44e)"
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
            <div className="mb-4">
              <label htmlFor="reason" className="block text-sm font-medium text-gray-700 mb-2">
                原因
              </label>
              <textarea
                id="reason"
                value={newReason}
                onChange={(e) => setNewReason(e.target.value)}
                placeholder="请输入添加原因"
                rows={3}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
            <button
              type="submit"
              disabled={adding}
              className="w-full bg-red-600 text-white py-2 px-4 rounded-md hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2 disabled:bg-red-300 disabled:cursor-not-allowed"
            >
              {adding ? '添加中...' : '添加到黑名单'}
            </button>
          </form>

          {error && (
            <div className="mt-4 p-3 bg-red-100 border border-red-200 text-red-700 rounded-md">
              {error}
            </div>
          )}
        </div>

        <div className="bg-white shadow-md rounded-lg p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">
            黑名单列表 ({blacklist.length})
          </h2>
          
          {loading ? (
            <div className="flex justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
            </div>
          ) : blacklist.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              暂无黑名单地址
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      地址
                    </th>
                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      原因
                    </th>
                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      添加时间
                    </th>
                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      操作
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {blacklist.map((item) => (
                    <tr key={item.id}>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-mono text-gray-900">
                        {item.address}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-500">
                        {item.reason}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {formatDate(item.added_at.toString())}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                        <button
                          onClick={() => handleRemoveFromBlacklist(item.address)}
                          disabled={removing === item.address}
                          className="text-red-600 hover:text-red-900 disabled:text-red-300"
                        >
                          {removing === item.address ? '移除中...' : '移除'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
        
        <div className="mt-8 text-center">
          <a 
            href="/" 
            className="text-blue-600 hover:text-blue-800 font-medium"
          >
            ← 返回地址检测
          </a>
        </div>
      </div>
    </div>
  );
}