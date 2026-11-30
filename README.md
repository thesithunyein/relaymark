<p align="center">
  <img src="public/favicon.png" width="80" height="80" alt="Relaymark logo">
</p>

<h1 align="center">Relaymark</h1>

<p align="center">Approve the exact words before they go live.</p>

<p align="center">
  <a href="https://relaymark-rho.vercel.app"><img src="https://img.shields.io/badge/App-Live-263e32" alt="Live app"></a>
  <a href="https://bscscan.com/address/0x423b8701da3a251a3a3fc2d241b71e8d05744c91#code"><img src="https://img.shields.io/badge/BNB%20Smart%20Chain-Mainnet-e3ac12" alt="BNB Smart Chain mainnet"></a>
  <a href="https://bscscan.com/address/0x13bb32402bcffdb486c675f943be7b07bba54d60#code"><img src="https://img.shields.io/badge/Sign--off%20contract-BSC%20mainnet-e3ac12" alt="RelaymarkSignoff on BNB Smart Chain"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-52665a" alt="MIT License"></a>
</p>

<p align="center">
  <a href="https://relaymark-rho.vercel.app/docs">Docs</a> ·
  <a href="https://relaymark-rho.vercel.app/faq">FAQ</a> ·
  <a href="#security-and-privacy">Security and privacy</a> ·
  <a href="#run-locally">Local setup</a>
</p>

## The problem

A sign-off in chat or email can become detached from the draft it refers to.
When the wording changes before publication, a team may have to reconstruct which version a reviewer actually approved.

Relaymark records a decision against the fingerprint of one exact text.
Two distinct Agent ID wallets submit and review it. Anyone with the receipt and the published text can verify the active approval without connecting a wallet.

## How Agent ID is used

Agent ID is Relaymark's identity layer, not a login badge.

- **Every write checks Agent ID on-chain.** `request` and `decide` in `Relaymark`, and `open` and `cosign` in `RelaymarkSignoff`, call `balanceOf` on the official Agent ID registry (`0x60B9262456dE011F7d15a54CdD8c48bAaa8B022F`) and revert with `AgentIdRequired` otherwise. Every approval and signature is a statement by a verified agent identity.
- **One Agent ID, one voice.** Agent IDs are one per user and non-transferable, so "27 Agent ID holders signed this exact text" can't be inflated with fresh wallets.
- **Built for agents.** An Agentic Wallet can open a link, show its owner the exact text, and submit the signature after the owner confirms. See [`skills/relaymark-signoff`](skills/relaymark-signoff/SKILL.md). Agent-drafted posts and release notes ship with human-confirmed Agent ID signatures on the exact bytes.
- **Verifiable without a wallet.** Anyone can check published text against the recorded fingerprint and see which Agent ID wallets signed it.

## Open sign-offs

A direct request goes to one designated reviewer. An open sign-off is for text that many people should endorse: release notes, a public statement, a DAO post.

