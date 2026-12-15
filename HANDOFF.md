# Mandi (Rural to Global) – Handoff

> "From the farm to your door, the farmer gets the fair price."

## 1. What it is
Mandi is an online mandi: farmers and village makers sell produce and products directly to city buyers, with no middlemen. The platform arranges procurement, quality check, packing and delivery. Later: crowdfunding for small processing units, and "Rural to Global" export. Sony built an early blockchain version; this is the rebuild. Pilot: Jalalpur village produce.

## 2. Users
| User | What they do |
|---|---|
| Farmer / maker | Lists produce (crop, quantity, price, harvest date) via a simple Hindi mobile form or WhatsApp |
| City buyer | Browses, orders, pays, tracks delivery |
| Bulk buyer (restaurant, shop) | Places weekly orders, gets invoices |
| Field agent / collection point | Collects produce, checks quality, marks "received" |
| Admin (Sony) | Approves farmers, sets delivery zones, runs payouts |

## 3. MVP scope (one village, one city)
- **Farmer onboarding:** phone OTP, Hindi-first UI, KYC (Aadhaar last 4 + bank/UPI for payouts), village, crops.
- **Listings:** crop, grade, quantity (kg), price per kg, harvest/available date, photos.
- **Buyer store:** browse by category, cart, delivery slot, Razorpay/UPI checkout.
- **Order flow:** order → farmer confirms → collection point receives + quality check → dispatch → delivered. WhatsApp template updates only after Sony approves templates.
- **Payouts:** farmer sees earnings per order; admin marks payouts done (manual UPI in MVP).
- **Trace view:** each order shows farmer, village, harvest date ("Know your farmer").
- **Admin dashboard:** listings to approve, orders by status, payouts due.

Not in MVP: crowdfunding, export, blockchain anchoring, native apps.

## 4. Later phases
- **Trust ledger:** reuse the hash-chained ledger from Seva Shrinkhla (`/packages/trust-ledger`) to record orders and payouts.
- **Crowdfunding:** donation/reward-based only (pre-orders, "adopt a farm"). Equity/lending needs SEBI/RBI legal check first.
- **Rural to Global:** ONDC seller listing; export via India Post Dak Ghar Niryat Kendra, Amazon Global Selling, Etsy (needs IEC). Open Idea handles catalogue, photos, pricing, GST, shipping.

## 5. Suggested stack
Next.js + TypeScript (PWA) · Supabase/Postgres + Prisma · Tailwind · Razorpay · S3 photos · WhatsApp Cloud API (later) · Hindi + English i18n · Vercel (moonstar111) or AWS.

## 6. Data model (starting point)
```
farmer (id, name, phone, village, district, upi_id, kyc_status)
listing (id, farmer_id, crop, grade, qty_kg, price_per_kg, available_from, photos, status)
buyer (id, name, phone, type [home|business], address)
order (id, buyer_id, status, slot, total, payment_ref)
order_item (id, order_id, listing_id, qty_kg, price_per_kg)
collection_event (id, order_item_id, received_kg, quality_grade, agent_id, photo, at)
payout (id, farmer_id, amount, orders[], status, utr)
```

## 7. Milestones
| # | Milestone | Done when |
|---|---|---|
| 0 | Find old Mandi code, audit, write docs/STATUS.md | Status note committed |
| 1 | Farmer onboarding + listings (Hindi-first, mobile) | A test farmer lists 3 crops from a phone |
| 2 | Buyer store + cart + Razorpay test checkout | Test order placed end to end |
| 3 | Order flow with collection/quality step + trace view | Order moves through all statuses |
| 4 | Payouts + admin dashboard | Admin sees payouts due and marks one paid |
| 5 | Polish, Lighthouse 80+ mobile, Jalalpur demo data | Demo-ready |

## 8. Questions for Sony (fill before Milestone 1)
1. Which crops/products for the Jalalpur pilot, and which city for buyers?
2. Who runs the collection point in the village?
3. Platform margin per order (%), and delivery charge.

## 9. Rules for Claude Code
- Branch per milestone, PR per milestone with a short test checklist.
- Payments in test mode only; secrets in `.env.local`, never committed.
- No WhatsApp messages, production deploys or spending without Sony's OK.
- Farmer UI simple: big buttons, Hindi first, offline-tolerant (PWA).
