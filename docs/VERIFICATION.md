# Verification

Run from a clean checkout with Node.js 22 or later.

```sh
npm run build
npm test
```

The 31 automated tests cover exact zatoshi amounts, ZIP 321 request encoding, testnet address checks, duplicate wallet outputs, closeout rules, wallet snapshot ordering, legacy backups, fresh TV memo references, report restore and the portable demo. Welcome-screen checks cover automatic exit, skip, replay, Escape, direct section links, reduced motion and preservation of campaign data.

| Evidence | Scope |
| --- | --- |
| Initial and next demo snapshots | Synthetic cases with the same ledger and closeout functions as testnet mode |
| Desktop Chrome | 0.01 ZEC request, sample QR and memo copy. Reconciled 0.40 to 0.50 ZEC and froze the report. |
| Final rebrand desktop Chrome review | Title, wordmark, sidebar, TV pledge identifiers and 0.40 ZEC synthetic balance checked in the rendered app; no app console errors observed. |
| Previous desktop Chrome review | Inspected the earlier loader, automatic exit, replay and skip. Applied the next snapshot and froze the committee copy. No application console errors were observed. |
| Narrow Chrome viewports | Wallet overview and activity at 320 px and 390 px, with no horizontal overflow. Opened Receive at 320 px. |
| Independent QR decode | ZBar recovered the exact demo message and testnet ZIP 321 URI from the generated matrices. |
| Manual receipt UI | Synthetic 0.01 test receipt progressed from 1 to 2 confirmations and credited once |
| Private backup UI | Browser-generated file restored the 0.01 test amount and one receipt |
| Adapter contracts | Documented RPC-shaped fixtures |
| Wallet round trip | Capture with the team’s funded testnet wallet before the deadline |
| Telegram and GitHub submission | Pending team account actions |

## Manual checks before submission

- Use the downloaded HTML from disk. Skip the welcome screen or let it finish. Verify **Synthetic demo** and the initial credit of **0.40 ZEC**.
- Use a 320 or 390 px browser viewport. Confirm the balance follows the heading, the menu is reachable, and the table and form fit or scroll locally. Enable reduced motion and check the full chart remains visible.
- In the synthetic flow, open a payment request, review the disabled close while pending, then advance the snapshot. Check exception acknowledgement before freezing.
- Open the downloaded committee report. Verify it contains **0.50 ZEC** twice, is marked synthetic, and does not include individual refs, memos, addresses or transaction IDs.
- For the testnet trial, verify the receiving wallet's amount, memo and confirmation count. Re-enter the same transaction ID at two confirmations and inspect a single credit.
