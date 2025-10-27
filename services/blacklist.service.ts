import db from "../lib/db";
import { BlacklistedAddress, PaginatedResult } from "../types";

export class BlacklistService {
  // 根据地址查找黑名单记录
  static async findByAddress(address: string): Promise<BlacklistedAddress | null> {
    try {
      const result = await db.execute({
        sql: "SELECT * FROM blacklisted_addresses WHERE address = ?",
        args: [address],
      });

      if (result.rows.length === 0) {
        return null;
      }

      const row = result.rows[0];
      return {
        id: row.id as number,
        address: row.address as string,
        address_type: row.address_type as 'wallet' | 'contract',
        added_by: row.added_by as 'manual' | 'auto',
        added_at: new Date(row.added_at as string),
        reason: row.reason as string || undefined,
      };
    } catch (error) {
      console.error("Error finding blacklisted address:", error);
      throw error;
    }
  }

  // 添加地址到黑名单
  static async create(data: Omit<BlacklistedAddress, 'id'>): Promise<BlacklistedAddress> {
    try {
      const result = await db.execute({
        sql: `
          INSERT INTO blacklisted_addresses 
          (address, address_type, added_by, added_at, reason) 
          VALUES (?, ?, ?, ?, ?)
        `,
        args: [
          data.address,
          data.address_type,
          data.added_by,
          data.added_at.toISOString(),
          data.reason || null,
        ],
      });

      const id = Number(result.lastInsertRowid);
      return {
        id,
        ...data,
      };
    } catch (error) {
      console.error("Error creating blacklisted address:", error);
      throw error;
    }
  }

  // 从黑名单中移除地址
  static async removeByAddress(address: string): Promise<boolean> {
    try {
      const result = await db.execute({
        sql: "DELETE FROM blacklisted_addresses WHERE address = ?",
        args: [address],
      });

      return result.rowsAffected > 0;
    } catch (error) {
      console.error("Error removing blacklisted address:", error);
      throw error;
    }
  }

  // 根据ID从黑名单中移除地址
  static async removeById(id: number): Promise<boolean> {
    try {
      const result = await db.execute({
        sql: "DELETE FROM blacklisted_addresses WHERE id = ?",
        args: [id],
      });

      return result.rowsAffected > 0;
    } catch (error) {
      console.error("Error removing blacklisted address by id:", error);
      throw error;
    }
  }

  // 获取黑名单列表（分页）
  static async findAll(page: number = 1, pageSize: number = 50): Promise<PaginatedResult<BlacklistedAddress>> {
    try {
      // 计算总数
      const countResult = await db.execute("SELECT COUNT(*) as count FROM blacklisted_addresses");
      const total = countResult.rows[0].count as number;

      // 获取分页数据
      const skip = (page - 1) * pageSize;
      const result = await db.execute({
        sql: `
          SELECT * FROM blacklisted_addresses 
          ORDER BY added_at DESC 
          LIMIT ? OFFSET ?
        `,
        args: [pageSize, skip],
      });

      const addresses = result.rows.map(row => ({
        id: row.id as number,
        address: row.address as string,
        address_type: row.address_type as 'wallet' | 'contract',
        added_by: row.added_by as 'manual' | 'auto',
        added_at: new Date(row.added_at as string),
        reason: row.reason as string || undefined,
      }));

      return {
        data: addresses,
        pagination: {
          current_page: page,
          page_size: pageSize,
          total_items: total,
          total_pages: Math.ceil(total / pageSize),
        },
      };
    } catch (error) {
      console.error("Error finding all blacklisted addresses:", error);
      throw error;
    }
  }

  // 检查地址是否在黑名单中
  static async isBlacklisted(address: string): Promise<boolean> {
    try {
      const result = await db.execute({
        sql: "SELECT COUNT(*) as count FROM blacklisted_addresses WHERE address = ?",
        args: [address],
      });

      return (result.rows[0].count as number) > 0;
    } catch (error) {
      console.error("Error checking if address is blacklisted:", error);
      throw error;
    }
  }

  // 统计黑名单地址数量
  static async count(): Promise<number> {
    try {
      const result = await db.execute("SELECT COUNT(*) as count FROM blacklisted_addresses");
      return result.rows[0].count as number;
    } catch (error) {
      console.error("Error counting blacklisted addresses:", error);
      throw error;
    }
  }
}