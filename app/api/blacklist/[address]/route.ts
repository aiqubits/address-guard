import { NextRequest, NextResponse } from 'next/server';
import { BlacklistManagementService } from '@/services/blacklist-management.service';

// 初始化黑名单管理服务
const blacklistService = new BlacklistManagementService();

// 从黑名单中移除地址
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ address: string }> }
) {
  try {
    const { address } = await params;

    // 验证地址参数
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

    // 从黑名单中移除
    const success = await blacklistService.removeFromBlacklist(address);
    
    if (success) {
      return NextResponse.json({ success: true });
    } else {
      return NextResponse.json(
        { error: '地址不在黑名单中' },
        { status: 404 }
      );
    }
  } catch (error) {
    console.error('从黑名单中移除地址错误:', error);
    return NextResponse.json(
      { error: '服务器内部错误' },
      { status: 500 }
    );
  }
}

// 检查地址是否在黑名单中
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ address: string }> }
) {
  try {
    const { address } = await params;

    // 验证地址参数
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

    // 检查地址是否在黑名单中
    const isBlacklisted = await blacklistService.isBlacklisted(address);
    
    return NextResponse.json({ isBlacklisted });
  } catch (error) {
    console.error('检查地址是否在黑名单中错误:', error);
    return NextResponse.json(
      { error: '服务器内部错误' },
      { status: 500 }
    );
  }
}