import os
from contextlib import closing
from datetime import date, datetime
from decimal import Decimal

import mysql.connector
from flask import Flask, jsonify, render_template, request


BASE_DIR = os.path.dirname(os.path.abspath(__file__))

app = Flask(__name__, template_folder="templates", static_folder="static")


def get_db_connection():
    return mysql.connector.connect(
        host=os.environ.get("HOTEL_DB_HOST", "localhost"),
        user=os.environ.get("HOTEL_DB_USER", "root"),
        password=os.environ.get("HOTEL_DB_PASSWORD", "Rudra@999"),
        database=os.environ.get("HOTEL_DB_NAME", "hotel_management_db"),
    )


def json_error(message, status=400):
    return jsonify({"status": "error", "message": message}), status


def normalize_value(value):
    if isinstance(value, Decimal):
        return float(value)
    if isinstance(value, (datetime, date)):
        return value.isoformat()
    return value


def normalize_row(row):
    return {key: normalize_value(value) for key, value in row.items()}


def normalize_rows(rows):
    return [normalize_row(row) for row in rows]


def fetch_all(query, params=None):
    with closing(get_db_connection()) as conn, closing(conn.cursor(dictionary=True)) as cursor:
        cursor.execute(query, params or ())
        return normalize_rows(cursor.fetchall())


def fetch_one(query, params=None):
    with closing(get_db_connection()) as conn, closing(conn.cursor(dictionary=True)) as cursor:
        cursor.execute(query, params or ())
        row = cursor.fetchone()
        return normalize_row(row) if row else None


def split_guest_name(full_name):
    parts = [part for part in (full_name or "").strip().split() if part]
    if not parts:
        return "", ""
    if len(parts) == 1:
        return parts[0], ""
    return parts[0], " ".join(parts[1:])


def room_badge(status):
    if not status:
        return "unknown"
    return status.lower()


@app.get("/")
def home():
    return render_template("index.html", active_page="overview")


@app.get("/dashboard")
def dashboard():
    return render_template("index.html", active_page="dashboard")


@app.get("/rooms")
def rooms_page():
    return render_template("index.html", active_page="rooms")


@app.get("/booking")
def booking_page():
    return render_template("customer.html", active_page="booking")


@app.get("/api/dashboard/occupancy")
def get_occupancy():
    with closing(get_db_connection()) as conn, closing(conn.cursor(dictionary=True)) as cursor:
        cursor.execute("SELECT COUNT(*) AS total_rooms FROM rooms")
        total = cursor.fetchone()["total_rooms"]
        cursor.execute("SELECT COUNT(*) AS occupied_count FROM rooms WHERE current_status = 'Occupied'")
        occupied = cursor.fetchone()["occupied_count"]
    return jsonify(
        {
            "status": "success",
            "data": {"occupied_count": occupied, "total_rooms": total},
        }
    )


@app.get("/api/dashboard/sales")
def get_sales():
    rows = fetch_all(
        """
        SELECT
            DATE_FORMAT(booking_date, '%Y-%m') AS month,
            COUNT(*) AS total_bookings,
            COALESCE(SUM(total_room_bill), 0) AS total_revenue
        FROM bookings
        GROUP BY month
        ORDER BY month
        """
    )
    return jsonify({"status": "success", "data": rows})


