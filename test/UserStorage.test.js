const { expect } = require("chai");
const { ethers } = require("hardhat");
const { anyValue } = require("@nomicfoundation/hardhat-chai-matchers/withArgs");

describe("UserStorage", function () {
  const SAMPLE_ID = "110101199001011234";
  const SAMPLE_NAME = "Alice";
  const SAMPLE_CIDS = [
    "QmYwAPJzv5CZsnAzt8auVZRn2y9xR2G8X9J6d6sA111111",
    "QmYwAPJzv5CZsnAzt8auVZRn2y9xR2G8X9J6d6sA222222",
    "QmYwAPJzv5CZsnAzt8auVZRn2y9xR2G8X9J6d6sA333333",
  ];
  const UPDATED_CIDS = [
    "bafybeigdyrzt5sfp7udm7hu76uh7y26nf3efuylqabf3oclgtqy55fbzdi",
    "bafybeihkoviema7g3gxyt6la7vd5ho32ictqbilu3wnlo3rs7ewhnp7lly",
    "bafybeibml5uieyxa5tufngvg7fgwbkwvlsuntwbxgtskoqynbt7wlchmfm",
  ];

  async function deployFixture() {
    const [owner, otherAccount] = await ethers.getSigners();
    const UserStorage = await ethers.getContractFactory("UserStorage");
    const userStorage = await UserStorage.deploy();
    await userStorage.waitForDeployment();
    return { userStorage, owner, otherAccount };
  }

  describe("register", function () {
    it("registers a new user, increments totalUsers, and emits UserRegistered", async function () {
      const { userStorage, owner } = await deployFixture();
      const expectedHash = ethers.keccak256(ethers.toUtf8Bytes(SAMPLE_ID));

      await expect(userStorage.register(SAMPLE_ID, SAMPLE_NAME, SAMPLE_CIDS))
        .to.emit(userStorage, "UserRegistered")
        .withArgs(expectedHash, SAMPLE_ID, SAMPLE_NAME, owner.address, anyValue);

      expect(await userStorage.totalUsers()).to.equal(1n);
      expect(await userStorage.isRegistered(SAMPLE_ID)).to.equal(true);

      const [idNumber, name, cids, registeredOwner, registeredAt] =
        await userStorage.getUser(SAMPLE_ID);

      expect(idNumber).to.equal(SAMPLE_ID);
      expect(name).to.equal(SAMPLE_NAME);
      expect(cids).to.deep.equal(SAMPLE_CIDS);
      expect(registeredOwner).to.equal(owner.address);
      expect(registeredAt).to.be.greaterThan(0n);
    });

    it("rejects duplicate registration for the same ID number", async function () {
      const { userStorage } = await deployFixture();
      await userStorage.register(SAMPLE_ID, SAMPLE_NAME, SAMPLE_CIDS);

      await expect(
        userStorage.register(SAMPLE_ID, "Bob", SAMPLE_CIDS)
      ).to.be.revertedWithCustomError(userStorage, "UserAlreadyExists");
    });

    it("rejects empty or oversized ID number and name", async function () {
      const { userStorage } = await deployFixture();
      const tooLong = "a".repeat(101);

      await expect(
        userStorage.register("", SAMPLE_NAME, SAMPLE_CIDS)
      ).to.be.revertedWithCustomError(userStorage, "InvalidIdNumber");

      await expect(
        userStorage.register(tooLong, SAMPLE_NAME, SAMPLE_CIDS)
      ).to.be.revertedWithCustomError(userStorage, "InvalidIdNumber");

      await expect(
        userStorage.register(SAMPLE_ID, "", SAMPLE_CIDS)
      ).to.be.revertedWithCustomError(userStorage, "InvalidName");

      await expect(
        userStorage.register(SAMPLE_ID, tooLong, SAMPLE_CIDS)
      ).to.be.revertedWithCustomError(userStorage, "InvalidName");
    });

    it("rejects empty or oversized CIDs with the offending index", async function () {
      const { userStorage } = await deployFixture();
      const tooLongCid = "Q".repeat(129);

      await expect(
        userStorage.register(SAMPLE_ID, SAMPLE_NAME, ["", SAMPLE_CIDS[1], SAMPLE_CIDS[2]])
      )
        .to.be.revertedWithCustomError(userStorage, "InvalidCid")
        .withArgs(0);

      await expect(
        userStorage.register(SAMPLE_ID, SAMPLE_NAME, [SAMPLE_CIDS[0], tooLongCid, SAMPLE_CIDS[2]])
      )
        .to.be.revertedWithCustomError(userStorage, "InvalidCid")
        .withArgs(1);

      await expect(
        userStorage.register(SAMPLE_ID, SAMPLE_NAME, [SAMPLE_CIDS[0], SAMPLE_CIDS[1], ""])
      )
        .to.be.revertedWithCustomError(userStorage, "InvalidCid")
        .withArgs(2);
    });
  });

  describe("login", function () {
    it("returns true for matching credentials and false otherwise", async function () {
      const { userStorage } = await deployFixture();
      await userStorage.register(SAMPLE_ID, SAMPLE_NAME, SAMPLE_CIDS);

      expect(await userStorage.login(SAMPLE_ID, SAMPLE_NAME)).to.equal(true);
      expect(await userStorage.login(SAMPLE_ID, "WrongName")).to.equal(false);
      expect(await userStorage.login("non-existent-id", SAMPLE_NAME)).to.equal(false);
    });
  });

  describe("updateCids", function () {
    it("allows the original registrant to update CIDs and emits UserCidsUpdated", async function () {
      const { userStorage, owner } = await deployFixture();
      await userStorage.register(SAMPLE_ID, SAMPLE_NAME, SAMPLE_CIDS);
      const expectedHash = ethers.keccak256(ethers.toUtf8Bytes(SAMPLE_ID));

      await expect(userStorage.updateCids(SAMPLE_ID, UPDATED_CIDS))
        .to.emit(userStorage, "UserCidsUpdated")
        .withArgs(expectedHash, SAMPLE_ID, owner.address, anyValue);

      const [, , cids] = await userStorage.getUser(SAMPLE_ID);
      expect(cids).to.deep.equal(UPDATED_CIDS);
    });

    it("rejects updates from a different account", async function () {
      const { userStorage, owner, otherAccount } = await deployFixture();
      await userStorage.register(SAMPLE_ID, SAMPLE_NAME, SAMPLE_CIDS);

      await expect(
        userStorage.connect(otherAccount).updateCids(SAMPLE_ID, UPDATED_CIDS)
      )
        .to.be.revertedWithCustomError(userStorage, "UnauthorizedAccount")
        .withArgs(otherAccount.address, owner.address);
    });

    it("rejects updates for unregistered users", async function () {
      const { userStorage } = await deployFixture();

      await expect(
        userStorage.updateCids("unknown", UPDATED_CIDS)
      ).to.be.revertedWithCustomError(userStorage, "UserDoesNotExist");
    });
  });

  describe("getUser & isRegistered", function () {
    it("reverts getUser for unregistered IDs and reports false on isRegistered", async function () {
      const { userStorage } = await deployFixture();

      expect(await userStorage.isRegistered(SAMPLE_ID)).to.equal(false);
      await expect(userStorage.getUser(SAMPLE_ID)).to.be.revertedWithCustomError(
        userStorage,
        "UserDoesNotExist"
      );
    });
  });
});
