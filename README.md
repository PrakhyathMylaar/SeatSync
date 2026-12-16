# SeatSync — Cinema Ticket Booking with Live Seats

SeatSync is a small full-stack cinema booking assignment built with React, Vite, Node.js, Express, MongoDB, Mongoose, JWT, bcryptjs and Socket.IO.

## What is included

- User registration and login. Passwords are bcrypt hashes; login uses a JWT.
- Three fictional demo movies: Project Orion, Echoes of Tomorrow and Chase Protocol.
- Three cinema choices: DRC, INOX and PVR.
- Four demo showtimes per movie/theatre combination (9:15 AM, 12:45 PM, 4:30 PM and 8:15 PM).
- 36 individual screenings. Each screening has six rows and ten seats (60 seats per show; 2,160 seeded seats total).
- Group booking for 1–8 people.
- Atomic temporary holds; each hold lasts two minutes by default.
- Socket.IO notifications to other browsers viewing the same screening.
- A simulated payment page. It never connects to a bank, transfers money, or stores the dummy payment password/full account number.
- A Postman collection and a real API smoke test.

> DRC, INOX and PVR are used as demo theatre names only. This project is not affiliated with those operators. All movie and show data is fictional. Use made-up payment details only.

## Requirements

- Node.js **22.12 or newer** (Node 22 LTS recommended).
- npm (included with Node.js).
- MongoDB Atlas, or another MongoDB replica-set deployment. Atlas is recommended because the checkout uses a multi-document transaction.
- VS Code.
- Postman is optional and used for API demonstration.

Check Node/npm in PowerShell:

```powershell
node -v
npm -v
```

## Important: use a fresh extracted folder

Extract this ZIP into a **new folder** instead of merging it into an older SeatSync folder. For example:

```text
Desktop\SeatSync-Final\event-ticket-booking\
```

Open the `event-ticket-booking` folder (the folder containing `backend`, `frontend` and `postman`) in VS Code.

## Step 1 — Create a MongoDB Atlas database

1. Sign in at <https://cloud.mongodb.com/>.
2. Create/select the SeatSync project and create a free cluster.
3. Under **Security → Database Access**, create a database user and password. This is a database credential, not a SeatSync website login.
4. Under **Security → Network Access → IP Access List**, add your current public IP. If Atlas does not show an “Add Current IP Address” shortcut, choose **Add IP Address** and type your public IP manually. Save and wait until the entry is Active.
5. Open **Database → Connect → Drivers**, select Node.js and copy the full connection string.

The copied URI will look similar to:

```text
mongodb+srv://DATABASE_USER:<password>@cluster0.abc12.mongodb.net/?appName=Cluster0
```

Use the exact hostname between `@` and the next `/`. Do **not** guess the hostname from the cluster's display name. Atlas hostnames normally include a cluster identifier, for example `cluster0.abc12.mongodb.net`.

To form the SeatSync URI, insert the database name `seatsync` after `.net/` and retain the retry options:

```text
mongodb+srv://DATABASE_USER:URL_ENCODED_PASSWORD@cluster0.abc12.mongodb.net/seatsync?retryWrites=true&w=majority
```

Replace every example value with your actual Atlas details. URL-encode special characters in the database password (for example `@` becomes `%40`, `#` becomes `%23`, `/` becomes `%2F`). Never paste your real password into chat or commit it to source control.

## Step 2 — Configure and install the backend (PowerShell terminal 1)

In VS Code choose **Terminal → New Terminal**. Make sure the terminal is at the project root (the folder containing `backend` and `frontend`):

```powershell
Get-Location
Get-ChildItem
```

You should see the `backend`, `frontend` and `postman` folders. Now:

```powershell
Set-Location .\backend
npm install
Copy-Item .env.example .env
notepad .env
```

In Notepad, replace the content of `backend/.env` with your own values:

```env
PORT=5000
MONGO_URI=mongodb+srv://DATABASE_USER:URL_ENCODED_PASSWORD@cluster0.abc12.mongodb.net/seatsync?retryWrites=true&w=majority
CLIENT_ORIGIN=http://localhost:5173,http://127.0.0.1:5173
HOLD_MINUTES=2
JWT_SECRET=PASTE_A_PRIVATE_RANDOM_SECRET_HERE
```

Generate a private JWT secret in another PowerShell tab (or temporarily close Notepad, run the command, then reopen it):

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Copy the generated 64-character value into `JWT_SECRET`. Do not use the example text above as your real secret. Save `.env` with **Ctrl+S** and close Notepad. Check that the filename is exactly `.env`, not `.env.txt`.

### Step 2A — Check the configuration before seeding

Still inside the `backend` folder, run:

```powershell
npm run check-config
```

This command prints the exact `.env` path and the MongoDB hostname being used, but never prints your password. For an Atlas `mongodb+srv` URI it also checks the DNS SRV record.

