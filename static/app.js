const apiJson = async (url, options = {}) => {
    const response = await fetch(url, {
        headers: {
            "Content-Type": "application/json",
            ...(options.headers || {}),
        },
        ...options,
    });

    const data = await response.json();
    if (!response.ok || data.status !== "success") {
        throw new Error(data.message || "Request failed");
    }
    return data.data;
};

const currency = (value) => `Rs. ${Number(value || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

const setStatusBox = (elementId, message, type = "muted") => {
    const box = document.getElementById(elementId);
    if (!box) return;
    box.className = `status-box ${type}`;
    box.textContent = message;
};

const renderRoomRows = (rooms) => {
    const body = document.getElementById("rooms-table");
    if (!body) return;

    if (!rooms.length) {
        body.innerHTML = `<tr><td colspan="5">No rooms found.</td></tr>`;
        return;
    }

    body.innerHTML = rooms.map((room) => `
        <tr>
            <td>${room.room_no}</td>
            <td>${room.floor}</td>
            <td>${room.room_type}</td>
            <td>${currency(room.base_price)}</td>
            <td><span class="status-pill ${room.status_class}">${room.current_status}</span></td>
        </tr>
    `).join("");
};

const renderBookings = (bookings) => {
    const body = document.getElementById("bookings-table");
    if (!body) return;

    if (!bookings.length) {
        body.innerHTML = `<tr><td colspan="7">No bookings found.</td></tr>`;
        return;
    }

    body.innerHTML = bookings.map((booking) => `
        <tr>
            <td>#${booking.booking_id}</td>
            <td>${booking.guest_name.trim()}</td>
            <td>${booking.guest_phone}</td>
            <td>${booking.room_no}</td>
            <td>${booking.check_in.slice(0, 10)}</td>
            <td>${booking.check_out.slice(0, 10)}</td>
            <td>${currency(booking.total_room_bill)}</td>
        </tr>
    `).join("");
};

const renderSales = (sales) => {
    const node = document.getElementById("sales-list");
    if (!node) return;

    if (!sales.length) {
        node.innerHTML = `<p class="muted">No sales records yet.</p>`;
        return;
    }

    node.innerHTML = sales.map((entry) => `
        <div class="list-card">
            <strong>${entry.month}</strong>
            <div>${entry.total_bookings} bookings</div>
            <small>${currency(entry.total_revenue)}</small>
        </div>
    `).join("");
};

const renderServices = (services) => {
    const node = document.getElementById("services-list");
    if (!node) return;

    if (!services.length) {
        node.innerHTML = `<p class="muted">No recent service activity.</p>`;
        return;
    }

    node.innerHTML = services.map((entry) => `
        <div class="list-card">
            <strong>${entry.service_type === "food" ? "Room Service" : "Housekeeping"} · Room ${entry.room_no}</strong>
            <div>${entry.detail}</div>
            <small>${entry.requested_at.replace("T", " ").slice(0, 16)}${entry.price ? ` · ${currency(entry.price)}` : ""} · ${entry.status}</small>
        </div>
    `).join("");
};

const renderHistory = (rows) => {
    const node = document.getElementById("history-results");
    if (!node) return;

    if (!rows.length) {
        node.innerHTML = `<p class="muted">No bookings found for that guest.</p>`;
        return;
    }

    node.innerHTML = `
        <table>
            <thead>
                <tr>
                    <th>Room</th>
                    <th>Check-in</th>
                    <th>Check-out</th>
                    <th>Booked on</th>
                    <th>Total bill</th>
                </tr>
            </thead>
            <tbody>
                ${rows.map((row) => `
                    <tr>
                        <td>${row.room_no}</td>
                        <td>${row.check_in.slice(0, 10)}</td>
                        <td>${row.check_out.slice(0, 10)}</td>
                        <td>${row.booking_date.replace("T", " ").slice(0, 16)}</td>
                        <td>${currency(row.total_room_bill)}</td>
                    </tr>
                `).join("")}
            </tbody>
        </table>
    `;
};

const renderStaff = (staff) => {
    const node = document.getElementById("staff-results");
    if (!node) return;

    node.innerHTML = `
        <div class="list-card">
            <strong>${staff.full_name}</strong>
            <div>${staff.role}</div>
            <small>Phone: ${staff.phone} · Salary: ${currency(staff.salary)}</small>
        </div>
    `;
};

const loadOverview = async () => {
    const [occupancy, overview] = await Promise.all([
        apiJson("/api/dashboard/occupancy"),
        apiJson("/api/dashboard/overview"),
    ]);

    const occupied = document.getElementById("occupied-summary");
    const revenue = document.getElementById("revenue-summary");
    const guests = document.getElementById("guest-summary");
    const cleaning = document.getElementById("cleaning-summary");

    if (occupied) occupied.textContent = `${occupancy.occupied_count} / ${occupancy.total_rooms}`;
    if (revenue) revenue.textContent = currency(overview.booking_revenue);
    if (guests) guests.textContent = overview.total_guests;
    if (cleaning) cleaning.textContent = overview.pending_housekeeping;
};

const bindForm = (formId, handler) => {
    const form = document.getElementById(formId);
    if (!form) return;
    form.addEventListener("submit", (event) => {
        event.preventDefault();
        handler(new FormData(form), form);
    });
};

const bindManagementForms = () => {
    bindForm("booking-form", async (formData, form) => {
        const payload = Object.fromEntries(formData.entries());
        try {
            const response = await fetch("/api/bookings/create", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
            });
            const data = await response.json();
            if (!response.ok || data.status !== "success") {
                throw new Error(data.message || "Booking failed");
            }
            setStatusBox("booking-message", `Booking confirmed. ID #${data.booking_id}.`, "success");
            form.reset();
            await loadManagementPage();
        } catch (error) {
            setStatusBox("booking-message", error.message, "error");
        }
    });

    bindForm("availability-form", async (formData) => {
        try {
            const results = await getAvailabilityByDates(formData.get("check_in"), formData.get("check_out"));
            const node = document.getElementById("availability-results");
            if (!node) return;
            node.innerHTML = `
                <div class="list-card">
                    <strong>Available rooms</strong>
                    <div>${results.availableRoomNumbers.length ? results.availableRoomNumbers.join(", ") : "No rooms available"}</div>
                    <small>Open rooms for the selected dates.</small>
                </div>
                <div class="list-card">
                    <strong>Unavailable rooms</strong>
                    <div>${results.blockedRoomNumbers.length ? results.blockedRoomNumbers.join(", ") : "None"}</div>
                    <small>Rooms already booked for the same dates.</small>
                </div>
            `;
        } catch (error) {
            const node = document.getElementById("availability-results");
            if (node) node.innerHTML = `<p class="muted">${error.message}</p>`;
        }
    });

    bindForm("food-form", async (formData, form) => {
        try {
            await apiJson("/api/services/food", {
                method: "POST",
                body: JSON.stringify({
                    ...Object.fromEntries(formData.entries()),
                    price: Number(formData.get("price")),
                }),
            });
            setStatusBox("service-message", "Food order placed.", "success");
            form.reset();
            renderServices(await apiJson("/api/services/recent"));
        } catch (error) {
            setStatusBox("service-message", error.message, "error");
        }
    });

    bindForm("cleaning-form", async (formData, form) => {
        try {
            await apiJson("/api/services/cleaning", {
                method: "POST",
                body: JSON.stringify(Object.fromEntries(formData.entries())),
            });
            setStatusBox("service-message", "Housekeeping request submitted.", "success");
            form.reset();
            renderServices(await apiJson("/api/services/recent"));
            await loadOverview();
        } catch (error) {
            setStatusBox("service-message", error.message, "error");
        }
    });

    bindForm("history-form", async (formData) => {
        try {
            const rows = await apiJson("/api/guests/history", {
                method: "POST",
                body: JSON.stringify(Object.fromEntries(formData.entries())),
            });
            renderHistory(rows);
        } catch (error) {
            const node = document.getElementById("history-results");
            if (node) node.innerHTML = `<p class="muted">${error.message}</p>`;
        }
    });

    bindForm("staff-form", async (formData) => {
        try {
            const staffId = formData.get("staff_id");
            renderStaff(await apiJson(`/api/staff/${encodeURIComponent(staffId)}`));
        } catch (error) {
            const node = document.getElementById("staff-results");
            if (node) node.innerHTML = `<p class="muted">${error.message}</p>`;
        }
    });
};

