import type { TripColor, TripCover, TripIcon } from "../../src/trips/look.ts";
import type { PreparedPhoto } from "./lib/photo-prep.ts";

export type Account = { id: string; email: string };

/** The API answers JSON for every /api path, including errors. */
async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: { "content-type": "application/json", ...init?.headers },
  });

  const body: unknown = await res.json().catch(() => null);

  if (!res.ok) {
    const message =
      typeof body === "object" && body !== null && "error" in body
        ? String((body as { error: unknown }).error)
        : `request failed (${res.status})`;
    throw new Error(message);
  }

  return body as T;
}

export type TripSummary = {
  id: string;
  name: string;
  startDate: string | null;
  endDate: string | null;
  status: string;
  homeCurrency: string;
  /** Null until an owner picks one; `tripLook` supplies the default. */
  color: TripColor | null;
  icon: TripIcon | null;
  cover: TripCover | null;
  role: "owner" | "member";
};

export type Participant = {
  id: string;
  displayName: string;
  role: "owner" | "member";
  joinedOn: string | null;
  hasAccount: boolean;
};

export type SharedEntry = {
  kind: EntryKind;
  title: string;
  startsAt: string | null;
  status: EntryStatus;
  placeName: string | null;
  replaced: boolean;
};

/** The public view: itinerary only, nothing transactional. */
export type SharedTrip = {
  name: string;
  startDate: string | null;
  endDate: string | null;
  status: string;
  color: TripColor;
  icon: TripIcon | null;
  cover: TripCover | null;
  areas: { name: string; dayCount: number }[];
  days: {
    dayNumber: number;
    date: string | null;
    notes: string | null;
    locations: string[];
    entries: SharedEntry[];
  }[];
};

export type TripShare = { url: string; sharedAt: string | null };

export type TripDetail = TripSummary & {
  /** Present for owners once sharing is on, so the link stays re-copyable. */
  share: TripShare | null;
  /** The caller's own seat, for defaulting who paid. */
  myParticipantId: string;
  participants: Participant[];
};

export type InvitePreview = {
  state: "valid" | "revoked" | "claimed" | "expired";
  tripName: string;
  seatName: string;
  signedIn: boolean;
};

export type NewTrip = {
  name: string;
  startDate?: string | null;
  endDate?: string | null;
  homeCurrency?: string;
  color?: TripColor | null;
  icon?: TripIcon | null;
  cover?: TripCover | null;
};

export type ItineraryLocation = {
  id: string;
  name: string;
  lat: number | null;
  lng: number | null;
  dayCount: number;
};

export type EntryKind = "activity" | "meal" | "place";
export type EntryStatus = "planned" | "done" | "skipped" | "cancelled";

export type Entry = {
  id: string;
  kind: EntryKind;
  title: string;
  startsAt: string | null;
  status: EntryStatus;
  notes: string | null;
  replacedByEntryId: string | null;
  placeId: string | null;
  placeName: string | null;
  attendees: { participantId: string; displayName: string }[];
};

export type BookingKind = "lodging" | "transit" | "event";
export type BookingStatus = "booked" | "cancelled" | "refunded";

export type Booking = {
  id: string;
  kind: BookingKind;
  title: string;
  provider: string | null;
  confirmationCode: string | null;
  startsAt: string;
  endsAt: string | null;
  locationId: string | null;
  status: BookingStatus;
  notes: string | null;
  /** Days actually using it — may be fewer than the nights paid for. */
  usedDayCount: number;
};

export type NewBooking = {
  kind: BookingKind;
  title: string;
  provider?: string | null;
  confirmationCode?: string | null;
  startsAt: string;
  endsAt?: string | null;
};

export type Day = {
  id: string;
  dayNumber: number;
  date: string | null;
  notes: string | null;
  locations: { id: string; name: string }[];
  lodging: { id: string; title: string; status: BookingStatus } | null;
  bookings: { id: string; kind: BookingKind; title: string; status: BookingStatus }[];
  entries: Entry[];
};

