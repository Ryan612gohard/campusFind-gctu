# CampusFind – GCTU Lost and Found System

A web-based lost-and-found platform built for **Ghana Communication Technology University (GCTU)** students, lecturers, and staff to report, search, and manage lost or found items.

## Features
- **Authentication:** User registration, sign-in, sign-out, and session-aware navigation (`auth.js`), including a password visibility toggle on login and registration forms.
- **Item Reporting:** Submit lost or found reports with field validation, character limits, and photo uploads (PNG, JPEG, WebP up to 2 MB).
- **Search & Filtering:** Live keyword search plus Lost, Found, and All filters.
- **Owner-Controlled Deletion:** Two-click confirmation flow (`deleteItem()`) to prevent accidental removals.

## Tech Stack
- **Frontend:** HTML5, CSS3, Vanilla JavaScript
- **Backend / BaaS:** Supabase (Auth, PostgreSQL, Storage)

## Project Structure
```text
├── index.html
├── login.html
├── registration.html
├── style.css
├── supabase-config.js
├── auth.js
├── script.js
├── .gitignore
└── README.md
```

## Supabase Setup
1. Create a Supabase project and configure `supabase-config.js` with your project URL and publishable/anon key.
2. Create the `public.items` table with columns for `id`, `user_id`, `name`, `description`, `location`, `type`, `image_url`, and `created_at`.
3. Enable Row Level Security (RLS) on `public.items`:
   - Public `SELECT`
   - Authenticated `INSERT` where `user_id = auth.uid()`
   - Owner-only `DELETE` where `user_id = auth.uid()`
4. Create the `item-images` storage bucket with public read access and authenticated upload access.

## Running Locally
Serve the project folder with a local static server (for example, VS Code Live Server) and open `index.html`.

## Notes & Limitations
- **Email confirmation:** Disabled in Supabase Auth so users can sign up and log in immediately without waiting for a verification email.
- Client-side Supabase configuration uses a publishable key; security relies on RLS policies.