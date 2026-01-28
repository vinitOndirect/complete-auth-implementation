# Node.js Auth System with JWT, Redis, and SQL (Sequelize)

This project demonstrates a secure authentication system using Node.js, Express, JWT, Redis, and Sequelize (SQL). It features robust session management, refresh/access tokens, and persistent session storage for enhanced security and scalability.

---

## Features

- **JWT Access & Refresh Tokens**
- **Session metadata in SQL (Sequelize)**
- **Token state in Redis (fast, in-memory)**
- **Device/IP/Geo tracking**
- **Secure cookie handling**
- **Rate limiting with Redis**

---

## Step-by-Step Auth Flow

### 1. Registration

- User registers with email and name.
- Password is hashed and stored in SQL (`users` table).

### 2. Login

- User submits email and password.
- If valid, two tokens are generated:
  - **Access Token** (JWT): Short-lived (15 min), used for API authentication.
  - **Refresh Token** (JWT): Long-lived (7 days), used to obtain new access tokens.
- **Refresh Token Metadata** is saved in **Redis**:
  - Key: `refresh_token:<jti>`
  - Value: `{ userId, expiresAt, revoked }`
  - **Why Redis?**
    - Fast, in-memory lookup for token revocation and expiry.
    - Allows instant invalidation (logout, security events).
- **Session Metadata** is saved in **SQL** (`sessions` table):
  - Includes: `jti`, `userId`, `device`, `ip`, `geo`, `issuedAt`, `expiresAt`, `lastUsed`, `revoked`
  - **Why SQL?**
    - Persistent, queryable session history (for audits, device management, analytics).
    - Survives Redis restarts and enables long-term tracking.
- Both tokens are set as **HTTP-only cookies**.

### 3. Accessing Protected Routes

- Client sends requests with the `accesstoken` cookie.
- Middleware verifies the access token and attaches user info to the request.

### 4. Token Refresh

- When the access token expires, the client sends the `refreshtoken` cookie to `/refresh`.
- The server:
  1. Verifies the refresh token's signature and expiry.
  2. Looks up the token in **Redis** to check if it's revoked or expired.
  3. Looks up the session in **SQL** for persistent validation.
  4. If valid, issues a new access token (and optionally a new refresh token).

### 5. Logout

- On logout, the refresh token is **revoked** in Redis and the session is marked as revoked in SQL.
- This ensures the token cannot be reused, even if it hasn't expired yet.

---

## Why Both Redis and SQL?

- **Redis**: Fast, ephemeral, ideal for real-time token state (revocation, expiry). Enables instant logout and security event handling.
- **SQL (Sequelize)**: Persistent, queryable, ideal for session history, device management, and analytics. Survives server/Redis restarts.
- **Combined**: You get both speed (for token checks) and durability (for audits and user management).

---

## Setup & Usage

1. **Clone the repo**
2. **Install dependencies**
   ```sh
   npm install
   ```
3. **Configure environment**
   - Copy `.env` and set your DB, Redis, and JWT secrets.
4. **Start Redis and your SQL database**
5. **Run the server**
   ```sh
   npm start
   ```
6. **API Endpoints**
   - `POST /api/user/register` — Register
   - `POST /api/user/login` — Login (sets cookies)
   - `POST /api/user/refresh` — Refresh tokens
   - `POST /api/user/logout` — Logout

---

## Security Notes

- All tokens are stored as **HTTP-only cookies** (not accessible to JS).
- Rate limiting is enforced using Redis.
- Passwords are hashed with bcrypt.
- Device/IP/Geo info is tracked for each session.

---

## Extending

- Add device management UI (list/revoke sessions)
- Add email verification, password reset
- Integrate with OAuth providers

---

## License

MIT
