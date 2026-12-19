const fs = require("fs");
const path = require("path");
require("@nomicfoundation/hardhat-toolbox");

/**
 * Lightweight zero-dependency .env loader for local development.
 * Keeps secrets out of version control without requiring extra runtime packages.
 */
function loadLocalEnv() {
  const envPath = path.join(__dirname, ".env");
  if (!fs.existsSync(envPath)) return;

  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIndex = line.indexOf("=");
    if (eqIndex === -1) continue;

    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (key && !(key in process.env)) {
      process.env[key] = value;
    }
  }
}

loadLocalEnv();

function resolveGanacheAccounts() {
  if (process.env.GANACHE_PRIVATE_KEY) {
    return [process.env.GANACHE_PRIVATE_KEY];
  }
  if (process.env.GANACHE_MNEMONIC) {
    return { mnemonic: process.env.GANACHE_MNEMONIC };
  }
  return undefined;
}

const ganacheAccounts = resolveGanacheAccounts();

/** @type import('hardhat/config').HardhatUserConfig */
module.exports = {
  solidity: {
    version: "0.8.24",
    settings: {
      optimizer: {
        enabled: true,
        runs: 200,
      },
    },
  },
  networks: {
    hardhat: {
      chainId: 31337,
    },
    localhost: {
      url: process.env.LOCALHOST_URL || "http://127.0.0.1:8545",
      chainId: 31337,
    },
    ganache: {
      url: process.env.GANACHE_URL || "http://127.0.0.1:7545",
      chainId: Number(process.env.GANACHE_CHAIN_ID || 1337),
      ...(ganacheAccounts ? { accounts: ganacheAccounts } : {}),
    },
  },
};