const loadManagementPage = async () => {
    const [rooms, sales, bookings, services] = await Promise.all([
        apiJson("/api/rooms"),
        apiJson("/api/dashboard/sales"),
        apiJson("/api/bookings/recent"),
        apiJson("/api/services/recent"),
        loadOverview(),
    ]);

    renderRoomRows(rooms);
    renderSales(sales);
    renderBookings(bookings);
    renderServices(services);
};

const roomTypeImage = (roomType) => {
    const normalized = String(roomType || "").toLowerCase();
    if (normalized.includes("deluxe")) {
        return "https://gokulamhotels.com/gokulamgrandbangalore/images/accommodation/deluxe/deluxe-room-slide-3.jpg";
    }
    if (normalized.includes("executive")) {
        return "https://gokulamhotels.com/gokulamgrandbangalore/images/accommodation/deluxe/deluxe-room-slide-3.jpg";
    }
    return "https://amorgoshotel.com/wp-content/uploads/2014/12/Amorgos-Standard-Room1-e1464286427430.jpg";
};

const state = {
    customerRooms: [],
    selectedRoomType: "",
    selectedRoomNo: "",
    selectedCheckIn: "",
    selectedCheckOut: "",
};

const updateCustomerSelectionUI = () => {
    const input = document.getElementById("selected-room-type-input");
    if (input) input.value = state.selectedRoomType;

    document.querySelectorAll(".room-option").forEach((card) => {
        card.classList.toggle("selected", card.dataset.roomType === state.selectedRoomType);
    });

    const message = document.getElementById("customer-search-message");
    if (message && state.selectedRoomType) {
        message.textContent = `${state.selectedRoomType} selected. Choose dates and continue.`;
        message.className = "status-box muted";
    }
};