@app.get("/api/dashboard/overview")
def get_overview():
    with closing(get_db_connection()) as conn, closing(conn.cursor(dictionary=True)) as cursor:
        cursor.execute(
            """
            SELECT
                COUNT(*) AS total_rooms,
                SUM(CASE WHEN current_status = 'Available' THEN 1 ELSE 0 END) AS available_rooms,
                SUM(CASE WHEN current_status = 'Occupied' THEN 1 ELSE 0 END) AS occupied_rooms,
                SUM(CASE WHEN current_status = 'Maintenance' THEN 1 ELSE 0 END) AS maintenance_rooms
            FROM rooms
            """
        )
        room_stats = normalize_row(cursor.fetchone())

        cursor.execute(
            """
            SELECT
                COUNT(*) AS active_bookings,
                COALESCE(SUM(total_room_bill), 0) AS booking_revenue
            FROM bookings
            WHERE CURDATE() BETWEEN check_in AND check_out
            """
        )
        booking_stats = normalize_row(cursor.fetchone())

        cursor.execute("SELECT COUNT(*) AS total_guests FROM guests")
        guest_stats = normalize_row(cursor.fetchone())

        cursor.execute("SELECT COUNT(*) AS pending_housekeeping FROM housekeeping WHERE status = 'Pending'")
        housekeeping_stats = normalize_row(cursor.fetchone())

        cursor.execute("SELECT COUNT(*) AS room_service_orders FROM room_service WHERE DATE(order_time) = CURDATE()")
        room_service_stats = normalize_row(cursor.fetchone())

    data = {
        **room_stats,
        **booking_stats,
        **guest_stats,
        **housekeeping_stats,
        **room_service_stats,
    }
    return jsonify({"status": "success", "data": data})


@app.get("/api/rooms")
def get_rooms():
    rows = fetch_all(
        """
        SELECT
            room_no,
            floor,
            room_type,
            base_price,
            current_status
        FROM rooms
        ORDER BY floor, room_no
        """
    )
    for row in rows:
        row["status_class"] = room_badge(row["current_status"])
    return jsonify({"status": "success", "data": rows})


@app.get("/api/bookings/recent")
def get_recent_bookings():
    rows = fetch_all(
        """
        SELECT
            b.booking_id,
            b.room_no,
            CONCAT(g.first_name, ' ', g.last_name) AS guest_name,
            g.phone AS guest_phone,
            b.check_in,
            b.check_out,
            b.booking_date,
            b.total_room_bill
        FROM bookings b
        JOIN guests g ON g.guest_id = b.guest_id
        ORDER BY b.booking_date DESC, b.booking_id DESC
        LIMIT 10
        """
    )
    return jsonify({"status": "success", "data": rows})


@app.get("/api/services/recent")
def get_recent_services():
    with closing(get_db_connection()) as conn, closing(conn.cursor(dictionary=True)) as cursor:
        cursor.execute(
            """
            SELECT
                'food' AS service_type,
                order_id AS reference_id,
                room_no,
                item_name AS detail,
                price,
                order_time AS requested_at,
                'Delivered to workflow' AS status
            FROM room_service
            ORDER BY order_time DESC
            LIMIT 5
            """
        )
        food_orders = normalize_rows(cursor.fetchall())

        cursor.execute(
            """
            SELECT
                'housekeeping' AS service_type,
                request_id AS reference_id,
                room_no,
                COALESCE(CONCAT('Assigned to #', assigned_to), 'Awaiting assignment') AS detail,
                NULL AS price,
                request_time AS requested_at,
                status
            FROM housekeeping
            ORDER BY request_time DESC
            LIMIT 5
            """
        )
        housekeeping = normalize_rows(cursor.fetchall())

    rows = sorted(food_orders + housekeeping, key=lambda item: item["requested_at"], reverse=True)[:10]
    return jsonify({"status": "success", "data": rows})


@app.get("/api/staff/<staff_id>")
def get_staff(staff_id):
    staff = fetch_one(
        """
        SELECT
            staff_id,
            CONCAT(first_name, ' ', last_name) AS full_name,
            role,
            phone,
            salary
        FROM staff
        WHERE staff_id = %s
        """,
        (staff_id,),
    )
    if not staff:
        return json_error("Staff member not found", 404)
    return jsonify({"status": "success", "data": staff})


@app.post("/api/rooms/availability")
def check_availability():
    data = request.get_json(silent=True) or {}
    check_in = data.get("check_in")
    check_out = data.get("check_out")

    if not check_in or not check_out:
        return json_error("check_in and check_out are required")

    booked_rooms = fetch_all(
        """
        SELECT DISTINCT room_no
        FROM bookings
        WHERE NOT (check_out <= %s OR check_in >= %s)
        ORDER BY room_no
        """,
        (check_in, check_out),
    )
    return jsonify({"status": "success", "data": booked_rooms})


