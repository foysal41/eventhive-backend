import { Request } from "express";
import { i_booking } from "./bookings.interface";
import { AppError } from "../../utils/AppError";
import { pool } from "../../db";


const create_booking_into_db = async(payload: i_booking): Promise<i_booking> => {
    const {event_id, attendee_id, tickets_booked} =  payload

    if(!event_id || !tickets_booked || tickets_booked <= 0) {
        throw new AppError(400, "Valid event_id and tickets_booked (> 0) are required");
    }
    if (!attendee_id) {
        throw new AppError(401, "Attendee ID is missing");
    }

    //1. Get dedicated client
    const client = await pool.connect()

    try{
        //2. Transition start from here
        await client.query("BEGIN")

        //3. For lock the row when updating as if next req can see last update. 
         const find_event = await client.query(`SELECT * FROM events WHERE id = $1 FOR UPDATE` , [event_id])
        const event = find_event.rows[0];

        if (!event) {
          throw new AppError(404, "Event not found");
        }

        if (event.organizer_id === attendee_id) {
         throw new AppError(403, "Organizer cannot book their own events");
        }

        if (event.available_seats < tickets_booked) {
          throw new AppError(400, "Sold Out");
        }
        if (new Date(event.date) < new Date()) {
          throw new AppError(400, "Event date has already passed");
        }

        const total_price = Number(event.price) * tickets_booked;

        //4. When ticket booked then decrease the ticket quantity
        await client.query(`UPDATE events SET available_seats  = available_seats - $1, updated_at = NOW() WHERE id = $2` , [tickets_booked, event_id])

        // 5. Insert the booking record 
        const result = await client.query(`INSERT INTO bookings (event_id, attendee_id, tickets_booked, total_price, status) VALUES($1, $2, $3, $4, 'confirmed') RETURNING *` , [event_id, attendee_id, tickets_booked, total_price])

        //6. Permanently saved the data into DB
        await client.query("COMMIT");
        return result.rows[0];


    }catch(error) {
        await client.query("ROLLBACK");
         if (error instanceof AppError) {
            throw error; 
        }
        throw new AppError(500, "Something went wrong while booking");
    }finally{
        client.release();
    }
          

         
}

const get_user_booking_from_db = async (attendee_id: number) => {
  const start = performance.now();

  const result = await pool.query(
    `SELECT 
      b.id,
      b.tickets_booked,
      b.total_price,
      b.status,
      b.created_at AS create_at,
      json_build_object(
        'id', e.id,
        'title', e.title,
        'date', e.date,
        'location', e.location
      ) AS event
    FROM bookings b
    INNER JOIN events e ON b.event_id = e.id
    WHERE b.attendee_id = $1
    ORDER BY b.created_at DESC`,
    [attendee_id]
  );

  const end = performance.now();
  console.log(`[JOIN] Time: ${(end - start).toFixed(2)} ms`);

  return result.rows;
};

const cancel_booking_in_db = async(booking_id: number, user_id: number)=> {
    const find_booking = await pool.query(`SELECT * FROM bookings WHERE id = $1` , [booking_id]);
    const booking = find_booking.rows[0];

    if(!booking) {
        throw new AppError(404, "Booking not found");
    }

    if(booking.attendee_id !== user_id){
        throw new AppError(403, "you can only can delete your booking")
    }

    if(booking.status === "cancelled") {
        throw new AppError(409, "Booking is already cancelled")
    }


    const find_event = await pool.query(`SELECT date FROM events WHERE id = $1`, [booking.event_id])
    const event = find_event.rows[0]

    if(event && new Date(event.date) < new Date()) {
        throw new AppError(400 , "After started event you can't delete booking")
    }


    const updated_booking = await pool.query(`UPDATE bookings SET status = 'cancelled', updated_at = NOW() WHERE id = $1 RETURNING *`,
    [booking_id])

    await pool.query(`UPDATE events SET available_seats = available_seats + $1, updated_at = NOW() WHERE id = $2`,
    [booking.tickets_booked, booking.event_id])


    return updated_booking.rows[0];
}


export const booking_service = {
    create_booking_into_db,
    get_user_booking_from_db,
    cancel_booking_in_db
}