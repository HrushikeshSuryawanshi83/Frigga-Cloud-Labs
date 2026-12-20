# TempoLink – Smart Transport Brokerage & Parcel Management System

## 1. Project Overview

TempoLink is a MERN-stack transport brokerage and parcel management application designed to simplify the daily operations of transport brokers.

Transport brokers coordinate between customers and independent vehicle owners to arrange goods transportation. Managing customers, vehicle availability, bookings, assignments, payments and delivery updates manually can become difficult.

TempoLink provides a centralized dashboard to manage these operations, track parcel bookings, identify suitable vehicles and monitor business finances.

The application includes a rule-based vehicle matching system that ranks suitable vehicles based on availability, capacity, vehicle type, pickup location and preferred routes.

## 2. Features and Functionality

### Dashboard
- Overview of total bookings, revenue, expenses and profit.
- Booking status statistics.
- Recent business activities.

### Customer Management
- Add, update and manage customer information.
- Support individual and business customers.
- View customer booking history.

### Vehicle Owner Management
- Manage vehicle owner contact information.
- Maintain preferred routes.
- View assignment and payment history.

### Vehicle Management
- Register vehicles with their capacity and vehicle type.
- Manage vehicle location and availability.
- Track vehicle trip status.

### Parcel Booking
- Create and manage parcel bookings.
- Generate unique monthly booking IDs.
- Maintain pickup, destination and parcel details.
- Track booking status and expected delivery dates.

### Smart Vehicle Matching
- Filter vehicles based on availability, capacity and vehicle type.
- Rank eligible vehicles using a rule-based scoring algorithm.
- Consider pickup location and preferred routes.
- Display matching scores and eligibility reasons.

### Vehicle Assignment
- Assign suitable vehicles to bookings.
- Support vehicle reassignment with reasons.
- Maintain assignment history.
- Prevent conflicting vehicle assignments.

### Payment and Profit Management
- Record customer receipts and vehicle owner payments.
- Support partial payments and refunds.
- Support payment voiding with audit information.
- Track outstanding receivables and payables.
- Calculate expected and realized business profit.

### Parcel Tracking and Delivery
- Public parcel tracking using booking ID.
- Update parcel delivery status.
- Record delivery confirmation and recipient details.
- Support optional delivery proof photo uploads.

### Reports
- Daily and monthly business summaries.
- Booking and payment reports.
- Receivables and payables reports.
- CSV export functionality.

### Authentication and Security
- JWT-based authentication.
- Protected application routes.
- Password hashing using bcrypt.
- API validation and security middleware.
- Rate limiting and security headers.

## 3. Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React.js, Vite, JavaScript |
| Styling | Tailwind CSS |
| Routing | React Router |
| API Communication | Axios |
| Backend | Node.js, Express.js |
| Database | MongoDB, Mongoose |
| Authentication | JWT, bcrypt |
| Validation | Zod |
| Charts | Recharts |
| Icons | Lucide React |
| Notifications | React Hot Toast |
| Testing | Jest, Supertest |
| Development Tools | Git, GitHub, VS Code, Code0 |

## 4. Application Architecture

TempoLink follows a modular MERN architecture using npm workspaces.

### Project Structure

```text
tempolink/
│
├── client/
│   └── src/
│       ├── api/
│       ├── components/
│       ├── context/
│       ├── hooks/
│       ├── pages/
│       └── utils/
│
├── server/
│   └── src/
│       ├── config/
│       ├── controllers/
│       ├── middleware/
│       ├── models/
│       ├── routes/
│       ├── services/
│       ├── utils/
│       └── validators/
│
├── docs/
│   ├── CODE0_USAGE.md
│   ├── SCREENSHOTS.md
│   ├── screenshots/
│   └── code0-evidence/
│
├── .env.example
├── .gitignore
├── render.yaml
└── package.json
```

### Frontend Architecture

The React frontend is organized into reusable components, pages, context providers, API utilities and custom hooks.

- `App.jsx` – application routing.
- `api/` – backend API communication.
- `components/` – reusable UI and layout components.
- `context/` – authentication state management.
- `hooks/` – reusable React hooks.
- `pages/` – application screens.
- `utils/` – frontend utility functions.

### Backend Architecture

The Express backend follows a modular architecture with separation of responsibilities:

- **Routes:** Define API endpoints.
- **Controllers:** Handle incoming requests and responses.
- **Services:** Contain business logic.
- **Models:** Define MongoDB schemas and relationships.
- **Middleware:** Handle authentication, validation and security.
- **Validators:** Validate incoming data.

### Core Backend Services

| Service | Responsibility |
|---|---|
| `bookingService.js` | Booking lifecycle, assignment, reassignment and delivery |
| `matchingService.js` | Vehicle eligibility and matching scores |
| `paymentService.js` | Payments, refunds, voiding and outstanding balances |
| `dashboardService.js` | Dashboard statistics |
| `reportService.js` | Reports and CSV exports |
| `activityService.js` | Activity audit records |
| `statsService.js` | Financial and booking statistics |
| `bookingRules.js` | Booking status transition rules |

### Database Models

The application uses MongoDB and Mongoose.

Core models include:

- `User`
- `Customer`
- `VehicleOwner`
- `Vehicle`
- `Booking`
- `Assignment`
- `Payment`
- `DeliveryProof`
- `ActivityLog`
- `Counter`

