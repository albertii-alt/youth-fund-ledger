# Excess Contribution Allocation Feature

## Overview
When a member's **total contributions for a month** exceed the **monthly expected amount** (number of active Sundays × ₱20), the treasurer can allocate the excess to any other Sunday where this member is active and hasn't reached ₱20 yet — **across all months** (past and future).

## How It Works

### 1. Recording a Contribution That Creates Excess
1. Treasurer logs in and clicks on a cell to record a contribution
2. Enters an amount (e.g., ₱100)
3. If the **month total** (including this new amount) exceeds the **monthly expected**, a preview hint shows:
   > "Month total will be ₱X — ₱Y above monthly expected (₱Z). You can allocate the excess after saving."
4. Saves the amount
5. The **Allocate Excess** modal automatically appears

### 2. The Allocation Modal

The modal loads **all Sundays across all months** where this member is active, grouped by month (e.g., "November 2026", "December 2026", "October 2026").

For each Sunday, it shows:
- **Date** (e.g., "Nov 15")
- **Progress bar** showing:
  - Brass fill: existing amount already recorded
  - Green fill: amount being allocated now (live preview)
  - Label: "₱X / ₱20"
- **Input field** to allocate additional amount (or "Full" if already at ₱20)

**Rules:**
- Maximum ₱20 per Sunday (the input is capped automatically)
- Sundays already at ₱20 are shown but locked/greyed
- Sundays where the member wasn't active (before `joined_date` or after `left_date`) are excluded entirely
- The source date Sunday is excluded (the excess is coming from there)

**Quick action:**
- **"Fill available Sundays"** button: Automatically fills each Sunday greedily from first to last (up to ₱20), stopping when excess runs out

**Remaining tracker:**
At the top, a live counter shows:
- Green: "✓ All ₱X allocated" when fully distributed
- Yellow: "Remaining to allocate: ₱X" when there's more to distribute
- Red: "₱X unallocated — no more Sunday capacity" when every available Sunday is at ₱20 and there's still leftover

If capacity is exhausted, the message explains:
> "All Sundays are at ₱20. ₱X will stay on Nov 3."

This means the leftover stays on the original date — no silent failure.

### 3. After Saving
- Backend creates contribution records with `allocated_from_date` set
- Ledger refreshes — allocated amounts show with a green **↗** badge
- Hovering the badge shows: "Allocated from Nov 3"

## Key Rule Changes from v1

| What | Before (v1) | Now (v2) |
|------|-------------|----------|
| **Excess trigger** | `savedAmount > ₱20` (weekly) | `monthTotal > monthExpected` (monthly) |
| **Allocation scope** | Current month only | All months (past + future) where member is active |
| **Per-cell cap** | None | ₱20 maximum per Sunday |
| **Leftover handling** | Silent (stayed on source date, no visibility) | Red "no capacity" message if all Sundays are full |

## Example Scenario

**Member:** Gleziel  
**November 2026:** 5 Sundays (Nov 1, 8, 15, 22, 29)  
**Monthly expected:** 5 × ₱20 = ₱100

**Step 1:** Treasurer records ₱1000 on Nov 8  
**Step 2:** Month total = ₱1000, expected = ₱100 → excess = ₱900  
**Step 3:** Modal appears with all Sundays across all months  
**Step 4:** Treasurer clicks "Fill available Sundays"  
- Nov 1: +₱20 (now ₱20 / ₱20)  
- Nov 15: +₱20  
- Nov 22: +₱20  
- Nov 29: +₱20  
- Dec 6: +₱20  
- Dec 13: +₱20  
- ... fills December, January, etc. until excess runs out

**Step 5:** If excess is ₱900 but only ₱500 of room exists across all months:
- Allocates ₱500
- Red banner shows: "₱400 unallocated — no more Sunday capacity"
- Note explains: "All Sundays are at ₱20. ₱400 will stay on Nov 8."
- Treasurer can still save the ₱500 allocated

**Result:** Ledger shows ₱1000 on Nov 8, plus ↗ badges on all filled Sundays.

## Database Changes

### Migration SQL
```sql
alter table contributions add column allocated_from_date date;
```

**Notes:**
- Existing contributions are unaffected (direct contributions have `allocated_from_date = null`)
- The column is nullable — only allocated amounts will have a value

## API Changes

### New Endpoint: GET /api/contributions/allocatable
Returns all allocatable Sundays for a member across all months.

**Request:**
```
GET /api/contributions/allocatable?member_id=<uuid>&source_date=<YYYY-MM-DD>
```

**Response:**
```json
{
  "groups": [
    {
      "ym": "2026-11",
      "label": "November 2026",
      "sundays": [
        { "date": "2026-11-01", "current": 0, "room": 20 },
        { "date": "2026-11-15", "current": 10, "room": 10 },
        { "date": "2026-11-22", "current": 20, "room": 0 }
      ]
    },
    {
      "ym": "2026-12",
      "label": "December 2026",
      "sundays": [...]
    }
  ],
  "expectedWeekly": 20
}
```

**Rules:**
- Only Sundays where member is active (`joined_date` ≤ date ≤ `left_date` or no `left_date`)
- Source date is excluded
- Returns months from `joined_date` month to current month (or `left_date` month if set)

### Updated Endpoint: POST /api/contributions
Batch allocate contributions.

**Request:**
```json
{
  "member_id": "uuid",
  "allocations": [
    { "contribution_date": "2026-11-15", "amount": 20, "allocated_from_date": "2026-11-08" }
  ]
}
```

**Validation:**
- Respects per-cell ₱20 cap (enforced server-side)
- Validates member's active date range
- All dates must be Sundays

## UI Components

### Updated: `AmountEditModal`
Now receives:
- `monthExpected`: Total expected for this member this month (active Sundays × ₱20)
- `monthActual`: Sum of all contributions this month, excluding the cell being edited

Shows preview: "Month total will be ₱X — ₱Y above monthly expected"

### Rewritten: `AllocateExcessModal`
- Fetches from `/api/contributions/allocatable` on mount
- Groups Sundays by month with collapsible headers
- Shows mini progress bars per Sunday (existing brass, allocated green)
- Caps input to remaining room automatically
- Red "no capacity" banner when all Sundays are at ₱20

### Updated: `page.tsx`
Calculates `monthExpected` and `monthActual` before passing to `AmountEditModal`.

## Migration Checklist

- [x] Run migration SQL in Supabase: `alter table contributions add column allocated_from_date date;`
- [x] Code deployed
- [x] Dev server restarted (picks up new API route)
- [x] Test recording excess contribution → modal appears
- [x] Test "Fill available Sundays" → distributes correctly
- [x] Test leftover scenario → red banner shows
- [x] Verify ↗ badges appear in ledger
- [x] Verify allocations log to activity log
