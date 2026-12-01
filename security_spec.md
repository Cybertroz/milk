# Limuru Dairy Firestore Security Specification

## 1. Data Invariants
1. **Identity Integrity:** Every record in `/orders`, `/quotes`, `/farmerRequests`, `/inquiries`, `/newsletter`, and `/users` must belong to a verified Firebase Auth user (`request.auth != null && request.auth.token.email_verified == true`), and `uid` on creation must equal `request.auth.uid`.
2. **PII Isolation:** Phone numbers, delivery addresses, and customer emails in `/users`, `/orders`, `/quotes`, `/farmerRequests`, `/inquiries`, and `/newsletter` are readable (`get` and `list`) ONLY by the owning user (`resource.data.uid == request.auth.uid`) or a verified Dispatch Admin (`isAdmin()`).
3. **Immutable Ownership & Creation Timestamps:** `uid`, `orderNumber`/`quoteNumber`/`requestId`/`inquiryId`, and `createdAt` cannot be modified after creation. `createdAt == request.time` on create; `updatedAt == request.time` on create and update.
4. **Bounded Payloads:** All string fields enforce `minLength` / `maxLength` bounds; order and quote `items` arrays are strictly bounded (`1 <= items.size() <= 25`), and document IDs match `^[a-zA-Z0-9_\-]+$` up to 128 chars.
5. **Terminal State & Privilege Separation:** Customers cannot alter order `status` (`confirmed` -> `packing` -> `dispatched` -> `delivered`), `paymentStatus`, or totals after creation. Only verified Dispatch Admins (`isAdmin()`) may transition order dispatch statuses or farmer/inquiry workflows, and delivered orders are locked from non-admin modification.
6. **No Self-Assigned Admin Roles:** Users cannot create, update, or delete `/admins/{userId}` documents; only existing verified admins can inspect admin entries.

## 2. "Dirty Dozen" Attack Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Order Write:** Create `/orders/LDF-100001` with `request.auth == null`.
2. **Unverified Email Spoof:** Create `/orders/LDF-100002` with `email_verified: false`.
3. **UID Impersonation:** Signed-in user `alice` creates `/orders/LDF-100003` with `uid: "bob"`.
4. **Shadow Ghost Field:** User `alice` creates `/orders/LDF-100004` injecting extra field `isAdminApproved: true`.
5. **Client-Spoofed Timestamp:** User `alice` creates `/orders/LDF-100005` with `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`.
6. **Non-Owner PII Read:** User `bob` calls `get` on `/orders/LDF-100001` owned by `alice`.
7. **Unscoped Collection List:** User `bob` runs `collection('orders')` query without `where('uid', '==', bob.uid)`.
8. **Customer Status Escalation:** User `alice` updates her own `/orders/LDF-100001` to set `status: "delivered"` or `paymentStatus: "paid"`.
9. **ID Poisoning:** User `alice` creates `/orders/../../admin_hack` or a 300-character document ID.
10. **Array Exhaustion:** User `alice` creates an order with 30 line items (`items.size() > 25`) or 0 items.
11. **Self-Admin Escalation:** User `bob` tries to write `/admins/bob` with `role: "super_admin"`.
12. **Admin Email Spoof Without Verification:** User sends token claiming `email: "nduurapeter@gmail.com"` with `email_verified: false` to list all orders.
