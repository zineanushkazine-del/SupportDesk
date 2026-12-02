import { Router } from "express";
import { getUsers, patchUser } from "../controllers/user.controller";
import { requireAuth, requireRole } from "../auth.middleware";

const router = Router();

router.get("/", requireAuth, requireRole("admin"), getUsers);
router.patch("/:id", requireAuth, requireRole("admin"), patchUser);

export default router;
