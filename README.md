# Luxury Suites Website + Server

This project contains two things that work together:

1. A Flask-based server script called `HotelServer.py`
2. A website for hotel staff and hotel guests

The server and website are designed to use the **same backend API** that your Android app uses. That means bookings, room availability, housekeeping requests, food orders, guest history, and staff lookup all go through the same set of routes instead of being implemented twice in different places.

## What This Project Does

This project is for a hotel called **Luxury Suites**. It provides:

- A **management website** for hotel staff
- A **customer booking website** for guests
- A **Python server** that connects to a MySQL database
- A set of **JSON API endpoints** used by both:
  - the Android app
  - the management website
  - the customer booking website

In simple terms:

- The **Android app** talks to `HotelServer.py`
- The **website** also talks to `HotelServer.py`
- `HotelServer.py` talks to the **MySQL database**

So the server is the central bridge between the user interfaces and the database.

## High-Level Architecture

```text
Android App  ----\
                  \
Management Site ----> HotelServer.py ----> MySQL Database
                  /
Customer Site ----/
```

This is a good design because:

- All clients share the same source of truth
- Room status stays consistent everywhere
- Booking logic is not duplicated
- Future changes only need to be made in one backend

## Database Expected By The Server

The server is written for a MySQL database named:

`hotel_management_db`

It expects these tables to exist:

- `rooms`
- `guests`
- `bookings`
- `staff`
- `room_service`
- `housekeeping`

The code currently assumes the schema you described:

### `rooms`

- `room_no`
- `floor`
- `room_type`
- `base_price`
- `current_status`

### `guests`

- `guest_id`
- `first_name`
- `last_name`
- `phone`
- `id_proof_number`
- `registered_on`

### `bookings`

- `booking_id`
- `guest_id`
- `room_no`
- `check_in`
- `check_out`
- `booking_date`
- `total_room_bill`

### `staff`

- `staff_id`
- `first_name`
- `last_name`
- `role`
- `phone`
- `salary`

### `room_service`

- `order_id`
- `room_no`
- `item_name`
- `price`
- `order_time`

### `housekeeping`

- `request_id`
- `room_no`
- `assigned_to`
- `request_time`
- `status`

## Main Features

### Management Website

The staff-facing website includes:

- Overview dashboard
- Occupancy summary
- Revenue snapshot
- Room inventory
- Monthly sales list
- Manual booking creation
- Room availability checking
- Food order requests
- Housekeeping requests
- Guest history lookup
- Staff lookup
- Recent bookings list

### Customer Website

The guest-facing website includes:

- A separate booking page with no management navigation
- Room-category cards with images
- Check-in and check-out date selection
- Category-based availability checking
- A two-step booking flow:
  - Step 1: choose dates and room category
  - Step 2: enter guest details only if a room is available

### Shared API

Both websites and the Android app use the same API routes for:

- booking creation
- room availability
- guest history
- staff details
- housekeeping requests
- food ordering

## Project Structure

Here is the important file structure:

```text
Hotel_managment_dbms-main/
├── HotelServer.py
├── app.py
├── requirements.txt
├── README.md
├── templates/
│   ├── base.html
│   ├── index.html
│   ├── customer.html
│   ├── dashboard.html
│   ├── login.html
│   ├── register.html
│   └── rooms.html
└── static/
    ├── style.css
    ├── app.js
    ├── standard-room.svg
    ├── deluxe-room.svg
    └── executive-room.svg
```

## Role Of Each Important File

### Backend files

#### `HotelServer.py`

This is the **main backend file** of the project.

It is responsible for:

- creating the Flask app
- connecting to MySQL
- exposing the website routes
- exposing the JSON API routes
- converting MySQL values into JSON-safe data
- handling booking creation
- checking room availability
- receiving food orders and housekeeping requests

This is the most important file in the project.

#### `app.py`

This is a very small compatibility wrapper:

- it imports the Flask app from `HotelServer.py`
- it allows you to run the same application through `python3 app.py`

It does not contain business logic. The real logic lives in `HotelServer.py`.

#### `requirements.txt`

This lists the Python dependencies needed by the project:

- `Flask`
- `mysql-connector-python`

### Frontend template files

#### `templates/base.html`

This is the common layout shared by the website pages.

It defines:

- the HTML `<head>`
- font loading
- the shared navigation bar
- where each page inserts its own content
- the JavaScript include for `static/app.js`

Think of this as the master layout for the website.

#### `templates/index.html`

This is the **staff/management page template**.

It changes what is shown based on `active_page`:

- `overview` shows the dashboard summary, rooms, and monthly sales
- `dashboard` shows bookings, services, guest history, and staff lookup
- `rooms` shows room inventory and availability tools

