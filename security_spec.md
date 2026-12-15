# AniPick Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants

1. **Default Deny**: Every unmatched path under `/databases/{database}/documents` is denied for both read and write.
2. **Strict Owner Isolation (No Cross-User Access & No User Enumeration)**:
   - `/users/{userId}` allows `get`, `create`, `update`, and `delete` **only** when `request.auth != null && request.auth.uid == userId`.
   - `list` on `/users` is permanently denied (`allow list: if false;`) to prevent user enumeration.
   - Email addresses are not stored in Firestore documents; only minimal profile preferences (`displayName`, `photoURL`, `theme`, `defaultCollection`) are persisted.
3. **Master Gate (Relational Sync)**:
   - A `WatchlistItem` at `/users/{userId}/watchlist/{animeId}` cannot be created, updated, fetched, or deleted unless the parent user document `/users/{userId}` exists (`exists(/databases/$(database)/documents/users/$(userId))`).
   - Deleting a parent user profile revokes sub-resource document access synchronously.
4. **Verified Identity & Anti-Spoofing**:
   - All write operations require `request.auth != null && request.auth.token.email_verified == true`.
   - `uid` in `UserProfile` MUST equal `request.auth.uid` and `{userId}` and remain immutable after creation.
   - `ownerId` in `WatchlistItem` MUST equal `request.auth.uid` and `{userId}` and remain immutable after creation.
   - `animeId` in `WatchlistItem` MUST equal `{animeId}` and remain immutable after creation.
5. **Temporal Integrity**:
   - On `create`: `createdAt == request.time && updatedAt == request.time`.
   - On `update`: `createdAt == existing().createdAt && updatedAt == request.time`.
6. **Path Variable & Payload Size Hardening**:
   - Single-document operations validate `isValidId(userId)` and `isValidId(animeId)` (`^[a-zA-Z0-9_\-]+$`, max 128 chars).
   - Every string field enforces explicit `.size()` bounds matching `firebase-blueprint.json`.
   - Every array (`genres`, `services`) enforces `.size() <= 8` and validates index-0 element type & length.
7. **Action-Based Updates**:
   - Every `allow update` begins with `isValid[Entity](incoming())` and partitions allowed changes into named actions with `incoming().diff(existing()).affectedKeys().hasOnly([...])`.
8. **Secure List Queries**:
   - `allow list` on `/users/{userId}/watchlist/{animeId}` enforces `isSignedIn() && isOwner(userId) && resource.data.ownerId == request.auth.uid` rather than trusting client queries.

---

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return `PERMISSION_DENIED`)

1. **Identity Spoofing on User Profile Create**: User `alice` tries to create `/users/bob` with `uid: "bob"`.
2. **Unverified Email Write**: Authenticated user with `email_verified: false` tries to create their own `/users/alice` profile.
3. **Shadow Field Injection on User Profile Create**: User `alice` creates `/users/alice` with an extra field `isAdmin: true`.
4. **Cross-User Profile Read**: User `alice` tries to `get` `/users/bob`.
5. **User Collection Scraping (`list`)**: User `alice` tries to `list` `/users`.
6. **Immutable Field Tampering (`createdAt` / `uid`)**: User `alice` updates `/users/alice` attempting to alter `createdAt` or `uid`.
7. **Orphaned Subcollection Write (Master Gate Bypass)**: User `alice` tries to create `/users/alice/watchlist/frieren-beyond-journeys-end` before `/users/alice` exists.
8. **ID Poisoning / Path Traversal**: User `alice` tries to create `/users/alice/watchlist/bad$id..with.spaces` with an invalid document ID.
9. **Owner Spoofing in Watchlist Create**: User `alice` tries to create `/users/alice/watchlist/steins-gate` with `ownerId: "bob"`.
10. **Value Poisoning on Whitelisted Update Key**: User `alice` updates `notes` on an existing watchlist item with a 1,200-character string (exceeding `maxLength: 500`) or invalid `userRating: 99`.
11. **Array Exhaustion & Type Poisoning**: User `alice` creates a watchlist item with `genres` containing 15 entries or `genres: [12345]`.
12. **Client-Forged Timestamp Attack**: User `alice` creates or updates a watchlist item with a backdated client timestamp instead of `request.time`.