export type Photo = {
  id: string;
  dayId: string | null;
  entryId: string | null;
  /** `YYYY-MM-DDTHH:MM:SS` off the camera's clock, with no time zone. */
  takenAt: string | null;
  lat: number | null;
  lng: number | null;
  width: number;
  height: number;
  /** Set on the answer to an upload when the trip already had this file. */
  duplicate?: boolean;
};

export type ExpenseShareView = { participantId: string; displayName: string; amountMinor: number };

export type Expense = {
  id: string;
  description: string;
  amountMinor: number;
  currency: string;
  paidByParticipantId: string;
  paidByName: string;
  splitMode: "equal" | "exact";
  isPrivate: boolean;
  dayId: string | null;
  bookingId: string | null;
  entryId: string | null;
  shares: ExpenseShareView[];
};

export type CurrencyTotal = { currency: string; totalMinor: number };

export type ExpenseSummary = {
  /** Everything the group sees. Private spend is excluded by design. */
  shared: CurrencyTotal[];
  /** My share of the group's spending, plus all of my private spending. */
  mine: CurrencyTotal[];
  perDay: { dayId: string; currency: string; totalMinor: number }[];
};

export type NewExpense = {
  description: string;
  amountMinor: number;
  currency: string;
  paidByParticipantId?: string;
  dayId?: string | null;
  bookingId?: string | null;
  entryId?: string | null;
  splitMode?: "equal" | "exact";
  consumerIds?: string[];
  exactShares?: { participantId: string; amountMinor: number }[];
  isPrivate?: boolean;
};

export type Transfer = { fromParticipantId: string; toParticipantId: string; amountMinor: number };

export type CurrencySettlement = {
  currency: string;
  balances: { participantId: string; netMinor: number }[];
  plan: Transfer[];
  /** Non-null means the balances failed to sum to zero; something is wrong. */
  inconsistency: string | null;
};

export type RecordedSettlement = {
  id: string;
  fromParticipantId: string;
  toParticipantId: string;
  amountMinor: number;
  currency: string;
  settledOn: string;
};

export type SettlementView = {
  settledAt: string | null;
  outstanding: boolean;
  participants: { id: string; displayName: string }[];
  perCurrency: CurrencySettlement[];
  recorded: RecordedSettlement[];
};

