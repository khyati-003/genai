import { z } from "zod";
import { isIsoDate, nightsBetween, todayIso } from "./lib/dates";

/** Request-body schemas. Every route parses its body through one of these. */

export const isoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD.")
  .refine(isIsoDate, "Not a real calendar date.");

const RESERVED_IDS = new Set(["__proto__", "prototype", "constructor", "tostring", "valueof", "hasownproperty"]);

export const idSchema = z
  .string()
  .trim()
  .min(1)
  .max(80)
  .regex(/^[a-z0-9][a-z0-9-]*$/i, "Invalid identifier.")
  .refine((value) => !RESERVED_IDS.has(value.toLowerCase()), "Invalid identifier.");

export const briefSchema = z
  .object({
    origin: z.string().trim().max(60).default(""),
    destination: z.string().trim().max(80).default(""),
    startDate: isoDateSchema.default(todayIso()),
    endDate: isoDateSchema.default(todayIso()),
    travelers: z.number().int().min(1).max(9).default(2),
    budgetPerNight: z.number().int().min(20).max(10_000).nullable().default(null),
    interests: z.array(z.string().trim().min(2).max(30)).max(6).default([]),
  })
  .strict()
  .refine((value) => nightsBetween(value.startDate, value.endDate) > 0, {
    message: "Check-out must be after check-in.",
    path: ["endDate"],
  })
  .refine((value) => nightsBetween(value.startDate, value.endDate) <= 30, {
    message: "Keep a single trip to 30 nights or fewer.",
    path: ["endDate"],
  });

const emailSchema = z
  .string()
  .trim()
  .max(254)
  .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Enter a valid email address.")
  .transform((value) => value.toLowerCase());

const passwordSchema = z
  .string()
  .min(8, "Use at least 8 characters.")
  .max(72, "Use 72 characters or fewer.");

export const signupRequestSchema = z
  .object({
    name: z.string().trim().min(2, "Enter your name.").max(60),
    email: emailSchema,
    password: passwordSchema,
  })
  .strict();

export const loginRequestSchema = z
  .object({
    email: emailSchema,
    password: z.string().min(1, "Enter your password.").max(72),
  })
  .strict();

export const historyEntrySchema = z
  .object({
    role: z.enum(["user", "assistant"]),
    content: z.string().min(1).max(1500),
  })
  .strict();

export const chatRequestSchema = z
  .object({
    message: z.string().min(1).max(1000),
    brief: briefSchema,
    history: z.array(historyEntrySchema).max(8).default([]),
  })
  .strict();

export const favoriteRequestSchema = z
  .object({
    kind: z.enum(["destination", "stay", "transport"]),
    refId: z.string().trim().min(1).max(100),
    query: z
      .record(z.string().max(30), z.union([z.string().max(80), z.number().finite()]))
      .refine((value) => Object.keys(value).length <= 8, "Too many query fields."),
  })
  .strict();

export const itineraryRequestSchema = z
  .object({
    destinationId: idSchema,
    checkIn: isoDateSchema,
    checkOut: isoDateSchema,
    travelers: z.number().int().min(1).max(9),
    stayId: z.string().trim().min(1).max(100).optional(),
    originTimezone: z.string().max(64).optional(),
  })
  .strict()
  .refine((value) => {
    const nights = nightsBetween(value.checkIn, value.checkOut);
    return nights > 0 && nights <= 30;
  }, { message: "Trip length must be between 1 and 30 nights.", path: ["checkOut"] });

export const quoteRequestSchema = z
  .object({
    stayId: z.string().trim().min(1).max(100),
    checkIn: isoDateSchema,
    checkOut: isoDateSchema,
    travelers: z.number().int().min(1).max(9),
  })
  .strict()
  .refine((value) => {
    const nights = nightsBetween(value.checkIn, value.checkOut);
    return nights > 0 && nights <= 30;
  }, { message: "Trip length must be between 1 and 30 nights.", path: ["checkOut"] });

export const confirmRequestSchema = z
  .object({
    quoteId: z.string().trim().regex(/^[a-f0-9-]{36}$/i, "Unknown quote."),
    // The literal `true` is required: the client must send explicit consent.
    confirmed: z.literal(true, { message: "Explicit confirmation is required." }),
    idempotencyKey: z.string().regex(/^[A-Za-z0-9_-]{8,64}$/, "Invalid idempotency key."),
    travelerName: z.string().trim().min(2).max(80),
  })
  .strict();

export function firstFieldErrors(error: z.ZodError): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "body";
    if (!fields[key]) fields[key] = issue.message;
  }
  return fields;
}