Contract: [`0x13bb32402bcffdb486c675f943be7b07bba54d60`](https://bscscan.com/address/0x13bb32402bcffdb486c675f943be7b07bba54d60) on BNB Smart Chain mainnet.

1. The author opens a sign-off with the text fingerprint (`open`).
2. They share one link. It carries the text in the URL fragment, so the text never touches a server.
3. Any Agent ID holder reads it and signs once (`cosign`). They can withdraw while it is open (`withdrawSignature`).
4. The author closes it (`close`), and the signatures become final.

## How it works

1. **Request approval.** The author enters the reviewer’s Agent ID wallet and the draft. Relaymark checks both identities and estimates the BNB gas needed to record the request.
2. **Share the draft.** Use the review link or send the text file privately alongside the public receipt. The reviewer checks the draft against the recorded fingerprint.
3. **Record a decision.** The designated reviewer approves or requests changes. The author can withdraw a pending request. Either participant can revoke an active approval.
4. **Publish and verify.** Share the public receipt. A reader pastes or uploads the published text to check it against the fingerprint and current decision.

A request for changes records a decline. The author sends a new request for the revised text. The review link can carry the earlier receipt so Relaymark can verify both drafts and show changed lines.

## Architecture

```mermaid
flowchart LR
  subgraph Browsers
    A["Author<br/>Draft and reviewer address"]
    R["Designated reviewer<br/>Match draft and sign a decision"]
    V["Public verifier<br/>Check published text"]
    H["Keccak-256<br/>UTF-8, normalize line endings"]
    A --> H
    V --> H
    A -. "Review link or private text file" .-> R
  end

  subgraph BNB["BNB Smart Chain"]
    C["Relaymark<br/>Digest, wallet addresses, status, timestamps"]
    I["Agent ID registry<br/>Check eligible wallets"]
    C --> I
  end

  H -->|"Author submits digest through wallet"| C
  R -->|"Wallet signs approval or decline"| C
  C -->|"Public read through RPC"| V
```

```mermaid
stateDiagram-v2
  [*] --> Pending: Author creates request
  Pending --> Approved: Reviewer approves
  Pending --> Declined: Reviewer requests changes
  Pending --> Withdrawn: Author withdraws
  Approved --> Revoked: Author or reviewer revokes
```

The React client handles draft text and verification. Viem reads BNB Smart Chain and prepares wallet transactions. The contract enforces roles and records decisions. Vercel serves the frontend and handles direct links to receipts.

| Deployment | Value |
| --- | --- |
| Network | BNB Smart Chain mainnet · chain ID 56 |
| Relaymark contract | [`0x423b8701da3a251a3a3fc2d241b71e8d05744c91`](https://bscscan.com/address/0x423b8701da3a251a3a3fc2d241b71e8d05744c91#code) |
| Source verification | [Exact source match on Sourcify](https://repo.sourcify.dev/56/0x423B8701Da3a251a3A3fc2d241b71e8d05744C91) |
| Agent ID registry | [`0x60B9262456dE011F7d15a54CdD8c48bAaa8B022F`](https://bscscan.com/address/0x60B9262456dE011F7d15a54CdD8c48bAaa8B022F) |

## Owner permissions

None. `Relaymark` and `RelaymarkSignoff` have no owner, admin, upgrade, pause, mint, freeze or withdrawal functions. They hold no assets, have no payable methods and request no token approvals. Only per-record roles exist: an author can withdraw or close their own record, and a reviewer or signer can act only on their own decision or signature.

## Security and privacy

| Area | Guarantees and limits |
| --- | --- |
| On-chain data | The digest, wallet addresses, timestamps, blocks, status, and event history are public. Draft text and titles stay off-chain. |
| Draft sharing | A review link carries the draft in its browser fragment. Anyone who has the full link can read it. Drafts saved on a device can remain in browser storage. For sensitive text, use a private channel and share the plain receipt separately. |
| What approval proves | An active approval links the designated wallet’s decision to the exact text after line-ending normalization. It does not establish real-world affiliation or factual accuracy. A title or earlier receipt used for comparison is outside the fingerprint. |
| Wallet and contract | The contract has no owner, upgrade mechanism, asset custody, or payable methods. Writes are signed in a wallet and can cost BNB gas. Relaymark does not ask for a private key or recovery phrase. |
| Verification | A public read checks the latest status. Source verification lets readers inspect the deployed code. It is distinct from an independent security audit. |

Report a suspected vulnerability privately to the maintainer. Include the affected version and enough detail to investigate. Keep keys, draft text, and live transaction authorizations out of public issues.

## Project structure

```text
relaymark/
├── contracts/
│   └── Relaymark.sol           Immutable approval ledger
├── public/
│   └── favicon.png             Original browser tab and README logo
├── scripts/
│   └── deploy-wallet.mjs        Local browser-wallet deployment
├── src/
│   ├── App.tsx                 Routes and application shell
│   ├── Compose.tsx             Draft composer and request preflight
│   ├── Help.tsx                 Docs and FAQ
│   ├── Landing.tsx              Landing page
│   ├── Receipt.tsx              Review, decision, and verification screen
│   ├── ReceiptComparison.tsx    Verified draft comparison
│   ├── Verify.tsx               Public receipt lookup
│   ├── Workspace.tsx            Requests by wallet
│   ├── assets/
│   │   └── relaymark.svg        In-app navigation mark
│   ├── chain.ts                 RPC, contract calls, and confirmation
│   ├── documents.ts             Hashing, review links, and browser storage
│   ├── main.tsx                 App entry point
│   ├── styles.css               Layout and design tokens
│   ├── transaction.tsx          Transaction confirmation and wallet handoff
│   ├── ui.tsx                   Shared controls and mark
│   └── wallet.tsx               Wallet discovery and session
├── test/
│   └── Relaymark.t.sol          Foundry contract tests
├── .env.example                 Public frontend configuration
├── .gitattributes               Git line endings
├── .gitignore                   Local and generated files
├── brand.md                     Brand guidelines
├── foundry.toml                 Solidity compiler and build settings
├── index.html                   App document
├── LICENSE                     MIT license
├── package-lock.json            Dependency lockfile
├── package.json                 Dependencies and scripts
├── README.md                    Project documentation
├── tsconfig.json                TypeScript configuration
├── vercel.json                  Routes, hosting, and response headers
└── vite.config.ts               Frontend build configuration
```

## Run locally

Use Node.js 22.12 or later, npm, and [Foundry](https://getfoundry.sh/) for Solidity tests.

```sh
npm ci
npm run dev
npm run check
forge test
npm run build
```

Copy `.env.example` to `.env.local` and set `VITE_CONTRACT_ADDRESS` to enable contract reads and writes. `VITE_BSC_RPC_URL` is an optional public HTTPS endpoint for the browser. Frontend `VITE_` values are public.

For isolated testing, start Anvil, deploy a test Agent ID registry and Relaymark, then run `npm run dev -- --mode localchain`. This mode supports overrides for `VITE_AGENT_ID_ADDRESS`, `VITE_CONTRACT_ADDRESS`, and `VITE_BSC_RPC_URL`. The production build uses the official registry on BNB Smart Chain.

## Check release approval

```sh
npm run check:release -- <receipt-number> <notes-file> <reviewer-address>
```

The check reads BNB Smart Chain and exits successfully when the receipt has an
active approval by the expected reviewer and the file matches the approved text.
It uses the same UTF-8 fingerprint and line-ending normalization as the app.
The **Relaymark release approval** workflow runs this check on a selected ref.
To enforce it in a publishing workflow in this repository, call
`.github/workflows/release-approval.yml` as a reusable workflow and make the
publishing job depend on it. Pass a reviewer address set by the release owner.
The publishing job should use the same notes from the same commit.

## Deploy

1. Deploy `contracts/Relaymark.sol:Relaymark` with the official registry as its constructor argument. Use the compiler settings in `foundry.toml`.
2. Verify the source and constructor arguments on BscScan and check that `agentId()` returns the official registry.
3. Set `VITE_CONTRACT_ADDRESS` in Vercel and deploy the frontend. Check that a direct receipt URL loads and that two Agent ID holders can complete a request and review.

For open sign-offs, deploy `contracts/RelaymarkSignoff.sol:RelaymarkSignoff` with the same registry argument (`npm run deploy:signoff` after `forge build`), verify it on BscScan, and set `VITE_SIGNOFF_ADDRESS`. Sign-off pages stay hidden until that variable is set.

To deploy from a browser wallet, run `forge build` followed by `npm run deploy:wallet`. Open the displayed localhost URL, select the deployment wallet, and review the BNB fee in the wallet before confirming.

To use the Binance Agentic Wallet CLI, follow the [external signing reference](https://github.com/binance/binance-skills-hub/blob/main/skills/binance-web3/binance-agentic-wallet/references/external-sign.md). Relaymark prepares the zero-value call and checks the confirmed transaction against the intended action.

## License

Released under the [MIT License](LICENSE).
