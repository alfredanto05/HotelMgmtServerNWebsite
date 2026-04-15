# Luxury Suites TL;DR

## What this project is

This project has:

- `HotelServer.py`: the main Flask server
- a staff website
- a customer booking website
- shared API routes used by both the website and the Android app

The backend connects to the MySQL database `hotel_management_db`.

## Main files

- `HotelServer.py` - main backend, routes, API, MySQL connection
- `app.py` - small wrapper that runs the same Flask app
- `templates/base.html` - shared layout
- `templates/index.html` - staff website
- `templates/customer.html` - customer booking website
- `static/app.js` - frontend logic and API calls
- `static/style.css` - styling
- `requirements.txt` - Python dependencies

## Important routes

### Website

- `/` - staff overview
- `/dashboard` - bookings and services
- `/rooms` - room inventory
- `/booking` - customer booking page

### API

- `/api/dashboard/occupancy`
- `/api/dashboard/sales`
- `/api/dashboard/overview`
- `/api/rooms`
- `/api/rooms/availability`
- `/api/bookings/create`
- `/api/bookings/recent`
- `/api/guests/history`
- `/api/staff/<staff_id>`
- `/api/services/food`
- `/api/services/cleaning`
- `/api/services/recent`

## Run the project

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python3 HotelServer.py
```

Open:

- staff site: `http://127.0.0.1:8080/`
- customer site: `http://127.0.0.1:8080/booking`

## Required database

The code expects your MySQL database to already contain:

- `rooms`
- `guests`
- `bookings`
- `staff`
- `room_service`
- `housekeeping`

## Important note

The website and Android app are meant to use the same backend API, so if you change booking, rooms, or service logic, update `HotelServer.py` first.
