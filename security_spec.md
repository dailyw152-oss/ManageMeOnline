# Security Specification for Dr. Hasan Ali ENT

## 1. Data Invariants
- An operation must have a patient name, type, date, and a recognized package price.
- Expenses must be linked to a valid category.
- Only authenticated admins can modify settings (prices).
- Users can only read/write their own data, or we could have a multi-admin setup where all admins share data. Given "Admin panel access" and "Secure login page", I'll assume an admin-only access model for the whole app.

## 2. The "Dirty Dozen" Payloads
1. **Identity Spoofing**: Attempt to create an operation with a `createdBy` field that is not the current user's UID.
2. **Package Price Manipulation**: Attempt to create an operation with a `packagePrice` that doesn't match the current global setting (requires `get()` check).
3. **Ghost Field Update**: Attempt to add a `discount` field to an operation that isn't in the schema.
4. **Terminal State Bypass**: (If we had statuses, but currently we don't have terminal states defined yet. Let's add an 'isCompleted' status to operations). Attempt to change a completed operation.
5. **PII Leak**: Authenticated User A tries to `get` User B's profile/operations.
6. **Large Document Poisoning**: Attempt to save a 500KB string in `notes`.
7. **Negative Expense**: Attempt to save an expense with a negative amount.
8. **Future Expense**: Attempt to save an expense with a date 10 years in the future (size/range check).
9. **Settings Hijack**: Non-admin attempts to change `premiumPackagePrice`.
10. **Orphaned Expense**: Create an expense with a `categoryId` that does not exist.
11. **Mass Deletion**: Attempt to `list` and delete all operations without being the owner/admin.
12. **System Field Overwrite**: Attempt to manually set `createdAt` instead of using `request.time`.

## 3. Test Runner
(I will implement `firestore.rules.test.ts` after drafting rules).
