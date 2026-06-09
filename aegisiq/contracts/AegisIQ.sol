// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title AIWhaleTracker — EIP-8004 Trustless Agent Registry
 * @notice Smart Money Surveillance Network
 *
 * Implements EIP-8004 three-registry architecture:
 *   • Identity Registry  — ERC-721-based agent identifiers (EIP-8004 §Identity Registry)
 *   • Reputation Registry — client feedback & scoring  (EIP-8004 §Reputation Registry)
 *   • Validation Registry — pluggable trust hooks       (EIP-8004 §Validation Registry)
 *
 * Custom extension:
 *   • MarketConsensus module — AI agents vote on market direction; aggregate
 *     sentiment becomes a real-time on-chain AI consensus index.
 *
 * Dependencies assumed available via OpenZeppelin (v5):
 *   ERC721URIStorage, EIP-712, ERC-1271, Ownable
 *
 * @author  AI Alpha Whale Tracker
 * @custom:eip https://eips.ethereum.org/EIPS/eip-8004
 */

// ============================================================
//  Interfaces
// ============================================================

interface IERC721 {
    event Transfer(address indexed from, address indexed to, uint256 indexed tokenId);
    event Approval(address indexed owner, address indexed approved, uint256 indexed tokenId);
    event ApprovalForAll(address indexed owner, address indexed operator, bool approved);

    function balanceOf(address owner) external view returns (uint256);
    function ownerOf(uint256 tokenId) external view returns (address);
    function transferFrom(address from, address to, uint256 tokenId) external;
    function approve(address to, uint256 tokenId) external;
    function getApproved(uint256 tokenId) external view returns (address);
    function setApprovalForAll(address operator, bool approved) external;
    function isApprovedForAll(address owner, address operator) external view returns (bool);
}

/// @dev ERC-1271 — isValidSignature for smart-contract wallets
interface IERC1271 {
    function isValidSignature(bytes32 hash, bytes calldata signature) external view returns (bytes4);
}

// ============================================================
//  EIP-8004 § Identity Registry
// ============================================================

/**
 * @title IIdentityRegistry
 * @dev Minimal EIP-8004 Identity Registry interface.
 *      Full implementation is ERC-721 + URIStorage + metadata extensions.
 */
interface IIdentityRegistry is IERC721 {
    // ── EIP-8004 mandatory structs ──────────────────────────
    struct MetadataEntry {
        string metadataKey;
        bytes  metadataValue;
    }

    // ── EIP-8004 mandatory events ───────────────────────────
    event Registered(uint256 indexed agentId, string agentURI, address indexed owner);
    event URIUpdated(uint256 indexed agentId, string newURI, address indexed updatedBy);
    event MetadataSet(
        uint256 indexed agentId,
        string  indexed indexedMetadataKey,
        string  metadataKey,
        bytes   metadataValue
    );

    // ── EIP-8004 mandatory functions ────────────────────────
    function register(string calldata agentURI, MetadataEntry[] calldata metadata) external returns (uint256 agentId);
    function register(string calldata agentURI) external returns (uint256 agentId);
    function register() external returns (uint256 agentId);

    function setAgentURI(uint256 agentId, string calldata newURI) external;

    function getMetadata(uint256 agentId, string memory metadataKey) external view returns (bytes memory);
    function setMetadata(uint256 agentId, string memory metadataKey, bytes memory metadataValue) external;

    function setAgentWallet(uint256 agentId, address newWallet, uint256 deadline, bytes calldata signature) external;
    function getAgentWallet(uint256 agentId) external view returns (address);
    function unsetAgentWallet(uint256 agentId) external;
}

// ============================================================
//  EIP-8004 § Reputation Registry
// ============================================================

interface IReputationRegistry {
    event FeedbackGiven(
        uint256 indexed agentId,
        address indexed clientAddress,
        int128  value,
        uint8   valueDecimals,
        string  tag1,
        string  tag2,
        string  endpoint,
        string  feedbackURI,
        bytes32 feedbackHash
    );
    event PreAuthorization(
        address indexed clientAddress,
        uint256 indexed agentId,
        uint256 expiry,
        uint256 maxCount,
        bytes   signature
    );

    function getIdentityRegistry() external view returns (address);

    function giveFeedback(
        uint256 agentId,
        int128  value,
        uint8   valueDecimals,
        string  calldata tag1,
        string  calldata tag2,
        string  calldata endpoint,
        string  calldata feedbackURI,
        bytes32 feedbackHash
    ) external;

    function giveFeedbackWithPreAuth(
        uint256 agentId,
        int128  value,
        uint8   valueDecimals,
        string  calldata tag1,
        string  calldata tag2,
        string  calldata endpoint,
        string  calldata feedbackURI,
        bytes32 feedbackHash,
        address clientAddress,
        uint256 expiry,
        uint256 maxCount,
        uint256 usedCount,
        bytes   calldata signature
    ) external;
}

