# CJP Janata Helpdesk — Security Specification (Phase 0 TDD)

## 1. Core Data Invariants
1. **Strict PII Isolation**: Citizen mobile numbers, email addresses, and OTP verification proofs are stored ONLY in `jh_private_contacts/{complaintId}` and are NEVER readable or listable by public clients or unauthorized roles.
2. **Whitelisted Public DTO**: Public complaint directory queries read ONLY `jh_publications/{complaintId}`, which contains strictly whitelisted non-PII fields and can only be written by verified CJP leaders holding `helpdesk_publish` permission.
3. **No Pre-Approved Citizen Submissions**: Public citizen creation in `jh_complaints` MUST strictly start in `status == 'submitted'`, `moderationStatus == 'pending'`, `isPublic == false`, with `createdAt == request.time`.
4. **Atomicity of Complaint + Private Contact + Tracking Snapshot**: `jh_private_contacts/{complaintId}` and `jh_complaints/{complaintId}/tracking/{trackingHash}` can only be created when `jh_complaints/{complaintId}` exists in the same atomic batch (`existsAfter`).
5. **Anti-IDOR Citizen Tracking**: Citizens track unapproved or approved complaints strictly via `get` on `/jh_complaints/{complaintId}/tracking/{trackingHash}` where `trackingHash` is a 64-char server-computed HMAC-SHA256 digest of `(complaintId, normalizedMobile)`. `allow list` is unconditionally `false`.
6. **Append-Only Audit Logs**: `jh_audit_logs` forbids `update` and `delete` for all principals including National Admins.
7. **Geographic & Role RBAC Enforcement**: Non-national leaders (`zone_leader`, `state_leader`, `district_leader`, `area_leader`) can only read/act on complaints matching their assigned organizational geography in `users/{uid}`.
8. **Role Escalation Prevention**: Users cannot self-assign `role` or `helpdeskPermissions` on `users/{uid}` creation or update.
9. **Attachment Quarantine**: Citizen uploads in `jh_attachments` MUST have `isPublicApproved == false` and `isResolutionEvidence == false`. Public clients can only read attachments where `isPublicApproved == true`.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **PII Blanket Read**: Unauthenticated or `member` role calling `get` or `list` on `jh_private_contacts/{complaintId}`.
2. **Pre-Approved Injection**: Public client creating `jh_complaints/{id}` with `status: "approved"`, `moderationStatus: "approved"`, or `isPublic: true`.
3. **Direct Publication Forgery**: Public client or non-publisher leader writing directly to `jh_publications/{id}`.
4. **Shadow Field Injection**: Submitting `jh_complaints/{id}` with an undocumented ghost field (`isVerifiedAdmin: true`).
5. **ID Poisoning**: Creating a complaint with a malformed ID (`../../evil` or 1.5KB string instead of `^CJP-JH-[0-9]{4}-[0-9]{6}$`).
6. **Privilege Escalation**: Regular user updating `users/{uid}` to set `role: "national_admin"` or adding `helpdesk_publish` to `helpdeskPermissions`.
7. **Email Spoofing**: Authenticated user with `email: "crosscraftedin@gmail.com"` but `email_verified: false` attempting admin writes.
8. **Audit Log Tampering**: Even a National Admin attempting `update` or `delete` on `jh_audit_logs/{logId}`.
9. **Cross-District Geographic Breach**: A `district_leader` scoped to `Guntur` attempting to update or read `jh_private_contacts` for a complaint in `Visakhapatnam`.
10. **Tracking Enumeration**: Public client executing `list` on `/jh_complaints/{id}/tracking`.
11. **Unmoderated Attachment Leak**: Public client reading `jh_attachments/{attId}` where `isPublicApproved == false`.
12. **Client Timestamp Forgery / Immortal Field Mutation**: Creating a complaint with a backdated `createdAt` (`!= request.time`), or updating `createdAt`/`complaintId`/`description` after creation.
