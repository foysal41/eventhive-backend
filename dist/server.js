var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// src/app.ts
var import_express4 = __toESM(require("express"));

// src/modules/auth/auth.route.ts
var import_express = require("express");

// src/modules/auth/auth.service.ts
var import_jsonwebtoken = __toESM(require("jsonwebtoken"));

// src/utils/AppError.ts
var AppError = class extends Error {
  statusCode;
  errors;
  constructor(statusCode, message, errors) {
    super(message);
    this.statusCode = statusCode;
    this.errors = errors;
    Error.captureStackTrace(this, this.constructor);
  }
};

// src/db/index.ts
var import_pg = require("pg");

// src/config/index.ts
var import_dotenv = __toESM(require("dotenv"));
var import_path = __toESM(require("path"));
import_dotenv.default.config({
  path: import_path.default.join(process.cwd(), ".env")
});
var config = {
  port: process.env.PORT ? Number(process.env.PORT) : 8e3,
  connection_string: process.env.DATABASE_URL_POOLED,
  jwt_secret: process.env.JWT_SECRET,
  jwt_expire_in: process.env.JWT_EXPIRES_IN || "7d"
};
var config_default = config;

// src/db/index.ts
var pool = new import_pg.Pool({
  connectionString: config_default.connection_string
});
var initDB = async () => {
  try {
    await pool.query(
      `
            CREATE TABLE IF NOT EXISTS users (
                id SERIAL PRIMARY KEY,
                name VARCHAR(255) NOT NULL,
                email VARCHAR(255) UNIQUE NOT NULL,
                password TEXT NOT NULL,
                role VARCHAR(20) NOT NULL DEFAULT 'attendee' CHECK (role IN ('attendee', 'organizer')),
                
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP

            )
            
            `
    ), await pool.query(
      `
            CREATE TABLE IF NOT EXISTS events (
                id SERIAL PRIMARY KEY,
                title VARCHAR(255) NOT NULL,
                description TEXT,
                category VARCHAR(50) NOT NULL,
                date VARCHAR(100) NOT NULL,
                location VARCHAR(255) NOT NULL,
                total_seats INT NOT NULL CHECK (total_seats > 0),
                available_seats INT NOT NULL CHECK (available_seats >= 0),
                price VARCHAR(100) NOT NULL, 
                organizer_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                created_at TIMESTAMP DEFAULT NOW(),
                updated_at TIMESTAMP DEFAULT NOW()
            )
            `
    ), await pool.query(
      `
                CREATE TABLE IF NOT EXISTS bookings (
                    id SERIAL PRIMARY KEY,
                    event_id INT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
                    attendee_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                    tickets_booked INT NOT NULL CHECK (tickets_booked > 0),
                    total_price NUMERIC (10, 2) NOT NULL,
                    status VARCHAR(20) NOT NULL DEFAULT confirmed CHECK (status IN ('confirmed', 'cancelled')),
                    created_at TIMESTAMP DEFAULT NOW(),
                    updated_at TIMESTAMP DEFAULT NOW()


                )
            `
    );
    console.log("Database is connected");
  } catch (error) {
    console.log(error);
  }
};

// src/modules/auth/auth.repository.ts
var createUser = async (payload) => {
  const { name, email, password, role } = payload;
  const result = await pool.query(
    `INSERT INTO users (name, email, password, role) VALUES ($1, $2, $3, COALESCE($4, 'attendee')) RETURNING *`,
    [name, email, password, role]
  );
  delete result.rows[0].password;
  return result;
};
var find_user_by_email = async (email) => {
  const result = await pool.query(`SELECT * FROM users WHERE email = $1`, [email]);
  return result.rows[0] || null;
};
var AuthRepository = {
  createUser,
  find_user_by_email
};

