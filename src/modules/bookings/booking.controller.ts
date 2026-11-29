import { create } from "domain";
import { NextFunction, Request, Response } from "express";
import { booking_service } from "./booking.service";
import sendResponse from "../../utils/sendResponse";
import { AppError } from "../../utils/AppError";


const create_booking = async(req:Request, res: Response , next: NextFunction) => {
    try{

        const result = await booking_service.create_booking_into_db({...req.body, attendee_id: req.user!.id}) 
        sendResponse(res, {status_code: 201 , success: true, message: "Tickets booked successfully", data: result})


    }catch(error: any) {
        next(error)
    }
}


const get_user_bookings = async (req:Request, res: Response , next: NextFunction) => {
    try{
        const result = await booking_service.get_user_booking_from_db(req.user!.id);
        sendResponse(res, {status_code: 200 , success: true, message: "Bookings retrieved successfully", data: result})
    }catch(error: any) {
        next(error);
    }
}


const cancel_booking = async(req:Request, res: Response , next: NextFunction) => {
    try{
        const booking_id = Number(req.params.id);
        if(isNaN(booking_id)){
            throw new AppError(400, "Invalid booking Id")
        }

        const result = await booking_service.cancel_booking_in_db(booking_id, req.user!.id);
        sendResponse(res, {status_code: 200 , success: true, message: "Booking cancelled successfully", data: result})
    }catch(error: any) {
        next(error);
    }
}

export const booking_controller = {
    create_booking,
    get_user_bookings,
    cancel_booking
}