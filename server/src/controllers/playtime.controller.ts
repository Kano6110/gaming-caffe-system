import { Request, Response } from "express";
import { z } from "zod";
import { chargeUser, correctPlaytime, getUserTransactions, PlaytimeError } from "../services/playtime.service";

const correctionSchema = z.object({
  userId: z.string().uuid(),
  minutes: z.number().int().min(-1440).max(1440).refine(value => value !== 0),
  reason: z.string().trim().min(1).max(250),
}).strict();

export async function correctionHandler(req: Request, res: Response) {
  if (!req.user) return res.status(401).json({ error: "Not authenticated" });
  const parsed = correctionSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Enter 1 to 1440 whole minutes and a reason of up to 250 characters." });
  const { userId, minutes, reason } = parsed.data;
  try {
    return res.json(await correctPlaytime(userId, minutes, reason, req.user.userId));
  } catch (err) {
    if (err instanceof PlaytimeError) return res.status(err.statusCode).json({ error: err.message });
    return res.status(500).json({ error: "Could not save correction" });
  }
}

// Staff enters hours (the natural unit for a front-desk charge, per your
// "charge 3 hours" example) — converted to seconds for storage, since
// that's the unit everything else (playtimeSecs, elapsed-time math) uses.
const chargeSchema = z.object({
  userId: z.string().uuid(),
  hours: z.number().positive().max(24), // cap at 24h per charge as a sanity guard against fat-finger entry
});

export async function chargeHandler(req: Request, res: Response) {
  const parsed = chargeSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten() });
  }
  if (!req.user) {
    return res.status(401).json({ error: "Not authenticated" });
  }

  const amountSeconds = Math.round(parsed.data.hours * 3600);

  try {
    const result = await chargeUser(parsed.data.userId, amountSeconds, req.user.userId);
    return res.status(200).json(result);
  } catch (err) {
    if (err instanceof PlaytimeError) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    console.error("chargeHandler error:", err);
    return res.status(500).json({ error: "Internal server error" });
  }
}

const historyQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(1_000_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export async function transactionHistoryHandler(req: Request, res: Response) {
  const id = z.string().uuid().safeParse(req.params.userId);
  if (!id.success) return res.status(400).json({ error: "Invalid customer ID" });
  const parsed = historyQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten() });
  }

  try {
    const result = await getUserTransactions(
      id.data,
      parsed.data.page,
      parsed.data.pageSize
    );
    return res.status(200).json(result);
  } catch (err) {
    console.error("transactionHistoryHandler error:", err);
    return res.status(500).json({ error: "Internal server error" });
  }
}
