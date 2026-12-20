# Tallyveil

**Private contribution accounting for Zcash**

**Zcash Build Weekend 2026 · Category I — Payments, Finance & Commerce**

Independent hackathon prototype; not an official product of, affiliated with, or endorsed by the Zcash Foundation.

Tallyveil is a wallet-style hackathon prototype for community fundraisers. A treasurer matches shielded payments to pledges, reviews exceptions and freezes a committee copy with two campaign totals.

**Try it now.** Download [Tallyveil.html](dist/Tallyveil.html) from the repository and open it in Chrome or Edge. Apply the next demo snapshot, select **Review closeout**, acknowledge the unmatched note and freeze the report. The synthetic campaign moves from **0.40 to 0.50 ZEC** with no wallet or network connection.

## 1. Team

| Name | Role | Responsibility for the submission |
| --- | --- | --- |
| Bibifatima | Frontend Developer | Design review, accessibility walkthrough and demo recording |
| Daniyar | Backend Developer | Ledger review, testnet evidence and GitHub release |

## 2. Project Description

A campus club or mutual-aid group needs to close a fundraiser and tell a committee how much it raised. Giving the committee the raw wallet ledger would expose individual gifts and their timing. Tallyveil keeps the detailed reconciliation on the treasurer's device.

1. Issue a pledge with a random reference in a shielded Zcash memo.
2. Import a receiving-wallet snapshot or record a receipt already visible in the receiving wallet.
3. Reconcile credited, pending, partial and unmatched receipts. Review duplicates and any amount above a pledge.
4. Freeze a totals-only committee copy. A close requires confirmed credit on three references, zero matched pending credit, and acknowledgement of unmatched or excess amounts.

The closeout is the distinction. Checkout products help accept a payment. The committee workflow answers what can be shared after an entire campaign closes.

## 3. Zcash Integration

