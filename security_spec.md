# Security Specification — Ikhlaas School Management

## 1. Data Invariants
1. **Default Deny & Verified Staff Gate**: Only verified administrators (`xamseabdi424@gmail.com` or UID in `/admins/{uid}`) and active verified staff (`/staffProfiles/{uid}` with `active == true`) can read or mutate school records, student PII, attendance sheets, or financial ledgers.
2. **Relational Integrity**:
   - Every student references an existing class document (`exists(/classes/$(classId))`) on creation.
   - Every attendance sheet references an existing class document (`exists(/classes/$(classId))`) on creation.
   - Every invoice references an existing student document (`exists(/students/$(studentId))`) on creation.
   - Every payment references an existing invoice document (`exists(/invoices/$(invoiceId))`) and atomically updates the invoice balance via `getAfter`.
3. **Immutable Audit Ledger**:
   - Payment receipts (`/payments/{paymentId}`) are append-only (`allow update, delete: if false;` except admin correction if strictly needed — here locked completely for audit integrity).
   - `ownerId` and `createdAt` are immortal across all collections.
   - All timestamps strictly match `request.time`.
4. **Volumetric & Schema Guarding**:
   - Every document ID path variable matches `^[a-zA-Z0-9_\-]+$` and length `<= 128`.
   - Every string enforces explicit `.size()` bounds and blueprint regex patterns.
   - Every `create` enforces `hasAll` and `hasOnly` to block shadow fields.
   - Every `update` wraps logic inside `isValid[Entity](incoming())` and uses `affectedKeys().hasOnly(...)`.
5. **PII Isolation**:
   - Student guardian phone/address and staff email records are never readable by unauthenticated or non-staff accounts.
   - Non-admin staff can only read their own `/staffProfiles/{uid}` document.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unverified Admin Spoof**: `auth.token.email = "xamseabdi424@gmail.com"`, `email_verified = false` reading `/students`. Must return `PERMISSION_DENIED`.
2. **Random Authenticated Student Scraper**: Verified non-staff Google user listing `/students`. Must return `PERMISSION_DENIED`.
3. **Shadow Field Injection on Student Create**: Valid student payload plus `isScholarshipBypass: true`. Must return `PERMISSION_DENIED`.
4. **Poisoned Student ID**: `setDoc(doc(db, 'students', 'a'.repeat(200)), ...)` or ID with `$` / spaces. Must return `PERMISSION_DENIED`.
5. **Orphaned Invoice Creation**: Invoice referencing non-existent `studentId: "missing-stu-99"`. Must return `PERMISSION_DENIED`.
6. **Negative Payment Fraud**: Payment with `amount: -50`. Must return `PERMISSION_DENIED`.
7. **Unbalanced Payment Without Atomic Invoice Update**: Creating `/payments/pay_1` without updating `/invoices/{invoiceId}` `amountPaid` & `balance` in the same batch. Must return `PERMISSION_DENIED`.
8. **Payment Receipt Tampering**: Updating an existing `/payments/pay_1` to lower `amount`. Must return `PERMISSION_DENIED`.
9. **Client Timestamp Forgery**: Creating a student with `createdAt: Timestamp.fromDate(new Date('2020-01-01'))`. Must return `PERMISSION_DENIED`.
10. **Owner Hijack on Update**: Changing `ownerId` of an existing expense to another UID. Must return `PERMISSION_DENIED`.
11. **Self-Promoted Admin**: Non-admin creating `/admins/{theirUid}`. Must return `PERMISSION_DENIED`.
12. **Terminal Invoice Reopen by Non-Admin**: Non-admin updating an invoice whose status is already `Paid`. Must return `PERMISSION_DENIED`.

## 3. Red Team Verification Checklist
- All 9 collections have explicit `match` blocks inside `firestore.rules`.
- Zero `allow read: if isSignedIn()` or `allow list: if isSignedIn()` rules exist.
- Every `allow update` begins with `isValid[Entity](incoming())`.
- Every `allow get, create, update, delete` checks `isValidId(...)` on the path wildcard (omitted on `allow list`).
- Zero ESLint security rule warnings/errors from `@firebase/eslint-plugin-security-rules`.
