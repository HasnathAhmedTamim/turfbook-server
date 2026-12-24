import { Router } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import { authorize } from "../../middleware/authorize.js";
import { optionalAuthenticate } from "../../middleware/optionalAuthenticate.js";
import { getTurfSlots } from "../bookings/booking.service.js";
import {
  createTurf,
  deleteTurf,
  getPublicTurf,
  listOwnerTurfs,
  listPublicTurfs,
  updateTurf,
} from "./turf.service.js";

export const turfRouter = Router();

turfRouter.get("/", async (req, res, next) => {
  try {
    const result = await listPublicTurfs(req.query);
    res.json({ success: true, ...result });
  } catch (error) {
    next(error);
  }
});

turfRouter.get("/mine", authenticate, authorize("OWNER", "ADMIN"), async (req, res, next) => {
  try {
    const turfs = await listOwnerTurfs(req.user!);
    res.json({ success: true, turfs });
  } catch (error) {
    next(error);
  }
});

turfRouter.post("/", authenticate, authorize("OWNER", "ADMIN"), async (req, res, next) => {
  try {
    const turf = await createTurf(req.user!, req.body);
    res.status(201).json({ success: true, turf });
  } catch (error) {
    next(error);
  }
});

turfRouter.get("/:id/slots", async (req, res, next) => {
  try {
    const result = await getTurfSlots(String(req.params.id), req.query);
    res.json({ success: true, ...result });
  } catch (error) {
    next(error);
  }
});

turfRouter.get("/:id", optionalAuthenticate, async (req, res, next) => {
  try {
    const turf = await getPublicTurf(String(req.params.id), req.user);
    res.json({ success: true, turf });
  } catch (error) {
    next(error);
  }
});

turfRouter.patch("/:id", authenticate, authorize("OWNER", "ADMIN"), async (req, res, next) => {
  try {
    const turf = await updateTurf(req.user!, String(req.params.id), req.body);
    res.json({ success: true, turf });
  } catch (error) {
    next(error);
  }
});

turfRouter.delete("/:id", authenticate, authorize("OWNER", "ADMIN"), async (req, res, next) => {
  try {
    await deleteTurf(req.user!, String(req.params.id));
    res.json({ success: true });
  } catch (error) {
    next(error);
  }
});
