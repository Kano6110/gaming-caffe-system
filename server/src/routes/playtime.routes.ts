import { Router } from "express";
import { chargeHandler, transactionHistoryHandler } from "../controllers/playtime.controller";
import { requireAuth, requireRole } from "../middlware/auth.middleware ";

const router = Router();

router.post("/charge", requireAuth, requireRole("ADMIN", "STAFF"), chargeHandler);
router.get(
  "/:userId/transactions",
  requireAuth,
  requireRole("ADMIN", "STAFF"),
  transactionHistoryHandler
);

export default router;