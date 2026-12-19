# Prime Logistics website

A responsive corporate website and admin portal for Prime Logistics. Built with Node.js core modules only (no npm dependencies and no native database modules).

## Features
- Public company website with Home, About, Services, Projects/Gallery, Booking Request and Contact sections.
- Booking request form with reference numbers; submissions are **not payments or confirmed bookings**.
- Admin login and dashboard.
- Admin can review requests and change status to Pending, Approved, Declined, Confirmed or Completed.
- Admin can manage services, public company information, gallery image URLs and customer messages.
- JSON file persistence in `data/store.json`.

## Run locally
1. Install Node.js 18 or newer.
2. Copy `.env.example` to `.env` and change the admin password and session secret. The server reads this file automatically.
3. Start the app:
   ```bash
   npm start
   ```
4. Open `http://localhost:3000`.
5. Admin portal: `http://localhost:3000/admin.html`. If you edit `.env`, stop and restart the server before signing in.

The app uses environment variables when supplied by your hosting provider. The sample values in `.env.example` are for local setup only. Do not deploy with the sample admin password or session secret.

## Deployment notes
- Use a Node.js hosting service and set `npm start` as the start command.
- Set `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `SESSION_SECRET`, `NODE_ENV=production` and `PORT` in the host environment.
- Attach persistent storage for the project directory (or migrate `data/store.json` to a managed database) so bookings remain available across redeployments.
- Configure HTTPS before accepting real customer information.
- Set up backups for `data/store.json`.

## Before launch
- Confirm the final business name, phone numbers, email, address and domain with the client.
- Replace sample photography with Prime Logistics' own approved project photos.
- Add a privacy notice and booking terms.
- Configure the preferred business email/WhatsApp contact details.
- For larger-scale or multi-staff use, move JSON persistence to PostgreSQL and add individual staff accounts and audit logs.

## Important
The website is an initial functional implementation. It does not process payments, automatically guarantee availability, send email/SMS notifications, or upload image files. Admins manually review requests and communicate payment instructions. Gallery images are added using public HTTPS image URLs.


## Admin login troubleshooting (v1.2)
The server loads `.env` automatically. After changing credentials, stop the old server (Ctrl+C) and run `npm start` again. Admin sessions use signed, expiring cookies so they remain valid across server restarts until expiry. Open the admin portal from the same host and port as the website.


## Admin portal troubleshooting

Open `http://localhost:3000/admin.html` after starting the server with `npm start`.
The login and dashboard panels use the HTML `hidden` attribute; the stylesheet now
explicitly respects it so the login screen is removed after a successful sign-in.
If you changed the admin credentials, use the values in your local `.env` file.
After replacing project files, stop any old server with Ctrl+C and restart it.
