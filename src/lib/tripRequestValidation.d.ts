export interface TripRequestData {
  fromCity: string;
  toCity: string;
  days: number;
  interests: string;
  history: unknown[];
  previousOptions: unknown;
}

export function validateTripRequest(input: unknown): TripRequestData;
