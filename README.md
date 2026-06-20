# ✈️ Voyiq Travel Planner & Transport Management System (TMS)

A premium, full-stack Next.js web application designed to manage travelers, plan trips using advanced AI assistants, track itineraries on interactive world maps, and enforce role-based access control (RBAC). 

Whether you are an administrator managing multiple client bookings or a traveler checking your next waypoint, Voyiq provides a modern, responsive, and secure platform.

---

## 📸 Key Features

### 👤 Customer Profile Management
* **Automated Data Processing**: Dynamically calculates age from date of birth.
* **Document Management**: Upload passenger identification documents (passports, national IDs) directly to secure storage.
* **Privacy by Design**: Storage is private; documents are viewed via short-lived, encrypted, single-use signed URLs.

### 🧠 AI Trip Planner
* **Gemini Integration**: Queries advanced Gemini LLMs to generate highly detailed itineraries based on destination, traveler preferences, duration (up to 7 days), and budget.
* **Triple-Option Itinerary**: Generates three distinct travel options (e.g., *Classic Highlights*, *Hidden Treasures & Local Eats*, *Adventure & Culture*) to give clients maximum flexibility.
* **Geocoded Waypoints**: Automatically extracts latitudes, longitudes, timings, and cost estimates for every single stop.

### 🗺️ Interactive Trip Tracker
* **Real-time Map Integration**: Uses Leaflet and React Leaflet to render interactive travel paths, waypoints, and markers on a beautiful dark-themed vector map.
* **Milestone Checklists**: Allows tracking of trips day-by-day, letting operators mark stops as pending, active, or completed.
* **Copilot Chat Integration**: Includes a contextual AI assistant (Copilot) in the tracker panel to help answer questions specific to the ongoing journey.

### 🛡️ Security & Role-Based Access Control (RBAC)
* **No Signup Privilege Escalation**: Registration forms default accounts to the `user` (Traveler) role.
* **Admin-Only Management Console**: Admin credentials can only be created by existing logged-in administrators using secure, authenticated forms.
* **Protected API Endpoints**: Generative AI endpoints are protected by InsForge token authentication and in-memory rate limiters (preventing DDoS and API quota abuse).
* **Storage & Database Rules**: Enforces Row Level Security (RLS) policies on the Postgres database defined in `schema.sql`.

---

## 🛠️ Technology Stack

| Layer | Technology |
|---|---|
| **Core Framework** | Next.js 16 (App Router), React 19, TypeScript |
| **Styling & UI** | Tailwind CSS v4, Framer Motion, Lucide Icons |
| **Database & Auth** | InsForge Auth, Postgres Database |
| **Asset Storage** | InsForge Storage (Private Buckets) |
| **Mapping Engine** | Leaflet, React Leaflet (client-side dynamic loading) |
| **AI Processing** | Google Gemini API |

---

## 📁 Repository Structure

```text
├── schema.sql                # SQL database schema and RLS policies for Postgres/InsForge
├── insforge.toml             # InsForge project configurations
├── public/                   # Static public assets
└── src/
    ├── app/
    │   ├── api/
    │   │   ├── admin/
    │   │   │   └── create-admin/route.ts # Secure admin creation endpoint
    │   │   └── generate-trip/route.ts    # Secure AI Trip generation endpoint
    │   ├── globals.css       # Core custom animations, styling and scrollbars
    │   ├── layout.tsx        # Next.js root layout with modern typography
    │   └── page.tsx          # Main application dashboard, panels and client logic
    ├── components/
    │   └── MapComponent.tsx  # Dynamic client-side Leaflet mapping component
    └── lib/
        └── insforge.ts       # InsForge Client Initialization
```

---

## ⚙️ Getting Started

### Prerequisites
* Node.js (v18.x or later)
* npm, yarn, or pnpm

### 1. Clone the repository and install dependencies
```bash
git clone <repository-url>
cd TMS
npm install
```

### 2. Configure Environment Variables
Create a `.env.local` file in the root of the project and populate it with your InsForge and Google Gemini API credentials:

```ini
# InsForge Backend
NEXT_PUBLIC_INSFORGE_URL="https://your-project.ap-southeast.insforge.app"
NEXT_PUBLIC_INSFORGE_ANON_KEY="your-insforge-anon-key"

# Google Gemini API Key
GEMINI_API_KEY="your-gemini-key"
```

### 3. Deploy Database & Storage Security Rules
Database tables and Row Level Security (RLS) policies are defined in `schema.sql` and can be deployed directly to your database instance or handled by InsForge migrations.

### Administrator provisioning

Public registration always creates a traveler account. Administrators can be provisioned using secure database operations or the admin management endpoint.

### 4. Run the Development Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser to view the application.

### 5. Build for Production
```bash
npm run build
npm run start
```
