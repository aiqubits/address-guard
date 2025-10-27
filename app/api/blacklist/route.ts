import { NextRequest, NextResponse } from 'next/server';
import { BlacklistManagementService } from '@/services/blacklist-management.service';

// 初始化黑名单管理服务
const blacklistService = new BlacklistManagementService();

// 获取黑名单列表
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page') || '1');
    const pageSize = parseInt(searchParams.get('page_size') || '50');

    // 验证分页参数
    if (page < 1 || pageSize < 1 || pageSize > 100) {
      return NextResponse.json(
        { error: '无效的分页参数' },
        { status: 400 }
      );
    }

    const result = await blacklistService.getBlacklist(page, pageSize);
    return NextResponse.json(result);
  } catch (error) {
    console.error('获取黑名单列表错误:', error);
    return NextResponse.json(
      { error: '服务器内部错误' },
      { status: 500 }
    );
  }
}

// 添加地址到黑名单
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { address, reason } = body;

    // 验证请求参数
    if (!address) {
      return NextResponse.json(
        { error: '地址参数是必需的' },
        { status: 400 }
      );
    }

    // 验证地址格式（简单验证）
    if (!address.startsWith('0x') || address.length !== 42) {
      return NextResponse.json(
        { error: '无效的地址格式' },
        { status: 400 }
      );
    }

    // 添加到黑名单
    const result = await blacklistService.addToBlacklist(address, 'manual', reason);
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    console.error('添加地址到黑名单错误:', error);
    return NextResponse.json(
      { error: '服务器内部错误' },
      { status: 500 }
    );
  }
}