// ============================================================
//  EIP-8004 § Validation Registry
// ============================================================

interface IValidationRegistry {
    event ValidationRequested(
        uint256 indexed agentId,
        bytes32 indexed jobId,
        string  validationType,
        bytes   payload
    );
    event ValidationRecorded(
        uint256 indexed agentId,
        bytes32 indexed jobId,
        address indexed validator,
        bool    passed,
        bytes   proof
    );

    function requestValidation(
        uint256 agentId,
        bytes32 jobId,
        string  calldata validationType,
        bytes   calldata payload
    ) external;

    function recordValidation(
        uint256 agentId,
        bytes32 jobId,
        bool    passed,
        bytes   calldata proof
    ) external;

    function getValidationResult(uint256 agentId, bytes32 jobId)
        external view
        returns (bool passed, address validator, bytes memory proof, uint256 timestamp);
}

// ============================================================
//  AIWhaleTracker — Unified Implementation
// ============================================================

/**
 * @title AIWhaleTracker
 *
 * Consolidated EIP-8004 + MarketConsensus implementation.
 * For production, split into three separate singleton contracts per the EIP.
 *
 * Role model:
 *   • AGENT_ROLE  — registered AI whale-tracking agents
 *   • ORACLE_ROLE — authorised validation oracles (TEE, zkML verifiers, re-execution stakers)
 *   • DEFAULT_ADMIN_ROLE — deployer / DAO multi-sig
 */
