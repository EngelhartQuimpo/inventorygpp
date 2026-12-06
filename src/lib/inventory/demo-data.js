export const demoProducts = [
  { id: "phone-15-pro", name: "iPhone 15 Pro", category: "iPhone", model: "A3101", storage: "256GB", color: "Black Titanium", sku: "IPH15P-256-BLK", price: 1199, costPrice: 850, quantity: 12, minStock: 5, maxStock: 50, imageUrl: null },
  { id: "phone-15", name: "iPhone 15", category: "iPhone", model: "A3090", storage: "128GB", color: "Blue", sku: "IPH15-128-BLU", price: 899, costPrice: 620, quantity: 8, minStock: 5, maxStock: 50, imageUrl: null },
  { id: "phone-15-plus", name: "iPhone 15 Plus", category: "iPhone", model: "A3094", storage: "256GB", color: "Blue", sku: "IPH15P-256-BLU", price: 999, costPrice: 650, quantity: 3, minStock: 5, maxStock: 50, imageUrl: null },
];

export const demoSales = [
  { id: "sale-1", reference: "sale-1", productId: "phone-15-pro", product: { name: "iPhone 15 Pro", category: "iPhone" }, quantity: 1, unitPrice: 1199, costPrice: 850, customer: "Taylor", createdAt: "2024-06-05T22:20:00.000Z" },
  { id: "sale-2", reference: "sale-2", productId: "phone-15", product: { name: "iPhone 15", category: "iPhone" }, quantity: 2, unitPrice: 899, costPrice: 620, customer: "Jordan", createdAt: "2024-06-04T19:15:00.000Z" },
];

export const demoMovements = [
  { id: "move-1", product: demoProducts[0], type: "SALE", quantity: -1, reference: "sale-1", createdAt: demoSales[0].createdAt },
  { id: "move-2", product: demoProducts[1], type: "SALE", quantity: -2, reference: "sale-2", createdAt: demoSales[1].createdAt },
];

export const demoReorders = [
  { id: "reorder-1", product: demoProducts[2], quantity: 47, status: "PENDING", estimatedAt: "2026-06-07T10:00:00.000Z", createdAt: "2026-06-07T10:00:00.000Z" },
];

export const demoUsers = [
  { id: "staff-1", displayName: "Aljun", primaryEmail: "aljun123@gmail.com", role: "staff", status: "active", signedUpAt: "2026-09-13T00:00:00.000Z" },
  { id: "staff-2", displayName: "Demo Manager", primaryEmail: "manager@inventory.com", role: "manager", status: "active", signedUpAt: "2026-07-31T00:00:00.000Z" },
  { id: "admin-1", displayName: "System Admin", primaryEmail: "admin@inventory.com", role: "admin", status: "active", signedUpAt: "2026-07-31T00:00:00.000Z" },
];

export const peso = (amount) => new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  minimumFractionDigits: 2,
}).format(Number(amount));

export const formatDate = (value, options = { dateStyle: "medium", timeStyle: "short" }) =>
  new Intl.DateTimeFormat("en-PH", options).format(new Date(value));