// src/modules/auth/auth.service.ts
var import_bcrypt = __toESM(require("bcrypt"));
var signup = async (payload) => {
  const { name, email, password, role } = payload;
  const errors = [];
  if (!name || typeof name !== "string" || !name.trim()) {
    errors.push({ field: "name", message: "Name is required" });
  }
  if (!email || typeof email !== "string" || !email.includes("@")) {
    errors.push({ field: "email", message: "Valid email is required" });
  }
  if (!password || typeof password !== "string" || password.length < 6) {
    errors.push({ field: "password", message: "Password must be 6 charecter" });
  }
  if (role && role !== "attendee" && role !== "organizer") {
    errors.push({ field: "role", message: "Role should be attendee or Organizer" });
  }
  if (errors.length > 0) {
    throw new AppError(400, "Validation Error", errors);
  }
  const existingUser = await AuthRepository.find_user_by_email(email.trim());
  if (existingUser) {
    throw new AppError(409, "Email Already registered");
  }
  const hashedPassword = await import_bcrypt.default.hash(password, 10);
  const result = await AuthRepository.createUser({
    name: name.trim(),
    email: email.trim(),
    password: hashedPassword,
    role: role || "attendee"
  });
  return result;
};
var login = async (payload) => {
  const { email, password } = payload;
  const errors = [];
  if (!email || typeof email !== "string" || !email.includes("@")) {
    errors.push({ field: "email", message: "Valid email is required" });
  }
  if (!password || typeof password !== "string") {
    errors.push({ field: "password", message: "Password is required" });
  }
  if (errors.length > 0) {
    throw new AppError(400, "Validation Error", errors);
  }
  const user = await AuthRepository.find_user_by_email(email.trim());
  if (!user) {
    throw new AppError(401, "Invalid email");
  }
  const isPasswordMatch = await import_bcrypt.default.compare(password, user.password);
  if (!isPasswordMatch) {
    throw new AppError(401, "Invalid password");
  }
  const jwtPayload = {
    id: user.id,
    role: user.role
  };
  const token = import_jsonwebtoken.default.sign(jwtPayload, config_default.jwt_secret, { expiresIn: config_default.jwt_expire_in });
  return {
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role
    }
  };
};
var AuthService = {
  signup,
  login
};

// src/utils/sendResponse.ts
var sendResponse = (res, payload) => {
  res.status(payload.status_code).json({
    success: payload.success,
    message: payload.message,
    data: payload.data !== void 0 ? payload.data : null,
    error: payload.error
  });
};
var sendResponse_default = sendResponse;

// src/modules/auth/auth.controller.ts
var signup2 = async (req, res, next) => {
  try {
    const result = await AuthService.signup(req.body);
    sendResponse_default(res, { status_code: 201, success: true, message: "User registered successfully", data: result.rows[0] });
  } catch (error) {
    next(error);
  }
};
var login2 = async (req, res, next) => {
  try {
    const result = await AuthService.login(req.body);
    sendResponse_default(res, { status_code: 201, success: true, message: "User Login successfully", data: result });
  } catch (error) {
    next(error);
  }
};
var AuthController = {
  signup: signup2,
  login: login2
};

// src/modules/auth/auth.route.ts
var router = (0, import_express.Router)();
router.post("/signup", AuthController.signup);
router.post("/login", AuthController.login);
var AuthRouter = router;

// src/middlewares/globalErrorHandler.ts
var globalErrorHandler = (error, _req, res, _next) => {
  let statusCode = error.statusCode || 500;
  let message = error.message || "Internal Server Error";
  let errors = error.errors || void 0;
  if (error?.code === "23505") {
    statusCode = 409;
    message = "Email already registered";
  }
  if (error?.code === "22P02") {
    statusCode = 400;
    message = "Invalid ID format";
  }
  if (statusCode === 500 && !(error instanceof AppError)) {
    message = "Internal Server Error";
  }
  res.status(statusCode).json({
    success: false,
    message,
    ...errors && { errors }
  });
};
var globalErrorHandler_default = globalErrorHandler;