This is why the same template can serve multiple management sections.

#### `templates/customer.html`

This is the **guest booking page**.

It is separate from the staff interface and is designed to be simpler.

It shows:

- date selection
- room-category cards
- selected booking summary
- guest details form after availability is confirmed

#### `templates/dashboard.html`

This appears to be an older template from the previous version of the project.

At the moment, it is **not the main active management template**. The current site uses `templates/index.html` for the staff interface.

#### `templates/rooms.html`

This also appears to be an older or legacy template from the earlier version of the project.

The current implementation renders room management from `templates/index.html` instead.

#### `templates/login.html`

This is a legacy login page from the earlier Flask + SQLite version of the project.

It is currently not part of the active MySQL website flow.

#### `templates/register.html`

This is another legacy template from the older version of the project.

It is currently not used by the new booking flow.

### Frontend static files

#### `static/style.css`

This is the main stylesheet for both websites.

It controls:

- dark luxury theme
- layout grids
- forms
- tables
- room cards
- scrollable list containers
- responsive behavior on smaller screens

#### `static/app.js`

This is the main browser-side logic file.

It is responsible for:

- calling the backend API using `fetch`
- rendering rooms, bookings, services, and sales into the page
- handling management form submissions
- handling the customer booking flow
- deciding what to load based on the current page
- dynamically showing or hiding the customer guest-details form

Without this file, the frontend would load visually but would not behave interactively.

#### `static/standard-room.svg`
#### `static/deluxe-room.svg`
#### `static/executive-room.svg`

These are local room illustration assets that were created earlier in the project.

Right now, the customer page is using remote image URLs for the category cards, so these SVGs are no longer the main visible images. They are still present in the project as local assets and can be reused later if needed.

## Server Routes

The project has two types of routes:

1. Website page routes
2. API routes

### Website page routes

#### `GET /`

Loads the management overview page.

#### `GET /dashboard`

Loads the bookings/services management page.

#### `GET /rooms`

Loads the room inventory page.

#### `GET /booking`

Loads the customer booking website.

## API Routes

These routes return JSON and are meant to be called by the Android app and the website JavaScript.

### Dashboard and summary APIs

#### `GET /api/dashboard/occupancy`

Returns:

- total number of rooms
- total number of occupied rooms

#### `GET /api/dashboard/sales`

Returns grouped monthly booking data:

- booking month
- total bookings
- total revenue

#### `GET /api/dashboard/overview`

Returns a larger summary object containing:

- room counts by status
- current booking revenue
- guest count
- pending housekeeping requests
- today’s room service count

### Room APIs

#### `GET /api/rooms`

Returns all rooms with:

- room number
- floor
- room type
- base price
- current status

This route is used by both the staff room table and the customer room-category cards.

#### `POST /api/rooms/availability`

Input:

```json
{
  "check_in": "2026-04-20",
  "check_out": "2026-04-22"
}
```

Returns the rooms that are already booked for dates overlapping that range.

The frontend then uses that result to calculate which rooms are still available.

### Booking APIs

#### `POST /api/bookings/create`

Input:

```json
{
  "room_no": "101",
  "guest_name": "Aarav Sharma",
  "guest_phone": "9876543210",
  "check_in": "2026-04-20",
  "check_out": "2026-04-22"
}
```

Behavior:

- If a guest with that phone number already exists, the existing guest is reused
- If the guest does not exist, a new guest row is created
- A booking row is inserted
- The booking ID is returned

Response shape:

```json
{
  "status": "success",
  "message": "Booking confirmed",
  "booking_id": 15
}
```

#### `GET /api/bookings/recent`

Returns the latest bookings for display in the management site.

### Guest APIs

#### `POST /api/guests/history`

Input:

```json
{
  "guest_name": "Aarav Sharma",
  "guest_phone": "9876543210"
}
```

Returns previous bookings made by that guest.

### Staff APIs

#### `GET /api/staff/<staff_id>`

Returns details for one staff member.

Example:

`GET /api/staff/2`

### Service APIs

#### `POST /api/services/food`

Creates a room service food order.

Input:

```json
{
  "room_no": "203",
  "item_name": "Pasta",
  "price": 450
}
```

#### `POST /api/services/cleaning`

Creates a housekeeping request.

Input:

```json
{
  "room_no": "203"
}
```

#### `GET /api/services/recent`

Returns a combined recent activity feed of:

- food orders
- housekeeping requests

## How The Customer Booking Flow Works

The customer website uses this flow:

### Step 1: Load room categories

When the guest opens `/booking`, the page requests room data from:

`GET /api/rooms`

The frontend groups rooms by `room_type`.

### Step 2: Guest selects dates and room category

