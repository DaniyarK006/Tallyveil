<div align="center">

<img src="assets/tallyveil-medallion-still.webp" width="120" alt="Tallyveil">

# Tallyveil

### Private payments. Clear totals.

Privacy-first contribution accounting built for Zcash.

![Zcash](https://img.shields.io/badge/Zcash-Testnet-F4B728?style=for-the-badge)
![Tests](https://img.shields.io/badge/Tests-31%2F31-success?style=for-the-badge)
![Node.js](https://img.shields.io/badge/Node.js-22%2B-339933?style=for-the-badge)
![License](https://img.shields.io/badge/License-MIT-8E69C5?style=for-the-badge)

**Zcash Build Weekend 2026**  
Category I — Payments, Finance & Commerce

[Launch Application](dist/Tallyveil.html) · [Documentation](docs/VERIFICATION.md) · [License](LICENSE)

</div>

---

Tallyveil helps organizations reconcile shielded contributions, resolve payment discrepancies, and generate financial reports without exposing individual donor information.

## 1. Team

| Name | Role |
|---|---|
| Bibifatima | Frontend Developer |
| Daniyar | Backend Developer |

## 2. Project Description

### The Problem

Organizations collecting cryptocurrency contributions need transparent financial reporting. However, publishing individual transactions compromises donor privacy.

Tallyveil addresses this problem by separating private payment reconciliation from aggregate financial reporting.

### Target Audience

- Community organizations
- Student associations
- Charity and fundraising campaigns
- Privacy-conscious Zcash users

### How It Works

1. Generate a shielded Zcash payment request with a unique memo reference.
2. Receive the payment through a compatible Zcash wallet.
3. Record or import wallet evidence.
4. Reconcile confirmed, pending, partial, duplicate, and unmatched payments.
5. Generate an aggregate committee report.

### System Architecture

```mermaid
flowchart LR
    A[Tallyveil] --> B[ZIP 321 Payment Request]
    B --> C[Sender Wallet]
    C --> D[Zcash Testnet]
    D --> E[Receiver Wallet]
    E --> F[Wallet Evidence]
    F --> G[Reconciliation Engine]
    G --> H[Private Ledger]
    G --> I[Committee Report]
```

## 3. Zcash Integration

Tallyveil uses Zcash shielded payments and encrypted transaction memos to connect individual contributions with local accounting records.

| Technology | Purpose |
|---|---|
| Zcash Testnet | Real testnet payment transactions |
| ZIP 321 | Payment requests and QR codes |
| ZIP 316 | Unified Address validation |
| Shielded Memo | Unique contribution references |
| Vizor | Testnet sender wallet |
| ZKool | Testnet receiving wallet |
| Zallet | Optional wallet snapshot integration |

### Testnet Validation

The team performed a real shielded testnet payment from Vizor to ZKool. The payment was reconciled in Tallyveil after confirming its wallet evidence.

- [View confirmed transaction](https://testnet.zecblock.com/tx/bd145405a0405cb24dccd06bad28946ac9ad1dec625a0f8ad833b2771775590d)
- Minimum confirmation threshold: 2 blocks.
- Payment status: Funded.

The blockchain explorer verifies transaction inclusion. The receiving wallet provides the private amount and memo evidence.

### Privacy Model

| Information | Treasurer | Committee |
|---|---|---|
| Individual payment amount | Yes | No |
| Transaction ID | Yes | No |
| Shielded memo | Yes | No |
| Aggregate campaign totals | Yes | Yes |

Tallyveil does not request private spending keys or upload wallet evidence to a centralized backend.

## 4. Installation

### Prerequisites

- Node.js 22+
- Chrome or Microsoft Edge
- A compatible Zcash Testnet wallet for live testing

### Build

```bash
npm run build
npm test
```

The application requires no external npm runtime dependencies.

## 5. Running the Project

### Quick Start

Open:

```text
dist/Tallyveil.html
```

The application runs locally without a web server.

### Testnet Workflow

1. Open Settings.
2. Create a testnet campaign.
3. Enter a shielded Unified Address.
4. Create a payment request.
5. Send test funds from a compatible wallet.
6. Record the received transaction evidence.
7. Review and freeze the committee report.

### Project Structure

```text
Tallyveil/
├── assets/
├── dist/
├── docs/
├── scripts/
├── src/
├── tests/
├── vendor/
├── LICENSE
├── package.json
└── README.md
```

## 6. Testing

Run the automated test suite:

```bash
npm test
```

| Test coverage | Status |
|---|---|
| Payment request generation | Passed |
| Unified Address validation | Passed |
| Shielded memo matching | Passed |
| Duplicate payment handling | Passed |
| Confirmation validation | Passed |
| Private backup restoration | Passed |
| Report generation | Passed |
| Offline application behavior | Passed |

**Verification result: 31 tests passed, 0 failed.**

### Reconciliation Demo

| Metric | Initial | Final |
|---|---:|---:|
| Confirmed credit | 0.40 ZEC | 0.50 ZEC |
| Pending credit | 0.05 ZEC | 0.00 ZEC |
| Funded pledges | 3/5 | 5/5 |

These figures belong to the explicitly labeled synthetic demonstration.

## 7. Project Limitations

- The current version is a testnet hackathon prototype.
- Manual wallet evidence requires confirmation by the treasurer.
- Automatic blockchain scanning is not implemented.
- Manual receipt mode supports one receiving output per transaction.
- Private workspace backups must be stored securely.
- Aggregate reporting does not guarantee anonymity for very small groups.
- Campaign state must be backed up before refreshing or closing the application.

## 8. Attribution & License

Tallyveil is an independent project developed for Zcash Build Weekend 2026. Codex provided substantial development and testing assistance.

This project is distributed under the [MIT License](LICENSE).

## 🎬 Demo Video

[Watch the project demonstration video](https://drive.google.com/file/d/1PlQ4gwYipRUG6V9wt23DUH7iUaXdk9yW/view?usp=sharing)
---

<div align="center">

**Tallyveil**

Private by design. Clear by purpose.

Built for the Zcash ecosystem.

</div>
