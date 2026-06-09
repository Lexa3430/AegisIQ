const { ethers, network } = require("hardhat");

const contractAddress = (
  process.env.CONTRACT_ADDRESS || "0x1F017D16505E53638B00D23072F03D818518e1f3"
).toLowerCase();
const deployerAddress = (
  process.env.DEPLOYER_ADDRESS || "0x62Bc8aE3c235dEd14Ebf9Fe8F72e827204c4EFE4"
).toLowerCase();
const blocksToScan = Number(process.env.BLOCKS_TO_SCAN || 10000);

async function main() {
  const latest = await ethers.provider.getBlockNumber();
  const fromBlock = Math.max(0, latest - blocksToScan);

  console.log(`Network: ${network.name}`);
  console.log(`Scanning blocks ${fromBlock} to ${latest}`);

  for (let blockNumber = latest; blockNumber >= fromBlock; blockNumber--) {
    const block = await ethers.provider.getBlock(blockNumber, true);
    if (!block) continue;

    for (const tx of block.prefetchedTransactions) {
      if (tx.to !== null || tx.from.toLowerCase() !== deployerAddress) continue;

      const receipt = await ethers.provider.getTransactionReceipt(tx.hash);
      if (receipt?.contractAddress?.toLowerCase() === contractAddress) {
        console.log(`Deployment tx: ${tx.hash}`);
        console.log(`Block: ${blockNumber}`);
        return;
      }
    }
  }

  throw new Error(`Deployment transaction not found in the last ${blocksToScan} blocks.`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
