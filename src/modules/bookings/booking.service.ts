import { Request } from "express";
import { i_booking } from "./bookings.interface";
import { AppError } from "../../utils/AppError";
import { pool } from "../../db";


const create_booking_into_db = async(payload: i_booking): Promise<i_booking> => {
    const {event_id, attendee_id, tickets_booked} =  payload

    if(!event_id || !tickets_booked || tickets_booked <= 0) {
        throw new AppError(400, "Valid event_id and tickets_booked (> 0) are required");
    }

    const find_event = await pool.query(`SELECT * FROM events WHERE id = $1` , [event_id])
    const event = find_event.rows[0];

    if (!attendee_id) {
        throw new AppError(401, "Attendee ID is missing");
    }

    if(!event) {
        throw new AppError(404, "Event not found");
    }
    if(event.organizer_id === attendee_id) {
        throw new AppError(400, "organizer can not create book their events  ")
    }
    if(event.available_seats < tickets_booked ) {
        throw new AppError(400 , "Sold Out")
    }
    if(new Date(event.date) < new Date()) {
        throw new AppError(400, "Event date has already passed")
    }


    const total_price = Number(event.price) * tickets_booked;


    await pool.query(`
        UPDATE events SET available_seats = available_seats - $1,
        updated_at = NOW() WHERE id = $2   
        `, [tickets_booked, event_id])


        const result = await pool.query(`INSERT INTO bookings (event_id, attendee_id, tickets_booked, total_price, status)
     VALUES ($1, $2, $3, $4, 'confirmed')
     RETURNING *` , [event_id, attendee_id, tickets_booked, total_price])

         return result.rows[0];
}


export const booking_service = {
    create_booking_into_db,
}