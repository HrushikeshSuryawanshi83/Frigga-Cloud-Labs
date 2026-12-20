# Screenshots guide

Take these after running `npm run seed:demo` so every screen has realistic data. Save them in `docs/screenshots/` with the file names below, then reference them from your report or README.

## Setup

1. `npm run seed:demo` (empty database) → `npm run dev` → open <http://localhost:5173> and log in.
2. Use a desktop window around **1440 × 900** for desktop shots.
3. For mobile shots open DevTools (**F12**) → device toolbar (**Ctrl+Shift+M** / **Cmd+Shift+M**) → *iPhone 14 Pro*.
4. Full-page capture in Chrome: DevTools → **Ctrl+Shift+P** → type `Capture full size screenshot`.
   Windows: **Win+Shift+S** · macOS: **Cmd+Shift+4**.

## Checklist

| # | File name | Screen | What should be visible |
| --- | --- | --- | --- |
| 1 | `01-login.png` | `/login` | Split-screen login |
| 2 | `02-dashboard.png` | `/` | KPI cards, revenue & profit charts, recent bookings and activity |
| 3 | `03-bookings.png` | `/bookings` | Status tabs, search, table with profit column |
| 4 | `04-new-booking.png` | `/bookings/new` | Form with live expected-profit box (e.g. ₹3,800 / ₹3,000 → ₹800) |
| 5 | `05-smart-matching.png` | Pending booking → **Assign vehicle** | Ranked vehicles with scores and reasons |
| 6 | `06-booking-detail.png` | Any in-transit booking | Stepper, assignment, financials, payments, timeline |
| 7 | `07-record-payment.png` | Booking → **Customer** payment | Payment modal with outstanding amount |
| 8 | `08-confirm-delivery.png` | In-transit booking → **Confirm delivery** | Delivery modal (photo upload if Cloudinary configured) |
| 9 | `09-customers.png` | `/customers` and a customer detail page | List + booking history |
| 10 | `10-owners.png` | `/owners/<id>` | Vehicles, trip and payment history, outstanding payable |
| 11 | `11-vehicles.png` | `/vehicles` | Availability badges, current booking |
| 12 | `12-payments-receivables.png` | `/payments?tab=receivables` | Outstanding totals + export button |
| 13 | `13-reports.png` | `/reports` (Monthly) | KPI cards, chart, breakdown table, CSV export buttons |
| 14 | `14-public-tracking.png` | `/track/<booking ID>` (logged out / incognito) | Progress timeline with no private data |
| 15 | `15-mobile.png` | Dashboard on mobile | Collapsed sidebar / drawer |
| 16 | `16-tests.png` | Terminal | Output of `npm test` |

Tip: copy a booking's tracking link with the **Tracking link** button on the booking page and open it in an incognito window for screenshot 14.
