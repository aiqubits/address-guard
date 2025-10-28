# address-guard 设计文档

## 1. 项目介绍

address-guard 是一个基于人工智能的智能链上地址安全检测系统，旨在保护用户的数字资产安全。该系统通过实时监控和分析区块链上的地址活动，利用AI技术识别潜在风险模式，并及时向用户提供风险预警，有效防止资产损失。

## 2. 数据结构设计

### 2.1 风险地址表 (risk_addresses)

| 字段名 | 数据类型 | 描述 |
| :--- | :--- | :--- |
| id | Integer | 递增唯一主键 |
| address | String (66) | 区块链地址（例如：0x开头的以太坊地址） |
| address_type | String | 地址类型（wallet: 钱包地址, contract: 合约地址） |
| risk_level | Enum | 风险等级（low: 低风险, medium: 中风险, high: 高风险） |
| abnormal_activities | Array<Date> | 异常活动日期数组 |
| abnormal_transactions | Array<String> | 异常活动交易哈希数组 |
| created_at | DateTime | 记录创建时间 |
| last_checked_at | DateTime | 最近一次检测时间 |
| last_checked_blocks | Integer | 最近一次检测的区块高度 |

**数据模型伪代码：**
```typescript
interface RiskAddress {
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
```

### 2.2 黑名单地址表 (blacklisted_addresses)

| 字段名 | 数据类型 | 描述 |
| :--- | :--- | :--- |
| id | Integer | 递增唯一主键 |
| address | String (66) | 区块链地址 |
| address_type | String | 地址类型（wallet: 钱包地址, contract: 合约地址） |
| added_by | Enum | 添加方式（manual: 手动添加, auto: 自动添加） |
| added_at | DateTime | 加入黑名单时间 |
| reason | String | 加入黑名单原因（可选） |

**数据模型伪代码：**
```typescript
interface BlacklistedAddress {
  id: number;
  address: string;
  address_type: 'wallet' | 'contract';
  added_by: 'manual' | 'auto';
  added_at: Date;
  reason?: string;
}
```

## 3. 功能模块设计

### 3.1 地址检测模块

**核心功能：** 负责匹配地址与黑名单和风险地址列表，根据匹配结果返回相应信息或进入进一步分析。

**流程图：**
```
输入地址 → 检查黑名单 → 黑名单匹配? → 是 → 返回风险信息
                         ↓ 否
                    检查风险地址表 → 风险地址匹配且当日已检查? → 是 → 返回风险信息
                                        ↓ 否
                                   进入交易分析模块
```

**伪代码实现：**
```typescript
async function checkAddress(address: string): Promise<AddressCheckResult> {
  // 步骤1: 检查地址是否在黑名单中
  const blacklisted = await BlacklistedAddress.findOne({ address });
  if (blacklisted) {
    return {
      status: 'blocked',
      address,
      address_type: blacklisted.address_type,
      risk_level: 'high',
      blacklisted_at: blacklisted.added_at,
      added_by: blacklisted.added_by,
      reason: blacklisted.reason || '地址存在于黑名单中',
      action: 'block'
    };
  }
  
  // 步骤2: 检查地址是否在风险地址表中
  const riskAddress = await RiskAddress.findOne({ address });
  if (riskAddress && isSameDay(riskAddress.last_checked_at, new Date())) {
    // 如果今日已检查，则直接返回风险信息
    return {
      status: 'warning',
      address,
      address_type: riskAddress.address_type,
      risk_level: riskAddress.risk_level,
      abnormal_activities: riskAddress.abnormal_activities,
      abnormal_transactions: riskAddress.abnormal_transactions,
      last_checked_at: riskAddress.last_checked_at,
      last_checked_blocks: riskAddress.last_checked_blocks,
      action: riskAddress.risk_level === 'high' ? 'block' : 'warn'
    };
  }
  
  // 步骤3: 如果需要进一步分析，进入交易分析模块
  return await analyzeTransactions(address, riskAddress);
}
```

### 3.2 交易分析模块

**核心功能：** 分析地址的交易历史，通过AI评估地址风险，并更新相关数据记录。

**处理流程：**
1. 检查地址余额，设置基础风险因子
2. 获取需要分析的交易历史范围
3. 调用AI分析服务进行风险评估
4. 计算最终风险分数并确定风险等级
5. 更新数据库记录

