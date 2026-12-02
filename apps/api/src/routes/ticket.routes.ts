import { Router } from "express";
import {
  getTicketById,
  getTickets,
  postTicket,
  putTicket,
  patchTicket,
} from "../controllers/ticket.controller";
import {
  getTicketComments,
  postTicketComment,
} from "../controllers/comment.controller";
import {
  categorizePriority,
  suggestReply,
} from "../controllers/ai.controller";
import { requireAuth, requireRole } from "../auth.middleware";
const router = Router();

router.get("/", requireAuth, getTickets);
router.post("/ai/categorize-priority", requireAuth, categorizePriority);
router.get("/:id", requireAuth, getTicketById);
router.post("/", requireAuth, postTicket);
router.put("/:id", requireAuth, requireRole("agent", "admin"), putTicket);
router.patch("/:id", requireAuth, requireRole("agent", "admin"), patchTicket);
router.post(
  "/:ticketId/ai/suggest-reply",
  requireAuth,
  requireRole("agent", "admin"),
  suggestReply
);
router.get("/:ticketId/comments", requireAuth, getTicketComments);
router.post("/:ticketId/comments", requireAuth, postTicketComment);
export default router;