# Milestone 0 – Status of the old Mandi code

_Audited 2026-12-15._

## Where it is
- Repo: `Sony17/Mandi` (this repo). `main` had only a README; the code lives on `master` (Feb 2022, hackathon build).
- `ecosyz111` has no Mandi repo. Related: `Sony17/Seva` (Go + React NGO tracker), `ecosyz111/agro-spice-assets` (media only).

## What the old code is
"Mandi House" – an NFT marketplace to mint text/ideas as NFTs. Not a produce market.

| Part | Tech | Notes |
|---|---|---|
| `contracts/AgroNFT.sol`, `MandiHouse.sol` | Solidity 0.8, OpenZeppelin 4, Hardhat | ERC-721 mint + listing fee market |
| `pages/*.js` | Next.js 12, React 17, web3modal, ethers | Wallet connect, mint, my-NFTs, dashboard |
| Network | Polygon **Mumbai** testnet | Mumbai is shut down – app cannot run as is |
| Storage | `ipfs-http-client` (Infura IPFS) | Public Infura IPFS gateway retired |
| Styling | Tailwind 3 | Fine, but trivial to redo |
| Tests | Hardhat sample test only | No app tests |

## Keep / rewrite
| Item | Verdict | Why |
|---|---|---|
| Name, idea, crowdfunding vision | **Keep** | Still the product story |
| Smart contracts | **Drop** (MVP) | Wrong domain (NFT, not orders); blockchain is out of MVP scope |
| Next.js pages | **Rewrite** | Next 12 + wallet-first UX; MVP needs phone OTP, Hindi-first PWA |
| Tailwind config | Rewrite (trivial) | New design tokens |
| `master` branch | **Keep frozen** | Archive for history; new work starts from `main` |

**Decision: full rewrite** on the stack in HANDOFF.md §5.

## Open points
- Handoff mentions `Seva Shrinkhla /packages/trust-ledger`. `Sony17/Seva` has no such package (Go backend, no ledger module). Need the right repo before the trust-ledger phase.
- HANDOFF.md §8 questions are still unanswered (crops/city, collection point owner, margin + delivery fee). Needed before Milestone 1.

## Build harness
Milestones 1–5 run through the agent harness in `harness/` (builder ⇄ judge loop, live dashboard). See `harness/README.md`.
