const fs = require("fs");
const path = require("path");
const hre = require("hardhat");

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  const network = await hre.ethers.provider.getNetwork();

  console.log(`Deploying UserStorage on network "${hre.network.name}" (chainId: ${network.chainId})...`);
  console.log(`Deployer account: ${deployer.address}`);

  const UserStorage = await hre.ethers.getContractFactory("UserStorage");
  const userStorage = await UserStorage.deploy();
  await userStorage.waitForDeployment();

  const address = await userStorage.getAddress();
  const artifact = await hre.artifacts.readArtifact("UserStorage");

  const config = {
    contractName: "UserStorage",
    address,
    network: hre.network.name,
    chainId: Number(network.chainId),
    rpcUrl: hre.network.config.url || "http://127.0.0.1:8545",
    deployedAt: new Date().toISOString(),
    abi: artifact.abi,
  };

  const outputPath = path.join(__dirname, "..", "frontend", "contract-config.json");
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, `${JSON.stringify(config, null, 2)}\n`, "utf8");

  console.log(`UserStorage deployed to: ${address}`);
  console.log(`Frontend config written to: ${path.relative(process.cwd(), outputPath)}`);
}

main().catch((error) => {
  console.error("Deployment failed:", error);
  process.exitCode = 1;
});
