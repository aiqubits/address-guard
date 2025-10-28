export interface Transaction {
  hash: string;
  from: string;
  to: string;
  value: string;
  blockNumber: number;
  timestamp: Date;
  gasUsed: number;
  gasPrice: string;
  status: 'success' | 'failed';
  input: string;
}

export interface RiskAddress {
  id: number;
  address: string;
  address_type: 'wallet' | 'contract';
  risk_level: 'low' | 'medium' | 'high';
  abnormal_activities: Date[];
  abnormal_transactions: string[];
  created_at: Date;
  last_checked_at: Date;
  last_checked_blocks: number;
}

export interface BlacklistedAddress {
  id: number;
  address: string;
  address_type: 'wallet' | 'contract';
  added_by: 'manual' | 'auto';
  added_at: Date;
  reason?: string;
}

export interface AddressCheckResult {
  status: 'blocked' | 'warning' | 'normal';
  address: string;
  address_type: 'wallet' | 'contract';
  risk_level?: 'low' | 'medium' | 'high';
  abnormal_activities?: Date[];
  abnormal_transactions?: string[];
  last_checked_at?: Date;
  last_checked_blocks?: number;
  blacklisted_at?: Date;
  added_by?: 'manual' | 'auto';
  reason?: string;
  action: 'block' | 'warn' | 'allow';
}

export interface PaginatedResult<T> {
  data: T[];
  pagination: {
    current_page: number;
    page_size: number;
    total_items: number;
    total_pages: number;
  };
}