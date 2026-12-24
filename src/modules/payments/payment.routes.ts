import { Router } from "express";
import { authenticate } from "../../middleware/authenticate.js";
import { authorize } from "../../middleware/authorize.js";
import { confirmCheckoutSession, createCheckoutSession } from "./payment.service.js";

export const paymentRouter = Router();

paymentRouter.post("/checkout", authenticate, authorize("PLAYER"), async (req, res, next) => {
  try {
    const result = await createCheckoutSession(req.user!, req.body);
    res.json({ success: true, ...result });
  } catch (error) {
    next(error);
  }
});

paymentRouter.post("/confirm", authenticate, authorize("PLAYER"), async (req, res, next) => {
  try {
    const booking = await confirmCheckoutSession(req.user!, req.body);
    res.json({ success: true, booking });
  } catch (error) {
    next(error);
  }
});
