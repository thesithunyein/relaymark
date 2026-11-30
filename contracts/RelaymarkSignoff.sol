// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

interface IAgentId {
    function balanceOf(address owner) external view returns (uint256);
}

/// @notice Open sign-offs: an author publishes the fingerprint of exact text, and any
///         Agent ID holder can co-sign it once from a shared link. Holds no assets.
/// @dev The registry is immutable. There is no owner or privileged role.
contract RelaymarkSignoff {
    struct Signoff {
        address author;
        bytes32 digest;
        uint48 createdAt;
        uint48 createdBlock;
        uint48 closedAt;
        uint32 signatures;
        bool closed;
    }

    error InvalidRegistry();
    error InvalidRequest();
    error AgentIdRequired(address account);
    error NotAuthor();
    error UnknownSignoff();
    error SignoffClosed();
    error AlreadySigned();
    error NotSigned();

    IAgentId public immutable agentId;
    uint256 public totalSignoffs;

    mapping(uint256 => Signoff) private signoffs;
    mapping(uint256 => mapping(address => uint48)) private signedAt;
    mapping(uint256 => address[]) private signerList;
    mapping(address => uint256[]) private authorSignoffs;

    event Opened(uint256 indexed id, address indexed author, bytes32 digest);
    event Cosigned(uint256 indexed id, address indexed signer);
    event SignatureWithdrawn(uint256 indexed id, address indexed signer);
    event Closed(uint256 indexed id, address indexed author);

    constructor(address registry) {
        if (registry.code.length == 0) revert InvalidRegistry();
        agentId = IAgentId(registry);
    }

    /// @notice Publish a fingerprint that any Agent ID holder can co-sign.
    function open(bytes32 digest) external returns (uint256 id) {
        if (digest == bytes32(0)) revert InvalidRequest();
        requireAgentId(msg.sender);
        id = ++totalSignoffs;
        signoffs[id] = Signoff(
            msg.sender, digest, uint48(block.timestamp), uint48(block.number), 0, 0, false
        );
        authorSignoffs[msg.sender].push(id);
        emit Opened(id, msg.sender, digest);
    }

    /// @notice Co-sign an open sign-off. One signature per address. The author cannot co-sign.
    function cosign(uint256 id) external {
        Signoff storage signoff = existing(id);
        if (signoff.closed) revert SignoffClosed();
        if (signoff.author == msg.sender) revert InvalidRequest();
        if (signedAt[id][msg.sender] != 0) revert AlreadySigned();
        requireAgentId(msg.sender);
        signedAt[id][msg.sender] = uint48(block.timestamp);
        signerList[id].push(msg.sender);
        signoff.signatures += 1;
        emit Cosigned(id, msg.sender);
    }

    /// @notice Withdraw your own signature while the sign-off is still open.
    function withdrawSignature(uint256 id) external {
        Signoff storage signoff = existing(id);
        if (signoff.closed) revert SignoffClosed();
        if (signedAt[id][msg.sender] == 0) revert NotSigned();
        signedAt[id][msg.sender] = 0;
        signoff.signatures -= 1;
        emit SignatureWithdrawn(id, msg.sender);
    }

    /// @notice Stop accepting signatures. The recorded signatures stay final.
    function close(uint256 id) external {
        Signoff storage signoff = existing(id);
        if (signoff.author != msg.sender) revert NotAuthor();
        if (signoff.closed) revert SignoffClosed();
        signoff.closed = true;
        signoff.closedAt = uint48(block.timestamp);
        emit Closed(id, msg.sender);
    }

    function getSignoff(uint256 id) external view returns (Signoff memory) {
        return signoffs[id];
    }

    /// @notice Returns 0 if `account` has not signed (or withdrew), else the signing timestamp.
    function signedTime(uint256 id, address account) external view returns (uint48) {
        return signedAt[id][account];
    }

    /// @notice Every address that ever signed, including withdrawn ones. Check `signedTime`
    ///         to filter active signers. A re-sign after withdrawal appears twice.
    function signerCount(uint256 id) external view returns (uint256) {
        return signerList[id].length;
    }

    /// @notice Up to 50 signer addresses, newest first, walking back from `end`.
    function signerPage(uint256 id, uint256 end) external view returns (address[] memory signers, uint256 next) {
        address[] storage all = signerList[id];
        if (end > all.length) end = all.length;
        uint256 size = end < 50 ? end : 50;
        signers = new address[](size);
        for (uint256 i = 0; i < size; ++i) signers[i] = all[end - 1 - i];
        return (signers, end - size);
    }

    function authorCount(address account) external view returns (uint256) {
        return authorSignoffs[account].length;
    }

    /// @notice Up to 12 sign-off ids by `account`, newest first, walking back from `end`.
    function authorPage(address account, uint256 end) external view returns (uint256[] memory ids, uint256 next) {
        uint256[] storage all = authorSignoffs[account];
        if (end > all.length) end = all.length;
        uint256 size = end < 12 ? end : 12;
        ids = new uint256[](size);
        for (uint256 i = 0; i < size; ++i) ids[i] = all[end - 1 - i];
        return (ids, end - size);
    }

    function existing(uint256 id) private view returns (Signoff storage signoff) {
        signoff = signoffs[id];
        if (signoff.author == address(0)) revert UnknownSignoff();
    }

    function requireAgentId(address account) private view {
        if (agentId.balanceOf(account) == 0) revert AgentIdRequired(account);
    }
}
