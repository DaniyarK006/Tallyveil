# Tallyveil · Final submission guide

**Category I — Payments, Finance & Commerce**
**Deadline Sunday, December 20, 2026 at 23:59 Kazakhstan time (UTC+5).** Aim to submit by 21:00. The form and Telegram post are two separate steps.

[Official rules and judging](https://buildz.cash/#rules) · [Submission form](https://buildz.cash/submit) · [Telegram Submission topic](https://t.me/zcashkz/595)

## What the judges should see

| Criterion | Weight | Evidence to show |
| --- | ---: | --- |
| Functionality | 30% | From a pledge request to a reconciled campaign and a downloadable committee copy. The first snapshot blocks closing. The next one credits the remaining amount. |
| Use of Zcash | 25% | A working ZIP 321 request with a shielded memo. Show the same reference in a real incoming testnet payment, then the ledger changing when that receipt reaches two confirmations. |
| Usefulness and creativity | 20% | A club treasurer handles a duplicate, an unrelated note and a late confirmation while preparing a single statement for the committee. |
| Privacy and security | 15% | Compare evidence review to the exported report. The report holds totals and provenance. The ledger holds individual references and receipt data. Explain the limitations. |
| Code and documentation | 10% | Reviewable root README, one offline file, reproducible build, and tests of receipt matching, backup restore, snapshot ordering and report redaction. |

The official rubric awards 0–5 in each area. Use of Zcash is the first tie-breaker. The sample alone does not substantiate a live send. Describe the app and its evidence accurately.

## Confirm eligibility and roles

1. **Both teammates** register separately through the event's [Luma page](https://luma.com/event/evt-be1RhNGinpKbPaJ). Preserve the exact registration emails for the form.
2. Confirm the names **Bibifatima** and **Daniyar** are how you want the team listed on GitHub. Both names and roles already appear in the README.
3. **Bibifatima** owns the recording and captions. **Daniyar** owns testnet payment verification, GitHub and the submission fields. Both should be able to explain the memo reference, confirmation threshold and closeout checks.

## Daniyar · Obtain the wallet proof

Follow the [organizer toolkit](https://buildz.cash/#toolkit) for testnet wallets and funds.

1. Download the **Vizor Testnet** installer from the [official releases](https://github.com/chainapsis/vizor-wallet/releases). On Windows select an installer with both `testnet` and `Setup.exe` in the name. Set up two independent testnet accounts or use two devices. Check both show testnet and use separate disposable wallet material.
2. Get test funds at [Fauzec](https://fauzec.com/) using the payer's shielded testnet address. Wait for the payer to sync. Use only test funds.
3. Open the real app file, then **Campaign settings → Start a testnet campaign**. Paste your own receiving `utest1…` Unified Address with an Orchard receiver. Use the receiver's wallet address and leave the profile upload empty if not using Zallet.
4. Click **Receive**, enter **0.01**, and open the payment request. Scan its ZIP 321 QR in a compatible testnet wallet or paste the fields manually. Copy the memo with **Copy memo**. In the payer wallet enter the receiving address, **0.01 TAZ** and the exact memo. Confirm the destination and send from a shielded balance.
5. In the receiving wallet, check the memo, amount, confirmations and transaction ID. In Tallyveil enter all four under **Wallet evidence → Record a wallet payment**. If the wallet is still at one confirmation, record it once, then enter the same transaction ID at two. The pledge should change from **Pending** to **Funded** just once.
6. Record the receiver showing the memo and confirmation count, followed by the funded ledger row. Keep seeds, private keys, viewing keys, unrelated wallet activity, and the private backup out of the video and repo.
7. If time allows, repeat for two other pledge references and freeze a testnet report. With one testnet payment, show the verified live pledge first and use the separately labeled synthetic campaign to demonstrate the complete close.

If the wallet cannot sync or the faucet is unavailable before the deadline, submit the reproducible synthetic flow and show the actual generated ZIP 321 request. Describe that as a prototype demonstration. Avoid claiming a live transfer.

## Bibifatima · Record a 2:10 demo

| Time | Screen action | What to say |
| --- | --- | --- |
| 0:00–0:15 | Briefly show the welcome screen and open the wallet workspace. | “A student fundraiser needs to share how much it raised. The committee can use totals. The treasurer needs the payment details to explain them.” |
| 0:15–0:39 | Open **Receive** or an existing **Request**. Point to the exact amount, memo and ZIP 321 link. | “The request puts a random pledge reference in a shielded Zcash memo. The recipient can read that memo in their wallet and match the incoming payment.” |
| 0:39–1:05 | Show the live incoming receipt if confirmed. Demonstrate one recorded transaction updating once. | “The wallet received this payment with the same memo. At two confirmations the pledge is funded. Updating this transaction does not add a second receipt.” |
| 1:05–1:36 | Show **Synthetic demo**, 0.40 credited, one unmatched note, one duplicate. Apply the next snapshot. | “In our sample campaign a top-up completes the partial pledge, and the pending payment clears. We now credit 0.50. The duplicate and unrelated receipt stay outside the total.” |
| 1:36–2:02 | **Review closeout** → acknowledge the exclusion → **Freeze committee copy** → download and open the report. | “The report the committee receives contains two amounts and their source. Individual references, addresses and transaction IDs stay in the ledger.” |
| 2:02–2:10 | Show the repository's local demo and test instructions briefly. | “You can reproduce this from the offline app and run the tests from the README.” |

Use one readable desktop window at 100% zoom and a clear voice. Watch the recording once with sound before posting. If the live recording is unavailable, say “This is our synthetic wallet sample” in that segment.

## Publish the exact revision

1. Extract `Tallyveil_Source.zip` and open the `Tallyveil` folder in PowerShell or Git Bash. Create an empty GitHub repository called `Tallyveil` in the team's account. A public repository is easiest for judges to open. For a private repo, confirm judge access using the organizer's instructions.
2. Run the build and tests. Inspect the staged files for unexpected wallet exports and confirm GitHub shows the README at the root.

```sh
npm run build
npm test
git init -b main
git add .
git diff --cached --check
git status --short
git commit -m "Build Tallyveil for Zcash Build Weekend"
git remote add origin https://github.com/OWNER/Tallyveil.git
git push -u origin main
```

3. **Bibifatima** posts the demo video, no more than 3 minutes, in the [Telegram Submission topic](https://t.me/zcashkz/595). Copy the actual video message link.
4. **Daniyar** can add the Telegram link to `README.md`, commit it and push. Copy the full commit identifier only after that final push.

```sh
git add README.md
git commit -m "Link the submission walkthrough"
git push
git rev-parse HEAD
```

5. Complete the [official form](https://buildz.cash/submit) with the video message link, submitter's name and Luma email, Kazakhstan +7 phone, university or organization, teammate's Luma email, **Payments, Finance & Commerce**, the judge-accessible HTTPS GitHub URL, and the exact full commit. Leave the challenge selector empty for this entry. Save the form's confirmation before the cutoff.

### Telegram caption

**Tallyveil · Payments, Finance & Commerce**

A private reconciliation desk for community fundraisers. Tallyveil matches shielded Zcash memo references to pledges, explains pending and excluded amounts, and freezes a two-total committee report.

Built by Bibifatima and Daniyar. The demo labels synthetic data and identifies any recorded testnet evidence. Download the portable app and reproduce the closeout from the README.

**Repository** [add the final GitHub URL]

## Final launch and demo materials

- The portable application opens with the Tallyveil wordmark and gold 3D medallion; Skip intro, Escape, Replay intro and reduced motion remain supported.
- The separate 11.64-second 3840×2160 Tallyveil intro uses the team's supplied 720p footage, composited cursor, original medallion animation and a continuous scroll of the actual portable dashboard. Use it before the narrated demonstration; the intro alone is not a hackathon submission or proof of a real transfer.
- The product is Tallyveil, an independent prototype for Zcash. Use Tallyveil as the project and repository name. Zcash remains a protocol, network and event reference only. See the [Zcash trademark policy](https://zfnd.org/zcash-trademark-policy/).
- The portable build passes 31 automated tests. Wallet transfer proof and submission are separate team actions; do not imply they are complete before verifying them.
