# URL Shortener Design

This document explains the system in simple terms suitable for an SDE interview.

## 1. URL Shortening Flow

1. The client sends the original URL, optional alias, and optional expiry to `POST /api/urls`.
2. Express applies security middleware and parses the request.
3. The route calls a controller, and the controller calls the URL service.
4. The service validates the URL and alias, chooses a short code, and writes a `Url` document to MongoDB.
5. The API returns the short code and complete short URL.
6. The dashboard can then list the link or open its analytics page.

The server keeps HTTP concerns in controllers and business rules in services. This makes the core behavior easier to test.

## 2. Short-Code Generation

Generated codes use `nanoid` with a length of seven characters. The alphabet contains URL-safe characters, so codes can be placed directly in a path.

Custom aliases use a stricter format: 3 to 32 letters, numbers, hyphens, or underscores. Aliases are normalized to lowercase.

## 3. Uniqueness Strategy

The service checks whether a generated code already exists before inserting it. The database also has a unique index on `shortCode`. The application check avoids most collisions; the database constraint is the final protection against races between concurrent requests.

For a collision, generation retries a limited number of times. If a custom alias collides, the API returns `409 ALIAS_IN_USE`.

## 4. Redirect Flow

1. A browser requests `GET /:shortCode`.
2. The service looks for an active, non-expired document.
3. One MongoDB `findOneAndUpdate` atomically increments `clickCount`, sets `lastClickedAt`, and appends the click event.
4. The service redirects with HTTP `302`.
5. If the code does not exist, is inactive, or has expired, the API returns a structured error instead.

The update happens before the redirect response, so a successful redirect has a recorded click.

## 5. Database Indexes

The `Url` model uses these indexes:

- Unique `shortCode`: fast redirect lookup and no duplicate generated codes.
- Unique sparse `customAlias`: optional aliases remain unique without requiring every document to have one.
- `createdAt` descending: efficient newest-first dashboard pages.
- `expiresAt`: supports expiry-oriented queries.
- `isActive`: supports active-link filtering.
- `clickEvents.timestamp`: supports future event-oriented analytics queries.

The most important hot-path index is the unique `shortCode` index because redirects are the highest-frequency operation.

## 6. Click-Counting Strategy

Click counting uses an atomic MongoDB update with `$inc` and `$set`. This avoids a read-modify-write race where two simultaneous clicks could overwrite each other.

The same update uses `$push` with `$slice: -1000`, keeping only the latest 1,000 click events inside the URL document. The stored event contains only a timestamp, referrer, and user-agent. It does not store IP addresses or other unnecessary personal data.

For a larger analytics product, click events would move into a separate collection or event stream instead of staying embedded in the URL document.

## 7. Rate Limiting

The API has a process-local rate limiter for API routes and a separate, higher limit for redirects. The limiter returns a structured `429 RATE_LIMITED` response.

Process-local memory is adequate for a single instance or a small demo. In a multi-instance deployment, the limiter should use a shared Redis store so all instances see the same counters.

## 8. Security

The main safeguards are:

- Helmet adds common HTTP security headers.
- CORS accepts only configured frontend origins.
- JSON bodies are limited to 10 KB.
- Original URLs are limited to 2,048 characters.
- Only `http:` and `https:` protocols are accepted. `javascript:`, `data:`, `file:`, `ftp:`, and all other protocols are rejected.
- Aliases and short codes use allowlisted character sets.
- Reserved aliases such as `api`, `admin`, and `health` are rejected.
- Mongoose validation and unique indexes protect the database boundary.
- Error responses do not expose internal database messages in production.
- Rate limiting reduces abuse on creation, management, and redirect endpoints.

This application redirects to user-provided destinations; it does not fetch those destinations from the server, which avoids turning the API into a server-side URL fetcher.

## 9. Pagination

`GET /api/urls` accepts `page` and `limit` query parameters. The service calculates `skip`, fetches the requested page, and counts the total in parallel.

The limit is bounded at 100 to prevent a request from loading an unreasonably large response. The response includes `page`, `limit`, `total`, `totalPages`, `hasNextPage`, and `hasPreviousPage`.

## 10. Scaling to Millions of URLs

A practical scaling path would be:

1. Keep the API stateless and run multiple Node.js instances.
2. Put a load balancer in front of the instances.
3. Keep the unique short-code index healthy and monitor its size.
4. Add Redis for hot redirects and distributed rate limiting.
5. Move click events to a separate write-optimized collection or queue.
6. Use MongoDB replica sets so reads can scale to replicas while writes remain durable.
7. Add metrics for redirect latency, cache hit rate, database latency, and error rate.
8. Use background jobs for cleanup, expired-link reporting, and analytics aggregation.

Millions of URL documents are manageable for MongoDB when the hot queries are indexed and list endpoints are paginated.

## 11. Where Redis or a Cache Fits

The most useful cache is a short-code cache:

```text
shortCode -> originalUrl, isActive, expiresAt
```

On a redirect, the API checks Redis first. A cache hit can avoid a MongoDB lookup, while a miss reads MongoDB and populates Redis. Cache entries should have a TTL no longer than the link expiry. Deletion or deactivation must invalidate the cache.

Redis can also provide a shared rate-limit counter when multiple API instances are running.

## 12. Load Balancing

The Express application is stateless. That means several identical instances can run behind a load balancer such as an application gateway or Nginx.

The load balancer can:

- Perform health checks against `/api/health`.
- Distribute HTTP requests across instances.
- Terminate TLS.
- Apply connection and request timeouts.

No sticky sessions are required because URL state lives in MongoDB and shared services, not process memory. The current in-memory rate limiter would need to move to Redis for consistent limits across instances.

## 13. Possible Database Sharding Strategy

For a very large collection, a hashed `shortCode` shard key would distribute redirect traffic evenly because short codes are random-looking. This is a good fit for point lookups.

The trade-off is that newest-first dashboard queries by `createdAt` may require scatter-gather work across shards. A separate user or tenant key could be part of the shard strategy if the product later adds accounts and most reads are user-scoped.

Click events should eventually be separated from the URL collection and partitioned by time, for example monthly buckets. Time-based partitioning makes retention and analytics aggregation easier.

## 14. Random Short-Code vs Deterministic ID

### Random short codes

Advantages:

- Harder to enumerate than sequential IDs.
- Easy to generate across multiple application instances.
- Good distribution for hashed sharding.
- Does not reveal how many URLs exist.

Trade-offs:

- Requires a uniqueness check and collision retry.
- Slightly harder to debug from the code alone.

### Deterministic IDs

A numeric database ID encoded with Base62 is compact and fast to generate.

Advantages:

- No random collision retry.
- Easy to generate from a sequence.
- Predictable storage and lookup behavior.

Trade-offs:

- Codes can be enumerated unless extra protections are added.
- They can reveal creation volume or ordering.
- Distributed generation needs a coordinated ID strategy.

This project uses random `nanoid` codes because privacy against simple enumeration and easy horizontal generation are more valuable than avoiding a small collision-check cost.