These models maintain relationships between customers, bookings, vehicle owners, vehicles, assignments and payment records.

## 5. Setup and Installation

### Prerequisites

- Node.js 20 or later.
- npm.
- MongoDB Atlas account or a compatible MongoDB server.
- Git.

### Step 1: Clone the Repository

```bash
git clone https://github.com/HrushikeshSuryawanshi83/Frigga-Cloud-Labs.git

cd Frigga-Cloud-Labs
```

### Step 2: Install Dependencies

```bash
npm install
```

### Step 3: Configure Environment Variables

Copy `.env.example` to `.env` in the project root.

Configure the required environment variables, including:

```env
MONGODB_URI=your_mongodb_connection_string
JWT_SECRET=your_secure_jwt_secret
```

Refer to `.env.example` for the complete list of configuration options.

Never commit your actual `.env` file or database credentials to GitHub.

### Step 4: Seed the Database

Run the seed command:

```bash
npm run seed
```

For demonstration data, use:

```bash
npm run seed:demo
```

### Step 5: Start the Application

```bash
npm run dev
```

## 6. Running the Application

After starting the development servers:

**Frontend:**

http://localhost:5173

**Backend API:**

Runs on the configured server port.

### Available Commands

| Command | Description |
|---|---|
| `npm run dev` | Starts frontend and backend together |
| `npm run client` | Starts frontend |
| `npm run server` | Starts backend |
| `npm run build` | Builds the frontend |
| `npm run test` | Runs tests |
| `npm run seed` | Seeds the database |

## 7. Screenshots and Demonstration

The application has been tested locally. A public production deployment is not currently available.

Screenshots of the working application are included in the repository:

**[View Application Screenshots](docs/screenshots/)**

The screenshot index and descriptions are available here:

**[View Screenshots Documentation](docs/SCREENSHOTS.md)**

The screenshots demonstrate the application's interface and implemented modules, including:

- Dashboard
- Customer and vehicle management
- Booking management
- Vehicle matching and assignment
- Payment management
- Parcel tracking

To explore the complete application, follow the setup instructions and run it locally.

## 8. AI-Assisted Development Experience – Code0

I used Frigga's Code0 VS Code extension as an AI development assistant while working on TempoLink.

Code0 helped me understand the existing codebase, explore the application architecture, review business logic and investigate potential edge cases.

Rather than blindly accepting AI-generated suggestions, I used the actual source code and existing tests as references when reviewing its findings.

My experience with Code0 focused on understanding the implementation and improving my ability to analyze and debug a full-stack application.

Detailed prompts, responses, findings and verification notes are maintained in:

**[Code0 Usage Documentation](docs/CODE0_USAGE.md)**

## 9. Specific Code0 Activities

### Activity 1: Project Architecture Analysis

**Objective:** Understand the overall project structure.

- Asked Code0 to inspect the actual TempoLink repository.
- Analyzed frontend and backend folder structures.
- Identified routes, controllers, services and database models.
- Explored the relationships between the main business entities.

**Outcome:** Gained a clearer understanding of the application's architecture and business workflows.

### Activity 2: Vehicle Matching Logic Review

**Objective:** Understand how the vehicle matching algorithm works.

**Files inspected:**
- `matchingService.js`
- Related vehicle and owner models.
- Booking controllers and services.
- `AssignVehicleModal.jsx`
- Existing matching tests.

**Code0 helped investigate:**
- Vehicle eligibility filtering.
- Weighted matching score calculation.
- Pickup location matching.
- Preferred route matching.
- Capacity-based scoring.
- Potential edge cases and inconsistencies.

**Outcome:** Better understood the matching algorithm and identified areas requiring further investigation.

### Activity 3: Vehicle Type Validation Investigation

**Objective:** Investigate a possible inconsistency between vehicle matching and vehicle assignment.

- Asked Code0 to trace the assignment flow.
- Requested inspection of `matchingService.js` and `bookingService.js`.
- Asked whether a vehicle with a different type from the booking requirement could be assigned through a direct API request.
- Requested an assessment of existing integration test coverage and a recommended fix.

**Outcome:** Used the investigation to guide further examination of backend assignment validation. Refer to `docs/CODE0_USAGE.md` for the recorded investigation status and findings.

### Additional Code0 Work

Further reviews and investigations will be documented in `docs/CODE0_USAGE.md` as they are completed.

## Learning and Development

Developing TempoLink provided practical experience in:

- Building a full-stack MERN application.
- Designing and integrating REST APIs.
- Modeling business entities and relationships using MongoDB.
- Implementing JWT authentication and data validation.
- Developing a rule-based vehicle matching algorithm.
- Managing booking, assignment and payment workflows.
- Testing, debugging and reviewing application logic.
- Using AI-assisted development tools to understand and investigate a real-world codebase.

## Repository and Project Information

**Project Name:** TempoLink – Smart Transport Brokerage & Parcel Management System

**GitHub Repository:**

https://github.com/HrushikeshSuryawanshi83/Frigga-Cloud-Labs

**Live Demo:** Not currently deployed. The application can be run locally using the setup instructions above.

**Technology:** MongoDB, Express.js, React.js and Node.js.

---

*Developed as part of the Frigga Cloud Labs Software Developer Intern practical assessment.*