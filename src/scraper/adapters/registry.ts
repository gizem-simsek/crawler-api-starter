import { BadRequestError } from "../../lib/errors.js";
import { demoAdapter } from "./demo.adapter.js";
import type { NormalizedItem, SiteAdapter } from "./types.js";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyAdapter = SiteAdapter<any, NormalizedItem>;

const adapters: Record<string, AnyAdapter> = {
  [demoAdapter.id]: demoAdapter,
};

export function registerAdapter(adapter: AnyAdapter): void {
  adapters[adapter.id] = adapter;
}

export function getAdapter(adapterId: string): AnyAdapter {
  const adapter = adapters[adapterId];
  if (!adapter) {
    throw new BadRequestError(`Unknown adapterId: ${adapterId}`);
  }
  return adapter;
}

export function listAdapterIds(): string[] {
  return Object.keys(adapters);
}
