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
* **NVIDIA NIM & OpenAI Integration**: Queries advanced LLMs to generate highly detailed itineraries based on destination, traveler preferences, duration (up to 7 days), and budget.
* **Triple-Option Itinerary**: Generates three distinct travel options (e.g., *Classic Highlights*, *Hidden Treasures & Local Eats*, *Adventure & Culture*) to give clients maximum flexibility.
* **Geocoded Waypoints**: Automatically extracts latitudes, longitudes, timings, and cost estimates for every single stop.

### 🗺️ Interactive Trip Tracker
* **Real-time Map Integration**: Uses Leaflet and React Leaflet to render interactive travel paths, waypoints, and markers on a beautiful dark-themed vector map.
* **Milestone Checklists**: Allows tracking of trips day-by-day, letting operators mark stops as pending, active, or completed.
* **Copilot Chat Integration**: Includes a contextual AI assistant (Copilot) in the tracker panel to help answer questions specific to the ongoing journey.

### 🛡️ Security & Role-Based Access Control (RBAC)
* **No Signup Privilege Escalation**: Registration forms default accounts to the `user` (Traveler) role.
* **Admin-Only Management Console**: Admin credentials can only be created by existing logged-in administrators using secure, authenticated forms.
* **Protected API Endpoints**: Generative AI endpoints are protected by Firebase token authentication and in-memory rate limiters (preventing DDoS and API quota abuse).
* **Storage & Database Rules**: Includes strict `firestore.rules` and `supabase_storage_rules.sql` configuration templates.

---

## 🛠️ Technology Stack

| Layer | Technology |
|---|---|
| **Core Framework** | Next.js 16 (App Router), React 19, TypeScript |
| **Styling & UI** | Tailwind CSS v4, Framer Motion, Lucide Icons |
| **Database & Auth** | Firebase Auth, Firestore Database |
| **Asset Storage** | Supabase Storage (Private Buckets) |
| **Mapping Engine** | Leaflet, React Leaflet (client-side dynamic loading) |
| **AI Processing** | OpenAI SDK, NVIDIA NIM API |

---

## 📁 Repository Structure

```text
├── firestore.rules           # Security rules for Firestore collections
├── supabase_storage_rules.sql # RLS policies and bucket configurations for Supabase Storage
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
        ├── firebaseClient.ts # Firebase Client Initialization
        └── supabaseClient.ts # Supabase Client Initialization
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
Create a `.env.local` file in the root of the project and populate it with your Firebase, Supabase, and NVIDIA API credentials:

```ini
# Firebase Client Credentials
NEXT_PUBLIC_FIREBASE_API_KEY="your-firebase-api-key"
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN="your-project.firebaseapp.com"
NEXT_PUBLIC_FIREBASE_PROJECT_ID="your-project-id"
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET="your-project.appspot.com"
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID="your-messaging-sender-id"
NEXT_PUBLIC_FIREBASE_APP_ID="your-firebase-app-id"

# Supabase Storage Credentials (for Document Uploads)
NEXT_PUBLIC_SUPABASE_URL="https://your-supabase-project.supabase.co"
NEXT_PUBLIC_SUPABASE_ANON_KEY="your-supabase-anon-key"

# NVIDIA NIM AI API Key (from build.nvidia.com)
NVIDIA_API_KEY="your-nvidia-api-key"
```

### 3. Deploy Database & Storage Security Rules
* **Firestore**: Apply the rules in `firestore.rules` directly to your Firebase Console under Firestore Rules.
* **Supabase Storage**: Run the queries in `supabase_storage_rules.sql` in the Supabase SQL Editor to make the `travel-docs` bucket private and enforce read/write permissions.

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
