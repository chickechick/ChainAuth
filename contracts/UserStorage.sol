// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title UserStorage (ChainAuth)
/// @notice On-chain identity registration, verification, and IPFS CID management.
/// @dev Demonstration contract for local/testnet use. Do not store raw PII on public blockchains.
contract UserStorage {
    uint256 public constant MAX_FIELD_LENGTH = 100;
    uint256 public constant MAX_CID_LENGTH = 128;

    struct User {
        string idNumber;
        string name;
        string[3] cids;
        address owner;
        uint256 registeredAt;
    }

    mapping(string => User) private users;
    uint256 public totalUsers;

    error InvalidIdNumber();
    error InvalidName();
    error InvalidCid(uint256 index);
    error UserAlreadyExists();
    error UserDoesNotExist();
    error UnauthorizedAccount(address caller, address owner);

    event UserRegistered(
        bytes32 indexed idHash,
        string idNumber,
        string name,
        address indexed owner,
        uint256 registeredAt
    );

    event UserCidsUpdated(
        bytes32 indexed idHash,
        string idNumber,
        address indexed updatedBy,
        uint256 updatedAt
    );

    /// @notice Register a new user with an ID number, name, and 3 IPFS CIDs.
    /// @param _idNumber Unique user identifier (1-100 bytes).
    /// @param _name User display name (1-100 bytes).
    /// @param _cids Three non-empty IPFS CIDs (1-128 bytes each).
    function register(
        string calldata _idNumber,
        string calldata _name,
        string[3] calldata _cids
    ) external {
        if (bytes(_idNumber).length == 0 || bytes(_idNumber).length > MAX_FIELD_LENGTH) {
            revert InvalidIdNumber();
        }
        if (bytes(_name).length == 0 || bytes(_name).length > MAX_FIELD_LENGTH) {
            revert InvalidName();
        }
        if (bytes(users[_idNumber].idNumber).length != 0) {
            revert UserAlreadyExists();
        }
        _validateCids(_cids);

        User storage user = users[_idNumber];
        user.idNumber = _idNumber;
        user.name = _name;
        user.cids[0] = _cids[0];
        user.cids[1] = _cids[1];
        user.cids[2] = _cids[2];
        user.owner = msg.sender;
        user.registeredAt = block.timestamp;

        unchecked {
            totalUsers += 1;
        }

        emit UserRegistered(
            keccak256(bytes(_idNumber)),
            _idNumber,
            _name,
            msg.sender,
            block.timestamp
        );
    }

    /// @notice Verify whether an ID number and name match a registered user.
    /// @param _idNumber User identifier.
    /// @param _name User name to verify.
    /// @return matched True when the user exists and the name matches.
    function login(
        string calldata _idNumber,
        string calldata _name
    ) external view returns (bool matched) {
        User storage user = users[_idNumber];
        if (bytes(user.idNumber).length == 0) {
            return false;
        }
        return keccak256(bytes(user.name)) == keccak256(bytes(_name));
    }

    /// @notice Update the 3 IPFS CIDs for a registered user. Only callable by the original registrant.
    /// @param _idNumber Registered user identifier.
    /// @param _cids Replacement array of 3 non-empty IPFS CIDs.
    function updateCids(
        string calldata _idNumber,
        string[3] calldata _cids
    ) external {
        User storage user = users[_idNumber];
        if (bytes(user.idNumber).length == 0) {
            revert UserDoesNotExist();
        }
        if (user.owner != msg.sender) {
            revert UnauthorizedAccount(msg.sender, user.owner);
        }
        _validateCids(_cids);

        user.cids[0] = _cids[0];
        user.cids[1] = _cids[1];
        user.cids[2] = _cids[2];

        emit UserCidsUpdated(
            keccak256(bytes(_idNumber)),
            _idNumber,
            msg.sender,
            block.timestamp
        );
    }

    /// @notice Retrieve full on-chain details for a registered user.
    /// @param _idNumber Registered user identifier.
    function getUser(
        string calldata _idNumber
    )
        external
        view
        returns (
            string memory idNumber,
            string memory name,
            string[3] memory cids,
            address owner,
            uint256 registeredAt
        )
    {
        User storage user = users[_idNumber];
        if (bytes(user.idNumber).length == 0) {
            revert UserDoesNotExist();
        }
        return (user.idNumber, user.name, user.cids, user.owner, user.registeredAt);
    }

    /// @notice Check whether an ID number has been registered.
    /// @param _idNumber User identifier to check.
    function isRegistered(string calldata _idNumber) external view returns (bool) {
        return bytes(users[_idNumber].idNumber).length != 0;
    }

    function _validateCids(string[3] calldata _cids) private pure {
        for (uint256 i = 0; i < 3; ) {
            uint256 len = bytes(_cids[i]).length;
            if (len == 0 || len > MAX_CID_LENGTH) {
                revert InvalidCid(i);
            }
            unchecked {
                ++i;
            }
        }
    }
}