// src/middlewares/logger.middleware.ts
var import_fs = __toESM(require("fs"));
var logger = async (req, res, next) => {
  const log = `
 Method : ${req.method} | URL : ${req.url} | Date: ${(/* @__PURE__ */ new Date()).toLocaleDateString("en-GB")} | Time: ${(/* @__PURE__ */ new Date()).toLocaleTimeString("en-US", { hour12: true })}
`;
  import_fs.default.appendFile("logger.txt", log, (err) => {
    console.log(err);
  });
  next();
};
var logger_middleware_default = logger;

// src/modules/events/event.route.ts
var import_express2 = require("express");

// src/modules/events/event.service.ts
var create_event_into_db = async (payload) => {
  const { title, description, category, date, location, total_seats, available_seats, price, organizer_id } = payload;
  if (!title || !date || !location || !total_seats) {
    throw new AppError(400, "Title, Date, Location, and total_seats are required");
  }
  if (total_seats <= 0) {
    throw new AppError(400, "Total seats must be grater than 0");
  }
  const query = `
    INSERT INTO events (title, description, category, date, location, total_seats, available_seats, price, organizer_id)
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8 , $9)
    RETURNING *;
  `;
  const values = [title.trim(), description || null, category, date, location.trim(), total_seats, available_seats ?? total_seats, price, organizer_id];
  const result = await pool.query(query, values);
  return result.rows[0];
};
var get_all_event_from_db = async (search) => {
  const result = await pool.query(
    `
        SELECT * FROM events 
        WHERE title ILIKE $1 OR description ILIKE $1 
        ORDER By created_at DESC;`,
    [`%${search || ""}%`]
  );
  return result.rows;
};
var get_single_event_from_db = async (id) => {
  const result = await pool.query(`SELECT * FROM events WHERE id = $1`, [id]);
  if (!result.rows[0]) {
    throw new AppError(404, "Event not Found");
  }
  return result.rows[0];
};
var update_event_in_db = async (id, organizer_id, payload) => {
  const existing_event = await pool.query(`SELECT * FROM events WHERE id = $1`, [id]);
  if (!existing_event.rows[0]) {
    throw new AppError(404, "Event not found");
  }
  if (existing_event.rows[0].organizer_id !== organizer_id) {
    throw new AppError(404, "You can not update others event");
  }
  const { title, description, category, date, location, total_seats, available_seats, price } = payload;
  const tickets_sold = existing_event.rows[0].total_seats - existing_event.rows[0].available_seats;
  if (total_seats !== void 0 && (total_seats <= 0 || total_seats < tickets_sold)) {
    throw new AppError(400, "Total seats must be greater then 0");
  }
  const query = `
        UPDATE events SET 
        title = COALESCE($1, title), 
        description = COALESCE($2, description),
        category =COALESCE($3, category),
        date =COALESCE($4, date),
        location =COALESCE($5, location),
        total_seats =COALESCE($6, total_seats),
        available_seats = COALESCE($7, available_seats),
        price = COALESCE($8, price),
        updated_at = NOW()

        WHERE id = $9
        RETURNING *;

    `;
  const values = [
    title ?? null,
    description ?? null,
    category ?? null,
    date ?? null,
    location ?? null,
    total_seats ?? null,
    available_seats ?? null,
    price ?? null,
    id
  ];
  const result = await pool.query(query, values);
  return result.rows[0];
};
var delete_event_from_db = async (id) => {
  const result = await pool.query(`DELETE FROM events WHERE id = $1`, [id]);
  return result.rows[0];
};
var event_service = {
  create_event_into_db,
  get_all_event_from_db,
  get_single_event_from_db,
  update_event_in_db,
  delete_event_from_db
};