**伪代码实现：**
```typescript
async function analyzeTransactions(address: string, existingRiskAddress?: RiskAddress): Promise<AddressCheckResult> {
  // 步骤1: 检查地址余额
  const balance = await blockchainService.getBalance(address);
  let input_address_risk = balance < 0.1 ? 1 : 0;
  
  // 步骤2: 确定需要分析的交易历史范围
  const startBlock = existingRiskAddress ? existingRiskAddress.last_checked_blocks : 1;
  const transactions = await blockchainService.getTransactions(address, startBlock);
  
  // 步骤3: AI 风险分析
  const aiScore = await aiService.analyzeAddressRisk(transactions);
  
  // 步骤4: 计算最终风险分数并确定等级
  const finalScore = aiScore + input_address_risk;
  let riskLevel: 'low' | 'medium' | 'high';
  
  if (finalScore >= 10) {
    riskLevel = 'high';
  } else if (finalScore >= 5) {
    riskLevel = 'medium';
  } else {
    riskLevel = 'low';
  }
  
  // 步骤5: 更新数据库记录
  const now = new Date();
  
  // 异常活动日期处理逻辑：采用增量追加模式
  // - 当AI检测到风险(aiScore > 0)时，将当前日期追加到异常活动记录中
  // - 当检测到风险且存在已有记录时，保留历史异常日期并追加新日期
  // - 当检测到风险但不存在记录时，直接写入包含当前日期的新数组
  // - 当未检测到风险时，保留原有异常记录或使用空数组
  const abnormal_activities = aiScore > 0 
    ? [...(existingRiskAddress?.abnormal_activities || []), now] // 增量追加模式
    : (existingRiskAddress?.abnormal_activities || []); // 保持原有记录或空数组

  // 异常交易哈希处理逻辑：采用增量追加模式
  // - 当AI检测到风险(aiScore > 0)时，将当前交易哈希追加到异常交易记录中
  // - 当检测到风险且存在已有记录时，保留历史异常交易哈希并追加新哈希
  // - 当检测到风险但不存在记录时，直接写入包含当前交易哈希的新数组
  // - 当未检测到风险时，保留原有异常交易记录或使用空数组
  const abnormal_transactions = aiScore > 0 
    ? [...(existingRiskAddress?.abnormal_transactions || []), transactionHash] // 增量追加模式
    : (existingRiskAddress?.abnormal_transactions || []); // 保持原有记录或空数组
  
  if (existingRiskAddress) {
    // 更新现有记录 - 采用增量追加模式
    existingRiskAddress.risk_level = riskLevel;
    existingRiskAddress.abnormal_activities = abnormal_activities;
    existingRiskAddress.abnormal_transactions = abnormal_transactions;
    existingRiskAddress.last_checked_at = now;
    existingRiskAddress.last_checked_blocks = transactions.length > 0 ? transactions[0].blockNumber : 1;
    await existingRiskAddress.save();
  } else {
    // 创建新记录 - 采用直接写入模式
    await RiskAddress.create({
      address,
      address_type: await determineAddressType(address),
      risk_level,
      abnormal_activities, // 直接写入包含当前异常日期(如有)的数组
      abnormal_transactions, // 直接写入包含当前异常交易哈希(如有)的数组
      created_at: now,
      last_checked_at: now,
      last_checked_blocks: transactions.length > 0 ? transactions[0].blockNumber : 1
    });
  }
  
  // 步骤6: 高风险地址自动加入黑名单
  if (riskLevel === 'high') {
    await addToBlacklist(address, 'auto', 'AI检测为高风险地址');
    return {
      status: 'blocked',
      address,
      address_type: await determineAddressType(address),
      risk_level: 'high',
      blacklisted_at: now,
      added_by: 'auto',
      reason: 'AI检测为高风险地址',
      action: 'block'
    };
  }
  
  return {
    status: riskLevel === 'low' ? 'normal' : 'warning',
    address,
    address_type: await determineAddressType(address),
    risk_level,
    abnormal_activities,
    abnormal_transactions,
    last_checked_at: now,
    last_checked_blocks: transactions.length > 0 ? transactions[0].blockNumber : 1,
    action: riskLevel === 'medium' ? 'warn' : 'allow'
  };
}
```

**AI分析提示词优化：**
```
请作为区块链安全专家，根据以下交易历史记录对地址进行风险评估：

{transactions}

请分析该地址的交易模式，包括但不限于：
1. 交易频率与金额异常
2. 与已知高风险地址的交互
3. 资金流向的可疑模式
4. 合约交互的异常行为

评分标准：
- 如果存在明确的高风险活动证据（如参与诈骗、洗钱或与已知恶意地址频繁交互），返回10分
- 如果没有发现明显异常，返回0分
- 其他情况（有可疑但证据不足）返回4分

请只返回0、4或10这三个数字中的一个作为最终评分。
```

