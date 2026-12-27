# Pocketday QA retest

The checks below use synthetic transactions in disposable profiles. No personal ledger is needed. Run the [verification commands](../README.md#verification) after building.

## Reported input bugs

| Case | Earlier behavior reproduced | Corrected behavior |
| --- | --- | --- |
| Enter `12,50` or `1,2,3` | Saved 1250 or 123 | The original text stays visible with a grouping error. No transaction is added. |
| Replace `99.99` with `12.345`, `12abc34`, `1e3` or `1234567890` | Saved the prior 99.99 | Save is disabled and Enter cannot submit the old amount. |
| Enter an invalid amount | No clear explanation | The field is marked invalid and an inline alert explains the correction. |
| Enter `1,000.50` and double-click Save | Control case | Exactly one entry for 1000.50 is recorded. |

## Functional coverage

- **Payment methods.** Save the same purchase as UPI, cash and card. Record a ₹25 UPI credit against ₹120. Monthly and yearly Insights show ₹95 net for UPI. Selecting the bar opens both entries. Check filtered CSV, method search, bank transfer on a recurring expense, wallet, other and older untagged entries.
- **Recovery.** Edit a credit and its method, delete it, reload, restore the deleted version, then restore the earlier edit and the previous ledger. Check that duplicate confirmation is explicit. The ledger retains one previous save and up to 100 recent edits and deletions combined.
- **Budgets and schedules.** Check 80%, 90% and 100% thresholds, category limits, short months, leap days and recurring catch-up. Verify that stopping a schedule preserves existing transactions.
- **Device lock.** Enable a PIN, lock, reload, reject a wrong PIN, unlock and disable it. This checks interface access. The PIN does not encrypt stored records.
- **Cloud.** A local gateway simulation and SQLite exercise separate accounts, a shared phone and laptop ledger, UPI after import, offline reconciliation, conflicting changes, session expiry and account-specific backups.
- **Volume.** Load 10,001 small sample entries, search for one, calculate totals, validate and export. Cloud storage has a byte limit, so the number of records that fit varies with record size.

## Scope and limitations

Browser checks cover Chrome layouts from 320 to 1366 pixels wide, touch input, offline reload and automated accessibility checks on six screens. The Windows self-test uses a temporary ledger. Browser emulation and desktop WebKit cannot establish behavior on every physical iPhone or Android device. The live checks cover guest behavior, the sign-in redirect and refusal of unauthenticated ledger access. End-to-end sync with real signed-in accounts remains unverified.
