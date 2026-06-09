import { HardhatUserConfig } from "hardhat/config";
import "@nomicfoundation/hardhat-toolbox";
import fs from "fs";
import path from "path";

const envPath = path.resolve(__dirname, ".env");
if (fs.existsSync(envPath)) {
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const match = line.match(/^\s*([\w.-]+)\s*=\s*(.*)?\s*$/);
    if (!match) continue;

    const key = match[1];
    const value = (match[2] || "").replace(/^['"]|['"]$/g, "");
    if (!process.env[key]) {
      process.env[key] = value;
    }
  }
}

const privateKey =
  process.env.PRIVATE_KEY || process.env.DEPLOYER_PRIVATE_KEY || "";
const mantleSepoliaRpcUrl =
  process.env.MANTLE_RPC_URL || "https://rpc.sepolia.mantle.xyz";

const config: HardhatUserConfig = {
  solidity: {
    version: "0.8.28",
    settings: {
      evmVersion: "cancun",
      viaIR: true,
      optimizer: {
        enabled: true,
        runs: 50,
      },
    },
  },
  networks: {
    mantleSepolia: {
      url: mantleSepoliaRpcUrl,
      chainId: 5003,
      accounts: privateKey ? [privateKey.trim()] : [],
    },
  },
  etherscan: {
    apiKey: {
      mantleSepolia: "blockscout",
    },
    customChains: [
      {
        network: "mantleSepolia",
        chainId: 5003,
        urls: {
          apiURL: "https://explorer.sepolia.mantle.xyz/api",
          browserURL: "https://explorer.sepolia.mantle.xyz",
        },
      },
    ],
  },
  sourcify: {
    enabled: true,
  },
};

export default config;
