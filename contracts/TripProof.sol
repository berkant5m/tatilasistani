// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

/// @dev Minimal surface of the ERC-8004 ReputationRegistry (v2.0.0) used by TripProof.
interface IReputationRegistry {
    function giveFeedback(
        uint256 agentId,
        int128 value,
        uint8 valueDecimals,
        string calldata tag1,
        string calldata tag2,
        string calldata endpoint,
        string calldata feedbackURI,
        bytes32 feedbackHash
    ) external;
}

/// @title TripProof
/// @notice Seals a travel plan on Monad. It records the hash of the plan (trip.md), the ERC-8004
///         service agents that served it and their x402 payment transactions. In the same transaction
///         it leaves one rating per agent in the ERC-8004 Reputation Registry.
/// @dev Only allowlisted recorders (the traveler-agent service) can seal, so every rating traces back
///      to a planned trip. A trip can be sealed once. Ratings are 1-5 stars, stored in the registry
///      as a 0-100 score (stars * 20, 0 decimals) for compatibility with other ERC-8004 clients.
contract TripProof {
    struct Seal {
        bytes32 tripHash;
        address recorder;
        uint64 sealedAt;
        uint8 services;
    }

    uint256 public constant MAX_SERVICES = 8;
    string public constant TAG1 = "trip";
    string public constant TAG2 = "tatilasistani";

    IReputationRegistry public immutable reputation;
    address public owner;
    uint256 public totalTrips;
    mapping(address => bool) public isRecorder;
    mapping(bytes32 => Seal) public seals;

    event TripSealed(
        bytes32 indexed tripId,
        bytes32 tripHash,
        address indexed recorder,
        uint256[] agentIds,
        uint8[] ratings,
        bytes32[] payments,
        string tripURI
    );
    event RecorderSet(address indexed recorder, bool allowed);
    event OwnershipTransferred(address indexed previousOwner, address indexed newOwner);

    error NotOwner();
    error NotRecorder();
    error ZeroAddress();
    error AlreadySealed(bytes32 tripId);
    error InvalidTrip();
    error InvalidServices();
    error InvalidRating(uint8 rating);
    error DuplicateAgent(uint256 agentId);

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    constructor(IReputationRegistry reputation_, address recorder) {
        if (address(reputation_) == address(0) || recorder == address(0)) revert ZeroAddress();
        reputation = reputation_;
        owner = msg.sender;
        isRecorder[recorder] = true;
        emit OwnershipTransferred(address(0), msg.sender);
        emit RecorderSet(recorder, true);
    }

    /// @notice Seal a trip and rate the agents that served it.
    /// @param tripId   Unique trip identifier (keccak256 of the app's trip id).
    /// @param tripHash keccak256 of the exported trip.md.
    /// @param agentIds ERC-8004 agent ids of the services in the trip (unique, 1..MAX_SERVICES).
    /// @param ratings  1-5 star rating per agent, same order as agentIds.
    /// @param payments x402 settlement transaction hashes (may be empty if no live payment was made).
    /// @param tripURI  Optional public URI of the trip document.
    function sealTrip(
        bytes32 tripId,
        bytes32 tripHash,
        uint256[] calldata agentIds,
        uint8[] calldata ratings,
        bytes32[] calldata payments,
        string calldata tripURI
    ) external {
        if (!isRecorder[msg.sender]) revert NotRecorder();
        if (tripId == bytes32(0) || tripHash == bytes32(0)) revert InvalidTrip();
        uint256 n = agentIds.length;
        if (n == 0 || n > MAX_SERVICES || ratings.length != n || payments.length > MAX_SERVICES) revert InvalidServices();
        if (seals[tripId].sealedAt != 0) revert AlreadySealed(tripId);

        for (uint256 i; i < n; ++i) {
            if (ratings[i] < 1 || ratings[i] > 5) revert InvalidRating(ratings[i]);
            for (uint256 j; j < i; ++j) {
                if (agentIds[j] == agentIds[i]) revert DuplicateAgent(agentIds[i]);
            }
        }

        // Effects before interactions.
        seals[tripId] = Seal({tripHash: tripHash, recorder: msg.sender, sealedAt: uint64(block.timestamp), services: uint8(n)});
        unchecked {
            ++totalTrips;
        }

        _rate(agentIds, ratings, tripHash, tripURI);

        emit TripSealed(tripId, tripHash, msg.sender, agentIds, ratings, payments, tripURI);
    }

    /// @dev One registry entry per agent; the feedback hash links each rating to the sealed trip.md.
    function _rate(uint256[] calldata agentIds, uint8[] calldata ratings, bytes32 tripHash, string calldata tripURI) private {
        for (uint256 i; i < agentIds.length; ++i) {
            reputation.giveFeedback(agentIds[i], int128(uint128(ratings[i]) * 20), 0, TAG1, TAG2, "", tripURI, tripHash);
        }
    }

    function isSealed(bytes32 tripId) external view returns (bool) {
        return seals[tripId].sealedAt != 0;
    }

    function setRecorder(address recorder, bool allowed) external onlyOwner {
        if (recorder == address(0)) revert ZeroAddress();
        isRecorder[recorder] = allowed;
        emit RecorderSet(recorder, allowed);
    }

    function transferOwnership(address newOwner) external onlyOwner {
        if (newOwner == address(0)) revert ZeroAddress();
        emit OwnershipTransferred(owner, newOwner);
        owner = newOwner;
    }
}
