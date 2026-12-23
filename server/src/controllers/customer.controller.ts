import type { Request, Response } from "express";
import { z } from "zod";
import { Prisma } from "../generated/prisma/client/client";
import { getCustomer, listCustomers, renameCustomer, resetCustomerPassword } from "../services/customer.service";

const renameBody = z.object({ username: z.string().trim().min(3).max(32) }).strict();
const passwordBody = z.object({
  password: z.string().min(8).refine(value => Buffer.byteLength(value) <= 72),
}).strict();

export async function renameCustomerHandler(req: Request, res: Response) {
  const id = z.string().uuid().safeParse(req.params.id);
  const body = renameBody.safeParse(req.body);
  if (!id.success) return res.status(400).json({ error: "Invalid customer ID" });
  if (!body.success) return res.status(400).json({ error: "Username must be 3 to 32 characters" });
  try {
    const result = await renameCustomer(id.data, body.data.username);
    if (!result.count) return res.status(404).json({ error: "Customer not found" });
    return res.status(204).end();
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return res.status(409).json({ error: "Username already taken" });
    }
    return res.status(500).json({ error: "Could not update username" });
  }
}

export async function resetCustomerPasswordHandler(req: Request, res: Response) {
  const id = z.string().uuid().safeParse(req.params.id);
  const body = passwordBody.safeParse(req.body);
  if (!id.success) return res.status(400).json({ error: "Invalid customer ID" });
  if (!body.success) return res.status(400).json({ error: "Use at least 8 characters and at most 72 bytes" });
  try {
    const result = await resetCustomerPassword(id.data, body.data.password);
    if (!result.count) return res.status(404).json({ error: "Customer not found" });
    return res.status(204).end();
  } catch {
    return res.status(500).json({ error: "Could not reset password" });
  }
}

const directoryQuery = z.object({
  page: z.coerce.number().int().min(1).max(1_000_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(100).default(""),
  isActive: z.enum(["true", "false"]).transform(value => value === "true").optional(),
});

export async function listCustomersHandler(req: Request, res: Response) {
  const query = directoryQuery.safeParse(req.query);
  if (!query.success) return res.status(400).json({ error: "Invalid customer filters" });
  try {
    return res.json(await listCustomers(query.data));
  } catch {
    return res.status(500).json({ error: "Could not load customers" });
  }
}

export async function getCustomerHandler(req: Request, res: Response) {
  const id = z.string().uuid().safeParse(req.params.id);
  if (!id.success) return res.status(400).json({ error: "Invalid customer ID" });
  try {
    const customer = await getCustomer(id.data);
    if (!customer) return res.status(404).json({ error: "Customer not found" });
    return res.json({ customer });
  } catch {
    return res.status(500).json({ error: "Could not load customer profile" });
  }
}
