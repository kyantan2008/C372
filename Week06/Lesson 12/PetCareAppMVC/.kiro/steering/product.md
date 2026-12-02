# Product

## What this app is

**Pet Care Journal System** — a small Node.js + Express + MySQL web app where pet
owners can register their pets, keep a care journal, book paid pet-care services,
and pay for them with a mock payment provider. Admins can manage users and view
the system.

It is used as a learning/starter codebase, so keep changes clear, small, and
easy to follow rather than clever.

## Who uses it

- **Users (pet owners)** — sign up, log in, add pets, write journal entries,
  book services, and process (mock) payments for their own bookings.
- **Admins** — log in to an admin dashboard, list users, view a user's details,
  and delete users.

Roles are stored on the user (`role` is `'user'` or `'admin'`) and enforced per
route.

## Main features

- **Authentication** — sign up (which also creates the user's first pet), log in,
  log out. Sessions hold the logged-in user.
- **Pets** — add a pet (name, species, breed, age, optional date of birth,
  optional image).
- **Journal** — list, create, edit, and delete journal entries for a pet.
- **Services & bookings** — browse active services and book one for a pet on a
  chosen date (date cannot be in the past). Bookings start as `pending`.
- **Payments** — settle a pending booking through a mock payment provider that
  returns APPROVED / PENDING / DECLINED, which maps to the booking status.
- **Admin** — dashboard, user list, user details, and user deletion.

## How it is structured (high level)

Classic MVC. A request flows:

```
Browser
  -> routes/       (URL -> controller function)
    -> middleware/ (e.g. "are you logged in / an admin?")
      -> controllers/ (handle the request)
        -> models/   (talk to MySQL)
          -> config/db.js (the connection pool)
        -> views/    (.ejs templates render the HTML back)
```

Ownership is always enforced in SQL (queries are scoped by `owner_id`), so a user
cannot act on another user's pet or booking.