const renderCustomerRoomTypes = (rooms) => {
    const grid = document.getElementById("customer-room-grid");
    if (!grid) return;

    const grouped = new Map();
    rooms
        .filter((room) => room.current_status !== "Maintenance")
        .forEach((room) => {
            const key = room.room_type || "Room";
            if (!grouped.has(key)) grouped.set(key, []);
            grouped.get(key).push(room);
        });

    if (!grouped.size) {
        grid.innerHTML = `<p class="muted">No room categories available right now.</p>`;
        return;
    }

    grid.innerHTML = Array.from(grouped.entries()).map(([roomType, list]) => {
        const minPrice = Math.min(...list.map((room) => Number(room.base_price || 0)));
        return `
            <article class="room-card room-option" data-room-type="${roomType}">
                <img src="${roomTypeImage(roomType)}" alt="${roomType}">
                <div class="room-option-body">
                    <h3>${roomType}</h3>
                    <p>${list.length} room${list.length > 1 ? "s" : ""} in this category</p>
                    <p>From ${currency(minPrice)} per night</p>
                    <div class="room-option-footer">
                        <span class="status-pill available">Select</span>
                        <button class="btn secondary" type="button">Choose</button>
                    </div>
                </div>
            </article>
        `;
    }).join("");

    document.querySelectorAll(".room-option").forEach((card) => {
        card.addEventListener("click", () => {
            state.selectedRoomType = card.dataset.roomType;
            updateCustomerSelectionUI();
        });
    });
};

const getAvailabilityByDates = async (checkIn, checkOut) => {
    if (!checkIn || !checkOut) {
        throw new Error("Please select both check-in and check-out dates.");
    }

    const [rooms, blockedRooms] = await Promise.all([
        state.customerRooms.length ? Promise.resolve(state.customerRooms) : apiJson("/api/rooms"),
        apiJson("/api/rooms/availability", {
            method: "POST",
            body: JSON.stringify({ check_in: checkIn, check_out: checkOut }),
        }),
    ]);

    state.customerRooms = rooms;

    const blocked = new Set(blockedRooms.map((room) => String(room.room_no)));
    const availableRooms = rooms.filter((room) => room.current_status === "Available" && !blocked.has(String(room.room_no)));

    return {
        availableRooms,
        availableRoomNumbers: availableRooms.map((room) => String(room.room_no)),
        blockedRoomNumbers: Array.from(blocked),
    };
};