A successful check ends with:

```text
Atlas SRV DNS: OK
Configuration looks valid. Next run: npm run seed
```

If it says the hostname contains `YOUR_CLUSTER`, the wrong URI is still in `backend/.env`. If the hostname shown is not exactly the hostname copied from Atlas → Database → Connect → Drivers, correct the file and run `npm run check-config` again.

**Why this package handles the common stale-variable problem:** the backend now loads the `.env` file using an absolute path beside `backend/package.json` and overrides any stale `MONGO_URI` value inherited from a previous PowerShell session. You no longer have to guess which working directory dotenv is reading.

### Step 2B — Seed the demo database

Only after `npm run check-config` succeeds, run:

```powershell
npm run seed
```

Expected output:

```text
[SeatSync Seed] Using backend/.env; MongoDB host: cluster0.abc12.mongodb.net
Seed complete: 3 movies, 3 theatres, 36 shows and 2160 seats created.
```

The hostname above is an example; your actual hostname will be printed. The seed script deletes and recreates demo movies, theatres, screenings, seats and bookings. It **keeps user accounts**. Run seed once for initial setup, or again when you deliberately want to reset all demo seat availability and bookings.

### Step 2C — Start the backend

```powershell
npm run dev
```

Keep this terminal open. Expected output:

```text
[SeatSync] Connected to MongoDB.
[SeatSync] MongoDB host: cluster0.abc12.mongodb.net
[SeatSync] Backend ready at http://localhost:5000
[SeatSync] Health check: http://localhost:5000/health
[SeatSync] Data diagnostics: http://localhost:5000/api/diagnostics
```

Open these addresses in your browser:

- <http://localhost:5000/health> — should show `"status":"ok"` and `"database":"connected"`.
- <http://localhost:5000/api/diagnostics> — should show 3 movies, 3 theatres, 36 screenings and 2,160 seats, with `"seedComplete":true`.
- <http://localhost:5000/api/events> — should return a JSON array with 36 screenings, including populated movie and theatre information.

Do not start the frontend until the health and diagnostics responses are correct.

## Step 3 — Install and start the frontend (PowerShell terminal 2)

Leave backend terminal 1 running. In VS Code choose **Terminal → New Terminal**. The new terminal usually opens at the project root. Confirm with `Get-Location`, then:

```powershell
Set-Location .\frontend
npm install
Copy-Item .env.example .env
notepad .env
```

The frontend `.env` should contain:

```env
VITE_API_URL=http://localhost:5000/api
VITE_SOCKET_URL=http://localhost:5000
```

Save and close Notepad, then run:

```powershell
npm run dev
```

Open the exact **Local** URL Vite prints, normally <http://localhost:5173/>. If port 5173 is busy, Vite may use 5174; this backend allows localhost development ports automatically.

After the first setup, you can optionally double-click `START-SEATSYNC-WINDOWS.bat` from File Explorer to open both servers in separate terminal windows. Keep the two normal terminal commands above as your fallback if you need to read an error.

## Step 4 — Register and log in

1. Select **Create account**.
2. Enter full name, email, username (3–24 letters/numbers/underscores) and password (8–72 characters).
3. Click **Create account**. The application stores a bcrypt password hash and signs in the new user.
4. Log out and log back in with the same username and password to test existing-user login.

If the username or email already exists, use the Login tab instead of registering it again.

## Step 5 — Book cinema tickets

1. Choose one of the three demo movies.
2. Choose DRC, INOX or PVR.
3. Choose one of the four showtimes.
4. Select a party size from 1 to 8.
5. Click **Choose seats** and select exactly that number of available seats.
6. Click **Proceed to payment**.
7. On the simulated payment page, use fictional details, for example:
   - Account number: `123456789012`
   - Account password: `DemoPass123`
   - Amount: the exact total shown by the application.
8. Click **Pay and confirm tickets**. One booking reference is created for all selected seats.

The backend recalculates the amount from MongoDB. It confirms the booking only if every selected seat is still held by the logged-in user and the hold has not expired. The payment password is never stored and the account number is stored only in masked form. No actual payment happens.

## Step 6 — Demonstrate live seat updates

1. Open the application in a normal Chrome window and sign in as User A.
2. Open an Incognito window and sign in as User B (register a second account first if necessary).
3. Select the **same movie, theatre and showtime** in both windows.
4. User A selects a seat. User B should immediately see it as held/unavailable without refreshing.
5. User A completes the dummy payment. User B should immediately see it as booked.
6. To test expiry, hold a seat and do not pay. After two minutes it should become available again.

## Step 7 — Run the automated end-to-end smoke test

With the backend and MongoDB running, open a **third** VS Code terminal:

```powershell
Set-Location .\backend
npm run smoke
```

