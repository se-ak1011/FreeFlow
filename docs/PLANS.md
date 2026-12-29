# Free and paid

What has been decided about a paid version. Everything is still open to everyone. What will be paid already wears a tiny lock (`src/components/premium.tsx`).

| | With energy management on | Without |
| --- | --- | --- |
| Talking to Flow: adding and moving to-dos, planning meals, present ideas | Free | Paid |
| The fridge: letting Flow read a photo of it | Free | Paid |
| Snap it: letting Flow read a letter, bill, payslip or receipt | Free | Paid |
| Insights, reading receipts, thinking savings targets through | Paid | Paid |
| Flow as a business consultant | Paid | Paid |
| The bridge | Free up to a number a month | Free up to a number a month |

Meals and tasks with Flow are no luxury for people who live with chronic illness or neurodivergence. That is why energy management opens them, and with them the whole talk with Flow, because it is one conversation. The bridge is what the app is about, so it wears no lock: everyone gets a number of them each month, perhaps 10 to 15, and more with the paid plan. That number, and the price, follow from what one really costs.

How the app looks:

| Free | Premium |
| --- | --- |
| Every palette, dark (Confetti, Lavender haze, Dusty pastels, Colour lines) and light (Confetti, Forest, Aubergine, Espresso) | Everything behind the three lines at the top of a page: one's own cards, colours, shapes, tabs, and what is in the day |
| Honeycomb, Horizon, Tiles, Just now and Rings for Home | Every other lettering, apart from three |

Whole parts of the app that will be paid: Business, Tax pot, and in Money the pages Future and Generational. Current, incoming and outgoing stay free, and so do savings targets where they show elsewhere.

The clock is free with hands or digits. Sand and cuckoo are premium. Filling the fridge by hand, and the shopping list, are free.

The three letterings that are easy to read (Wide, Distinct and Simple) are free: a need, not a taste.

Using the app alone or with a friend or housemate, and splitting house bills, is free. So is the wallet.

`included` in `src/theme.ts` says what is free.

Always free, whatever else changes: the safety check of a bridge, the notes with support, and the helplines.

Still open: how many bridges are free each month, prices, and how many free tries there are.

## What it costs

Every call to Claude is counted in `ai_costs`: which feature, how much it read and wrote, and the day. Not whose it was, and nothing of what was said. `select * from ai_cost_report` gives the calls and dollars per day and feature. One finished bridge is one `bridge` call and usually two `bridge_screen` calls. How many requests a person makes is in `ai_requests`.

First guesses, to be replaced by what the counter says: a finished bridge 10 to 15 cents, a message to Flow 4 to 8 cents, the business consultant 5 to 15 cents, up to 50 with photos and the internet.

To be tested, not decided: a free plan (about 10 bridges a month for the two of them, about 20 messages to Flow each, about 5 a day with energy management on), a paid plan with bridge and Flow, and one with the business consultant as well. The safety check of a bridge, the notes with support and the helplines never count towards a limit.