### 3.3 黑名单管理模块

**核心功能：** 提供黑名单地址的增删查改功能，支持手动和自动添加。

**伪代码实现：**
```typescript
// 添加地址到黑名单
async function addToBlacklist(address: string, addedBy: 'manual' | 'auto', reason: string): Promise<BlacklistedAddress> {
  // 检查地址是否已在黑名单中
  const existing = await BlacklistedAddress.findOne({ address });
  if (existing) {
    return existing; // 已存在则直接返回
  }
  
  // 创建新的黑名单记录
  return await BlacklistedAddress.create({
    address,
    address_type: await determineAddressType(address),
    added_by: addedBy,
    added_at: new Date(),
    reason
  });
}

// 从黑名单中移除地址
async function removeFromBlacklist(address: string): Promise<boolean> {
  const result = await BlacklistedAddress.deleteOne({ address });
  return result.deletedCount > 0;
}

// 获取黑名单列表
async function getBlacklist(page: number = 1, pageSize: number = 50): Promise<PaginatedResult<BlacklistedAddress>> {
  const skip = (page - 1) * pageSize;
  const total = await BlacklistedAddress.countDocuments();
  const addresses = await BlacklistedAddress.find()
    .sort({ added_at: -1 })
    .skip(skip)
    .limit(pageSize);
  
  return {
    data: addresses,
    pagination: {
      current_page: page,
      page_size: pageSize,
      total_items: total,
      total_pages: Math.ceil(total / pageSize)
    }
  };
}

// 检查地址是否在黑名单中
async function isBlacklisted(address: string): Promise<boolean> {
  const count = await BlacklistedAddress.countDocuments({ address });
  return count > 0;
}
```

## 4. API 接口设计

### 4.1 地址检测接口

**POST /api/address/check**

**请求参数：**
```json
{
  "address": "0x742d35Cc6634C0532925a3b844Bc454e4438f44e",
}
```

**成功响应 (200 OK)：**
```json
{
  "status": "warning", // blocked, warning, normal
  "address": "0x742d35Cc6634C0532925a3b844Bc454e4438f44e",
  "address_type": "wallet",
  "risk_level": "medium",
  "abnormal_activities": ["2023-06-15T10:30:00Z", "2023-07-22T14:45:00Z"],
  "abnormal_transactions": ["tx123", "tx456"],
  "last_checked_at": "2023-08-01T08:20:00Z",
  "last_checked_blocks": 123456,
  "action": "warn" // block, warn, allow
}
```

### 4.2 黑名单管理接口

**GET /api/blacklist**
- 查询参数: page, page_size
- 返回黑名单地址列表，支持分页

**POST /api/blacklist**
- 请求体: `{"address": "0x...", "reason": "..."}`
- 手动添加地址到黑名单

**DELETE /api/blacklist/:address**
- 从黑名单中移除指定地址

**GET /api/blacklist/:address**
- 检查特定地址是否在黑名单中

## 5. 前端交互设计

### 5.1 地址检测流程

1. **用户输入地址**
   - 提供地址输入框，支持常见区块链地址格式验证
   - 可选择不同的区块链网络（如以太坊、BSC等）

2. **风险检测结果展示**
   - 高风险（红色警告）：显示风险详情、加入黑名单时间、风险等级等，明确提示禁止交互
   - 中风险（黄色警告）：显示风险等级、异常活动日期列表，建议用户谨慎操作
   - 低风险（绿色安全）：显示安全提示，确认地址安全

3. **操作建议**
   - 根据风险等级提供不同的操作建议
   - 高风险：禁止转账操作，提供举报选项
   - 中风险：警告提示，建议进一步确认
   - 低风险：正常操作提示

### 5.2 黑名单管理界面

1. **黑名单列表**
   - 表格形式展示黑名单地址，包含地址、类型、添加方式、添加时间、原因等信息
   - 支持分页、搜索和过滤功能

2. **黑名单操作**
   - 添加新地址：提供地址输入框和原因描述
   - 删除地址：单个删除或批量删除
   - 导出功能：支持导出黑名单列表

3. **黑名单统计**
   - 显示黑名单地址总数
   - 按添加方式（手动/自动）分类统计
   - 最近添加的黑名单地址

## 6. 部署架构

### 6.1 系统架构

