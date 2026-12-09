# Security Specification — Studios Star

## 1. Data Invariants
1. **UserProfile (`/users/{userId}`)**:
   - A profile document can only be read or written by the authenticated user whose `request.auth.uid == userId`, or inspected/listed by a verified Admin (`isAdmin()`).
   - `email` is PII and never stored on public or recipient-accessible `/letters/{letterId}` or `/app_config/{configId}` documents.
   - `uid`, `createdAt`, and `planId` cannot be self-elevated by normal users: new profiles can only start with `'basico'`, and only verified Admins (`isAdmin()`) can change `planId` (`'basico' | 'pro' | 'elite'`) or `planUpdatedAt`. Users may submit `requestedPlanId` (`'pro' | 'elite'`) for admin review and edit their own `aiStyleProfile` (max 400 chars).
   - `aiVideosUsed` is an integer bounded by the user's `planId` monthly ceiling (`10` for `basico`, `100` for `pro`, `10000` for `elite`), resetting to `1` only when `aiVideosMonthKey` (`YYYY-MM`) changes or incrementing monotonically (`+1`) within the same month.
2. **RemoteLetter (`/letters/{letterId}`)**:
   - Every letter belongs to an immutable `ownerUid` matching `request.auth.uid` on creation.
   - On creation, `status` must start at `'sent'`, `openCount` must be `0`, and `firstOpenedAt` / `lastOpenedAt` must be `null`.
   - Listing letters (`list`) strictly enforces `resource.data.ownerUid == request.auth.uid || isAdmin()` so regular users cannot enumerate or scrape another user's letters.
   - Remote editing of content (`title`, `recipient`, `sender`, `letterData`) is strictly restricted to the verified owner or Admin; Admin may also reset letter open tracking (`status`, `openCount`, `firstOpenedAt`, `lastOpenedAt`, `lastReaction`).
   - Recipient acknowledgment (`status: 'opened'`, monotonic `openCount` increment of at most `+1`, `firstOpenedAt` set once, `lastOpenedAt == request.time`, optional `lastReaction`) cannot alter `ownerUid`, `letterId`, `title`, `recipient`, `sender`, `letterData`, or `createdAt`.
3. **AdminUser (`/admins/{adminUid}`)**:
   - Only verified Admins (`request.auth.token.email_verified == true` with bootstrapped primary admin email or existing `/admins/{uid}` doc) may list, create, update, or delete admin delegation records.
   - Non-admin users can only `get` their own `/admins/{uid}` document (to resolve UI admin eligibility) and cannot write or list `/admins`.
4. **AppConfig (`/app_config/{configId}`)**:
   - Single-document `get` is public (zero PII; carries announcement banner, release notes, maintenance mode, and feature toggles).
   - Listing, creating, and updating `/app_config/{configId}` are restricted strictly to verified Admins (`isAdmin()`) with strict key allowlists, string length bounds, and server timestamp (`request.time`).
5. **NequiPaymentRequest (`/nequi_payments/{paymentId}`)**:
   - Contains PII (`userEmail`, `senderPhone`), so `get` and `list` are restricted strictly to the authenticated owner (`uid == request.auth.uid`) or verified Admins (`isAdmin()`).
   - On creation, `uid` must match `request.auth.uid`, `status` must be `'pending'`, `destinationNequi` must be `'3016217435'`, `senderPhone` must match 10-digit Colombian mobile regex (`^3[0-9]{9}$`), `amountCop` must match the official price of `planId` (`10000` for `'pro'`, `25000` for `'elite'`), and `createdAt == updatedAt == request.time`.
   - Only verified Admins (`isAdmin()`) may transition a `'pending'` receipt to `'approved'` or `'rejected'`, setting `reviewedBy`, `reviewedAt == request.time`, and `updatedAt == request.time`.
6. **BotConfig (`/bot_config/{configId}`)**:
   - Single-document `get` is allowed for authenticated studio users (contains zero PII; exposes Autopilot availability and non-sensitive away message).
   - Listing, creating, and updating `/bot_config/{configId}` are strictly restricted to verified Admins (`isAdmin()`), with bounded `maxAutoApproveCop` (`0..25000`), `awayMessage` (`<= 400` chars), strict key allowlists, and `request.time`.
7. **BotApprovalLog (`/bot_logs/{logId}`)**:
   - Contains administrative audit details (`summary`, `targetId`). Reading, listing, creating, and deleting `/bot_logs/{logId}` are strictly restricted to verified Admins (`isAdmin()`).

## 2. The "Dirty Dozen+" Payloads (Rejected with `PERMISSION_DENIED`)
1. **Identity Spoofing on Create**: Creating `/letters/c_test` or `/nequi_payments/pay_test` with `ownerUid`/`uid` set to someone else.
2. **Shadow Field Injection on Create**: Creating `/letters/c_test`, `/app_config/studio`, `/bot_config/studio`, or `/nequi_payments/pay_test` with an extra undeclared field `isAdmin: true` or `promoScript: "<script>"`.
3. **Spoofed Initial Open / Approved Status**: Creating `/letters/c_test` with `status: "opened"` or `/nequi_payments/pay_test` with `status: "approved"`.
4. **Client-Forged Timestamp**: Creating or updating `/letters/c_test`, `/users/{uid}`, `/app_config/studio`, `/bot_config/studio`, `/bot_logs/{logId}`, or `/nequi_payments/{id}` with a backdated `createdAt` or `updatedAt` not equal to `request.time`.
5. **Owner Hijack on Update**: Owner or external caller attempting to change `ownerUid` or `uid` during update.
6. **Unauthorized Content Tampering**: Non-owner attempting to modify `letterData` or `title` under the recipient update branch.
7. **Open Count / Amount Manipulation**: Setting `openCount: -1` or jumping `openCount` by `+100`, or submitting `/nequi_payments/pay_test` with `planId: "elite"` and `amountCop: 100`, or setting `bot_config.maxAutoApproveCop: 999999`.
8. **Overwriting Immutable `firstOpenedAt` / Finalized Nequi Payment**: Attempting to change `firstOpenedAt` after recording or re-updating an already `approved`/`rejected` Nequi receipt.
9. **Resource Exhaustion via Oversized ID**: Targeting `/letters/`, `/users/`, `/admins/`, `/app_config/`, `/bot_config/`, `/bot_logs/`, or `/nequi_payments/` with an ID > 128 chars or containing special characters (`..`, `/`, `$`).
10. **Payload Bloat (Denial of Wallet)**: Writing `letterData.body` > 25,000 chars, `title` > 120 chars, `referenceCode` > 60 chars, `awayMessage` > 400 chars, or `app_config.releaseNotes` > 2,000 chars.
11. **Unfiltered Collection Listing**: Non-admin running `getDocs(collection(db, 'letters'))`, `getDocs(collection(db, 'nequi_payments'))`, or `getDocs(collection(db, 'bot_logs'))` without owner filter.
12. **PII Snooping**: Non-admin reading or listing another user's `/users/{otherUserId}`, `/nequi_payments/{otherPayId}`, or `/bot_logs/{logId}` document.
13. **Admin Email Spoofing**: Calling `app_config`, `bot_config`, `bot_logs`, `admins`, or `nequi_payments` admin actions with `request.auth.token.email == 'cardenasnunezluisenrique@gmail.com'` when `email_verified == false`.
14. **Self-Privilege Escalation**: Non-admin creating `/admins/{selfUid}`, writing `role: "admin"` inside `/users/{selfUid}`, modifying `/bot_config/studio`, or approving their own `/nequi_payments/{id}`.
