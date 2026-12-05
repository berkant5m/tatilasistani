import { parseAbi } from "viem";

/** Minimal ERC-8004 IdentityRegistry ABI (v2.0.0), derived from erc-8004/erc-8004-contracts/abis. */
export const identityRegistryAbi = parseAbi([
  "function register(string agentURI) returns (uint256)",
  "function setAgentURI(uint256 agentId, string newURI)",
  "function getAgentWallet(uint256 agentId) view returns (address)",
  "function ownerOf(uint256 tokenId) view returns (address)",
  "function tokenURI(uint256 tokenId) view returns (string)",
  "event Registered(uint256 indexed agentId, string agentURI, address indexed owner)",
  "event URIUpdated(uint256 indexed agentId, string newURI, address indexed updatedBy)",
]);

/** Read-only subset of the ERC-8004 ReputationRegistry. */
export const reputationRegistryAbi = parseAbi([
  "function getClients(uint256 agentId) view returns (address[])",
]);

export const erc20Abi = parseAbi([
  "function balanceOf(address owner) view returns (uint256)",
  "event Transfer(address indexed from, address indexed to, uint256 value)",
]);