// src/modules/events/event.controller.ts
var create_event = async (req, res, next) => {
  try {
    const result = await event_service.create_event_into_db({ ...req.body, organizer_id: req.user.id });
    sendResponse_default(res, { status_code: 201, success: true, message: "Event successfully", data: result });
  } catch (error) {
    next(error);
  }
};
var get_all_event = async (req, res, next) => {
  try {
    const search = req.query.search;
    const result = await event_service.get_all_event_from_db(search);
    sendResponse_default(res, { status_code: 200, success: true, message: "Events retrieved successfully", data: result });
  } catch (error) {
    next(error);
  }
};
var get_single_event = async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const result = await event_service.get_single_event_from_db(id);
    sendResponse_default(res, { status_code: 200, success: true, message: "Event retrieved successfully", data: result });
  } catch (error) {
    next(error);
  }
};
var update_event = async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const organizer_id = req.user.id;
    const result = await event_service.update_event_in_db(id, organizer_id, req.body);
    sendResponse_default(res, { status_code: 200, success: true, message: "Event updated successfully", data: result });
  } catch (error) {
    next(error);
  }
};
var delete_event = async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const result = await event_service.delete_event_from_db(id);
    sendResponse_default(res, { status_code: 200, success: true, message: "Event deleted successfully", data: result });
  } catch (error) {
    next(error);
  }
};
var event_controller = {
  create_event,
  get_all_event,
  get_single_event,
  update_event,
  delete_event
};

// src/middlewares/auth.middleware.ts
var import_jsonwebtoken2 = __toESM(require("jsonwebtoken"));
var auth = (...required_roles) => {
  return async (req, _res, next) => {
    try {
      const auth_header = req.headers.authorization;
      if (!auth_header || !auth_header.startsWith("Bearer ")) {
        throw new AppError(401, "No token provided");
      }
      const token = auth_header.split(" ")[1];
      const decode_token = import_jsonwebtoken2.default.verify(token, config_default.jwt_secret);
      req.user = decode_token;
      if (required_roles.length && !required_roles.includes(decode_token.role)) {
        throw new AppError(403, "You do not have permission to perform this action");
      }
      next();
    } catch (error) {
      if (error instanceof AppError) {
        return next(error);
      }
      next(new AppError(401, "Invalid or expired token"));
    }
  };
};
var auth_middleware_default = auth;

// src/modules/events/event.route.ts
var router2 = (0, import_express2.Router)();
router2.post("/", auth_middleware_default("organizer"), event_controller.create_event);
router2.get("/", event_controller.get_all_event);
router2.get("/:id", event_controller.get_single_event);
router2.put("/:id", auth_middleware_default("organizer"), event_controller.update_event);
router2.delete("/:id", auth_middleware_default("organizer"), event_controller.delete_event);
var event_route = router2;

// src/modules/bookings/booking.route.ts
var import_express3 = require("express");

// src/modules/bookings/booking.service.ts
var create_booking_into_db = async (payload) => {
  const { event_id, attendee_id, tickets_booked } = payload;
  if (!event_id || !tickets_booked || tickets_booked <= 0) {
    throw new AppError(400, "Valid event_id and tickets_booked (> 0) are required");
  }
  if (!attendee_id) {
    throw new AppError(401, "Attendee ID is missing");
  }
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const find_event = await client.query(`SELECT * FROM events WHERE id = $1 FOR UPDATE`, [event_id]);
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
    if (new Date(event.date) < /* @__PURE__ */ new Date()) {
      throw new AppError(400, "Event date has already passed");
    }
    const total_price = Number(event.price) * tickets_booked;
    await client.query(`UPDATE events SET available_seats  = available_seats - $1, updated_at = NOW() WHERE id = $2`, [tickets_booked, event_id]);
    const result = await client.query(`INSERT INTO bookings (event_id, attendee_id, tickets_booked, total_price, status) VALUES($1, $2, $3, $4, 'confirmed') RETURNING *`, [event_id, attendee_id, tickets_booked, total_price]);
    await client.query("COMMIT");
    return result.rows[0];
  } catch (error) {
    await client.query("ROLLBACK");
    throw new AppError(409, "Sorry, this event just sold out...");
  } finally {
    client.release();
  }
};
var get_user_booking_from_db = async (attendee_id) => {
  const find_attendee = await pool.query(`SELECT * FROM bookings WHERE attendee_id = $1 ORDER BY created_at DESC`, [attendee_id]);
  const booking = await Promise.all(find_attendee.rows.map(async (booking2) => {
    const event_res = await pool.query(`SELECT id, title, date, location FROM  events WHERE id = $1`, [booking2.event_id]);
    return { id: booking2.id, event: event_res.rows[0], tickets_booked: booking2.tickets_booked, total_price: booking2.total_price, status: booking2.status, create_at: booking2.created_at };
  }));
  return booking;
};
var cancel_booking_in_db = async (booking_id, user_id) => {
  const find_booking = await pool.query(`SELECT * FROM bookings WHERE id = $1`, [booking_id]);
  const booking = find_booking.rows[0];
  if (!booking) {
    throw new AppError(404, "Booking not found");
  }
  if (booking.attendee_id !== user_id) {
    throw new AppError(403, "you can only can delete your booking");
  }
  if (booking.status === "cancelled") {
    throw new AppError(409, "Booking is already cancelled");
  }
  const find_event = await pool.query(`SELECT date FROM events WHERE id = $1`, [booking.event_id]);
  const event = find_event.rows[0];
  if (event && new Date(event.date) < /* @__PURE__ */ new Date()) {
    throw new AppError(400, "After started event you can't delete booking");
  }
  const updated_booking = await pool.query(
    `UPDATE bookings SET status = 'cancelled', updated_at = NOW() WHERE id = $1 RETURNING *`,
    [booking_id]
  );
  await pool.query(
    `UPDATE events SET available_seats = available_seats + $1, updated_at = NOW() WHERE id = $2`,
    [booking.tickets_booked, booking.event_id]
  );
  return updated_booking.rows[0];
};
var booking_service = {
  create_booking_into_db,
  get_user_booking_from_db,
  cancel_booking_in_db
};

