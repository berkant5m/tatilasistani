import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it } from "vitest";
import { createEVM, type EVM } from "@ethereumjs/evm";
import { createAddressFromString, hexToBytes, bytesToHex } from "@ethereumjs/util";
import { decodeErrorResult, decodeFunctionResult, encodeDeployData, encodeFunctionData, keccak256, stringToHex, type Abi, type Address, type Hex } from "viem";

const artifact = (name: string) => JSON.parse(readFileSync(`contracts/out/${name}.json`, "utf8")) as { abi: Abi; bytecode: Hex };
const PROOF = artifact("TripProof");
const MOCK = artifact("MockReputationRegistry");

const OWNER: Address = "0x00000000000000000000000000000000000000a1";
const RECORDER: Address = "0x00000000000000000000000000000000000000b2";
const STRANGER: Address = "0x00000000000000000000000000000000000000c3";

const TRIP_ID = keccak256(stringToHex("trip_antalya_1"));
const TRIP_HASH = keccak256(stringToHex("# Antalya getaway"));
const PAYMENT = keccak256(stringToHex("x402-settlement"));

// In-memory EVM (ethereumjs) with a fixed, non-zero block timestamp.
const BLOCK = {
  header: { number: 1n, coinbase: createAddressFromString(`0x${"0".repeat(40)}`), timestamp: 1_765_000_000n, difficulty: 0n, prevRandao: new Uint8Array(32), gasLimit: 30_000_000n, baseFeePerGas: 0n, getBlobGasPrice: () => 0n },
};

describe("TripProof", () => {
  let evm: EVM;
  let proof: Address;
  let registry: Address;

  async function deploy(a: { abi: Abi; bytecode: Hex }, args: unknown[]) {
    const res = await evm.runCall({ caller: createAddressFromString(OWNER), data: hexToBytes(encodeDeployData({ ...a, args })), gasLimit: 10_000_000n, block: BLOCK });
    if (res.execResult.exceptionError) throw new Error(`deploy failed: ${res.execResult.exceptionError.error}`);
    return res.createdAddress!.toString() as Address;
  }

  async function call(abi: Abi, to: Address, functionName: string, args: unknown[], from: Address = RECORDER) {
    const res = await evm.runCall({ caller: createAddressFromString(from), to: createAddressFromString(to), data: hexToBytes(encodeFunctionData({ abi, functionName, args })), gasLimit: 10_000_000n, block: BLOCK });
    const raw = bytesToHex(res.execResult.returnValue) as Hex;
    if (!res.execResult.exceptionError) return { ok: true as const, data: decodeFunctionResult({ abi, functionName, data: raw }) as unknown };
    return { ok: false as const, error: safeDecode(abi, raw) ?? res.execResult.exceptionError.error };
  }

  const safeDecode = (abi: Abi, data: Hex) => {
    try {
      const d = decodeErrorResult({ abi, data });
      return d.errorName === "Error" ? String(d.args?.[0]) : d.errorName;
    } catch {
      return undefined;
    }
  };

  const seal = (overrides: Partial<{ id: Hex; agents: bigint[]; ratings: number[]; from: Address }> = {}) =>
    call(PROOF.abi, proof, "sealTrip", [overrides.id ?? TRIP_ID, TRIP_HASH, overrides.agents ?? [1n, 2n], overrides.ratings ?? [5, 4], [PAYMENT], "https://tatilasistani.com/t/1"], overrides.from);

  beforeEach(async () => {
    evm = await createEVM();
    registry = await deploy(MOCK, []);
    for (const id of [1n, 2n, 3n]) await call(MOCK.abi, registry, "setAgent", [id, true], OWNER);
    proof = await deploy(PROOF, [registry, RECORDER]);
  });

  it("seals a trip and rates each agent in the reputation registry", async () => {
    const res = await seal();
    expect(res.ok).toBe(true);

    expect((await call(PROOF.abi, proof, "isSealed", [TRIP_ID])).data).toBe(true);
    expect((await call(PROOF.abi, proof, "totalTrips", [])).data).toBe(1n);

    const [client1, value1, decimals1, tag1, hash1] = (await call(MOCK.abi, registry, "lastFeedback", [1n])).data as [Address, bigint, number, string, Hex];
    expect(client1.toLowerCase()).toBe(proof.toLowerCase()); // the contract is the reviewer
    expect([value1, decimals1, tag1, hash1]).toEqual([100n, 0, "trip", TRIP_HASH]);
    const [, value2] = (await call(MOCK.abi, registry, "lastFeedback", [2n])).data as [Address, bigint];
    expect(value2).toBe(80n);
  });

  it("rejects callers that are not recorders", async () => {
    expect(await seal({ from: STRANGER })).toMatchObject({ error: "NotRecorder" });
  });

  it("seals a trip only once", async () => {
    await seal();
    expect(await seal()).toMatchObject({ error: "AlreadySealed" });
  });

  it("validates ratings and services", async () => {
    expect(await seal({ ratings: [6, 4] })).toMatchObject({ error: "InvalidRating" });
    expect(await seal({ ratings: [0, 4] })).toMatchObject({ error: "InvalidRating" });
    expect(await seal({ ratings: [5] })).toMatchObject({ error: "InvalidServices" });
    expect(await seal({ agents: [], ratings: [] })).toMatchObject({ error: "InvalidServices" });
    expect(await seal({ agents: [1n, 1n] })).toMatchObject({ error: "DuplicateAgent" });
  });

  it("is atomic: an unknown agent reverts the whole seal", async () => {
    expect(await seal({ agents: [1n, 99n] })).toMatchObject({ ok: false });
    expect((await call(PROOF.abi, proof, "isSealed", [TRIP_ID])).data).toBe(false);
    expect((await call(MOCK.abi, registry, "feedbackCount", [1n])).data).toBe(0n);
  });

  it("lets only the owner manage recorders", async () => {
    expect(await call(PROOF.abi, proof, "setRecorder", [STRANGER, true], STRANGER)).toMatchObject({ error: "NotOwner" });
    expect((await call(PROOF.abi, proof, "setRecorder", [STRANGER, true], OWNER)).ok).toBe(true);
    expect((await seal({ from: STRANGER })).ok).toBe(true);
  });
});
