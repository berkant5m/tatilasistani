// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

/// @dev Test double for the ERC-8004 ReputationRegistry: records feedback and rejects unknown agents.
contract MockReputationRegistry {
    struct Feedback {
        address client;
        int128 value;
        uint8 valueDecimals;
        string tag1;
        string tag2;
        bytes32 feedbackHash;
    }

    mapping(uint256 => Feedback[]) internal _feedback;
    mapping(uint256 => bool) public exists;

    function setAgent(uint256 agentId, bool registered) external {
        exists[agentId] = registered;
    }

    function giveFeedback(
        uint256 agentId,
        int128 value,
        uint8 valueDecimals,
        string calldata tag1,
        string calldata tag2,
        string calldata,
        string calldata,
        bytes32 feedbackHash
    ) external {
        require(exists[agentId], "Agent does not exist");
        _feedback[agentId].push(Feedback(msg.sender, value, valueDecimals, tag1, tag2, feedbackHash));
    }

    function feedbackCount(uint256 agentId) external view returns (uint256) {
        return _feedback[agentId].length;
    }

    function lastFeedback(uint256 agentId) external view returns (address client, int128 value, uint8 valueDecimals, string memory tag1, bytes32 feedbackHash) {
        Feedback storage f = _feedback[agentId][_feedback[agentId].length - 1];
        return (f.client, f.value, f.valueDecimals, f.tag1, f.feedbackHash);
    }
}
