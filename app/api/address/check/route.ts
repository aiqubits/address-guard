import { NextRequest, NextResponse } from 'next/server';
import { AddressCheckService } from '@/services/address-check.service';

// 初始化地址检测服务
const addressCheckService = new AddressCheckService();

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { address } = body;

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

    // 检查地址风险
    const result = await addressCheckService.checkAddress(address);

    // 处理BigInt类型，确保可以序列化
    const serializedResult = JSON.parse(JSON.stringify(result, (key, value) =>
      typeof value === 'bigint' ? value.toString() : value
    ));

    return NextResponse.json(serializedResult);
  } catch (error) {
    console.error('地址检测错误:', error);
    return NextResponse.json(
      { error: '服务器内部错误' },
      { status: 500 }
    );
  }
}