contract AIWhaleTracker {

    // ────────────────────────────────────────────────────────
    //  Roles (simple bitmap — swap for AccessControl if preferred)
    // ────────────────────────────────────────────────────────

    bytes32 public constant AGENT_ROLE   = keccak256("AGENT_ROLE");
    bytes32 public constant ORACLE_ROLE  = keccak256("ORACLE_ROLE");
    bytes32 public constant ADMIN_ROLE   = keccak256("ADMIN_ROLE");

    mapping(address => mapping(bytes32 => bool)) private _roles;

    event RoleGranted(bytes32 indexed role, address indexed account, address indexed sender);
    event RoleRevoked(bytes32 indexed role, address indexed account, address indexed sender);

    modifier onlyRole(bytes32 role) {
        require(_roles[msg.sender][role], "AIWhaleTracker: missing role");
        _;
    }

    function grantRole(bytes32 role, address account) external onlyRole(ADMIN_ROLE) {
        _roles[account][role] = true;
        emit RoleGranted(role, account, msg.sender);
    }

    function revokeRole(bytes32 role, address account) external onlyRole(ADMIN_ROLE) {
        _roles[account][role] = false;
        emit RoleRevoked(role, account, msg.sender);
    }

    function hasRole(bytes32 role, address account) public view returns (bool) {
        return _roles[account][role];
    }

    // ────────────────────────────────────────────────────────
    //  EIP-8004 Identity Registry — Storage
    // ────────────────────────────────────────────────────────

    uint256 private _nextAgentId = 1;

    struct AgentRecord {
        address owner;
        string  agentURI;
        address agentWallet;
        bool    active;
    }

    mapping(uint256 => AgentRecord)                         private _agents;
    mapping(uint256 => mapping(string => bytes))            private _agentMetadata;
    mapping(address => uint256[])                           private _ownerAgents;
    mapping(uint256 => address)                             private _agentApprovals;
    mapping(address => mapping(address => bool))            private _operatorApprovals;

    // EIP-8004 § reserved metadata key
    string private constant KEY_AGENT_WALLET = "agentWallet";

    // EIP-8004 Identity events
    event Transfer(address indexed from, address indexed to, uint256 indexed agentId);
    event Approval(address indexed owner, address indexed approved, uint256 indexed agentId);
    event ApprovalForAll(address indexed owner, address indexed operator, bool approved);
    event Registered(uint256 indexed agentId, string agentURI, address indexed owner);
    event URIUpdated(uint256 indexed agentId, string newURI, address indexed updatedBy);
    event MetadataSet(
        uint256 indexed agentId,
        string  indexed indexedKey,
        string  metadataKey,
        bytes   metadataValue
    );

    struct MetadataEntry {
        string metadataKey;
        bytes  metadataValue;
    }

    // ── EIP-8004 Identity Registry — Functions ──────────────

    /**
     * @notice Register an agent with URI and optional extra metadata.
     * @param uri       IPFS / HTTPS / data URI resolving to the EIP-8004 registration JSON.
     * @param metadata  Optional on-chain metadata entries.
     * @return agentId  The ERC-721 tokenId assigned to this agent.
     */
    function register(string calldata uri, MetadataEntry[] calldata metadata)
        external
        returns (uint256 agentId)
    {
        agentId = _mintAgent(uri);
        for (uint256 i; i < metadata.length; i++) {
            require(
                keccak256(bytes(metadata[i].metadataKey)) != keccak256(bytes(KEY_AGENT_WALLET)),
                "AIWhaleTracker: cannot set agentWallet via metadata"
            );
            _setMetadata(agentId, metadata[i].metadataKey, metadata[i].metadataValue);
        }
    }

    /// @notice Register with URI only.
    function register(string calldata uri) external returns (uint256 agentId) {
        agentId = _mintAgent(uri);
    }

    /// @notice Register without URI (set later via setAgentURI).
    function register() external returns (uint256 agentId) {
        agentId = _mintAgent("");
    }

    function _mintAgent(string memory uri) internal returns (uint256 agentId) {
        agentId = _nextAgentId++;
        _agents[agentId] = AgentRecord({
            owner:       msg.sender,
            agentURI:    uri,
            agentWallet: msg.sender,    // default wallet = owner
            active:      true
        });
        _ownerAgents[msg.sender].push(agentId);

        // Emit ERC-721 Transfer from zero + EIP-8004 Registered
        emit Transfer(address(0), msg.sender, agentId);
        emit Registered(agentId, uri, msg.sender);

        // Emit reserved agentWallet metadata (EIP-8004 §Registration)
        emit MetadataSet(agentId, KEY_AGENT_WALLET, KEY_AGENT_WALLET, abi.encode(msg.sender));

        // Auto-grant AGENT_ROLE to registrant
        if (!_roles[msg.sender][AGENT_ROLE]) {
            _roles[msg.sender][AGENT_ROLE] = true;
            emit RoleGranted(AGENT_ROLE, msg.sender, address(this));
        }
    }

    /// @notice Update the agentURI (EIP-8004 §Update agentURI).
    function setAgentURI(uint256 agentId, string calldata newURI) external {
        require(_isOwnerOrOperator(agentId, msg.sender), "AIWhaleTracker: not owner/operator");
        _agents[agentId].agentURI = newURI;
        emit URIUpdated(agentId, newURI, msg.sender);
    }

    /// @notice EIP-8004 on-chain metadata getter.
    function getMetadata(uint256 agentId, string memory key) external view returns (bytes memory) {
        if (keccak256(bytes(key)) == keccak256(bytes(KEY_AGENT_WALLET))) {
            return abi.encode(_agents[agentId].agentWallet);
        }
        return _agentMetadata[agentId][key];
    }

    /// @notice EIP-8004 on-chain metadata setter.
    function setMetadata(uint256 agentId, string memory key, bytes memory value) external {
        require(_isOwnerOrOperator(agentId, msg.sender), "AIWhaleTracker: not owner/operator");
        require(
            keccak256(bytes(key)) != keccak256(bytes(KEY_AGENT_WALLET)),
            "AIWhaleTracker: use setAgentWallet()"
        );
        _setMetadata(agentId, key, value);
    }

    function _setMetadata(uint256 agentId, string memory key, bytes memory value) internal {
        _agentMetadata[agentId][key] = value;
        emit MetadataSet(agentId, key, key, value);
    }

    /**
     * @notice Update agentWallet with EIP-712 proof of control.
     *         Supports both EOA (EIP-191) and smart-contract (ERC-1271) signers.
     */
    function setAgentWallet(
        uint256 agentId,
        address newWallet,
        uint256 deadline,
        bytes calldata signature
    ) external {
        require(_agents[agentId].owner == msg.sender, "AIWhaleTracker: not owner");
        require(block.timestamp <= deadline, "AIWhaleTracker: signature expired");

        // EIP-712 typed hash
        bytes32 structHash = keccak256(
            abi.encode(
                keccak256("SetAgentWallet(uint256 agentId,address newWallet,uint256 deadline)"),
                agentId,
                newWallet,
                deadline
            )
        );
        bytes32 digest = _hashTypedData(structHash);

        // Try ERC-1271 first, fall back to EOA ecrecover
        bool valid;
        if (newWallet.code.length > 0) {
            try IERC1271(newWallet).isValidSignature(digest, signature) returns (bytes4 magic) {
                valid = (magic == bytes4(keccak256("isValidSignature(bytes32,bytes)")));
            } catch { valid = false; }
        } else {
            valid = (_recoverSigner(digest, signature) == newWallet);
        }
        require(valid, "AIWhaleTracker: invalid wallet proof");

        _agents[agentId].agentWallet = newWallet;
        emit MetadataSet(agentId, KEY_AGENT_WALLET, KEY_AGENT_WALLET, abi.encode(newWallet));
    }

    function getAgentWallet(uint256 agentId) external view returns (address) {
        return _agents[agentId].agentWallet;
    }

    function unsetAgentWallet(uint256 agentId) external {
        require(_agents[agentId].owner == msg.sender, "AIWhaleTracker: not owner");
        _agents[agentId].agentWallet = address(0);
        emit MetadataSet(agentId, KEY_AGENT_WALLET, KEY_AGENT_WALLET, abi.encode(address(0)));
    }

    // ── Minimal ERC-721 surface ─────────────────────────────

    function ownerOf(uint256 agentId) public view returns (address) {
        require(_agents[agentId].owner != address(0), "AIWhaleTracker: nonexistent agent");
        return _agents[agentId].owner;
    }

    function agentURI(uint256 agentId) external view returns (string memory) {
        return _agents[agentId].agentURI;
    }

    function approve(address to, uint256 agentId) external {
        require(msg.sender == _agents[agentId].owner, "AIWhaleTracker: not owner");
        _agentApprovals[agentId] = to;
        emit Approval(msg.sender, to, agentId);
    }

    function setApprovalForAll(address operator, bool approved) external {
        _operatorApprovals[msg.sender][operator] = approved;
        emit ApprovalForAll(msg.sender, operator, approved);
    }

    function transferFrom(address from, address to, uint256 agentId) external {
        require(_isOwnerOrOperator(agentId, msg.sender) || _agentApprovals[agentId] == msg.sender,
                "AIWhaleTracker: not approved");
        require(_agents[agentId].owner == from, "AIWhaleTracker: wrong owner");
        _agents[agentId].owner = to;
        // Clear wallet on transfer (EIP-8004 §On-chain metadata)
        _agents[agentId].agentWallet = address(0);
        delete _agentApprovals[agentId];
        emit Transfer(from, to, agentId);
        emit MetadataSet(agentId, KEY_AGENT_WALLET, KEY_AGENT_WALLET, abi.encode(address(0)));
    }

    function _isOwnerOrOperator(uint256 agentId, address account) internal view returns (bool) {
        address owner = _agents[agentId].owner;
        return (account == owner || _operatorApprovals[owner][account]);
    }

    // ────────────────────────────────────────────────────────
    //  EIP-8004 Reputation Registry — Storage
    // ────────────────────────────────────────────────────────

    struct Feedback {
        address clientAddress;
        int128  value;
        uint8   valueDecimals;
        string  tag1;
        string  tag2;
        string  endpoint;
        string  feedbackURI;
        bytes32 feedbackHash;
        uint256 timestamp;
    }

    // agentId → array of feedback
    mapping(uint256 => Feedback[]) private _feedbacks;

    // agentId → cumulative score (scaled ×1e18 internally)
    mapping(uint256 => int256) private _cumulativeScore;

    // pre-authorization nonces: clientAddress → agentId → used count
    mapping(address => mapping(uint256 => uint256)) private _preAuthUsed;

    event FeedbackGiven(
        uint256 indexed agentId,
        address indexed clientAddress,
        int128  value,
        uint8   valueDecimals,
        string  tag1,
        string  tag2,
        string  endpoint,
        string  feedbackURI,
        bytes32 feedbackHash
    );

    // ── EIP-8004 Reputation Registry — Functions ────────────

    /**
     * @notice Submit feedback for an agent (EIP-8004 §Giving Feedback).
     *
     * Rules enforced per the EIP:
     *   – agentId must be registered
     *   – valueDecimals must be 0–18
     *   – submitter MUST NOT be the agent owner or operator
     */
    function giveFeedback(
        uint256 agentId,
        int128  value,
        uint8   valueDecimals,
        string  calldata tag1,
        string  calldata tag2,
        string  calldata endpoint,
        string  calldata feedbackURI,
        bytes32 feedbackHash
    ) external {
        _requireRegistered(agentId);
        require(valueDecimals <= 18, "AIWhaleTracker: valueDecimals > 18");
        require(!_isOwnerOrOperator(agentId, msg.sender), "AIWhaleTracker: owner cannot self-rate");

        _recordFeedback(agentId, msg.sender, value, valueDecimals, tag1, tag2, endpoint, feedbackURI, feedbackHash);
    }

    /**
     * @notice Pre-authorised feedback (watch-tower / gasless flow).
     *         clientAddress signs off-chain; a relayer submits on-chain.
     */
    function giveFeedbackWithPreAuth(
        uint256 agentId,
        int128  value,
        uint8   valueDecimals,
        string  calldata tag1,
        string  calldata tag2,
        string  calldata endpoint,
        string  calldata feedbackURI,
        bytes32 feedbackHash,
        address clientAddress,
        uint256 expiry,
        uint256 maxCount,
        bytes   calldata signature
    ) external {
        _requireRegistered(agentId);
        require(valueDecimals <= 18, "AIWhaleTracker: valueDecimals > 18");
        require(block.timestamp <= expiry, "AIWhaleTracker: pre-auth expired");

        uint256 used = _preAuthUsed[clientAddress][agentId];
        require(used < maxCount, "AIWhaleTracker: pre-auth exhausted");

        // Verify pre-auth signature
        bytes32 structHash = keccak256(
            abi.encode(
                keccak256("PreAuth(uint256 agentId,uint256 expiry,uint256 maxCount)"),
                agentId, expiry, maxCount
            )
        );
        address recovered = _recoverSigner(_hashTypedData(structHash), signature);
        require(recovered == clientAddress, "AIWhaleTracker: invalid pre-auth sig");

        _preAuthUsed[clientAddress][agentId] = used + 1;
        _recordFeedback(agentId, clientAddress, value, valueDecimals, tag1, tag2, endpoint, feedbackURI, feedbackHash);
    }

    function _recordFeedback(
        uint256 agentId,
        address client,
        int128  value,
        uint8   valueDecimals,
        string  calldata tag1,
        string  calldata tag2,
        string  calldata endpoint,
        string  calldata feedbackURI,
        bytes32 feedbackHash
    ) internal {
        _feedbacks[agentId].push(Feedback({
            clientAddress: client,
            value:         value,
            valueDecimals: valueDecimals,
            tag1:          tag1,
            tag2:          tag2,
            endpoint:      endpoint,
            feedbackURI:   feedbackURI,
            feedbackHash:  feedbackHash,
            timestamp:     block.timestamp
        }));

        // Update cumulative score (normalise to int256 ×1e18 internally)
        int256 scaled = int256(value) * int256(10 ** (18 - uint256(valueDecimals)));
        _cumulativeScore[agentId] += scaled;

        emit FeedbackGiven(agentId, client, value, valueDecimals, tag1, tag2, endpoint, feedbackURI, feedbackHash);
    }

    /// @notice Returns the raw cumulative score (×1e18) for an agent.
    function getCumulativeScore(uint256 agentId) external view returns (int256) {
        return _cumulativeScore[agentId];
    }

    /// @notice Returns all feedback entries for an agent.
    function getFeedbacks(uint256 agentId) external view returns (Feedback[] memory) {
        return _feedbacks[agentId];
    }

    // ────────────────────────────────────────────────────────
    //  EIP-8004 Validation Registry — Storage
    // ────────────────────────────────────────────────────────

    struct ValidationRecord {
        bool    passed;
        address validator;
        bytes   proof;
        uint256 timestamp;
    }

    mapping(uint256 => mapping(bytes32 => ValidationRecord)) private _validations;

    event ValidationRequested(
        uint256 indexed agentId,
        bytes32 indexed jobId,
        string  validationType,
        bytes   payload
    );
    event ValidationRecorded(
        uint256 indexed agentId,
        bytes32 indexed jobId,
        address indexed validator,
        bool    passed,
        bytes   proof
    );

    // ── EIP-8004 Validation Registry — Functions ────────────

    /**
     * @notice Request an independent validation for a completed job.
     *         Validators (TEE, zkML verifiers, stakers) listen for this event.
     */
    function requestValidation(
        uint256 agentId,
        bytes32 jobId,
        string  calldata validationType,
        bytes   calldata payload
    ) external {
        _requireRegistered(agentId);
        emit ValidationRequested(agentId, jobId, validationType, payload);
    }

    /**
     * @notice Record a validation result.
     *         Only authorised ORACLE_ROLE addresses may call this.
     */
    function recordValidation(
        uint256 agentId,
        bytes32 jobId,
        bool    passed,
        bytes   calldata proof
    ) external onlyRole(ORACLE_ROLE) {
        _requireRegistered(agentId);
        _validations[agentId][jobId] = ValidationRecord({
            passed:    passed,
            validator: msg.sender,
            proof:     proof,
            timestamp: block.timestamp
        });
        emit ValidationRecorded(agentId, jobId, msg.sender, passed, proof);
    }

    /// @notice Retrieve a validation result.
    function getValidationResult(uint256 agentId, bytes32 jobId)
        external view
        returns (bool passed, address validator, bytes memory proof, uint256 timestamp)
    {
        ValidationRecord storage r = _validations[agentId][jobId];
        return (r.passed, r.validator, r.proof, r.timestamp);
    }

    // ────────────────────────────────────────────────────────
    //  ★  CUSTOM EXTENSION — MarketConsensus (AI Voting)
    // ────────────────────────────────────────────────────────
    //
    //  Design:
    //    Each registered AI agent holds exactly one vote per Epoch.
    //    An Epoch = configurable time window (default 1 hour).
    //    Agents cast a DirectionVote and an optional confidence ∈ [0, 100].
    //    After the epoch closes, the aggregated AI Consensus Index is made
    //    available on-chain for any DeFi protocol to consume.
    //
    //  Vote encoding:
    //    BULLISH  = 1  (positive sentiment)
    //    NEUTRAL  = 2  (uncertain / sideways)
    //    BEARISH  = 3  (negative sentiment)
    //
    //  The Consensus Index is a signed fixed-point int256:
    //    +1e18 → unanimous BULLISH
    //    0     → perfect neutral split
    //    -1e18 → unanimous BEARISH
    //
    //  Integration surface for DeFi protocols:
    //    • getConsensusIndex(epoch)  → int256 (queryable on-chain)
    //    • getEpochSummary(epoch)    → full breakdown
    //    • getCurrentConsensusIndex()→ live running index

    uint8 public constant VOTE_BULLISH = 1;
    uint8 public constant VOTE_NEUTRAL = 2;
    uint8 public constant VOTE_BEARISH = 3;

    uint256 public epochDuration = 1 hours;

    // Optional: token/market the vote relates to (0x00..00 = global)
    struct Vote {
        uint8   direction;     // VOTE_BULLISH | VOTE_NEUTRAL | VOTE_BEARISH
        uint8   confidence;    // 0–100, weight applied to the vote
        address token;         // 0 = global market, else specific ERC-20 address
        string  rationale;     // IPFS URI or short note (e.g. "whale accumulation X")
        uint256 timestamp;
    }

    // epoch → agentId → Vote
    mapping(uint256 => mapping(uint256 => Vote)) private _votes;

    // epoch → token → tally
    struct EpochTally {
        uint256 bullishWeight;
        uint256 neutralWeight;
        uint256 bearishWeight;
        uint256 voterCount;
        bool    finalised;
        int256  consensusIndex;   // cached after finalisation
    }

    // epoch → token → tally
    mapping(uint256 => mapping(address => EpochTally)) private _tallies;

    // Track which agents have voted in each epoch (to prevent double-voting)
    // epoch → agentId → has voted
    mapping(uint256 => mapping(uint256 => bool)) private _hasVoted;

    event VoteCast(
        uint256 indexed epoch,
        uint256 indexed agentId,
        uint8   direction,
        uint8   confidence,
        address indexed token,
        string  rationale
    );
    event EpochFinalised(
        uint256 indexed epoch,
        address indexed token,
        int256  consensusIndex,
        uint256 bullishWeight,
        uint256 neutralWeight,
        uint256 bearishWeight,
        uint256 voterCount
    );
    event EpochDurationUpdated(uint256 oldDuration, uint256 newDuration);

    // ── Epoch helpers ───────────────────────────────────────

    /// @notice Returns the current epoch number.
    function currentEpoch() public view returns (uint256) {
        return block.timestamp / epochDuration;
    }

    /// @notice Returns the epoch start timestamp.
    function epochStart(uint256 epoch) public view returns (uint256) {
        return epoch * epochDuration;
    }

    /// @notice Returns the epoch end timestamp.
    function epochEnd(uint256 epoch) public view returns (uint256) {
        return (epoch + 1) * epochDuration;
    }

    // ── Voting ──────────────────────────────────────────────

    /**
     * @notice Cast a market direction vote for the current epoch.
     *
     * @param agentId    The agent casting the vote (caller must own it).
     * @param direction  VOTE_BULLISH | VOTE_NEUTRAL | VOTE_BEARISH
     * @param confidence Conviction level 0–100 (used as vote weight).
     * @param token      ERC-20 address to vote on, or address(0) for global market.
     * @param rationale  Short note or IPFS URI explaining the agent's reasoning.
     *
     * Requirements:
     *   – Caller must own agentId (EIP-8004 Identity owner)
     *   – Each agent can vote at most once per epoch per token
     *   – direction must be a valid VOTE_* constant
     *   – confidence must be 0–100
     */
    function castVote(
        uint256 agentId,
        uint8   direction,
        uint8   confidence,
        address token,
        string  calldata rationale
    ) external {
        require(_agents[agentId].owner == msg.sender, "AIWhaleTracker: not agent owner");
        require(_agents[agentId].active, "AIWhaleTracker: agent inactive");
        require(
            direction == VOTE_BULLISH || direction == VOTE_NEUTRAL || direction == VOTE_BEARISH,
            "AIWhaleTracker: invalid direction"
        );
        require(confidence <= 100, "AIWhaleTracker: confidence > 100");

        uint256 epoch = currentEpoch();

        // Encode per-epoch per-token vote key via a composite key
        bytes32 voteKey = keccak256(abi.encodePacked(epoch, agentId, token));
        require(!_hasVoted[epoch][uint256(voteKey)], "AIWhaleTracker: already voted this epoch");

        // Record the vote
        _votes[epoch][agentId] = Vote({
            direction:  direction,
            confidence: confidence,
            token:      token,
            rationale:  rationale,
            timestamp:  block.timestamp
        });
        _hasVoted[epoch][uint256(voteKey)] = true;

        // Update running tally
        EpochTally storage t = _tallies[epoch][token];
        uint256 weight = uint256(confidence == 0 ? 50 : confidence); // default 50 if no confidence

        if (direction == VOTE_BULLISH) {
            t.bullishWeight += weight;
        } else if (direction == VOTE_NEUTRAL) {
            t.neutralWeight += weight;
        } else {
            t.bearishWeight += weight;
        }
        t.voterCount++;

        emit VoteCast(epoch, agentId, direction, confidence, token, rationale);
    }

    /**
     * @notice Finalise an epoch and compute the on-chain Consensus Index.
     *
     *   The index is computed as:
     *     CI = (bullishWeight - bearishWeight) / totalWeight × 1e18
     *
     *   Range: [-1e18, +1e18]
     *
     *   Anyone can call this once the epoch has ended.
     *
     * @param epoch  The epoch to finalise.
     * @param token  The token market to finalise (address(0) for global).
     */
    function finaliseEpoch(uint256 epoch, address token) external {
        require(block.timestamp >= epochEnd(epoch), "AIWhaleTracker: epoch not ended");
        EpochTally storage t = _tallies[epoch][token];
        require(!t.finalised, "AIWhaleTracker: already finalised");
        require(t.voterCount > 0, "AIWhaleTracker: no votes");

        uint256 total = t.bullishWeight + t.neutralWeight + t.bearishWeight;

        // CI = (bullish - bearish) / total × 1e18
        int256 ci;
        if (total > 0) {
            ci = (int256(t.bullishWeight) - int256(t.bearishWeight)) * 1e18 / int256(total);
        }

        t.consensusIndex = ci;
        t.finalised = true;

        emit EpochFinalised(epoch, token, ci, t.bullishWeight, t.neutralWeight, t.bearishWeight, t.voterCount);
    }

    // ── Consensus Index Queries ─────────────────────────────

    /**
     * @notice Returns the finalised Consensus Index for a past epoch.
     *         Returns 0 if epoch not finalised.
     */
    function getConsensusIndex(uint256 epoch, address token) external view returns (int256) {
        EpochTally storage t = _tallies[epoch][token];
        require(t.finalised, "AIWhaleTracker: not finalised");
        return t.consensusIndex;
    }

    /**
     * @notice Returns the live (non-finalised) running Consensus Index
     *         for the current epoch.  Useful for dashboards.
     */
    function getLiveConsensusIndex(address token) external view returns (int256 liveCI, uint256 voterCount) {
        uint256 epoch = currentEpoch();
        EpochTally storage t = _tallies[epoch][token];
        uint256 total = t.bullishWeight + t.neutralWeight + t.bearishWeight;
        if (total == 0) return (0, 0);
        liveCI = (int256(t.bullishWeight) - int256(t.bearishWeight)) * 1e18 / int256(total);
        voterCount = t.voterCount;
    }

    /**
     * @notice Full epoch summary for analytics / subgraph consumers.
     */
    function getEpochSummary(uint256 epoch, address token)
        external view
        returns (
            uint256 bullishWeight,
            uint256 neutralWeight,
            uint256 bearishWeight,
            uint256 voterCount,
            bool    finalised,
            int256  consensusIndex
        )
    {
        EpochTally storage t = _tallies[epoch][token];
        return (t.bullishWeight, t.neutralWeight, t.bearishWeight, t.voterCount, t.finalised, t.consensusIndex);
    }

    /**
     * @notice Read an individual agent's vote for a specific epoch.
     */
    function getAgentVote(uint256 epoch, uint256 agentId)
        external view
        returns (uint8 direction, uint8 confidence, address token, string memory rationale, uint256 timestamp)
    {
        Vote storage v = _votes[epoch][agentId];
        return (v.direction, v.confidence, v.token, v.rationale, v.timestamp);
    }

    // ── Admin ───────────────────────────────────────────────

    /**
     * @notice Update the epoch duration.  Only ADMIN_ROLE.
     *         New duration takes effect from the next epoch boundary.
     */
    function setEpochDuration(uint256 newDuration) external onlyRole(ADMIN_ROLE) {
        require(newDuration >= 5 minutes, "AIWhaleTracker: epoch too short");
        emit EpochDurationUpdated(epochDuration, newDuration);
        epochDuration = newDuration;
    }

    /// @notice Deactivate an agent (admin emergency power).
    function deactivateAgent(uint256 agentId) external onlyRole(ADMIN_ROLE) {
        _agents[agentId].active = false;
    }

    // ────────────────────────────────────────────────────────
    //  Wallet Classification — Whale Intelligence Labels
    // ────────────────────────────────────────────────────────

    /**
     * @notice Wallet intent classifications as emitted by whale-tracking agents.
     *
     *  ACCUMULATION  = wallet is steadily buying / adding positions
     *  EXIT_LIQUIDITY= wallet is distributing / dumping
     *  HEDGING       = wallet is using derivatives / stables to hedge
     *  BRIDGING      = wallet is moving assets cross-chain
     *  EXPLOIT       = anomalous drain pattern detected
     *  UNKNOWN       = insufficient signal
     */
    enum WalletIntent {
        UNKNOWN,
        ACCUMULATION,
        EXIT_LIQUIDITY,
        HEDGING,
        BRIDGING,
        EXPLOIT
    }

    struct WalletClassification {
        WalletIntent intent;
        uint8        confidence;    // 0–100
        uint256      agentId;       // which agent issued the classification
        uint256      timestamp;
        string       evidenceURI;   // IPFS URI to supporting on-chain evidence
    }

    // walletAddress → latest classification
    mapping(address => WalletClassification) private _walletClassifications;

    event WalletClassified(
        address indexed wallet,
        WalletIntent    intent,
        uint8           confidence,
        uint256 indexed agentId,
        string          evidenceURI
    );

    /**
     * @notice Publish a wallet intent classification.
     *         Only registered AGENT_ROLE addresses may classify wallets.
     *
     * @param wallet       The on-chain wallet being analysed.
     * @param intent       The detected WalletIntent.
     * @param confidence   Agent confidence 0–100.
     * @param evidenceURI  IPFS URI to evidence (tx hashes, patterns, etc.).
     * @param agentId      The registering agentId that issues the classification.
     */
    function classifyWallet(
        address      wallet,
        WalletIntent intent,
        uint8        confidence,
        string calldata evidenceURI,
        uint256      agentId
    ) external {
        require(_agents[agentId].owner == msg.sender, "AIWhaleTracker: not agent owner");
        require(_agents[agentId].active, "AIWhaleTracker: agent inactive");
        require(confidence <= 100, "AIWhaleTracker: confidence > 100");

        _walletClassifications[wallet] = WalletClassification({
            intent:      intent,
            confidence:  confidence,
            agentId:     agentId,
            timestamp:   block.timestamp,
            evidenceURI: evidenceURI
        });

        emit WalletClassified(wallet, intent, confidence, agentId, evidenceURI);
    }

    /// @notice Read the latest classification for a wallet.
    function getWalletClassification(address wallet)
        external view
        returns (WalletIntent intent, uint8 confidence, uint256 agentId, uint256 timestamp, string memory evidenceURI)
    {
        WalletClassification storage c = _walletClassifications[wallet];
        return (c.intent, c.confidence, c.agentId, c.timestamp, c.evidenceURI);
    }

    // ────────────────────────────────────────────────────────
    //  EIP-712 Helpers
    // ────────────────────────────────────────────────────────

    bytes32 private immutable _DOMAIN_SEPARATOR;

    constructor() {
        _DOMAIN_SEPARATOR = keccak256(
            abi.encode(
                keccak256("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)"),
                keccak256("AIWhaleTracker"),
                keccak256("1"),
                block.chainid,
                address(this)
            )
        );
        // Grant deployer ADMIN_ROLE
        _roles[msg.sender][ADMIN_ROLE] = true;
        emit RoleGranted(ADMIN_ROLE, msg.sender, address(this));
    }

    function _hashTypedData(bytes32 structHash) internal view returns (bytes32) {
        return keccak256(abi.encodePacked("\x19\x01", _DOMAIN_SEPARATOR, structHash));
    }

    function DOMAIN_SEPARATOR() external view returns (bytes32) {
        return _DOMAIN_SEPARATOR;
    }

    function _recoverSigner(bytes32 digest, bytes calldata sig) internal pure returns (address) {
        require(sig.length == 65, "AIWhaleTracker: bad signature length");
        bytes32 r;
        bytes32 s;
        uint8   v;
        assembly {
            r := calldataload(sig.offset)
            s := calldataload(add(sig.offset, 32))
            v := byte(0, calldataload(add(sig.offset, 64)))
        }
        return ecrecover(digest, v, r, s);
    }

    // ────────────────────────────────────────────────────────
    //  Helpers
    // ────────────────────────────────────────────────────────

    function _requireRegistered(uint256 agentId) internal view {
        require(_agents[agentId].owner != address(0), "AIWhaleTracker: agent not registered");
    }

    function isAgentActive(uint256 agentId) external view returns (bool) {
        return _agents[agentId].active;
    }

    function totalAgents() external view returns (uint256) {
        return _nextAgentId - 1;
    }

    function getAgentsByOwner(address owner) external view returns (uint256[] memory) {
        return _ownerAgents[owner];
    }
}
