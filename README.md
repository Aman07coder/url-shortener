# URL Shortener

**Full-stack link management and click analytics** · React · Express · MongoDB

[System design](DESIGN.md) · [Local setup](#setup) · [API reference](#api-documentation) · [Testing](#testing) · [CI workflow](.github/workflows/ci.yml) · [Developer](https://github.com/Aman07coder)

---

A production-style full-stack URL shortener with a React dashboard, an Express API, MongoDB persistence, click analytics, expiration support, and security-focused request handling.

## Features

- Create short URLs from valid `http` and `https` URLs.
- Generate collision-resistant short codes with `nanoid`.
- Support optional custom aliases with reserved-name and duplicate protection.
- Expire links at a requested future date.
- Redirect short codes with atomic click counting.
- Record bounded click history: timestamp, referrer, and user-agent.
- View paginated URL data and per-link analytics.
- Delete links from the dashboard.
- Protect the API with Helmet, CORS allowlisting, JSON size limits, input validation, and rate limiting.
- Responsive React pages for creation, URL management, and analytics.

## Tech Stack

- Frontend: React, Vite, React Router, Axios
- Backend: Node.js, Express.js
- Database: MongoDB, Mongoose
- Security: Helmet, CORS, express-rate-limit
- Testing: Vitest, Supertest, mongodb-memory-server

## Architecture

The client uses a shared Axios service layer. Express routes forward requests to controllers, controllers call services, and services own validation and database operations. `server/app.js` composes middleware and routes; `server/server.js` only connects to MongoDB and starts listening.

```text
React page
	-> Axios service
	-> Express route
	-> Controller
	-> Service
	-> Mongoose model
	-> MongoDB
```

## Folder Structure

```text
url shortener/
├── client/
│   ├── src/
│   │   ├── components/       Shared UI components
│   │   ├── hooks/            Data-fetching hooks
│   │   ├── pages/            Home, Dashboard, Analytics
│   │   ├── services/         Axios client and API functions
│   │   ├── utils/            Formatting and status helpers
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── styles.css
│   ├── .env.example
│   ├── index.html
│   └── package.json
├── server/
│   ├── config/               Environment and MongoDB setup
│   ├── controllers/          HTTP request/response handling
│   ├── middleware/           Async and error middleware
│   ├── models/               Mongoose schemas
│   ├── routes/               Express route definitions
│   ├── services/             URL and analytics business logic
│   ├── tests/                API integration tests
│   ├── app.js                Express application composition
│   ├── server.js             Database connection and server startup
│   ├── .env.example
│   └── package.json
├── DESIGN.md
├── package.json
└── README.md
```

## Setup

Prerequisites:

- Node.js 20 or newer
- MongoDB running locally or a MongoDB connection string

1. Copy the environment examples:

	 ```powershell
	 Copy-Item server/.env.example server/.env
	 Copy-Item client/.env.example client/.env
	 ```

2. Set `MONGODB_URI` in `server/.env`.
3. Install all dependencies:

	 ```powershell
	 npm run install:all
	 ```

## Environment Variables

### Server

| Variable | Description | Example |
| --- | --- | --- |
| `PORT` | Express listening port | `5000` |
| `MONGODB_URI` | MongoDB connection string | `mongodb://127.0.0.1:27017/url_shortener` |
| `CLIENT_URL` | Allowed frontend origin(s), comma-separated when needed | `http://localhost:5173` |
| `NODE_ENV` | Runtime mode | `development` |

### Client

| Variable | Description | Example |
| --- | --- | --- |
| `VITE_API_URL` | API base URL used by Axios | `http://localhost:5000/api` |

## Running Locally

Run both applications from the repository root:

```powershell
npm run dev
```

Or run them independently:

```powershell
npm run dev --prefix server
npm run dev --prefix client
```

- Frontend: `http://localhost:5173`
- API: `http://localhost:5000`
- Health check: `GET http://localhost:5000/api/health`

## API Documentation

All JSON API responses use a `success` property. Successful resource responses are under `data`; list responses also include `pagination`. Errors use `error.code` and `error.message`.

### Create a URL

`POST /api/urls`

```json
{
	"originalUrl": "https://example.com/articles/design",
	"customAlias": "design-notes",
	"expiresAt": "2027-01-01T00:00:00.000Z"
}
```

Returns `201 Created` with the generated `shortUrl`.

### List URLs

`GET /api/urls?page=1&limit=10`

Returns up to 100 records per request and pagination metadata:

```json
{
	"success": true,
	"data": [],
	"pagination": {
		"page": 1,
		"limit": 10,
		"total": 0,
		"totalPages": 0,
		"hasNextPage": false,
		"hasPreviousPage": false
	}
}
```

### Get, analyze, and delete a URL

```text
GET    /api/urls/:id
GET    /api/urls/:id/analytics
DELETE /api/urls/:id
```

Analytics includes `clickCount`, `createdAt`, `lastClickedAt`, `expiresAt`, `isActive`, and `clickHistory`.

### Redirect

`GET /:shortCode` atomically records the click and returns an HTTP `302` redirect to the original URL. Missing, inactive, and expired short codes return structured JSON errors.

### Common errors

| Status | Code | Meaning |
| --- | --- | --- |
| `400` | `INVALID_URL` | URL is malformed, too long, or uses an unsupported protocol |
| `400` | `INVALID_ALIAS` | Alias format is invalid |
| `400` | `INVALID_PAGINATION` | Page or limit is outside the allowed range |
| `404` | `URL_NOT_FOUND` | MongoDB record does not exist |
| `409` | `ALIAS_IN_USE` | Custom alias already exists |
| `410` | `URL_EXPIRED` | Short URL has expired |
| `429` | `RATE_LIMITED` | Request rate limit was exceeded |

## Database Schema

The `Url` collection stores:

| Field | Type | Purpose |
| --- | --- | --- |
| `originalUrl` | String | Destination URL |
| `shortCode` | String, unique | Generated code or custom alias |
| `customAlias` | String, unique sparse | Optional normalized alias |
| `createdAt` | Date | Creation timestamp |
| `expiresAt` | Date, nullable | Optional expiry timestamp |
| `clickCount` | Number | Total successful redirects |
| `lastClickedAt` | Date, nullable | Most recent redirect |
| `clickEvents` | Array | Up to 1,000 recent timestamp/referrer/user-agent events |
| `isActive` | Boolean | Whether the link is enabled |

Indexes include unique `shortCode`, unique sparse `customAlias`, `expiresAt`, `isActive`, descending `createdAt`, and `clickEvents.timestamp`.

## Example Requests

```powershell
curl.exe -X POST http://localhost:5000/api/urls `
	-H "Content-Type: application/json" `
	-d '{"originalUrl":"https://example.com","customAlias":"example"}'

curl.exe "http://localhost:5000/api/urls?page=1&limit=10"
curl.exe "http://localhost:5000/api/urls/<id>/analytics"
curl.exe -X DELETE "http://localhost:5000/api/urls/<id>"
curl.exe -i "http://localhost:5000/<shortCode>"
```

## Testing

The [CI workflow](.github/workflows/ci.yml) is configured to run the API integration suite and the production frontend build on pushes to `main` and pull requests. The API tests use an ephemeral MongoDB instance and do not require production credentials.

Run the backend integration suite:

```powershell
npm test --prefix server
```

The tests use `mongodb-memory-server`, so a local MongoDB process is not required for the test suite. The first run may download a MongoDB test binary.

Run the production client build:

```powershell
npm run build
```

For local development, start your MongoDB service before running the server, or use a hosted MongoDB connection string.

The project currently has no dedicated lint script; syntax checks are included in the development verification workflow.

See [DESIGN.md](DESIGN.md) for the system-design explanation and scaling trade-offs.
