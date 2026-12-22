# Security Specification — Clearline Budget & Subscription Tracker

## 1. Data Invariants
1. **Owner-Only Isolation (PII & Financial Data)**: Every profile, transaction, subscription, savings goal, and category budget under `/users/{userId}` can only be read, listed, created, updated, or deleted by the authenticated user whose `request.auth.uid == userId` AND whose email is verified (`request.auth.token.email_verified == true` on all writes).
2. **Master Gate**: Subcollection creates require the parent `/users/{userId}` document to exist.
3. **Immutable Identity & Creation Timestamps**: `ownerId` and `createdAt` can never change after creation; `createdAt` must equal `request.time` on create and `updatedAt` must equal `request.time` on both create and update.
4. **Strict Schemas & Value Bounds**: All documents enforce `hasAll` + `hasOnly` on create, `affectedKeys().hasOnly(...)` on update, strict enum membership, numeric bounds (`amount > 0`), date regexes (`^\d{4}-\d{2}-\d{2}$`), month-to-date prefix consistency (`date.matches('^' + month + '-.*')`), and maximum string lengths.
5. **No Blanket Reads or Client Delegation**: Every `allow list` verifies `request.auth.uid == userId && resource.data.ownerId == request.auth.uid`.
6. **Path Variable Hardening**: Every single-document target operation (`get`, `create`, `update`, `delete`) enforces `isValidId()` matching `^[a-zA-Z0-9_\-]+$` and `<= 128` characters.

## 2. The "Dirty Dozen" Adversarial Payloads (All Must Return PERMISSION_DENIED)
1. **Cross-Tenant Read**: User B calls `get /users/userA/transactions/tx1`.
2. **Cross-Tenant List**: User B calls `list /users/userA/subscriptions`.
3. **Identity Spoofing on Create**: User A writes `ownerId: "userB"` inside `/users/userA/transactions/tx2`.
4. **Unverified Email Write**: User A with `email_verified: false` attempts to create a transaction.
5. **Shadow Field Injection (Create)**: User A includes `isAdmin: true` in `/users/userA`.
6. **Shadow Field Injection (Update)**: User A updates a savings goal with extra field `verified: true`.
7. **Immutable Field Tampering**: User A updates `ownerId` or `createdAt` on an existing subscription.
8. **Timestamp Forgery**: User A supplies a client timestamp instead of `request.time` for `createdAt` or `updatedAt`.
9. **Negative / Zero / Huge Amount Poisoning**: User A logs a transaction with `amount: -50` or `amount: 999999999`.
10. **Mismatched Date & Month**: User A creates a transaction with `date: "2026-12-05"` and `month: "2025-01"`.
11. **Oversized String / ID Poisoning**: User A writes a `description` of 500 characters or uses a 200-character document ID.
12. **Category / Enum Bypass**: User A writes a transaction with `category: "Crypto"` or a subscription with `billingCycle: "hourly"`.
