# Security Specification — iDrink Partner Lead Gen & Outreach Workspace

## 1. Data Invariants
1. **Identity & Ownership**: Every `/leads/{leadId}` document must carry `ownerId == request.auth.uid` on creation, and `ownerId` is immutable after creation (`incoming().ownerId == existing().ownerId`).
2. **Email Verification**: All authenticated reads/writes require `request.auth != null && request.auth.token.email_verified == true`.
3. **Master Gate Subcollection Sync**: `/leads/{leadId}/emailLogs/{logId}` documents must match the parent `leadId`, carry `ownerId == request.auth.uid`, and verify parent ownership via `get(/databases/$(database)/documents/leads/$(leadId)).data.ownerId == request.auth.uid || isAdmin()`.
4. **PII Isolation**: `/users/{userId}` documents contain user email addresses and are strictly readable only by `isOwner(userId)` or `isAdmin()`. Blanket `list` queries on `/users` are denied to non-admins.
5. **Query Enforcer**: `allow list` on `/leads` requires `resource.data.ownerId == request.auth.uid || isAdmin()`, preventing cross-user scraping.
6. **Temporal Integrity**: `createdAt` and `updatedAt` on `/users` and `/leads`, and `sentAt` on `/emailLogs`, must equal `request.time`. `createdAt` is immutable on update.
7. **Strict Keys & Action-Based Updates**: Every `create` verifies `hasAll(...) && hasOnly(...)`. Every `update` invokes `isValidLead(incoming())` / `isValidUser(incoming())` and validates `affectedKeys().hasOnly(...)` per named action.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated Lead Read/Write**: `request.auth == null` reading or writing `/leads/lead_1`.
2. **Unverified Email Write**: `request.auth.token.email_verified == false` creating `/leads/lead_2`.
3. **Cross-Owner Spoof on Create**: User A (`uid: "user_a"`) creating `/leads/lead_3` with `ownerId: "user_b"`.
4. **Shadow Field Injection on Create**: Creating `/leads/lead_4` with an extra undeclared field `isAdminApproved: true`.
5. **Shadow Update / Ghost Field**: Updating `/leads/lead_1` with `{ stage: "Contacted", internalBypass: true }`.
6. **Oversized ID Poisoning**: Creating `/leads/${'a'.repeat(300)}` or `/leads/bad$id`.
7. **1MB String Denial-of-Wallet**: Updating `/leads/lead_1` with `notes` > 4000 chars or `name` > 160 chars.
8. **Type Poisoning on Update**: Updating `/leads/lead_1` with `stage: 12345` or `verifiedFields: ["injected_invalid_field"]`.
9. **Client Timestamp Forgery**: Creating `/leads/lead_5` with backdated `createdAt` != `request.time`.
10. **Immortal Field Tampering**: Updating `/leads/lead_1` to alter `createdAt` or `ownerId`.
11. **Orphaned / Cross-Owner EmailLog**: User B attempting to write `/leads/{lead_of_A}/emailLogs/log_1` even with `ownerId: "user_b"`.
12. **User PII Enumeration / Admin Spoof**: Non-admin attempting `list` on `/users` or reading `/users/other_uid`, or spoofing `flexmontech@gmail.com` with `email_verified: false`.
