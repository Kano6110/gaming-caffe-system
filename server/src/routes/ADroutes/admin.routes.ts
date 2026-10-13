import { Router } from "express";
import {
  createUserHandler,
  dashboardHandler,
  endSessionHandler,
  getUserHandler,
  listComputersHandler,
  listSessionsHandler,
  listUsersHandler,
  setUserStatusHandler,
  updateComputerModeHandler,
  updateUserRoleHandler,
} from "../../controllers/ADController/admin.controller";
import { requireAuth, requireRole } from "../../middlware/auth.middleware ";

const router = Router();

router.use(requireAuth, requireRole("ADMIN"));

router.get("/dashboard", dashboardHandler);

router.get("/users", listUsersHandler);
router.post("/users", createUserHandler);
router.get("/users/:id", getUserHandler);
router.patch("/users/:id/status", setUserStatusHandler);
router.patch("/users/:id/role", updateUserRoleHandler);

router.get("/sessions", listSessionsHandler);
router.post("/sessions/:id/end", endSessionHandler);

router.get("/computers", listComputersHandler);
router.patch("/computers/:id/mode", updateComputerModeHandler);

export default router;
