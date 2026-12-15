# Min-Max Inventory Algorithm

This document explains the Min-Max inventory algorithm implemented in
[`src/lib/inventory/actions.js`](../src/lib/inventory/actions.js).

## What is the Min-Max algorithm?

The algorithm keeps each product variant between a minimum and maximum stock
level:

- **Minimum stock (`minStock`)**: the reorder point.
- **Maximum stock (`maxStock`)**: the desired stock level after reordering.
- **Current stock (`quantity`)**: the number of units currently available.
- **Reorder quantity**: the number of units needed to restore the stock to the
  maximum level.

The formula is:

```text
Reorder quantity = Maximum stock - Current stock
```

The system creates a reorder alert when:

```text
Current stock <= Minimum stock
```

## 1. Validating the stock limits

The following code is in the `variantSchema` at
[`actions.js`](../src/lib/inventory/actions.js#L20).

```js
quantity: z.coerce.number().int().min(0),
```

This validates the current stock:

- `z.coerce.number()` converts the submitted value to a number.
- `.int()` requires a whole number.
- `.min(0)` requires a value of zero or greater.

```js
minStock: z.coerce.number().int().min(0),
```

This validates the minimum stock:

- It must be a number.
- It must be a whole number.
- It cannot be negative.

```js
maxStock: z.coerce.number().int().positive(),
```

This validates the maximum stock:

- It must be a number.
- It must be a whole number.
- It must be greater than zero.

```js
}).superRefine((variant, context) => {
```

This adds custom validation after the individual fields have been validated.

```js
if (variant.minStock > variant.maxStock) {
```

This checks whether the minimum stock is greater than the maximum stock.

```js
context.addIssue({
  code: "custom",
  path: ["maxStock"],
  message: "Maximum stock must be at least minimum stock.",
});
```

If `minStock` is greater than `maxStock`, the system rejects the product and
shows the error message on the maximum-stock field.

## 2. The main algorithm

The main Min-Max logic is in `syncReorderAlert` at
[`actions.js`](../src/lib/inventory/actions.js#L143).

```js
async function syncReorderAlert(transaction, variant) {
```

This defines an asynchronous function that:

- Receives a database `transaction`.
- Receives the product `variant` whose stock should be checked.

```js
if (variant.quantity <= variant.minStock) {
```

This is the main Min-Max condition. If current stock is equal to or lower than
minimum stock, the item needs replenishment.

### 2.1 Check for an existing alert

```js
const existing = await transaction.reorderAlert.findUnique({
```

The system searches the database for an existing reorder alert.

```js
where: { variantId: variant.id },
```

It finds the alert associated with the current variant ID.

### 2.2 Create a new alert

```js
if (!existing) {
```

This branch runs when no reorder alert exists for the variant.

```js
await transaction.reorderAlert.create({
```

This creates a new reorder-alert record.

```js
data: {
```

This begins the values that will be saved in the new record.

```js
variantId: variant.id,
```

This associates the alert with the product variant.

```js
quantity: Math.max(0, variant.maxStock - variant.quantity),
```

This calculates the reorder quantity:

```text
maximum stock - current stock
```

`Math.max(0, ...)` ensures the quantity never becomes negative.

```js
status: "PENDING",
```

This marks the alert as pending and ready to be processed.

### 2.3 Reopen a received alert

```js
} else if (existing.status === "RECEIVED") {
```

This branch runs when an alert already exists but has already been received.
The system treats this as a new replenishment cycle.

```js
await transaction.reorderAlert.update({
```

This updates the existing alert instead of creating another one.

```js
where: { variantId: variant.id },
```

This identifies the alert by the variant ID.

```js
data: {
```

This begins the updated values.

```js
quantity: Math.max(0, variant.maxStock - variant.quantity),
```

This recalculates how many units should be reordered.

```js
status: existing.status === "RECEIVED" ? "PENDING" : existing.status,
```

Because this branch only runs when the status is `RECEIVED`, this expression
changes the status to `PENDING`. It could be simplified to:

```js
status: "PENDING",
```

### 2.4 Remove alerts when stock is sufficient

```js
} else {
```

This branch runs when the current stock is greater than the minimum stock.

```js
await transaction.reorderAlert.deleteMany({
```

The system deletes reorder alerts that are no longer needed.

```js
where: {
  variantId: variant.id,
  status: { in: ["PENDING", "ORDERED"] },
},
```

Only alerts with one of these statuses are deleted:

- `PENDING`: the order has not yet been placed.
- `ORDERED`: the order has been placed but not received.

An alert with status `RECEIVED` is kept as history.

## 3. Example calculation

Assume a product variant has:

```text
Current quantity = 4
Minimum stock    = 10
Maximum stock    = 50
```

The system checks:

```text
4 <= 10
```

The result is `true`, so the item needs to be reordered.

The reorder quantity is:

```text
50 - 4 = 46
```

The system creates a reorder alert with:

```text
Status   = PENDING
Quantity = 46
```

If stock later increases to 11:

```text
11 <= 10
```

is `false`, so the system deletes any pending or ordered alert for that variant.

## 4. When the algorithm runs

The `syncReorderAlert()` function is called in three main situations.

### 4.1 When a product is created

At [`actions.js`](../src/lib/inventory/actions.js#L242):

```js
await syncReorderAlert(transaction, variant);
```

Each newly created variant is checked immediately. This ensures that a product
with initial stock at or below its minimum level receives a reorder alert.

### 4.2 When a product is edited

At [`actions.js`](../src/lib/inventory/actions.js#L391):

```js
await syncReorderAlert(transaction, variant);
```

The variant is checked after its quantity, minimum stock, or maximum stock has
been updated.

### 4.3 When a sale is recorded

At [`actions.js`](../src/lib/inventory/actions.js#L529):

```js
await syncReorderAlert(transaction, updated);
```

The sale decreases the stock, and `updated` contains the variant's new quantity.
The algorithm then checks whether the sale caused the stock to reach or fall
below the minimum level.

## 5. Receiving a reorder

When the reorder status changes to `RECEIVED`, the system increases the
variant's quantity by the alert quantity.

At [`actions.js`](../src/lib/inventory/actions.js#L568):

```js
data: { quantity: { increment: alert.quantity } },
```

This means:

```text
new stock = old stock + reorder quantity
```

The alert status is changed to `RECEIVED` at
[`actions.js`](../src/lib/inventory/actions.js#L565):

```js
data: { status },
```

If the stock falls to the minimum again later, `syncReorderAlert()` finds the
existing `RECEIVED` alert and changes it back to `PENDING`.

## 6. Complete algorithm flow

```text
1. Validate quantity, minimum stock, and maximum stock.
2. Confirm that minimum stock is not greater than maximum stock.
3. Check the variant's current quantity.
4. If current quantity <= minimum stock:
   a. Look for an existing reorder alert.
   b. If no alert exists:
      - Calculate maximum stock - current quantity.
      - Create a PENDING alert.
   c. If the existing alert is RECEIVED:
      - Recalculate the quantity.
      - Change the alert back to PENDING.
5. If current quantity > minimum stock:
   - Delete PENDING and ORDERED alerts.
6. If the reorder is received:
   - Add the reorder quantity to the current stock.
   - Mark the alert as RECEIVED.
```

## 7. Important limitation

The current implementation does not update an existing `PENDING` alert when the
stock changes while it remains below the minimum level.

For example:

```text
Current quantity = 5
Minimum stock    = 10
Maximum stock    = 50
Reorder quantity = 45
```

If another sale reduces the stock from 5 to 3, the algorithm still sees the
stock as below the minimum. However, the existing alert remains `PENDING`, and
the code does not update its quantity from 45 to 47.

To make the algorithm fully dynamic, the `PENDING` branch should update the
alert quantity every time the stock changes:

```js
else if (existing.status === "PENDING") {
  await transaction.reorderAlert.update({
    where: { variantId: variant.id },
    data: {
      quantity: Math.max(0, variant.maxStock - variant.quantity),
    },
  });
}
```
