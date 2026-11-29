import { Router } from "express";
import auth from "../../middlewares/auth.middleware";
import { booking_controller } from "./booking.controller";


const router = Router();

router.post("/" ,auth('organizer', 'attendee'), booking_controller.create_booking)
router.get("/", auth("attendee", "organizer"), booking_controller.get_user_bookings);
router.patch("/:id/cancel", auth("attendee", "organizer"), booking_controller.cancel_booking);

export const booking_route = router;
