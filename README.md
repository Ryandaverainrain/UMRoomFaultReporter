# UMRoomFaultReporter

> **UM Digos College — Classroom Fault Reporter**
> A centralized fault reporting platform for UMDC students and staff.

[![Deployed on Vercel](https://img.shields.io/badge/Deployed%20on-Vercel-black?style=flat&logo=vercel)](https://umreporter.vercel.app)
[![Supabase](https://img.shields.io/badge/Backend-Supabase-3ECF8E?style=flat&logo=supabase)](https://supabase.com)
[![Vanilla JS](https://img.shields.io/badge/Frontend-Vanilla%20JS-yellow?style=flat&logo=javascript)](https://developer.mozilla.org/en-US/docs/Web/JavaScript)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

---

## 🎯 Overview

**UMRoomFaultReporter** is a full-stack web application that enables students at **University of Mindanao Digos College (UMDC)** to report classroom equipment faults (projectors, air conditioners, outlets, lighting, furniture, etc.) with photo evidence and precise location pinning. The system routes reports to maintenance staff via a real-time admin dashboard with status tracking.

> **Academic Project Notice:** This system is a student academic project developed for Information Management coursework. It is **NOT** an official application or system of UMDC.

---

## ✨ Key Features

### For Students
- **Secure Authentication** — Email OTP based login/registration with account activation flow
- **Guided Camera Flow** — Choose reference point (entrance/whiteboard) → capture photo → annotate with up to 2 arrows
- **Real-time Status Tracking** — Watch reports progress: `Reported` → `Processing` → `Completed`
- **Cross-browser Cooldown Sync** — Server-enforced 10-minute cooldown per account (configurable by admin)
- **My Reports Dashboard** — View, edit, and track your submissions

### For Administrators
- **Report Management** — Filter, search, bulk status updates, delete spam reports
- **Student Roster** — View all registered students, activation status
- **System Settings** — Configure report cooldown (1/5/10 minutes)
- **Real-time Updates** — Supabase Realtime for live status changes
- **Keyboard Shortcuts** — `1`/`2`/`3` for status, `Del` to delete

### Security & Quality
- **XSS Protection** — All user content escaped via `UMRFR.escapeHtml()`
- **RLS Policies** — Row Level Security on all tables
- **CSP Headers** — Strict Content Security Policy via Vercel
- **Server-side Cooldown** — Enforced via Supabase RPC + database policy
- **Cross-browser Cooldown Sync** — Fetches latest `submitted_at` from DB on page load

---

## 🏗️ Tech Stack

| Layer | Technology |
|-------|------------|
| **Frontend** | Vanilla HTML5, CSS3 (Custom Properties), ES6+ JavaScript |
| **Backend** | Supabase (PostgreSQL, Auth, Storage, Realtime) |
| **Hosting** | Vercel (Static) |
| **Database** | PostgreSQL with Row Level Security |
| **Auth** | Supabase Auth (Email OTP, 10-min expiry) |
| **Storage** | Supabase Storage (`fault-images` bucket) |
| **Fonts** | Poppins (Display) + Inter (Body) + JetBrains Mono (Code) |

---

## 📁 Project Structure

```
UMRoomFaultReporter/
├── css/
│   ├── design-tokens.css      # Centralized design tokens (colors, spacing, typography, motion)
│   ├── components.css         # Reusable UI components (buttons, forms, cards, modals, etc.)
│   ├── layout.css             # Grid system, containers, responsive utilities
│   ├── motion.css             # Animations, transitions, scroll reveals
│   ├── style.css              # Main stylesheet (imports above + page-specific styles)
│   ├── report.css             # Report form specific styles
│   ├── admin.css              # Admin dashboard specific styles
│   ├── student-login.css      # Student login/registration styles
│   ├── student-dashboard.css  # Student dashboard styles
│   ├── my-reports.css         # My reports page styles
│   └── camera-flow.css        # Camera flow specific styles
├── js/
│   ├── main.js                # Shared utilities (header, modal, auth guard, utilities)
│   ├── animations.js          # IntersectionObserver scroll reveals, micro-interactions
│   ├── camera.js              # Camera flow logic (getUserMedia, canvas annotation)
│   ├── report.js              # Report form logic + server-side cooldown RPC
│   ├── admin.js               # Admin dashboard logic (reports, roster, settings)
│   ├── student-login.js       # Student login/registration/activation flow
│   ├── student-dashboard.js   # Student dashboard logic
│   ├── my-reports.js          # My reports page logic (edit/delete)
│   ├── profile.js             # Profile page logic
│   └── auth.js                # Admin authentication logic
├── img/
│   └── um-logo.png
├── *.html                     # All page entry points
├── vercel.json                # Vercel deployment config (headers, rewrites, CSP)
├── database_setup.sql         # Core schema (fault_tickets, students, admins, app_settings)
├── database_accounts_setup.sql # Student accounts + auth integration
├── database_admin_roles_setup.sql # Admin roles table
├── database_add_delete_policy.sql # Delete policy for admin
└── README.md
```

---

## 🚀 Quick Start

### Prerequisites
- [Node.js](https://nodejs.org/) (for local development server)
- [Supabase Account](https://supabase.com/) (free tier)
- [Vercel Account](https://vercel.com/) (for deployment)

### 1. Clone & Install
```bash
git clone https://github.com/yourusername/UMRoomFaultReporter.git
cd UMRoomFaultReporter
# No npm install needed - vanilla JS!
```

### 2. Supabase Setup
1. Create a new Supabase project
2. Go to **SQL Editor** and run these files in order:
   - `database_setup.sql`
   - `database_accounts_setup.sql`
   - `database_admin_roles_setup.sql`
   - `database_add_delete_policy.sql`
3. Go to **Authentication → Providers → Email**
   - Set **OTP Expiry** to `600` (10 minutes)
   - Edit **Magic Link** template to show `{{ .Token }}` (the 6-digit code)
4. Go to **Storage** → Create bucket `fault-images` (public)
5. Go to **Storage → Policies** → Add policies for `fault-images`:
   - `INSERT` for `anon` and `authenticated` with `bucket_id = 'fault-images'`
   - `SELECT` for `anon` and `authenticated` with `bucket_id = 'fault-images'`
6. Copy your **Project URL** and **anon/public key** from **Settings → API**

### 3. Configure Environment
Update the Supabase credentials in all JS files (or use a build step):
```javascript
// In all JS files (main.js, report.js, admin.js, etc.)
const SUPABASE_URL = 'https://your-project.supabase.co';
const SUPABASE_ANON_KEY = 'your-anon-key';
```

### 4. Run Locally
```bash
# Using VS Code Live Server, or:
npx serve .
# Or any static server
```

### 5. Deploy to Vercel
```bash
# Push to GitHub, then import in Vercel
# Vercel auto-detects static site
# Add environment variables if using build-time injection
```

---

## 🗄️ Database Schema

### Core Tables

| Table | Purpose |
|-------|---------|
| `fault_tickets` | Core reports with photo, location, status, student reference |
| `students` | Student roster with UMDC email, activation status, Supabase user link |
| `admins` | Admin user IDs for dashboard access |
| `app_settings` | Configurable settings (e.g., `report_cooldown_minutes`) |

### Key Columns (fault_tickets)
```sql
id UUID PRIMARY KEY
report_code TEXT UNIQUE (e.g., "UM-A1B2C")
student_user_id UUID REFERENCES auth.users(id)
reporter_type TEXT ('Student')
reporter_name TEXT
reporter_id_number TEXT (5-digit student ID)
classroom_name TEXT
equipment_name TEXT
location_in_room TEXT
issue_description TEXT
image_url TEXT
reference_point TEXT ('Nearest Exit/Entrance' | 'Whiteboard')
status TEXT ('Reported' | 'Processing' | 'Completed')
submitted_at TIMESTAMPTZ DEFAULT NOW()  -- for cooldown tracking
created_at TIMESTAMPTZ DEFAULT NOW()
```

### RLS Policies (Key Examples)
```sql
-- Students can only insert their own reports
CREATE POLICY "Students can insert own reports"
ON fault_tickets FOR INSERT TO authenticated
WITH CHECK (student_user_id = auth.uid());

-- Server-side cooldown check via RPC
CREATE POLICY "Students can insert with cooldown"
ON fault_tickets FOR INSERT TO authenticated
WITH CHECK (
  student_user_id = auth.uid()
  AND check_report_cooldown(auth.uid(), 
    (SELECT value::int FROM app_settings WHERE key = 'report_cooldown_minutes'))
);

-- Anyone can view reports
CREATE POLICY "Anyone can view reports"
ON fault_tickets FOR SELECT TO public USING (true);

-- Admins can update/delete
CREATE POLICY "Admins can update reports"
ON fault_tickets FOR UPDATE TO authenticated
USING (EXISTS (SELECT 1 FROM admins WHERE user_id = auth.uid()));
```

---

## 🔧 Configuration

### Admin Cooldown Setting
Admins can change the cooldown via the dashboard (1/5/10 minutes). The value is stored in `app_settings` with key `report_cooldown_minutes`.

### Supabase Auth Settings
- **OTP Expiry**: 600 seconds (10 minutes) — set in Dashboard → Authentication → Providers → Email
- **Email Template**: Edit "Magic Link" to include `{{ .Token }}` so users see the 6-digit code

### Camera Permissions
The camera flow requires HTTPS (or localhost). Ensure your deployment uses HTTPS.

---

## 🎨 Design System

The project uses a comprehensive design token system in `css/design-tokens.css`:

### Colors (UMDC Identity)
```css
--color-maroon: #7A0C1E;        /* Primary brand */
--color-maroon-dark: #5C0916;   /* Hover/active */
--color-gold: #E8B923;          /* Accent */
--color-text-primary: #1A1614;  /* Near-black */
--color-surface-0: #FFFFFF;     /* Cards, modals */
--color-surface-1: #FDFBF8;     /* Page background */
```

### Typography
```css
--font-display: 'Poppins', system-ui, sans-serif;
--font-body: 'Inter', system-ui, sans-serif;
--font-mono: 'JetBrains Mono', monospace;
```

### Spacing (8px base)
```css
--space-1: 4px;  --space-2: 8px;  --space-3: 12px;
--space-4: 16px; --space-5: 24px; --space-6: 32px;
--space-7: 48px; --space-8: 64px;
```

### Motion
```css
--duration-fast: 120ms;
--duration-base: 200ms;
--duration-slow: 320ms;
--duration-hero: 600ms;
--ease-standard: cubic-bezier(0.22, 1, 0.36, 1);
```

---

## 📱 Responsive Breakpoints

```css
--bp-sm: 480px;   /* Small phones */
--bp-md: 768px;   /* Tablets */
--bp-lg: 1024px;  /* Small laptops */
--bp-xl: 1280px;  /* Desktop */
--bp-2xl: 1536px; /* Large desktop */
```

All components are mobile-first with progressive enhancement.

---

## ♿ Accessibility

- **WCAG 2.1 AA** compliant color contrasts
- **Keyboard navigation** — All interactive elements focusable
- **Focus indicators** — Visible `:focus-visible` rings
- **ARIA labels** — All icon buttons and form fields labeled
- **Screen reader support** — Proper heading hierarchy, live regions
- **Reduced motion** — `@media (prefers-reduced-motion: reduce)` respected
- **Touch targets** — Minimum 44×44px

---

## 🔒 Security Checklist

- [x] **CSP Headers** — Configured in `vercel.json`
- [x] **HSTS** — Enabled via Vercel
- [x] **X-Frame-Options: DENY**
- [x] **X-Content-Type-Options: nosniff**
- [x] **RLS Enabled** — All tables
- [x] **XSS Prevention** — `UMRFR.escapeHtml()` on all user content
- [x] **File Upload Validation** — MIME type, size limits (5MB max)
- [x] **Rate Limiting** — Server-side cooldown via RPC + DB policy
- [x] **HTTPS Only** — Enforced by Vercel

---

## 🧪 Testing

### Local Testing
```bash
# Start local server
npx serve .

# Run Lighthouse CI
npx lighthouse http://localhost:3000 --output=json --output-path=./lighthouse-report.json
```

### Manual Testing Checklist
- [ ] Student registration → activation → login flow
- [ ] Report submission with photo + annotation
- [ ] Cooldown enforcement (same account, different browsers)
- [ ] Admin login → dashboard → status changes → delete
- [ ] Cross-browser cooldown sync
- [ ] Mobile responsiveness (390px, 768px, 1440px)
- [ ] Keyboard navigation
- [ ] Screen reader (NVDA/VoiceOver)
- [ ] Reduced motion preference

---

## 📦 Deployment

### Vercel (Recommended)
1. Push to GitHub
2. Import in Vercel
3. Vercel auto-detects static site
4. Configure custom domain if needed
5. CSP headers automatically applied via `vercel.json`

### Environment Variables (if using build-time injection)
```env
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_ANON_KEY=your-anon-key
```

---

## 📚 Academic Context

This project was developed as a **2nd Year Information Management** capstone project at **University of Mindanao Digos College (UMDC)**.

### Documentation Deliverables
- **Chapter 1** — Background, Objectives, Scope
- **Chapter 2** — Agile SDLC, Product Backlog, Architecture
- **Chapter 3** — Data Gathering, Interviews, Questionnaires
- **Chapter 4** — Current System Analysis, DFDs, Data Dictionary
- **Chapter 5** — Proposed System, ERD, UI Mockups, Module Specs

### UI Prototype Presentation
- 7-slide PowerPoint (`UMRoomFaultReporter_UI_Prototype.pptx`)
- Generated via headless Chromium screenshots

---

## 🤝 Contributing

This is an academic project, but suggestions are welcome!

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit changes (`git commit -m 'Add amazing feature'`)
4. Push to branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

---

## 📄 License

This project is licensed under the **MIT License** - see the [LICENSE](LICENSE) file for details.

---

## 🙏 Acknowledgments

- **Supabase** — For the incredible BaaS platform
- **Vercel** — For seamless static hosting
- **Google Fonts** — Poppins, Inter, JetBrains Mono
- **UM Digos College** — For the academic opportunity
- **Information Management Faculty** — For guidance and feedback

---

## 📞 Contact

**Developer:** R4rainrain (BSIT 2nd Year, UMDC)
- **GitHub:** [@R4inrain](https://github.com/R4inrain)
- **Project:** [UMRoomFaultReporter](https://github.com/R4inrain/UMRoomFaultReporter)
- **Live Demo:** [umreporter.vercel.app](https://umreporter.vercel.app)

---

> *"This is my very first website and fully functional web application! Building this system from scratch has been an amazing learning journey into the world of software development."*