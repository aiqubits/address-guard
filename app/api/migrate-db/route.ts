import { NextResponse } from 'next/server';
import migrateDb from '@/lib/migrate-db';

export async function POST() {
  try {
    await migrateDb();
    return NextResponse.json({ message: '数据库迁移成功' });
  } catch (error) {
    console.error('数据库迁移失败:', error);
    return NextResponse.json(
      { error: '数据库迁移失败' },
      { status: 500 }
    );
  }
}