const showCustomerSummary = (room) => {
    const summary = document.getElementById("booking-summary");
    const form = document.getElementById("customer-booking-form");
    const roomNo = document.getElementById("customer-room-no");
    const checkIn = document.getElementById("customer-check-in");
    const checkOut = document.getElementById("customer-check-out");

    state.selectedRoomNo = room.room_no;

    if (roomNo) roomNo.value = room.room_no;
    if (checkIn) checkIn.value = state.selectedCheckIn;
    if (checkOut) checkOut.value = state.selectedCheckOut;

    if (summary) {
        summary.innerHTML = `
            <strong>${room.room_type}</strong>
            <small>Check-in: ${state.selectedCheckIn}</small><br>
            <small>Check-out: ${state.selectedCheckOut}</small><br>
            <small>Room allocated: ${room.room_no}</small><br>
            <small>Rate: ${currency(room.base_price)} per night</small>
        `;
    }

    if (form) form.classList.remove("hidden");
};

const bindCustomerFlow = () => {
    bindForm("customer-search-form", async (formData) => {
        try {
            if (!state.selectedRoomType) {
                throw new Error("Please choose a room category first.");
            }

            const checkIn = formData.get("check_in");
            const checkOut = formData.get("check_out");
            const results = await getAvailabilityByDates(checkIn, checkOut);
            const matchingRoom = results.availableRooms.find((room) => room.room_type === state.selectedRoomType);

            state.selectedCheckIn = checkIn;
            state.selectedCheckOut = checkOut;

            if (!matchingRoom) {
                const form = document.getElementById("customer-booking-form");
                if (form) form.classList.add("hidden");
                setStatusBox("customer-search-message", "All rooms are booked for those configuration.", "error");
                setStatusBox("booking-message", "Please choose different dates or another room category.", "error");
                const summary = document.getElementById("booking-summary");
                if (summary) {
                    summary.innerHTML = `
                        <strong>${state.selectedRoomType}</strong>
                        <small>No rooms available for ${checkIn} to ${checkOut}.</small>
                    `;
                }
                return;
            }

            setStatusBox("customer-search-message", `${state.selectedRoomType} is available for your dates.`, "success");
            setStatusBox("booking-message", "Please enter guest details to complete your booking.", "muted");
            showCustomerSummary(matchingRoom);
        } catch (error) {
            setStatusBox("customer-search-message", error.message, "error");
        }
    });

    bindForm("customer-booking-form", async (formData, form) => {
        try {
            const payload = Object.fromEntries(formData.entries());
            const response = await fetch("/api/bookings/create", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
            });
            const data = await response.json();
            if (!response.ok || data.status !== "success") {
                throw new Error(data.message || "Booking failed");
            }

            setStatusBox("booking-message", `Booking confirmed. Your booking ID is #${data.booking_id}.`, "success");
            form.reset();
            form.classList.add("hidden");
            state.selectedRoomNo = "";
            await loadCustomerPage();
        } catch (error) {
            setStatusBox("booking-message", error.message, "error");
        }
    });
};

const loadCustomerPage = async () => {
    const rooms = await apiJson("/api/rooms");
    state.customerRooms = rooms;
    renderCustomerRoomTypes(rooms);
    updateCustomerSelectionUI();
};

document.addEventListener("DOMContentLoaded", async () => {
    const page = document.body.dataset.page;

    if (page === "booking") {
        bindCustomerFlow();
        try {
            await loadCustomerPage();
        } catch (error) {
            setStatusBox("customer-search-message", `Failed to load rooms: ${error.message}`, "error");
        }
        return;
    }

    bindManagementForms();

    document.querySelectorAll("[data-refresh]").forEach((button) => {
        button.addEventListener("click", async () => {
            try {
                const target = button.dataset.refresh;
                if (target === "rooms") {
                    renderRoomRows(await apiJson("/api/rooms"));
                } else if (target === "bookings") {
                    renderBookings(await apiJson("/api/bookings/recent"));
                } else if (target === "sales") {
                    renderSales(await apiJson("/api/dashboard/sales"));
                } else if (target === "services") {
                    renderServices(await apiJson("/api/services/recent"));
                }
                await loadOverview();
            } catch (error) {
                setStatusBox("booking-message", error.message, "error");
            }
        });
    });

    try {
        await loadManagementPage();
    } catch (error) {
        setStatusBox("booking-message", `Failed to load data: ${error.message}`, "error");
    }
});
