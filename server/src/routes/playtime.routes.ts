import { Router } from "express";
import { chargeHandler, correctionHandler, transactionHistoryHandler } from "../controllers/playtime.controller";
import { requireAuth, requireRole } from "../middlware/auth.middleware ";

const router = Router();

router.post("/charge", requireAuth, requireRole("ADMIN", "STAFF"), chargeHandler);
router.post("/corrections", requireAuth, requireRole("ADMIN", "STAFF"), correctionHandler);
router.get(
  "/:userId/transactions",
  requireAuth,
  requireRole("ADMIN", "STAFF"),
  transactionHistoryHandler
);

export default router;
