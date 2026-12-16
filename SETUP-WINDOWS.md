# SeatSync — Windows quick start (PowerShell)

Use this file while setting up the assignment. Open the extracted `event-ticket-booking` folder in VS Code. Do not merge the ZIP into an older copy.

## A. Check Node.js

Open PowerShell:

```powershell
node -v
npm -v
```

Use Node.js 22.12 or newer. If you install/update Node, close and reopen VS Code first.

## B. MongoDB Atlas

1. Create a free cluster at https://cloud.mongodb.com/.
2. Under Security → Database Access, create a database user/password.
3. Under Security → Network Access → IP Access List, add your current public IP. If there is no current-IP button, click Add IP Address and enter your public IP manually.
4. Wait for the IP entry to become Active.
5. Go to Database → Connect → Drivers → Node.js and copy the full URI.
6. Use the exact hostname after `@` and before `/`. Do not type the cluster display name as the hostname.

## C. Backend terminal (terminal 1)

From the project root (the folder containing `backend` and `frontend`):

```powershell
cd .\backend
npm install
Copy-Item .env.example .env
notepad .env
```

Set the `.env` values. Example format only:

```env
PORT=5000
MONGO_URI=mongodb+srv://DATABASE_USER:URL_ENCODED_PASSWORD@cluster0.abc12.mongodb.net/seatsync?retryWrites=true&w=majority
CLIENT_ORIGIN=http://localhost:5173,http://127.0.0.1:5173
HOLD_MINUTES=2
JWT_SECRET=YOUR_PRIVATE_RANDOM_64_CHARACTER_SECRET
```

Generate the JWT secret with:

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Save `.env` with Ctrl+S. Then run:

```powershell
npm run check-config
npm run seed
npm run dev
```

Do not continue until `npm run check-config` succeeds and the backend terminal says MongoDB connected.

Check:

- http://localhost:5000/health
- http://localhost:5000/api/diagnostics
- http://localhost:5000/api/events

Diagnostics should show 3 movies, 3 theatres, 36 screenings and 2160 seats.

## D. Frontend terminal (terminal 2)

Leave terminal 1 running. Open another terminal in VS Code, from the project root:

```powershell
cd .\frontend
npm install
Copy-Item .env.example .env
notepad .env
```

Set:

```env
VITE_API_URL=http://localhost:5000/api
VITE_SOCKET_URL=http://localhost:5000
```

Save, then:

```powershell
npm run dev
```

Open the Local URL printed by Vite, usually http://localhost:5173.

## E. Verify the full application

Register a user in the browser, log out and log in again. Select a movie → DRC/INOX/PVR → showtime → number of tickets → seats → dummy payment. Use fictional values only:

- Account number: `123456789012`
- Account password: `DemoPass123`
- Amount: exact amount shown by the page

## F. Automated full-flow test (optional but recommended)

Keep backend terminal 1 and frontend terminal 2 running. Open terminal 3:

```powershell
cd .\backend
npm run smoke
```

It checks the real API/database, creates a test user, holds two seats, completes a simulated payment and verifies the booking. The final line should say `ALL SMOKE TESTS PASSED.` It creates a demo booking, so run `npm run seed` again before the presentation if you need to reset seat availability and bookings. User accounts are preserved.

## G. If MongoDB still fails

Run from the backend folder:

```powershell
npm run check-config
```

It prints the exact hostname loaded from `backend/.env` (never the password). If it prints `YOUR_CLUSTER`, edit the correct file: `backend/.env`. Copy the full Atlas URI again from Database → Connect → Drivers. The included config loader deliberately reads `.env` from the backend folder and overrides stale shell environment variables.
