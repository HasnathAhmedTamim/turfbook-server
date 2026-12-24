import { Router } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import { authorize } from "../../middleware/authorize.js";
import {
  getAdminDashboard,
  getOwnerDashboard,
  getPlayerDashboard,
} from "./dashboard.service.js";

export const dashboardRouter = Router();

dashboardRouter.get("/player", authenticate, authorize("PLAYER"), async (req, res, next) => {
  try {
    res.json({ success: true, dashboard: await getPlayerDashboard(req.user!) });
  } catch (error) {
    next(error);
  }
});

dashboardRouter.get("/owner", authenticate, authorize("OWNER"), async (req, res, next) => {
  try {
    res.json({ success: true, dashboard: await getOwnerDashboard(req.user!) });
  } catch (error) {
    next(error);
  }
});

dashboardRouter.get("/admin", authenticate, authorize("ADMIN"), async (req, res, next) => {
  try {
    res.json({ success: true, dashboard: await getAdminDashboard() });
  } catch (error) {
    next(error);
  }
});