The app builds single-recipient [ZIP 321 payment links](https://zips.z.cash/zip-0321) with a Base64url-encoded pledge reference in the shielded memo. It checks the [Unified Address](https://zips.z.cash/zip-0316) testnet prefix and Bech32m checksum. The receiving wallet decrypts the memo. The ledger credits eligible wallet evidence after two confirmations and caps recognized credit at each pledge amount.

| Party | Information available |
| --- | --- |
| Payer | The payment request they receive and their own wallet history |
| Recipient/treasurer | The receiving wallet's records and the private pledge ledger |
| Committee | Total pledged, confirmed credit, evidence type and confirmation policy |

Zcash shields transaction details when the sender uses an appropriate shielded source and destination. The amount crossing a pool boundary and wallet network metadata can still reveal information. The browser reads no keys and sends no evidence over the network. It reports its evidence source as synthetic, Zallet-imported or treasurer-entered. The downloadable copy is an operator report, with no independent blockchain verification.

## 4. Installation

- Portable build: a current Chrome or Edge browser. Open [dist/Tallyveil.html](dist/Tallyveil.html). On GitHub, select **Download raw file**.
- Source build and tests: Node.js 22 or later. No npm packages are required.
- Optional snapshot export: a compatible [Zallet](https://github.com/zcash/zallet) installation connected to a synced testnet backend with memo fetching enabled.

```sh
npm run build
npm test
```

The build embeds the original Tallyveil wordmark, animated medallion, stationary reduced-motion alternative, Inter fonts, icons, QR encoder and app code in a single offline HTML file.

## 5. Running the Project

Open `dist/Tallyveil.html`. The welcome animation is local and can be skipped with **Skip intro** or Escape. **Replay intro** plays it again without changing campaign data. The animation is skipped automatically when reduced motion is enabled or a specific section is linked. **Synthetic demo** identifies the built-in example. **Apply next demo snapshot** updates the timeline and ledger using a second fixture. A frozen sample can be reset to replay the demo.

### Testnet with Vizor

Use two fresh wallets or independent testnet accounts. Get test funds on the payer from [Fauzec](https://fauzec.com/). If installing Vizor on Windows, choose a [release](https://github.com/chainapsis/vizor-wallet/releases) with `testnet` in the installer name. Confirm both instances use testnet.

1. In **Campaign settings**, start a campaign with the receiver's `utest1…` address containing an Orchard receiver.
2. Make a pledge for `0.01` ZEC. Open the ZIP 321 request in a supported wallet or paste its address, exact memo and amount into the payer app. Send test funds from a shielded balance.
3. The QR code in an active testnet campaign carries the same ZIP 321 URI as the copyable payment link. The synthetic demo QR encodes a sample message. In the receiving wallet, open the single-output payment. In **Wallet evidence → Record a wallet payment**, enter the transaction ID, memo, received amount and confirmations. Repeat with the same transaction ID as confirmations rise.
4. One matched test payment proves the round trip. Three funded references allow a live committee copy. The built-in synthetic closeout shows the complete committee workflow if wallet evidence is limited to one payment.

### Optional Zallet snapshot

Generate an Orchard-only `utest1…` address using the local wallet. The adapter reads `z_listunifiedreceivers`, `getwalletstatus` and `z_viewtransaction`. Set `TALLYVEIL_ZALLET_BIN` or `TALLYVEIL_ZALLET_CONFIG` if the local command or config differs.

```sh
node scripts/wallet.mjs profile <utest1-address> wallet-profile.json
node scripts/wallet.mjs snapshot <utest1-address> txids.txt wallet-snapshot.json
```

Replace the address placeholder without angle brackets. List relevant receiving transaction IDs, one per line, in `txids.txt`. Include previously credited receipts when refreshing. Open the profile under **Campaign settings** and the snapshot under **Wallet evidence**. A newer snapshot replaces the previous snapshot, including corrected confirmations. Use a fresh output filename each time.

Use **Download private backup** before closing or switching campaigns. It includes the pledge ledger and the selected evidence source. Restore it only on a trusted device. The frozen report can be downloaded again after restoring a closed backup.

## 6. Testing

```sh
npm run build
npm test
```

| Check | Expected result |
| --- | --- |
| Open the portable demo | 0.40 of 0.50 ZEC credited. Three of five pledges funded. One duplicate ignored and one unmatched note excluded. |
| Open **Review closeout** | The freeze button is disabled while 0.05 ZEC is pending. |
| Apply the next snapshot | 0.50 ZEC credited and all five funded. The unmatched 0.02 ZEC remains excluded. |
| Review exclusions and freeze | Download opens a script-free report with two totals, evidence type and confirmation policy. |
| Record a live testnet payment twice as its confirmations rise | A single receipt advances from pending to credited. Its amount counts once. |

See [verification](docs/VERIFICATION.md) for run results and [submission steps](docs/SUBMISSION.md) for the two-person rehearsal.

## 7. Project Limitations

- This independent Build Weekend prototype uses testnet only. The receiving wallet holds keys and sends transactions. The recorded data in the portable sample is synthetic. The automated Zallet adapter tests use documented response fixtures.
- The wallet and treasurer supply the evidence. A receipt import cannot prove chain inclusion or detect missing wallet transactions independently. Manual receipt mode supports one incoming output per transaction.
- The browser checks a manually entered address's network/checksum envelope. The treasurer must confirm its receiver capability in their wallet. The optional Zallet profile enforces an Orchard-only receiver.
- A frozen report records a single point in time. A reorganization can affect payments after closing. If the treasurer needs to reconcile again, start a new workspace with the checked evidence and communicate the correction explicitly.
- Repeated totals and small groups can reveal information. Three references do not imply three people. The threshold and local freeze constrain routine publication. They do not provide anonymity or prevent someone from preparing another report elsewhere.
- Private backups are plaintext files. Use trusted local storage and share only the separate committee copy.

## 8. Attribution and Demo

The final Tallyveil submission develops the earlier QuietClose and Tallyveil prototypes, including an intermediate interface revision. New pledge identifiers start with `TV-` and use `tallyveil:v1:`; legacy `ZC-` and `QC-` references, memos and campaign backups remain readable. Codex provided substantial code, documentation and QA assistance. The team should describe its completed contributions in the demo and be prepared to explain the ledger logic.

Code is [MIT licensed](LICENSE). The embedded Inter subsets are covered by the included [SIL Open Font License](assets/inter-OFL.txt). The QR encoder and its license notices are in [vendor/qr-code](vendor/qr-code). The Tallyveil monogram and 3D medallion are product artwork, not a cryptocurrency or token. The optional original Blender render script is in [artwork](artwork/README.md). The earlier Earth Loader by Novaxlo was replaced and is not included in this release. The sample `utest1…` address comes from a [public Zallet example](https://github.com/zcash/zallet/issues/443) and must never receive demo funds.

- Intro: a separate 11.64-second product opening using team-provided footage and the Tallyveil 3D medallion. It does not demonstrate a real transaction.
- Telegram demo link: add the actual narrated video message link before submission.
- Hosted app: not applicable. The complete reviewable experience is the portable HTML.
