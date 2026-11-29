import { create } from "domain";
import { NextFunction, Request, Response } from "express";
import { booking_service } from "./booking.service";
import sendResponse from "../../utils/sendResponse";


const create_booking = async(req:Request, res: Response , next: NextFunction) => {
    try{

        const result = await booking_service.create_booking_into_db({...req.body, attendee_id: req.user!.id}) 
        sendResponse(res, {status_code: 201 , success: true, message: "Tickets booked successfully", data: result})


    }catch(error: any) {
        next(error)
    }
}


export const booking_controller = {
    create_booking,
}