```
                    ┌─────────────┐
                    │  前端应用   │
                    └──────┬──────┘
                           │ HTTPS
                    ┌──────▼──────┐
                    │  API 网关   │
                    └──────┬──────┘
                           │
          ┌────────────────┼─────────────────┐
          │                │                 │
┌─────────▼───────┐ ┌──────▼──────┐ ┌───────▼────────┐
│ 地址检测服务    │ │ 黑名单服务  │ │ 交易分析服务   │
└─────────┬───────┘ └──────┬──────┘ └───────┬────────┘
          │                │                 │
          └────────────────┼─────────────────┘
                           │
          ┌────────────────┼─────────────────┐
          │                │                 │
┌─────────▼───────┐ ┌──────▼──────┐ ┌───────▼────────┐
│ 风险地址数据库  │ │ 黑名单数据库│ │   AI 服务      │
└─────────────────┘ └─────────────┘ └────────────────┘
```

### 6.2 技术栈

- **前端**：Next.js
- **后端**：Next.js Router
- **数据库**：Vercel Remote Sqlite3
```bash
TURSO_AUTH_TOKEN="eyJhbGciOiJFZERTQSIsInR5cCI6IkpXVCJ9.eyJpYXQiOjE3NjE1NTkxMjUsImlkIjoiOTFjNTQ1YmEtMTc1YS00YzhjLThhMDctODQxNGRhYWY3YTk2IiwicmlkIjoiMWI3NjQ4NjItMWE5MS00ZWYyLWI4NzAtMmI0ZjNhNGFhMjQ4In0.Y3djzlugM-KaHx8WC0pxrvT4pzy68jHzisaHI83SU0Kl8mW8OyXwGHfnp_D529B7mnUet_7oqeNnUkcAgC8wAw"
TURSO_DATABASE_URL="libsql://database-blue-village-vercel-icfg-lus8zfxgl16xbwdl9zyv09wi.aws-ap-northeast-1.turso.io"
```

```typescript
import { createClient } from "@libsql/client";

const client = createClient({
  url: process.env.TURSO_DATABASE_URL,
  authToken: process.env.TURSO_AUTH_TOKEN,
});
```
- **AI服务**：可选择OpenAI兼容API，如Vercel AI Gateway
```ts
import OpenAI from 'openai';

const apiUrl = process.env.AI_API_URL || 'https://ai-gateway.vercel.sh/v1';
const apiKey = process.env.AI_GATEWAY_API_KEY || process.env.AI_API_KEY;
const apiModel = process.env.AI_API_MODEL || 'anthropic/claude-sonnet-4';
 
const openai = new OpenAI({
  apiKey,
  baseURL: apiUrl,
});
 
const completion = await openai.chat.completions.create({
  model: apiModel,
  messages: [
    {
      role: 'user',
      content: 'Write a one-sentence bedtime story about a unicorn.',
    },
  ],
  stream: false,
});
 
console.log('Assistant:', completion.choices[0].message.content);
console.log('Tokens used:', completion.usage);
```

```bash
{
  "id": "chatcmpl-123",
  "object": "chat.completion",
  "created": 1677652288,
  "model": "anthropic/claude-sonnet-4",
  "choices": [
    {
      "index": 0,
      "message": {
        "role": "assistant",
        "content": "Once upon a time, a gentle unicorn with a shimmering silver mane danced through moonlit clouds, sprinkling stardust dreams upon sleeping children below."
      },
      "finish_reason": "stop"
    }
  ],
  "usage": {
    "prompt_tokens": 15,
    "completion_tokens": 28,
    "total_tokens": 43
  }
}
```
- **区块链交互**：Ethers.js

### 6.3 配置文件

- **环境变量**：存储数据库连接信息、AI服务配置、区块链网络参数等
- **示例配置**：
  ```bash
  # .env.example
  # 数据库配置
  TURSO_AUTH_TOKEN=
  TURSO_DATABASE_URL=
  
  # AI服务配置
  AI_GATEWAY_API_KEY=
  AI_API_URL=
  AI_API_KEY=
  
  # 区块链网络配置
  BLOCKCHAIN_RPC_URL=
  BLOCKCHAIN_EXPLORER_URL=
  BLOCKCHAIN_WALLET_PRIVATE_KEY=
  ```

### 6.4 安全性考虑

- **输入验证**：对所有用户输入进行严格验证，防止注入攻击
- **API限流**：实施请求频率限制，防止DDoS攻击
- **数据加密**：敏感数据加密存储，HTTPS传输
- **认证授权**：管理员操作需要身份验证
- **日志审计**：记录所有黑名单操作，便于审计

## 7. 性能优化

- **缓存策略**：对频繁查询的地址结果进行缓存，设置合理的过期时间
- **数据库索引**：对地址字段建立索引，提高查询效率
- **异步处理**：交易分析等耗时操作使用异步处理
- **批量操作**：支持批量地址检测和黑名单导入导出