export const api = {
  me: (): Promise<Account> => call<Account>("/api/auth/me"),
  register: (email: string, password: string): Promise<Account> =>
    call<Account>("/api/auth/register", { method: "POST", body: JSON.stringify({ email, password }) }),
  login: (email: string, password: string): Promise<Account> =>
    call<Account>("/api/auth/login", { method: "POST", body: JSON.stringify({ email, password }) }),
  logout: (): Promise<unknown> => call("/api/auth/logout", { method: "POST" }),

  trips: (): Promise<TripSummary[]> => call<TripSummary[]>("/api/trips"),
  trip: (id: string): Promise<TripDetail> => call<TripDetail>(`/api/trips/${id}`),
  createTrip: (trip: NewTrip): Promise<TripSummary> =>
    call<TripSummary>("/api/trips", { method: "POST", body: JSON.stringify(trip) }),
  updateTrip: (id: string, patch: Partial<NewTrip>): Promise<unknown> =>
    call(`/api/trips/${id}`, { method: "PATCH", body: JSON.stringify(patch) }),
  deleteTrip: (id: string): Promise<unknown> =>
    call(`/api/trips/${id}`, { method: "DELETE" }),

  addParticipant: (tripId: string, displayName: string): Promise<Participant> =>
    call<Participant>(`/api/trips/${tripId}/participants`, {
      method: "POST",
      body: JSON.stringify({ displayName }),
    }),
  removeParticipant: (tripId: string, participantId: string): Promise<unknown> =>
    call(`/api/trips/${tripId}/participants/${participantId}`, { method: "DELETE" }),

  // The plaintext token comes back only here; only its hash is stored.
  invite: (tripId: string, participantId: string): Promise<{ url: string; expiresAt: string }> =>
    call(`/api/trips/${tripId}/participants/${participantId}/invite`, { method: "POST" }),
  previewInvite: (token: string): Promise<InvitePreview> =>
    call<InvitePreview>(`/api/invites/${token}`),
  acceptInvite: (token: string): Promise<{ tripId: string }> =>
    call(`/api/invites/${token}/accept`, { method: "POST" }),

  sharedTrip: (token: string): Promise<SharedTrip> => call<SharedTrip>(`/api/shared/${token}`),
  startSharing: (tripId: string): Promise<TripShare> =>
    call(`/api/trips/${tripId}/share`, { method: "POST" }),
  stopSharing: (tripId: string): Promise<unknown> =>
    call(`/api/trips/${tripId}/share`, { method: "DELETE" }),

  locations: (tripId: string): Promise<ItineraryLocation[]> =>
    call<ItineraryLocation[]>(`/api/trips/${tripId}/locations`),
  addLocation: (tripId: string, name: string): Promise<ItineraryLocation> =>
    call(`/api/trips/${tripId}/locations`, { method: "POST", body: JSON.stringify({ name }) }),
  removeLocation: (tripId: string, locationId: string): Promise<unknown> =>
    call(`/api/trips/${tripId}/locations/${locationId}`, { method: "DELETE" }),

  days: (tripId: string): Promise<Day[]> => call<Day[]>(`/api/trips/${tripId}/days`),
  addDay: (
    tripId: string,
    day: { date?: string | null; locationIds?: string[]; atDayNumber?: number },
  ): Promise<Day> =>
    call(`/api/trips/${tripId}/days`, { method: "POST", body: JSON.stringify(day) }),
  patchDay: (
    tripId: string,
    dayId: string,
    patch: { date?: string | null; notes?: string | null; locationIds?: string[] },
  ): Promise<Day> =>
    call(`/api/trips/${tripId}/days/${dayId}`, { method: "PATCH", body: JSON.stringify(patch) }),
  removeDay: (tripId: string, dayId: string): Promise<unknown> =>
    call(`/api/trips/${tripId}/days/${dayId}`, { method: "DELETE" }),
  shiftDays: (tripId: string, byDays: number): Promise<unknown> =>
    call(`/api/trips/${tripId}/days/shift`, { method: "POST", body: JSON.stringify({ byDays }) }),

  addEntry: (
    tripId: string,
    dayId: string,
    entry: { kind: EntryKind; title: string; startsAt?: string | null; status?: EntryStatus },
  ): Promise<Entry> =>
    call(`/api/trips/${tripId}/days/${dayId}/entries`, { method: "POST", body: JSON.stringify(entry) }),
  setEntryStatus: (
    tripId: string,
    entryId: string,
    status: EntryStatus,
    replacedByEntryId?: string | null,
  ): Promise<Entry> =>
    call(`/api/trips/${tripId}/entries/${entryId}/status`, {
      method: "POST",
      body: JSON.stringify({ status, ...(replacedByEntryId === undefined ? {} : { replacedByEntryId }) }),
    }),
  removeEntry: (tripId: string, entryId: string): Promise<unknown> =>
    call(`/api/trips/${tripId}/entries/${entryId}`, { method: "DELETE" }),

  bookings: (tripId: string): Promise<Booking[]> => call<Booking[]>(`/api/trips/${tripId}/bookings`),
  addBooking: (tripId: string, booking: NewBooking): Promise<Booking> =>
    call(`/api/trips/${tripId}/bookings`, { method: "POST", body: JSON.stringify(booking) }),
  setBookingStatus: (tripId: string, bookingId: string, status: BookingStatus): Promise<Booking> =>
    call(`/api/trips/${tripId}/bookings/${bookingId}`, { method: "PATCH", body: JSON.stringify({ status }) }),
  removeBooking: (tripId: string, bookingId: string): Promise<unknown> =>
    call(`/api/trips/${tripId}/bookings/${bookingId}`, { method: "DELETE" }),

  setDayLodging: (tripId: string, dayId: string, bookingId: string | null): Promise<unknown> =>
    call(`/api/trips/${tripId}/days/${dayId}/lodging`, { method: "PUT", body: JSON.stringify({ bookingId }) }),
  setDayBookings: (tripId: string, dayId: string, bookingIds: string[]): Promise<unknown> =>
    call(`/api/trips/${tripId}/days/${dayId}/bookings`, { method: "PUT", body: JSON.stringify({ bookingIds }) }),

  photos: (tripId: string): Promise<Photo[]> => call<Photo[]>(`/api/trips/${tripId}/photos`),
  /** Multipart, so not through `call`: the browser has to write the content type itself. */
  addPhoto: async (tripId: string, photo: PreparedPhoto, dayId?: string): Promise<Photo> => {
    const { display, thumb, ...facts } = photo;
    const form = new FormData();
    form.set("facts", JSON.stringify({ ...facts, ...(dayId === undefined ? {} : { dayId }) }));
    form.set("display", display, "display.jpg");
    form.set("thumb", thumb, "thumb.jpg");

    const res = await fetch(`/api/trips/${tripId}/photos`, { method: "POST", body: form });
    const body: unknown = await res.json().catch(() => null);
    if (!res.ok) {
      throw new Error(
        typeof body === "object" && body !== null && "error" in body ? String((body as { error: unknown }).error) : `request failed (${res.status})`,
      );
    }
    return body as Photo;
  },
  movePhoto: (tripId: string, photoId: string, patch: { dayId?: string | null; entryId?: string | null }): Promise<Photo> =>
    call(`/api/trips/${tripId}/photos/${photoId}`, { method: "PATCH", body: JSON.stringify(patch) }),
  removePhoto: (tripId: string, photoId: string): Promise<unknown> =>
    call(`/api/trips/${tripId}/photos/${photoId}`, { method: "DELETE" }),

  expenses: (tripId: string): Promise<Expense[]> => call<Expense[]>(`/api/trips/${tripId}/expenses`),
  expenseSummary: (tripId: string): Promise<ExpenseSummary> =>
    call<ExpenseSummary>(`/api/trips/${tripId}/expenses/summary`),
  addExpense: (tripId: string, expense: NewExpense): Promise<Expense> =>
    call(`/api/trips/${tripId}/expenses`, { method: "POST", body: JSON.stringify(expense) }),
  removeExpense: (tripId: string, expenseId: string): Promise<unknown> =>
    call(`/api/trips/${tripId}/expenses/${expenseId}`, { method: "DELETE" }),

  settlement: (tripId: string): Promise<SettlementView> =>
    call<SettlementView>(`/api/trips/${tripId}/settlement`),
  recordPayment: (
    tripId: string,
    payment: Transfer & { currency: string; settledOn?: string },
  ): Promise<RecordedSettlement> =>
    call(`/api/trips/${tripId}/settlements`, { method: "POST", body: JSON.stringify(payment) }),
  unrecordPayment: (tripId: string, settlementId: string): Promise<unknown> =>
    call(`/api/trips/${tripId}/settlements/${settlementId}`, { method: "DELETE" }),
  settleTrip: (tripId: string): Promise<unknown> =>
    call(`/api/trips/${tripId}/settle`, { method: "POST" }),
  reopenTrip: (tripId: string): Promise<unknown> =>
    call(`/api/trips/${tripId}/settle`, { method: "DELETE" }),

  renameParticipant: (tripId: string, participantId: string, displayName: string): Promise<Participant> =>
    call(`/api/trips/${tripId}/participants/${participantId}`, {
      method: "PATCH",
      body: JSON.stringify({ displayName }),
    }),
};

/** Where a photo's image is served from. Members only; the session cookie goes with it. */
export const photoUrl = (tripId: string, photoId: string, size: "display" | "thumb"): string =>
  `/api/trips/${tripId}/photos/${photoId}/${size}`;
