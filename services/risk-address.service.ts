import db from "../lib/db";
import { RiskAddress } from "../types";

export class RiskAddressService {
  // 根据地址查找风险地址记录
  static async findByAddress(address: string): Promise<RiskAddress | null> {
    try {
      const result = await db.execute({
        sql: "SELECT * FROM risk_addresses WHERE address = ?",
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
        risk_level: row.risk_level as 'low' | 'medium' | 'high',
        abnormal_activities: row.abnormal_activities 
          ? JSON.parse(row.abnormal_activities as string).map((dateStr: string) => new Date(dateStr))
          : [],
        abnormal_transactions: row.abnormal_transactions 
          ? JSON.parse(row.abnormal_transactions as string)
          : [],
        created_at: new Date(row.created_at as string),
        last_checked_at: new Date(row.last_checked_at as string),
      };
    } catch (error) {
      console.error("Error finding risk address:", error);
      throw error;
    }
  }

  // 创建新的风险地址记录
  static async create(data: Omit<RiskAddress, 'id'>): Promise<RiskAddress> {
    try {
      const result = await db.execute({
        sql: `
          INSERT INTO risk_addresses 
          (address, address_type, risk_level, abnormal_activities, abnormal_transactions, created_at, last_checked_at) 
          VALUES (?, ?, ?, ?, ?, ?, ?)
        `,
        args: [
          data.address,
          data.address_type,
          data.risk_level,
          JSON.stringify(data.abnormal_activities),
          JSON.stringify(data.abnormal_transactions),
          data.created_at.toISOString(),
          data.last_checked_at.toISOString(),
        ],
      });

      const id = Number(result.lastInsertRowid);
      return {
        id,
        ...data,
      };
    } catch (error) {
      console.error("Error creating risk address:", error);
      throw error;
    }
  }

  // 更新风险地址记录
  static async update(id: number, data: Partial<Omit<RiskAddress, 'id'>>): Promise<RiskAddress> {
    try {
      // 获取当前记录
      const current = await this.findById(id);
      if (!current) {
        throw new Error(`Risk address with id ${id} not found`);
      }

      // 构建更新字段
      const updateFields: string[] = [];
      const updateValues: any[] = [];

      if (data.risk_level !== undefined) {
        updateFields.push("risk_level = ?");
        updateValues.push(data.risk_level);
      }

      if (data.abnormal_activities !== undefined) {
        updateFields.push("abnormal_activities = ?");
        updateValues.push(JSON.stringify(data.abnormal_activities));
      }

      if (data.abnormal_transactions !== undefined) {
        updateFields.push("abnormal_transactions = ?");
        updateValues.push(JSON.stringify(data.abnormal_transactions));
      }

      if (data.last_checked_at !== undefined) {
        updateFields.push("last_checked_at = ?");
        updateValues.push(data.last_checked_at.toISOString());
      }

      if (updateFields.length === 0) {
        return current; // 没有需要更新的字段
      }

      // 执行更新
      await db.execute({
        sql: `UPDATE risk_addresses SET ${updateFields.join(", ")} WHERE id = ?`,
        args: [...updateValues, id],
      });

      // 返回更新后的记录
      const updated = await this.findById(id);
      if (!updated) {
        throw new Error(`Failed to retrieve updated risk address with id ${id}`);
      }
      return updated;
    } catch (error) {
      console.error("Error updating risk address:", error);
      throw error;
    }
  }

  // 根据ID查找风险地址记录
  static async findById(id: number): Promise<RiskAddress | null> {
    try {
      const result = await db.execute({
        sql: "SELECT * FROM risk_addresses WHERE id = ?",
        args: [id],
      });

      if (result.rows.length === 0) {
        return null;
      }

      const row = result.rows[0];
      return {
        id: row.id as number,
        address: row.address as string,
        address_type: row.address_type as 'wallet' | 'contract',
        risk_level: row.risk_level as 'low' | 'medium' | 'high',
        abnormal_activities: row.abnormal_activities 
          ? JSON.parse(row.abnormal_activities as string).map((dateStr: string) => new Date(dateStr))
          : [],
        abnormal_transactions: row.abnormal_transactions 
          ? JSON.parse(row.abnormal_transactions as string)
          : [],
        created_at: new Date(row.created_at as string),
        last_checked_at: new Date(row.last_checked_at as string),
      };
    } catch (error) {
      console.error("Error finding risk address by id:", error);
      throw error;
    }
  }

  // 统计风险地址数量
  static async count(): Promise<number> {
    try {
      const result = await db.execute("SELECT COUNT(*) as count FROM risk_addresses");
      return result.rows[0].count as number;
    } catch (error) {
      console.error("Error counting risk addresses:", error);
      throw error;
    }
  }
}