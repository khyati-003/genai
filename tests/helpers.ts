import { mockProvider } from "../server/providers/mock";
import type { TravelProvider } from "../server/providers/types";

/**
 * Delegating provider wrapper for tests. Class methods live on the prototype,
 * so object spread would silently drop them; every method is delegated here.
 */
export function providerWith(overrides: Partial<TravelProvider>): TravelProvider {
  const base = mockProvider;
  return {
    meta: base.meta,
    searchDestinations: (query) => base.searchDestinations(query),
    getDestination: (id) => base.getDestination(id),
    searchStays: (query) => base.searchStays(query),
    getStay: (id, ctx) => base.getStay(id, ctx),
    searchTransport: (query) => base.searchTransport(query),
    getTransport: (id, query) => base.getTransport(id, query),
    book: (input) => base.book(input),
    ...overrides,
  };
}
