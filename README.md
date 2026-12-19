# ChainAuth

基于以太坊智能合约与 IPFS CID 的去中心化身份注册、验证与档案管理演示系统（DApp）。

项目使用 **Solidity + Hardhat + Ethers.js v6** 构建，提供完整的智能合约、自动化单元测试、一键部署脚本与零构建前端页面，支持内置 Hardhat 本地链与 Ganache 两种开发网络。

---

## 核心功能

- **链上用户注册 (`register`)**：登记用户标识（如身份证号）、姓名以及 3 个关联的 IPFS CID，记录注册账户地址与区块时间戳。
- **身份登录验证 (`login`)**：通过只读合约调用校验用户标识与姓名是否匹配，零 Gas 消耗。
- **链上档案查询 (`getUser` / `isRegistered`)**：查询用户是否已注册，并展示姓名、注册账户地址、注册时间与关联 CID 列表。
- **CID 权限更新 (`updateCids`)**：仅原始注册钱包地址可修改其关联的 3 个 IPFS CID，防止越权篡改。
- **配置自动化**：部署脚本自动生成 `frontend/contract-config.json`（含合约地址、网络信息与最新 ABI），前端动态读取，无需手动硬编码。
- **环境变量隔离**：敏感配置（私钥、助记词、RPC 地址）全部通过 `.env` 加载，避免泄露到版本库。

---

## 项目结构

```text
ChainAuth/
├── contracts/
│   └── UserStorage.sol              # 核心智能合约（Solidity 0.8.24）
├── scripts/
│   ├── deploy.js                    # 合约部署脚本（自动输出前端配置）
│   └── serve.js                     # 零依赖本地前端静态服务器
├── test/
│   └── UserStorage.test.js          # Hardhat + Mocha/Chai 单元测试
├── frontend/
│   ├── index.html                   # DApp 前端页面
│   ├── styles.css                   # 响应式样式与可访问性交互样式
│   ├── app.js                       # Ethers.js v6 交互逻辑与表单校验
│   └── contract-config.example.json # 合约配置结构示例
├── .env.example                     # 本地环境变量模板
├── .gitignore                       # Git 忽略规则
├── hardhat.config.js                # Hardhat 网络与编译器配置
├── package.json                     # 依赖与脚本定义
├── LICENSE                          # MIT 开源协议
└── README.md
```

---

## 环境要求

- **Node.js**：推荐 `v18.x` 或更高版本（支持 v20 / v22 / v24）
- **npm**：随 Node.js 安装
- **钱包扩展（可选）**：[MetaMask](https://metamask.io/)；未安装钱包时前端会自动回退连接本地 JSON-RPC 节点进行测试

---

## 快速开始

### 1. 安装依赖

```bash
npm install
```

### 2. 编译合约与运行测试

```bash
npm run compile
npm test
```

### 3. 启动本地链并部署（推荐：使用 Hardhat 内置节点）

打开 **终端 1**，启动本地区块链节点（默认监听 `http://127.0.0.1:8545`，Chain ID `31337`）：

```bash
npm run node
```

打开 **终端 2**，部署 `UserStorage` 合约并自动生成 `frontend/contract-config.json`：

```bash
npm run deploy:local
```

### 4. 启动前端页面

```bash
npm run serve
```

浏览器访问 `http://127.0.0.1:3000` 即可使用（若使用 MetaMask，请添加本地网络 `http://127.0.0.1:8545`，Chain ID `31337`，并导入 Hardhat 节点打印的测试账户私钥）。

---

## 使用 Ganache 部署（可选）

如果希望连接本地 Ganache（默认 `http://127.0.0.1:7545`，Chain ID `1337`）：

1. 复制环境变量模板：
   ```bash
   cp .env.example .env
   ```
2. 编辑 `.env`，填入你的本地 Ganache 配置（`GANACHE_PRIVATE_KEY` 与 `GANACHE_MNEMONIC` 二选一即可）：
   ```env
   GANACHE_URL=http://127.0.0.1:7545
   GANACHE_CHAIN_ID=1337
   GANACHE_PRIVATE_KEY=0x你的本地测试私钥
   ```
3. 部署合约并启动前端：
   ```bash
   npm run deploy:ganache
   npm run serve
   ```

> **注意**：`.env` 与 `frontend/contract-config.json` 均已加入 `.gitignore`，不会被提交到 Git 仓库。

---

## 智能合约接口 (`UserStorage.sol`)

| 方法 | 类型 | 说明 |
| --- | --- | --- |
| `register(idNumber, name, cids)` | 写入 | 注册新用户，`idNumber`/`name` 长度 1–100 字节，`cids` 为 3 个 1–128 字节字符串 |
| `login(idNumber, name)` | 只读 | 验证用户标识与姓名是否匹配，返回 `bool` |
| `getUser(idNumber)` | 只读 | 返回 `(idNumber, name, cids, owner, registeredAt)` |
| `isRegistered(idNumber)` | 只读 | 返回指定用户标识是否已注册 |
| `updateCids(idNumber, cids)` | 写入 | 仅注册时的 `owner` 账户可调用，更新 3 个 IPFS CID |
| `totalUsers()` | 只读 | 返回当前已注册用户总数 |

**自定义错误**：`InvalidIdNumber`、`InvalidName`、`InvalidCid(uint256 index)`、`UserAlreadyExists`、`UserDoesNotExist`、`UnauthorizedAccount(address caller, address owner)`。

**事件**：`UserRegistered`、`UserCidsUpdated`。

---

## 常用脚本

| 命令 | 说明 |
| --- | --- |
| `npm run compile` | 编译 Solidity 智能合约 |
| `npm test` | 运行 Hardhat 单元测试套件 |
| `npm run clean` | 清理 `artifacts/` 与 `cache/` 目录 |
| `npm run node` | 启动本地 Hardhat 测试链 (`127.0.0.1:8545`) |
| `npm run deploy:local` | 部署合约到本地 Hardhat 节点并生成前端配置 |
| `npm run deploy:ganache` | 部署合约到本地 Ganache 节点并生成前端配置 |
| `npm run serve` | 启动本地前端服务器 (`http://127.0.0.1:3000`) |

---

## 安全与隐私提示

1. **切勿提交密钥**：绝对不要在代码、配置文件或截图中提交真实私钥、助记词或 `.env` 文件。
2. **链上数据公开性**：区块链上的所有状态与交易输入均为公开可读。本项目为教学与本地测试演示，**切勿在公共主网上直接明文存储真实身份证号、姓名等个人敏感信息（PII）**；生产环境应结合加盐哈希、链下加密存储或零知识证明（ZKP）方案。

---

## License

[MIT](./LICENSE)
