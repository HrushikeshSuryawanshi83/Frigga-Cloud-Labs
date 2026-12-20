# Code0 Usage Documentation – TempoLink

## Introduction

I used Frigga's Code0 VS Code extension during the development and review of TempoLink – Smart Transport Brokerage & Parcel Management System.

Code0 helped me understand the project architecture, analyze business logic, identify potential edge cases and investigate implementation inconsistencies.

I used it as a development assistant to support my understanding of the codebase.

---

## Activity 1: Project Architecture Analysis

**Objective:** Understand the overall architecture and implementation of the TempoLink MERN application.

**Files and areas analyzed:**
- `client/src/`
- `server/src/`
- Frontend routes and components.
- Backend routes, controllers and services.
- MongoDB models and relationships.

**Prompt given to Code0:**

Asked Code0 to inspect the actual GitHub repository and explain the project architecture, frontend components, backend APIs, database relationships and main business workflows without modifying any code.

**Code0 contribution:**

- Identified the frontend and backend folder structure.
- Explained the React frontend and Express backend architecture.
- Identified controllers, routes, services and MongoDB models.
- Explained the relationships between customers, bookings, vehicles, owners, assignments and payments.
- Described the booking, assignment, delivery and payment workflows.

**Outcome:**

Developed a clearer understanding of how the frontend communicates with the backend and how business logic is separated into backend services.

**Evidence:** Refer to the architecture analysis screenshots in `docs/screenshots/` or the relevant Code0 evidence files.

---

## Activity 2: Vehicle Matching Logic Review

**Objective:** Understand the rule-based vehicle matching implementation and identify potential edge cases.

**Files inspected by Code0:**
- `server/src/services/matchingService.js`
- Related vehicle and owner models.
- Booking controllers and services.
- `client/src/pages/bookings/AssignVehicleModal.jsx`
- `server/tests/unit/matching.test.js`

**Prompt given to Code0:**

Asked Code0 to explain vehicle eligibility filtering, matching score calculations, pickup location and route matching, capacity scoring and possible bugs without modifying code.

**Code0 contribution:**

Explained the two stages of vehicle matching:

1. Hard eligibility filtering.
2. Soft ranking using a score out of 100.

The scoring factors identified were:

| Matching factor | Maximum points |
|---|---:|
| Vehicle at pickup city | 35 |
| Full vehicle route match | 30 |
| Partial vehicle route match | 10 |
| Full owner route match | 15 |
| Partial owner route match | 5 |
| Capacity fit | 20 |

Code0 also identified potential edge cases:

- Vehicle type validation inconsistency between matching and assignment.
- Inactive-owner vehicles consuming the database fetch limit.
- The 500-vehicle query limit.
- Missing owner data.
- Capacity scoring when the required weight is zero.
- False positives caused by substring-based location matching.
- Broad partial route matching.

**Outcome:**

Understood how vehicle eligibility and weighted ranking work and identified areas requiring further investigation, particularly vehicle type validation during assignment.

**Evidence:** Vehicle matching review screenshots are included in the Code0 evidence documentation.

---

## Activity 3: Vehicle Type Validation Investigation

**Objective:** Investigate whether the assignment API independently validates the vehicle type required by a booking.

**Files requested for inspection:**
- `server/src/services/matchingService.js`
- `server/src/services/bookingService.js`
- Related booking and vehicle models.
- Existing integration tests.

**Prompt given to Code0:**

Asked Code0 to trace the complete assignment flow and determine whether a vehicle of an incorrect type could be assigned through a direct API request.

**Investigation focus:**
- Vehicle type validation during matching.
- Vehicle type validation during assignment.
- Existing integration test coverage.
- Recommended backend validation improvements.

**Status:** Investigation result and independent verification pending.

**Outcome:** To be updated after reviewing Code0's findings and checking the relevant implementation.

---

## Additional Activities

Further Code0 reviews can be documented here after they are actually completed:

- Booking lifecycle and reassignment review.
- Payment calculation and refund review.
- Testing and backend security review.

---

## Conclusion

Using Code0 helped me explore the application architecture, understand the vehicle matching algorithm and identify potential edge cases in the business logic.

I treated Code0 as an assistance tool and used its findings to guide further investigation of the actual implementation.