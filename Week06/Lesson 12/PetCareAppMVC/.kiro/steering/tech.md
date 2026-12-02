# Tech

## Stack

- **Runtime:** Node.js
- **Web framework:** Express 5
- **Views:** EJS (server-rendered templates in `views/`, shared partials in `views/partials/`)
- **Database:** MySQL, accessed with the `mysql2` driver via a connection pool
- **Sessions:** `express-session`
- **Flash messages:** `connect-flash`
- **File uploads:** `multer`
- **Styling:** Bootstrap 5 via CDN

## How to run it

1. `npm install`
2. Create the database and sample data: run the contents of `db.sql` in MySQL
   (e.g. `mysql -u root -p < db.sql`).
3. Check the connection settings in `config/db.js` (host, user, password,
   database) match your local MySQL.
4. Start the app: `node app.js`
5. Open http://localhost:3000

Sample logins come from `db.sql` (e.g. `admin1 / admin123`, `amy / user123`).

## Project layout

- `app.js` — entry point: sets EJS, body parsers, static files, session, flash,
  mounts the route modules, starts the server on port 3000.
- `routes/` — one file per area (index, auth, admin, pet, journal, service,
  payment); maps URLs to controller functions.
- `controllers/` — handle requests: read input, call models/services, pick a
  view or redirect.
- `models/` — all SQL lives here; each function runs a query via the pool.
- `config/db.js` — MySQL connection pool. `config/upload.js` — multer setup.
- `middleware/auth.js` — `isLoggedIn` and `isAdmin` route guards.
- `helpers/`, `services/`, `data/` — password hashing, mock payment provider,
  static service seed data.
- `views/` — EJS templates. `public/` — static assets and uploaded images.

## Conventions to follow

- **Keep the MVC separation.** Routes wire URLs, controllers orchestrate, models
  own the database. Do not put SQL in controllers.
- **Database access:**
  - Always use **parameterized queries** (`?` placeholders) — never string-build SQL.
  - Keep all queries inside `models/`, using the shared pool from `config/db.js`.
  - Scope user data queries by `owner_id` so users only touch their own records.
  - Use transactions for multi-step writes (see `serviceBookingModel.js` for the
    booking + payment pattern).
- **Auth:** gate user routes with `isLoggedIn` and admin routes with `isAdmin`
  from `middleware/auth.js`. The logged-in user lives on `req.session.user`.
- **User-facing errors:** use the flash + Bootstrap alert pattern — on failure
  `req.flash('error', '<friendly message>')` and redirect back to the form, then
  render the alert in the view (see `login.ejs`, `services.ejs`, `newPet.ejs`).
  Avoid bare `res.send('...')` for errors. Log the real error with `console.error`.
- **Dates:** booking dates must be today or later; validate on the server, not
  just with the HTML `min` attribute.
- **Uploads:** go through `config/upload.js` (multer) into `public/images/`; store
  only the filename in the database, not the full path.
- **Views:** server-rendered EJS with Bootstrap 5; keep new screens consistent
  with the existing templates and reuse `partials/navbar`.

## Known rough edges (fine for a learning app, avoid in real work)

- DB password and session secret are hard-coded (`config/db.js`, `app.js`).
- Passwords use plain SHA-256 with no salt (`helpers/hash.js`); prefer bcrypt/argon2
  in production.
- Upload middleware has no size/type limits and runs before `isLoggedIn` on
  `POST /pets`.
