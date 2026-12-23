import { Router } from "express";
import { requireAuth, requireRole } from "../middlware/auth.middleware ";
import { getCustomerHandler, listCustomersHandler, renameCustomerHandler, resetCustomerPasswordHandler } from "../controllers/customer.controller";

const router = Router();
router.use(requireAuth, requireRole("ADMIN", "STAFF"));
router.get("/", listCustomersHandler);
router.get("/:id", getCustomerHandler);
router.patch("/:id/username", requireRole("ADMIN"), renameCustomerHandler);
router.patch("/:id/password", resetCustomerPasswordHandler);
export default router;