@app.post("/api/bookings/create")
def create_booking():
    data = request.get_json(silent=True) or {}

    required = ["room_no", "guest_name", "guest_phone", "check_in", "check_out"]
    missing = [field for field in required if not data.get(field)]
    if missing:
        return json_error(f"Missing fields: {', '.join(missing)}")

    first_name, last_name = split_guest_name(data["guest_name"])
    if not first_name:
        return json_error("guest_name is required")

    with closing(get_db_connection()) as conn, closing(conn.cursor(dictionary=True)) as cursor:
        cursor.execute("SELECT guest_id FROM guests WHERE phone = %s", (data["guest_phone"],))
        guest = cursor.fetchone()

        if guest:
            guest_id = guest["guest_id"]
        else:
            temp_id = f"TEMP-{data['guest_phone']}"
            cursor.execute(
                """
                INSERT INTO guests (first_name, last_name, phone, id_proof_number)
                VALUES (%s, %s, %s, %s)
                """,
                (first_name, last_name, data["guest_phone"], temp_id),
            )
            guest_id = cursor.lastrowid

        cursor.execute(
            """
            INSERT INTO bookings (guest_id, room_no, check_in, check_out)
            VALUES (%s, %s, %s, %s)
            """,
            (guest_id, data["room_no"], data["check_in"], data["check_out"]),
        )
        booking_id = cursor.lastrowid
        conn.commit()

    return jsonify(
        {
            "status": "success",
            "message": "Booking confirmed",
            "booking_id": booking_id,
        }
    )


@app.post("/api/guests/history")
def get_guest_history():
    data = request.get_json(silent=True) or {}
    guest_name = (data.get("guest_name") or "").strip()
    guest_phone = (data.get("guest_phone") or "").strip()

    if not guest_name or not guest_phone:
        return json_error("guest_name and guest_phone are required")

    rows = fetch_all(
        """
        SELECT
            b.room_no,
            b.check_in,
            b.check_out,
            b.booking_date,
            b.total_room_bill
        FROM bookings b
        JOIN guests g ON b.guest_id = g.guest_id
        WHERE g.phone = %s
          AND (
              CONCAT(g.first_name, ' ', g.last_name) = %s
              OR g.first_name = %s
          )
        ORDER BY b.booking_date DESC
        """,
        (guest_phone, guest_name, guest_name.split()[0]),
    )
    return jsonify({"status": "success", "data": rows})


@app.post("/api/services/food")
def order_food():
    data = request.get_json(silent=True) or {}
    required = ["room_no", "item_name", "price"]
    missing = [field for field in required if data.get(field) in (None, "")]
    if missing:
        return json_error(f"Missing fields: {', '.join(missing)}")

    with closing(get_db_connection()) as conn, closing(conn.cursor()) as cursor:
        cursor.execute(
            """
            INSERT INTO room_service (room_no, item_name, price)
            VALUES (%s, %s, %s)
            """,
            (data["room_no"], data["item_name"], data["price"]),
        )
        conn.commit()

    return jsonify({"status": "success", "message": "Order sent"})


@app.post("/api/services/cleaning")
def request_cleaning():
    data = request.get_json(silent=True) or {}
    room_no = data.get("room_no")
    if not room_no:
        return json_error("room_no is required")

    with closing(get_db_connection()) as conn, closing(conn.cursor()) as cursor:
        cursor.execute(
            "INSERT INTO housekeeping (room_no, status) VALUES (%s, 'Pending')",
            (room_no,),
        )
        conn.commit()

    return jsonify({"status": "success", "message": "Housekeeping notified"})


if __name__ == "__main__":
    host = os.environ.get("HOTEL_SERVER_HOST", "0.0.0.0")
    port = int(os.environ.get("HOTEL_SERVER_PORT", "8080"))
    print(f"Luxury Suites server running on http://{host}:{port}")
    app.run(host=host, port=port, debug=False)
