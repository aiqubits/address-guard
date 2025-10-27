# Address Guard

Intelligent on-chain address security detection system for detecting blockchain address risks and providing blacklist management functionality.

## Features

- **Address Risk Detection**: Analyze transaction history of blockchain addresses and assess their risk levels
- **Blacklist Management**: Add, view, and remove unsafe addresses
- **Real-time Analysis**: Combine AI technology to analyze address behavior in real-time
- **Multi-chain Support**: Support address detection for Ethereum and compatible chains

## Tech Stack

- **Frontend**: Next.js 14, React, TypeScript, Tailwind CSS
- **Backend**: Next.js API Routes
- **Database**: SQLite3 (local)
- **AI Services**: Support multiple AI models (DeepSeek, OpenAI, etc.)
- **Blockchain Interaction**: Ethers.js

## Quick Start

### 1. Environment Setup

Ensure Node.js 18 or higher is installed.

### 2. Install Dependencies

```bash
npm install
```

### 3. Environment Configuration

Copy the environment variable example file and configure:

```bash
cp .env.local.example .env.local
```

Edit the `.env.local` file and add the following configuration:

```env
# Database configuration (Turso)
DATABASE_URL="libsql://your-database-url.turso.io"
DATABASE_AUTH_TOKEN="your-database-auth-token"
# Database configuration (local SQLite)
DATABASE_URL="file:./local.db"

# AI service configuration (supports multiple AI services)
AI_API_URL=https://api.deepseek.com/v1
AI_GATEWAY_API_KEY=your_deepseek_api_key
AI_API_MODEL=deepseek-chat

# Or use OpenAI
# AI_API_URL=https://api.openai.com/v1
# AI_GATEWAY_API_KEY=your_openai_api_key
# AI_API_MODEL=gpt-4

# Blockchain network configuration
ETHEREUM_RPBLOCKCHAIN_RPC_URLC_URL=https://mainnet.infura.io/v3/your-infura-key"
BLOCKCHAIN_EXPLORER_URL="https://sepolia.etherscan.io"
```

### 4. Database Initialization

After starting the application, visit `http://localhost:3000/api/init-db` to initialize the database table structure.

### 5. Start Application

```bash
npm run dev
```

The application will start at `http://localhost:3000`.

## User Guide

### Address Detection

1. Enter the blockchain address to be checked on the homepage
2. Click the "Check Address" button
3. View the detection results, including risk level and abnormal activity records

### Blacklist Management

1. Click "Manage Blacklist" to enter the blacklist page
2. Enter the address and reason in the "Add Address to Blacklist" section
3. Click the "Add to Blacklist" button
4. You can view and remove addresses in the blacklist

## API Endpoints

### Address Detection

```
POST /api/address/check
Content-Type: application/json

{
  "address": "0x742d35Cc6634C0532925a3b844Bc454e4438f44e"
}
```

### Blacklist Management

Get blacklist:
```
GET /api/blacklist
```

Add address to blacklist:
```
POST /api/blacklist
Content-Type: application/json

{
  "address": "0x742d35Cc6634C0532925a3b844Bc454e4438f44e",
  "reason": "High risk address"
}
```

Remove address from blacklist:
```
DELETE /api/blacklist/0x742d35Cc6634C0532925a3b844Bc454e4438f44e
```

Check if address is in blacklist:
```
GET /api/blacklist/0x742d35Cc6634C0532925a3b844Bc454e4438f44e
```

### Database Initialization

```
POST /api/init-db
```

## Deployment

### Vercel Deployment

1. Push code to GitHub repository
2. Import project in Vercel
3. Configure environment variables
4. After deployment is complete, visit `/api/init-db` to initialize the database

### Other Platform Deployment

1. Build the application:
```bash
npm run build
```

2. Start production server:
```bash
npm start
```

## Project Structure

```
address-guard/
├── app/                    # Next.js App Router
│   ├── api/               # API routes
│   │   ├── address/       # Address detection related APIs
│   │   ├── blacklist/     # Blacklist management related APIs
│   │   └── init-db/       # Database initialization API
│   ├── blacklist/         # Blacklist management page
│   ├── globals.css        # Global styles
│   ├── layout.tsx         # Root layout
│   └── page.tsx           # Homepage
├── lib/                   # Utility libraries
│   ├── db.ts             # Database connection
│   └── init-db.ts        # Database initialization
├── services/              # Business logic services
│   ├── address-check.service.ts
│   ├── ai.service.ts
│   ├── blacklist-management.service.ts
│   ├── blacklist.service.ts
│   ├── blockchain.service.ts
│   └── risk-address.service.ts
├── types/                 # TypeScript type definitions
│   └── index.ts
├── .env.local.example     # Environment variable example
├── .env.local             # Local environment variable configuration
├── package.json
└── README.md
```

## Contributing

1. Fork this repository
2. Create a feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Create a Pull Request

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.
