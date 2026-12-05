/** Client-safe helpers shared by the seal API and the trip page. */
import { keccak256, stringToHex, type Hex } from "viem";

/** On-chain key of a trip: keccak256 of the app's trip id. */
export const tripKey = (id: string): Hex => keccak256(stringToHex(id));

/** Fingerprint of a trip.md document. Anyone can recompute it from the exported file. */
export const tripDocumentHash = (markdown: string): Hex => keccak256(stringToHex(markdown));
