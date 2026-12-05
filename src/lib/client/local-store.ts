"use client";

/**
 * Browser-local workspace state (demo storage scope). Not a secure cloud
 * account: data stays in this browser and can be exported or reset.
 */
import { useSyncExternalStore } from "react";
import { DEFAULT_PROFILE, travelerProfileSchema, type TravelerProfile } from "@/lib/memory/traveler";
import type { Trip } from "@/lib/trip/trip";

export interface ActivityEvent {
  id: string;
  at: string;
  scope: "onchain" | "offchain";
  type: string;
  message: string;
  provider?: string;
  txHash?: string;
  amountAtomic?: string;
  status: "ok" | "failed" | "pending";
}

interface WorkspaceState {
  version: 1;
  profile: TravelerProfile;
  trips: Trip[];
  activity: ActivityEvent[];
}

const KEY = "tatilasistani:workspace:v1";
const initial: WorkspaceState = { version: 1, profile: DEFAULT_PROFILE, trips: [], activity: [] };

let state: WorkspaceState = initial;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as WorkspaceState;
    const profile = travelerProfileSchema.safeParse(parsed.profile);
    state = {
      version: 1,
      profile: profile.success ? profile.data : DEFAULT_PROFILE,
      trips: Array.isArray(parsed.trips) ? parsed.trips.slice(0, 50) : [],
      activity: Array.isArray(parsed.activity) ? parsed.activity.slice(0, 300) : [],
    };
  } catch {
    state = initial;
  }
}

function commit(next: WorkspaceState) {
  state = next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* storage full or disabled: keep in memory */
  }
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      loaded = false;
      load();
      l();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(l);
    window.removeEventListener("storage", onStorage);
  };
};

const getSnapshot = () => {
  load();
  return state;
};
const getServerSnapshot = () => initial;

export function useWorkspace<T>(selector: (s: WorkspaceState) => T): T {
  return selector(useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot));
}

/** True after hydration — avoids flashing defaults over saved data. */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
}

export const workspace = {
  get: () => getSnapshot(),
  saveProfile(profile: TravelerProfile) {
    commit({ ...getSnapshot(), profile: travelerProfileSchema.parse(profile) });
  },
  saveTrip(trip: Trip) {
    const s = getSnapshot();
    commit({ ...s, trips: [trip, ...s.trips.filter((t) => t.id !== trip.id)].slice(0, 50) });
  },
  updateTrip(id: string, patch: Partial<Trip>) {
    const s = getSnapshot();
    commit({ ...s, trips: s.trips.map((t) => (t.id === id ? { ...t, ...patch } : t)) });
  },
  deleteTrip(id: string) {
    const s = getSnapshot();
    commit({ ...s, trips: s.trips.filter((t) => t.id !== id) });
  },
  log(event: Omit<ActivityEvent, "id" | "at">) {
    const s = getSnapshot();
    const entry: ActivityEvent = { ...event, id: crypto.randomUUID(), at: new Date().toISOString() };
    commit({ ...s, activity: [entry, ...s.activity].slice(0, 300) });
  },
  reset() {
    commit(initial);
  },
};