The guest enters:

- check-in date
- check-out date
- preferred room category

### Step 3: Website checks availability

The page sends the dates to:

`POST /api/rooms/availability`

Then it compares:

- all rooms in the selected category
- rooms already booked in the selected date range
- rooms marked `Available`

### Step 4: Booking decision

If no room of the chosen category is available, the site shows:

- “All rooms are booked for those configuration.”

If a matching room is available, the site:

- picks one available room number
- shows the selected room category
- shows the selected dates
- shows the assigned room number
- reveals the guest-details form

### Step 5: Booking confirmation

When the guest submits their name and phone number, the page sends the final booking request to:

`POST /api/bookings/create`

## How The Management Website Works

The management site uses the same API but presents the data differently.

### Overview page

Shows:

- occupancy
- revenue
- guests
- pending cleaning
- room inventory
- monthly sales

### Bookings page

Shows:

- manual booking form
- room availability tool
- room service form
- housekeeping form
- guest history lookup
- staff lookup
- recent bookings

### Rooms page

Shows:

- room inventory
- room availability tool

## Environment Variables

The server reads MySQL and server settings from environment variables.

### Database variables

- `HOTEL_DB_HOST`
- `HOTEL_DB_USER`
- `HOTEL_DB_PASSWORD`
- `HOTEL_DB_NAME`

If these are not set, the server uses default values from the code:

```python
host="localhost"
user="root"
password="Rudra@999"
database="hotel_management_db"
```

### Server variables

- `HOTEL_SERVER_HOST`
- `HOTEL_SERVER_PORT`

Default behavior:

- host: `0.0.0.0`
- port: `8080`

## Installation

### 1. Create and activate a virtual environment

```bash
python3 -m venv .venv
source .venv/bin/activate
```

### 2. Install dependencies

```bash
pip install -r requirements.txt
```

### 3. Make sure MySQL is running

Your MySQL server must be active and the `hotel_management_db` database must already exist with the required tables.

### 4. Start the server

You can run either:

```bash
python3 HotelServer.py
```

or:

```bash
python3 app.py
```

Both start the same Flask application.

### 5. Open the website

Management website:

`http://127.0.0.1:8080/`

Customer booking website:

`http://127.0.0.1:8080/booking`

If another device on the same Wi-Fi needs to open the site, use:

`http://<your-computer-ip>:8080/`

## How To Use The Project

### For hotel staff

1. Open `/`
2. Use the navigation tabs:
   - `Dashboard`
   - `Bookings`
   - `Rooms`
3. Create bookings, view room availability, manage services, and inspect recent bookings

### For guests

1. Open `/booking`
2. Select check-in and check-out dates
3. Select a room category
4. Click the availability/check button
5. If a room is available, enter guest details
6. Confirm the booking

## Important Notes

### 1. Android app compatibility

The API routes were kept compatible with the Android Retrofit structure you shared, especially:

- `/api/dashboard/occupancy`
- `/api/dashboard/sales`
- `/api/rooms/availability`
- `/api/bookings/create`
- `/api/staff/<staff_id>`
- `/api/guests/history`
- `/api/services/food`
- `/api/services/cleaning`

### 2. Booking total bill

The server does not manually calculate `total_room_bill` in Python.

That is expected to be handled by your MySQL trigger:

- `Calculate_Total_Bill`

### 3. Room occupancy updates

The server also expects room status changes after a booking to be handled by your database trigger:

- `After_Booking_Insert`

### 4. Legacy files

Some files in `templates/` are from the earlier project version and are no longer the main active pages.

The currently active website templates are:

- `templates/base.html`
- `templates/index.html`
- `templates/customer.html`

## Quick Troubleshooting

### Problem: Website opens but data does not load

Possible reasons:

- MySQL server is not running
- database credentials are incorrect
- the schema does not match the expected table/column names

### Problem: Booking creation fails

Possible reasons:

- selected room number does not exist
- `guests.phone` or `guests.id_proof_number` constraints are failing
- date values are invalid

### Problem: Customer page says no rooms are available

Possible reasons:

- all rooms in that category are already booked
- the rooms are not marked as `Available`
- room type values in the database are different than expected

### Problem: Android app cannot connect

Check:

- `BASE_URL` in the Android app
- server IP address
- server port `8080`
- firewall or Wi-Fi access restrictions

## Summary

This project now works as a unified hotel system where:

- `HotelServer.py` is the main backend
- the website and Android app share one API
- the management site is separated from the guest booking site
- the MySQL database remains the single source of truth

If you continue developing this project, the main files you will most likely edit are:

- `HotelServer.py`
- `templates/index.html`
- `templates/customer.html`
- `static/app.js`
- `static/style.css`