The smoke test performs real HTTP requests against the running backend. It checks the health endpoint, all seed counts, registration, login, JWT verification, populated event listing, 60-seat layout, two seat holds, dummy payment, booked seat status and booking history.

Expected final line:

```text
ALL SMOKE TESTS PASSED.
```

It creates a temporary test user and a real demo booking in your Atlas database. Run `npm run seed` again before your presentation if you want all seats and bookings reset. User accounts are preserved.

Backend source-level tests can also be run with:

```powershell
npm test
```

## Step 8 — Postman (optional)

1. Open Postman and click **Import**.
2. Import `postman/SeatSync.postman_collection.json` and `postman/SeatSync.postman_environment.json`.
3. Select the **SeatSync Local** environment.
4. Run the collection in order: health, register (once), login, list screenings, get a seat map, hold a seat, make dummy payment, get my bookings.

The register request creates a demo account. If that account already exists, run Login instead and continue.

## Troubleshooting

### `querySrv ENOTFOUND _mongodb._tcp.YOUR_CLUSTER.mongodb.net`

The application is still reading a placeholder hostname. From the backend folder run:

```powershell
npm run check-config
```

Read the line `MongoDB hostname being used:`. It must be the real hostname copied from Atlas Drivers, not `YOUR_CLUSTER` and not just the cluster display name. The fixed configuration loader reads the exact `backend/.env` and overrides a stale PowerShell environment variable.

### `querySrv ENOTFOUND _mongodb._tcp.<your-host>.mongodb.net`

The hostname is misspelled, truncated or not the hostname for that Atlas cluster. Copy a fresh complete URI from **Atlas → Database → Connect → Drivers**. Do not create the hostname manually.

### `Authentication failed` / `bad auth`

The database username or password is incorrect. Reset the user under **Atlas → Security → Database Access**. Update `MONGO_URI` and URL-encode special characters in the password. This is the MongoDB database account, not your SeatSync website account.

### Network timeout / IP access error

Add your current public IP under **Atlas → Security → Network Access → IP Access List**. If the current-IP shortcut is missing, choose Add IP Address and enter your public IP manually. Wait for the entry to become Active.

### `/api/events` returns an error

1. Check <http://localhost:5000/health> first. It must report `database: connected`.
2. Check <http://localhost:5000/api/diagnostics>. It must show 36 screenings and 2,160 seats.
3. Open `/api/events` again. In development, API errors now include `error` and `details`; the backend terminal also logs the route and stack/error.
4. If diagnostics show zero data, stop and run `npm run seed` from `backend`.

### `Transaction numbers are only allowed on a replica set member`

Use MongoDB Atlas or a local MongoDB replica set. A standalone local MongoDB instance cannot perform the multi-document transaction used to confirm a group booking.

### `EADDRINUSE` / port 5000 already in use

Stop the other backend terminal with Ctrl+C. If you intentionally change `PORT`, also change `VITE_API_URL` and `VITE_SOCKET_URL` in `frontend/.env` to the same backend port, then restart both servers.

### Browser says it cannot reach the backend

Keep backend terminal 1 running, check `/health`, and confirm frontend `.env` points to `http://localhost:5000/api`. Restart Vite after changing its `.env`.

### Registration says username/email already exists

Use Login with that account. The seed script intentionally preserves user accounts when resetting demo movie data.

## API endpoints

| Method | Endpoint | Purpose | Auth |
|---|---|---|---|
| GET | `/health` | Backend and database health | No |
| GET | `/api/diagnostics` | Demo collection counts | No |
| POST | `/api/auth/register` | Register a user | No |
| POST | `/api/auth/login` | Log in | No |
| GET | `/api/auth/me` | Verify current JWT | Yes |
| GET | `/api/events` | List movie screenings | No |
| GET | `/api/events/:eventId` | Screening and seat layout | Optional |
| POST | `/api/seats/:seatId/hold` | Hold one seat for two minutes | Yes |
| POST | `/api/seats/:seatId/release` | Release own held seat | Yes |
| POST | `/api/payments/dummy` | Simulate payment and confirm 1–8 held seats | Yes |
| GET | `/api/bookings/my` | Current user's booking history | Yes |

## Folder structure

```text
event-ticket-booking/
├── backend/
│   ├── config/environment.js
│   ├── middleware/auth.js
│   ├── models/                 # User, Movie, Theatre, Event, Seat, Booking
│   ├── routes/                 # Auth, events, seats, payments, bookings
│   ├── scripts/                # check-config and end-to-end smoke test
│   ├── seed/seed.js
│   ├── tests/project.test.js
│   ├── server.js
│   └── package.json
├── frontend/
│   ├── src/                    # React app, API client, Socket.IO client, styles
│   ├── .env.example
│   └── package.json
├── postman/
└── README.md
```
