import type { AppConfig } from "../config";
import { mockProvider } from "./mock";
import { RemoteTravelProvider } from "./remote";
import type { TravelProvider } from "./types";

export function createProvider(config: AppConfig): TravelProvider {
  if (config.travelApiBaseUrl) {
    return new RemoteTravelProvider({
      baseUrl: config.travelApiBaseUrl,
      apiKey: config.travelApiKey,
      bookingEnabled: config.travelApiBookingEnabled,
    });
  }
  return mockProvider;
}
