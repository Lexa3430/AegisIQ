const { ethers, network } = require("hardhat");

const address = process.env.CONTRACT_ADDRESS;

async function main() {
  if (!address) {
    throw new Error("Set CONTRACT_ADDRESS to the AIWhaleTracker deployment you want to check.");
  }

  const code = await ethers.provider.getCode(address);

  console.log(`Network: ${network.name}`);
  console.log(`Address: ${address}`);
  console.log(`Code size: ${code === "0x" ? 0 : (code.length - 2) / 2} bytes`);

  if (code === "0x") {
    throw new Error("No contract code found at this address on the selected network.");
  }

  const contract = await ethers.getContractAt("AIWhaleTracker", address);
  const totalAgents = await contract.totalAgents();

  console.log("Contract code found.");
  console.log(`Total agents: ${totalAgents}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
