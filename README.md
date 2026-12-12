# MediVault

**Your Personal Health Record & Doctor-Ready Vitals Vault**

[![Expo / React Native](https://img.shields.io/badge/Expo-React_Native-000020?logo=expo&logoColor=white)](https://expo.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Supabase](https://img.shields.io/badge/Supabase-Auth_%26_Edge_Functions-3ECF8E?logo=supabase&logoColor=white)](https://supabase.com/)
[![SQLite](https://img.shields.io/badge/SQLite-Offline--First-003B57?logo=sqlite&logoColor=white)](https://docs.expo.dev/versions/latest/sdk/sqlite/)
[![Brevo](https://img.shields.io/badge/Brevo-Transactional_Email-0B996E)](https://www.brevo.com/)
[![Razorpay](https://img.shields.io/badge/Razorpay-Payments_INR-0C2451?logo=razorpay&logoColor=white)](https://razorpay.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-0F766E.svg)](./LICENSE)

**Companion Web & Compliance Portal:** [https://medivault-web.vercel.app](https://medivault-web.vercel.app)

---

## Why I Built MediVault

Across India and much of the world, millions of patients managing chronic conditions—hypertension, diabetes, thyroid disorders, cholesterol, and more—still arrive at clinic visits carrying loose folders of paper prescriptions, unindexed lab PDFs scattered across chat apps, and handwritten logs that rarely capture multi-week patterns. During a 10-minute consultation, doctors are often forced to adjust medications without reliable longitudinal context.

**MediVault** was built to solve that gap for everyday patients and families:
- **Offline-first by design:** Your medical history and daily readings stay fast, private, and accessible on your phone—even inside clinics or rural areas with poor cellular reception.
- **Early visibility into trends:** Automatic normal-range tracking and clean trend visualizations help patients spot elevated or out-of-range patterns before they become emergencies.
- **One-tap doctor readiness:** Turn weeks or months of readings and linked lab records into a structured clinical PDF or formatted email summary ready for your next appointment.

---

## Key Features

- **Offline-First Health Tracking**
  - Local SQLite persistence (`expo-sqlite`) for multiple chronic conditions per profile.
  - Supports both **single-value** vitals (Blood Glucose, Thyroid TSH, Cholesterol, Uric Acid, SpO2, Body Weight) and **dual-value** vitals (Systolic/Diastolic Blood Pressure).
  - Automatic normal/elevated/out-of-range evaluation against condition target bounds, context tags (e.g., Fasting, Post-Meal, Resting), and interactive SVG trend charts (`7D`, `30D`, `90D`).
- **Medical Document Vault**
  - Attach, categorize, and preview prescriptions, lab reports, and diagnostic scans (PDFs and images) stored locally in a dedicated app vault and linked to specific health conditions.
- **Cloud Sync & Authentication**
  - Email/password sign-up, login, session persistence, and recovery-link password reset powered by **Supabase Auth**, automatically synced with the local patient profile.
- **Doctor-Ready PDF & Automated Email Reports**
  - Generate clean, period-filtered clinical PDF summaries (`7d`, `30d`, `90d`, `All History`) with patient demographics, per-condition statistics, tabular logs, and linked vault documents.
  - Dispatch formatted HTML health summaries directly to a doctor or family member via **Supabase Edge Functions + Brevo Transactional Email API**.
- **MediVault Pro (Razorpay Integration)**
  - End-to-end ₹299 upgrade flow tailored for India using **Razorpay Standard Checkout** inside an Expo Go-compatible `react-native-webview` modal.
  - Server-side order creation, cryptographic **HMAC-SHA256** payment signature verification, and automatic Pro activation in Supabase Auth user metadata.

---

## System Architecture & Tech Stack

| Layer | Technologies |
| --- | --- |
| **Mobile Frontend** | Expo SDK 50, React Native, Expo Router (file-based navigation), TypeScript, `react-native-svg`, `react-native-webview` |
| **Local Persistence** | `expo-sqlite` (vitals, conditions, vault index, profile), `AsyncStorage` (session & preferences), `expo-file-system` (document vault) |
| **Backend & Serverless** | Supabase Auth (JWT sessions & password recovery), Supabase Edge Functions (Deno runtime) |
| **Third-Party Integrations** | Brevo Transactional Email API (clinical summaries), Razorpay Orders & Standard Checkout (INR payments) |
| **Web Compliance Portal** | Vercel — [https://medivault-web.vercel.app](https://medivault-web.vercel.app) (Privacy Policy, Terms, Refund Policy, Contact) |

### Architecture Overview

```text
+-----------------------------------------------------------------------+
|                    MediVault Mobile App (Expo / RN)                   |
|  Dashboard · Add Vitals · Document Vault · Reports & Profile · Auth   |
+-------------------+-----------------------------------+---------------+
                    |                                   |
        Offline-First Reads/Writes           HTTPS + Supabase Bearer JWT
                    |                                   |
                    v                                   v
     +-----------------------------+     +---------------------------------+
     |   Local Device Storage      |     |       Supabase Backend          |
     |  - expo-sqlite (medivault)  |     |  - Supabase Auth (Users/JWT)    |
     |  - FileSystem Vault (PDFs)  |     |  - Edge Functions (Deno):       |
     |  - AsyncStorage             |     |     1. send-health-report       |
     +-----------------------------+     |     2. create-razorpay-order    |
                                         |     3. verify-razorpay-payment  |
                                         +-------+-----------------+-------+
                                                 |                 |
                                    Brevo API Key|                 |Razorpay Basic Auth
                                                 v                 v
                                     +---------------+   +-------------------+
                                     |   Brevo API   |   |   Razorpay API    |
                                     | (Email Send)  |   | (Orders & Verify) |
                                     +---------------+   +-------------------+
```

---

## Project Structure

```text
MediVault/
├── app/
│   ├── _layout.tsx                 # Root navigation & Supabase auth session guard
│   ├── auth.tsx                    # Login, Sign Up & Forgot Password screens
│   └── (tabs)/
│       ├── _layout.tsx             # Bottom tab bar (Dashboard, Add, Vault, Reports)
│       ├── index.tsx               # Interactive dashboard, stats & SVG trend charts
│       ├── log.tsx                 # Daily vitals logger (single & dual metrics)
│       ├── vault.tsx               # Medical document vault (PDF & image storage)
│       └── export.tsx              # MediVault Pro, automated email, PDF export & profile
├── src/
│   ├── components/
│   │   ├── AddConditionModal.tsx   # Preset & custom chronic condition creator
│   │   ├── RazorpayCheckoutModal.tsx # Expo Go WebView bridge for Razorpay Checkout
│   │   └── VitalTrendChart.tsx     # Responsive react-native-svg trend chart
│   ├── database/
│   │   └── db.ts                   # SQLite schema, migrations & CRUD helpers
│   ├── lib/
│   │   └── supabase.ts             # Supabase client with AsyncStorage persistence
│   └── utils/
│       └── pdfReport.ts            # Shared clinical HTML & PDF report generator
├── supabase/
│   └── functions/
│       ├── send-health-report/     # Authenticated Brevo transactional email sender
│       ├── create-razorpay-order/  # Server-side ₹299 Razorpay order creator
│       └── verify-razorpay-payment/# HMAC-SHA256 verification & Pro activation
├── .env.example                    # Client environment template
├── LICENSE                         # MIT License
└── README.md
```

---

## Local Setup & Deployment Guide

### Prerequisites

- Node.js 18+ and npm
- [Expo Go](https://expo.dev/go) on iOS or Android (or an emulator/simulator)
- A [Supabase](https://supabase.com/) project with the Supabase CLI installed (`npx supabase`)
- Accounts for [Brevo](https://www.brevo.com/) (transactional email) and [Razorpay](https://razorpay.com/) (test or live keys)

### 1. Clone & Install Dependencies

```bash
git clone https://github.com/namandugar14/MediVault.git
cd MediVault
npm install
```

### 2. Configure Client Environment Variables

```bash
cp .env.example .env
```

Fill in your public Supabase values in `.env`:

```env
EXPO_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
```

### 3. Set Supabase Edge Function Secrets

Link your Supabase project and store private third-party credentials strictly on the server:

```bash
npx supabase login
npx supabase link --project-ref your-project-ref

npx supabase secrets set \
  BREVO_API_KEY="your-brevo-api-key" \
  RAZORPAY_KEY_ID="rzp_test_xxxxxxxxxxxx" \
  RAZORPAY_KEY_SECRET="your-razorpay-key-secret"
```

### 4. Deploy Supabase Edge Functions

```bash
npx supabase functions deploy send-health-report --no-verify-jwt
npx supabase functions deploy create-razorpay-order --no-verify-jwt
npx supabase functions deploy verify-razorpay-payment --no-verify-jwt
```

> Each Edge Function explicitly verifies the caller's `Authorization: Bearer <token>` against Supabase Auth before executing any email or payment operation.

### 5. Run the App on Expo Go

```bash
npx expo start
```

Scan the QR code with Expo Go (Android) or the Camera app (iOS).

---

## Security & Compliance

- **Zero Client-Side Secrets:** `BREVO_API_KEY`, `RAZORPAY_KEY_SECRET`, and `SUPABASE_SERVICE_ROLE_KEY` live exclusively in Supabase Edge Function secrets (`Deno.env.get`) and are never bundled into the mobile app.
- **Authenticated Serverless Endpoints:** Every Edge Function validates the caller's Supabase Auth JWT before dispatching emails, creating payment orders, or activating Pro status.
- **Cryptographic Payment Verification:** Razorpay payments are verified server-side using Web Crypto **HMAC-SHA256** (`razorpay_order_id|razorpay_payment_id`) with constant-time comparison, plus server-side order amount and user ownership checks before unlocking `is_pro: true`.
- **Offline Privacy & Legal Policies:** Health logs and lab documents stay stored locally on the user's device unless explicitly exported or emailed. Full compliance documentation—Privacy Policy, Terms of Service, Cancellation & Refund Policy, and Contact Information—is published at **[https://medivault-web.vercel.app](https://medivault-web.vercel.app)**.

---

## License

This project is licensed under the **MIT License** — see the [LICENSE](./LICENSE) file for details.

---

## Author & Contact

**Naman Dugar**

- **GitHub:** [@namandugar14](https://github.com/namandugar14)
- **Email:** [namandugar2006@gmail.com](mailto:namandugar2006@gmail.com)
- **Web Portal:** [https://medivault-web.vercel.app](https://medivault-web.vercel.app)
- **Repository:** [https://github.com/namandugar14/MediVault](https://github.com/namandugar14/MediVault)
