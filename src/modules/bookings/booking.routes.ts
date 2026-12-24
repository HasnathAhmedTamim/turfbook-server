import { Router } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import { authorize } from "../../middleware/authorize.js";
import {
  approveBooking,
  cancelBooking,
  createBooking,
  declineBooking,
  listOwnerBookings,
  listPlayerBookings,
} from "./booking.service.js";

export const bookingRouter = Router();

bookingRouter.get("/mine", authenticate, authorize("PLAYER"), async (req, res, next) => {
  try {
    const bookings = await listPlayerBookings(req.user!);
    res.json({ success: true, bookings });
  } catch (error) {
    next(error);
  }
});

bookingRouter.get("/owner", authenticate, authorize("OWNER", "ADMIN"), async (req, res, next) => {
  try {
    const bookings = await listOwnerBookings(req.user!);
    res.json({ success: true, bookings });
  } catch (error) {
    next(error);
  }
});

bookingRouter.post("/", authenticate, authorize("PLAYER"), async (req, res, next) => {
  try {
    const booking = await createBooking(req.user!, req.body);
    res.status(201).json({ success: true, booking });
  } catch (error) {
    next(error);
  }
});

bookingRouter.patch("/:id/cancel", authenticate, async (req, res, next) => {
  try {
    const booking = await cancelBooking(req.user!, String(req.params.id));
    res.json({ success: true, booking });
  } catch (error) {
    next(error);
  }
});

bookingRouter.patch("/:id/approve", authenticate, authorize("OWNER", "ADMIN"), async (req, res, next) => {
  try {
    const booking = await approveBooking(req.user!, String(req.params.id));
    res.json({ success: true, booking });
  } catch (error) {
    next(error);
  }
});

bookingRouter.patch("/:id/decline", authenticate, authorize("OWNER", "ADMIN"), async (req, res, next) => {
  try {
    const booking = await declineBooking(req.user!, String(req.params.id));
    res.json({ success: true, booking });
  } catch (error) {
    next(error);
  }
});