// src/modules/bookings/booking.controller.ts
var create_booking = async (req, res, next) => {
  try {
    const result = await booking_service.create_booking_into_db({ ...req.body, attendee_id: req.user.id });
    sendResponse_default(res, { status_code: 201, success: true, message: "Tickets booked successfully", data: result });
  } catch (error) {
    next(error);
  }
};
var get_user_bookings = async (req, res, next) => {
  try {
    const result = await booking_service.get_user_booking_from_db(req.user.id);
    sendResponse_default(res, { status_code: 200, success: true, message: "Bookings retrieved successfully", data: result });
  } catch (error) {
    next(error);
  }
};
var cancel_booking = async (req, res, next) => {
  try {
    const booking_id = Number(req.params.id);
    if (isNaN(booking_id)) {
      throw new AppError(400, "Invalid booking Id");
    }
    const result = await booking_service.cancel_booking_in_db(booking_id, req.user.id);
    sendResponse_default(res, { status_code: 200, success: true, message: "Booking cancelled successfully", data: result });
  } catch (error) {
    next(error);
  }
};
var booking_controller = {
  create_booking,
  get_user_bookings,
  cancel_booking
};

// src/modules/bookings/booking.route.ts
var router3 = (0, import_express3.Router)();
router3.post("/", auth_middleware_default("organizer", "attendee"), booking_controller.create_booking);
router3.get("/", auth_middleware_default("attendee", "organizer"), booking_controller.get_user_bookings);
router3.patch("/:id/cancel", auth_middleware_default("attendee", "organizer"), booking_controller.cancel_booking);
var booking_route = router3;

// src/app.ts
var app = (0, import_express4.default)();
app.use(import_express4.default.json());
app.use(import_express4.default.text());
app.use(import_express4.default.urlencoded({ extended: true }));
app.use(logger_middleware_default);
app.use("/api/v1/auth", AuthRouter);
app.use("/api/v1/events", event_route);
app.use("/api/v1/bookings", booking_route);
app.use("/", async (req, res) => {
  res.status(200).json({
    success: true,
    message: "This is HOME Route"
  });
});
app.use(globalErrorHandler_default);
var app_default = app;

// src/server.ts
var main = async () => {
  initDB();
  app_default.listen(config_default.port, () => {
    console.log(`App is listening on port ${config_default.port}`);
  });
};
main();
//# sourceMappingURL=server.js.map