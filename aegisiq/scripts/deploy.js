const { ethers, network } = require("hardhat");

async function main() {
  const privateKey = process.env.PRIVATE_KEY || process.env.DEPLOYER_PRIVATE_KEY;

  if (!privateKey) {
    throw new Error(
      [
        "Missing deployer private key.",
        "Create aegisiq/.env from .env.example and set PRIVATE_KEY=0x...",
        "Do not use .env.example for real secrets; Hardhat only reads .env.",
      ].join("\n")
    );
  }

  if (!/^0x[0-9a-fA-F]{64}$/.test(privateKey.trim())) {
    throw new Error("PRIVATE_KEY must be a 32-byte hex string starting with 0x.");
  }

  const [deployer] = await ethers.getSigners();
  const balance = await deployer.provider.getBalance(deployer.address);

  console.log(`Network: ${network.name}`);
  console.log(`Deploying AIWhaleTracker with account: ${deployer.address}`);
  console.log(`Account balance: ${ethers.formatEther(balance)} MNT`);

  const AIWhaleTracker = await ethers.getContractFactory("AIWhaleTracker");
  const tracker = await AIWhaleTracker.deploy();

  await tracker.waitForDeployment();

  const address = await tracker.getAddress();
  console.log(`AIWhaleTracker deployed to: ${address}`);
  console.log(`Set CONTRACT_ADDRESS=${address} before checking or verifying this deployment.`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
