# MediVault
**Your Personal Health Record, Vitals Tracker & Doctor-Ready Summary Vault**

🌐 **Live Web App & Compliance Portal:** [https://medivault-web.vercel.app](https://medivault-web.vercel.app)

---

## Why I Built MediVault

Across India and much of the world, millions of patients managing chronic conditions—hypertension, diabetes, thyroid disorders, cholesterol, and more—still arrive at clinic visits carrying loose folders of paper prescriptions, unindexed lab PDFs scattered across chat apps, and handwritten logs that rarely capture multi-week patterns. During a 10-minute consultation, doctors are often forced to adjust medications without reliable longitudinal context.

**MediVault** was built to solve that gap for everyday patients and families:

- **Local-First Privacy by Design:** Your medical history, chronic conditions, and daily vital readings stay fast, private, and stored locally on your device—even inside clinics or areas with poor cellular reception.
- **Early Visibility into Trends:** Automatic normal-range evaluation and clean interactive SVG trend charts (`7D`, `30D`, `90D`) help patients spot elevated or out-of-range patterns before they become emergencies.
- **One-Tap Doctor Readiness:** Turn weeks or months of readings and linked lab records into a structured clinical PDF or formatted HTML email summary ready for your next appointment.

---

## Key Features

### 1. Local-First Health & Vitals Tracking
- **Multi-Condition Profiles:** Track multiple chronic conditions per patient profile using preset or custom condition templates (`AddConditionDrawer` / `AddConditionModal`).
- **Single & Dual-Value Vitals:** Supports single-value metrics (Blood Glucose, Thyroid TSH, Cholesterol, Uric Acid, $\text{SpO}_2$, Body Weight) as well as dual-value metrics (Systolic / Diastolic Blood Pressure).
- **Automated Status & Trend Charts:** Real-time normal, elevated, and out-of-range evaluation against target bounds with context tags (e.g., *Fasting*, *Post-Meal*, *Resting*) and interactive SVG trend charts (`WebVitalTrendChart`).

### 2. Medical Document Vault
- **Organized Clinical Records:** Attach, categorize, and preview prescriptions, lab reports, and diagnostic scans (PDFs and images) stored locally in your browser vault and linked directly to specific health conditions (`ReportsVaultTab`).

### 3. Cloud Authentication & OTP Password Recovery
- **Supabase Auth Sync:** Seamless email/password sign-up, login, session persistence, and sign-out synchronized with Supabase Authentication (`AuthScreen`).
- **6-Digit Email OTP Reset:** Secure forgotten-password recovery using a 6-digit email verification code powered by Brevo transactional email.

### 4. Doctor-Ready PDF & Automated Email Reports
- **Clinical PDF Generator:** Export clean, period-filtered clinical PDF summaries (`7d`, `30d`, `90d`, `All History`) containing patient demographics, per-condition summary statistics, tabular vital logs, and linked document records (`DoctorExportCard`).
- **Direct Doctor Email Dispatch:** Send formatted HTML clinical summaries directly to your physician or family member via Supabase Edge Functions and the Brevo Transactional Email API (`EmailDoctorCard`).

### 5. MediVault Pro (₹199 One-Time UPI Automation & Razorpay)
- **Free vs. Pro Tier:** Free accounts include up to 2 conditions, 30-day PDF exports, and 3 vault uploads. Upgrading to **MediVault Pro (₹199 one-time)** unlocks unlimited conditions, full-history PDF exports, unlimited vault storage, and direct doctor email dispatch.
- **Automated 12-Digit UPI UTR Verification:** Users pay ₹199 via UPI and submit their 12-digit UTR (`UpiUpgradeModal` + `MediVaultProCard`). An automated webhook pipeline (`verify-upi-utr` Edge Function + Gmail Apps Script / Android SMS forwarder) verifies incoming credit alerts and unlocks Pro status automatically in `pro_upgrade_requests`.
- **Razorpay Support:** Includes server-side Razorpay order creation (`create-razorpay-order`) and HMAC-SHA256 payment verification (`verify-razorpay-payment`).

### 6. Built-In Legal, Privacy & Medical Disclaimer Center
- Accessible from both the **Export & Profile** screen and the **Authentication** footer (`LegalInfoSection`), providing interactive modals for:
  - **About MediVault**
  - **Privacy Policy**
  - **Terms & Refund Policy**
  - **Medical Disclaimer**
  - **Help & Support**

---

## System Architecture & Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Web Frontend** | React 18, TypeScript, Vite, Tailwind CSS, Lucide Icons, Custom SVG Charts |
| **Local Persistence** | Browser `localStorage` state engine (`medivaultStore.ts`) for vitals, conditions, medical documents, and offline-ready patient profiles |
| **Backend & Serverless** | Supabase Auth (JWT sessions), Supabase Postgres (`pro_upgrade_requests`), Supabase Edge Functions (Deno runtime) |
| **Payment Automation** | UPI 12-digit UTR webhook (`verify-upi-utr`), Google Apps Script / Android SMS Webhook Bridge, Razorpay Orders & Checkout |
| **Email & Hosting** | Brevo Transactional Email API (clinical summaries & OTP codes), Vercel Production Hosting ([medivault-web.vercel.app](https://medivault-web.vercel.app)) |

### Architecture Overview

```text
+-------------------------------------------------------------------------+
|                  MediVault Web App (React + Vite + TS)                  |
|   Dashboard · Log Vitals · Document Vault · Export & Profile · Auth     |
+--------------------+------------------------------------+---------------+
                     |                                    |
         Local-First Reads/Writes                HTTPS + Supabase Client
                     |                                    |
                     v                                    v
      +-----------------------------+     +---------------------------------+
      |   Local Browser Storage     |     |       Supabase Backend          |
      |  - Vitals & Conditions      |     |  - Supabase Auth (Users/JWT)    |
      |  - Medical Vault Index      |     |  - Postgres (pro_upgrade_reqs)  |
      |  - Patient Profile State    |     |  - Edge Functions (Deno):       |
      +-----------------------------+     |     1. send-health-report       |
                                          |     2. verify-upi-utr           |
                                          |     3. create-razorpay-order    |
                                          |     4. verify-razorpay-payment  |
                                          +-------+-----------------+-------+
                                                  |                 |
                                     Brevo API Key|                 |Webhook Secret / Razorpay
                                                  v                 v
                                      +---------------+   +-------------------+
                                      |   Brevo API   |   |  UPI Alert Bridge |
                                      | (Reports/OTP) |   | (Email / SMS Hook)|
                                      +---------------+   +-------------------+
```

---

## Project Structure

```text
MediVault-web/
├── src/
│   ├── components/
│   │   ├── AddConditionDrawer.tsx      # Mobile-friendly chronic condition drawer
│   │   ├── AddConditionModal.tsx       # Preset & custom chronic condition creator
│   │   ├── AuthScreen.tsx              # Login, Sign Up & 6-digit OTP Forgot Password
│   │   ├── DashboardTab.tsx            # Overview cards, status badges & trend charts
│   │   ├── DoctorExportCard.tsx        # Period-filtered clinical PDF report generator
│   │   ├── EmailDoctorCard.tsx         # Direct HTML health summary email dispatcher
│   │   ├── LegalInfoSection.tsx        # About, Privacy, Terms, Disclaimer & Support modals
│   │   ├── MediVaultProCard.tsx        # Pro status badge & live approval polling
│   │   ├── MobileAppPreview.tsx        # Responsive app shell & bottom tab navigation
│   │   ├── RazorpayCheckoutModal.tsx   # Razorpay Checkout integration modal
│   │   ├── ReportsVaultTab.tsx         # Medical document vault (PDF & image previews)
│   │   ├── UpiUpgradeModal.tsx         # ₹199 UPI QR / ID & 12-digit UTR submission
│   │   ├── VitalTrendChart.tsx         # SVG trend chart component
│   │   ├── VitalsLogTab.tsx            # Daily single & dual vitals logger
│   │   └── WebVitalTrendChart.tsx      # Interactive web SVG trend visualization
│   ├── lib/
│   │   ├── medivaultStore.ts           # Local-first state management & clinical calculations
│   │   └── supabaseClient.ts           # Supabase client & Pro status cache helpers
│   ├── App.tsx                         # Main application state & Supabase Auth handlers
│   └── main.tsx                        # React entry point
├── supabase/
│   └── functions/
│       ├── send-health-report/         # Brevo transactional email sender
│       ├── verify-upi-utr/             # Automated 12-digit UPI UTR verification webhook
│       ├── create-razorpay-order/      # Server-side Razorpay order creator
│       └── verify-razorpay-payment/    # HMAC-SHA256 payment signature verification
├── index.html
├── package.json
├── vite.config.ts
└── README.md
```

---

## Local Setup & Deployment Guide

### Prerequisites
- **Node.js 18+** and `npm`
- A **Supabase** project with the Supabase CLI (`npx supabase`)
- A **Brevo** account for transactional emails and OTP delivery
- A **Vercel** account for web deployment

### 1. Clone & Install Dependencies
```bash
git clone https://github.com/namandugar14/MediVault.git
cd MediVault
npm install
```

### 2. Configure Environment Variables
Create a `.env` file in the project root with your public Supabase credentials:
```env
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
```

### 3. Configure Supabase Secrets & Database Permissions
Link your Supabase project and set server-side secrets:
```bash
npx supabase login
npx supabase link --project-ref your-project-ref

npx supabase secrets set \
  BREVO_API_KEY="your-brevo-api-key" \
  UPI_WEBHOOK_SECRET="your-upi-webhook-secret" \
  RAZORPAY_KEY_ID="rzp_test_xxxxxxxxxxxx" \
  RAZORPAY_KEY_SECRET="your-razorpay-key-secret"
```

Ensure `service_role` has update privileges on `public.pro_upgrade_requests` in the Supabase SQL Editor:
```sql
GRANT ALL ON TABLE public.pro_upgrade_requests TO service_role;
```

### 4. Deploy Supabase Edge Functions
```bash
npx supabase functions deploy send-health-report --no-verify-jwt
npx supabase functions deploy verify-upi-utr --no-verify-jwt
npx supabase functions deploy create-razorpay-order --no-verify-jwt
npx supabase functions deploy verify-razorpay-payment --no-verify-jwt
```

### 5. Run Locally or Deploy to Vercel
```bash
# Run local dev server
npm run dev

# Build and deploy to production
npm run build
npx vercel --prod
```

---

## Security & Compliance

- **Zero Client-Side Secrets:** `BREVO_API_KEY`, `UPI_WEBHOOK_SECRET`, `RAZORPAY_KEY_SECRET`, and `SUPABASE_SERVICE_ROLE_KEY` are stored strictly in Supabase Edge Function secrets (`Deno.env.get`) and never exposed in the client bundle.
- **Webhook Authentication:** Incoming automated UPI verification requests to `verify-upi-utr` are authenticated via the `x-webhook-secret` header before updating any pending `pro_upgrade_requests` record.
- **Local-First Health Privacy:** Vital readings and uploaded diagnostic files remain stored locally on the user's device unless explicitly exported as a PDF or emailed to a physician. Full compliance documentation (**About**, **Privacy Policy**, **Terms & Refund Policy**, **Medical Disclaimer**, and **Support**) is built directly into [https://medivault-web.vercel.app](https://medivault-web.vercel.app).

---

## License

This project is licensed under the **MIT License** — see the `LICENSE` file for details.

---

## Author & Contact

**Naman Dugar**
- **GitHub:** [@namandugar14](https://github.com/namandugar14)
- **Email:** namandugar2006@gmail.com
- **Live Portal:** [https://medivault-web.vercel.app](https://medivault-web.vercel.app)
- **Repository:** [https://github.com/namandugar14/MediVault](https://github.com/namandugar14/MediVault)
