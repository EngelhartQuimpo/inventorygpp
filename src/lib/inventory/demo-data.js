export const demoProductTypes = [
  { id: "pt-smartphones", name: "Smartphones", slug: "smartphones" },
  { id: "pt-laptops-pc", name: "Laptops & PC", slug: "laptops-pc" },
  { id: "pt-peripherals", name: "Peripherals", slug: "peripherals" },
  { id: "pt-accessories", name: "Accessories", slug: "accessories" },
  { id: "pt-gadgets", name: "Gadgets", slug: "gadgets" },
];

export const demoCategories = [
  { id: "cat-iphone", name: "iPhone", productTypeId: "pt-smartphones" },
  { id: "cat-android", name: "Android", productTypeId: "pt-smartphones" },
  { id: "cat-ipad", name: "iPad", productTypeId: "pt-gadgets" },
  { id: "cat-mac", name: "Mac", productTypeId: "pt-laptops-pc" },
  { id: "cat-accessories", name: "Accessories", productTypeId: "pt-accessories" },
  { id: "cat-other", name: "Other", productTypeId: "pt-gadgets" },
  { id: "cat-chargers-cables", name: "Chargers & Cables", productTypeId: "pt-accessories" },
  { id: "cat-cases-protection", name: "Cases & Protection", productTypeId: "pt-accessories" },
  { id: "cat-audio", name: "Audio", productTypeId: "pt-accessories" },
];

export const demoProducts = [
  {
    id: "phone-15-pro",
    name: "iPhone 15 Pro",
    brand: "Apple",
    productTypeId: "pt-smartphones",
    productType: "Smartphones",
    categoryId: "cat-iphone",
    category: "iPhone",
    description: null,
    imageUrl: null,
    variants: [{
      id: "variant-phone-15-pro",
      productId: "phone-15-pro",
      sku: "IPH15P-256-BLK",
      modelCode: "A3101",
      storage: "256GB",
      color: "Black Titanium",
      price: 1199,
      costPrice: 850,
      quantity: 12,
      minStock: 5,
      maxStock: 50,
      status: "ACTIVE",
    }],
  },
  {
    id: "phone-15",
    name: "iPhone 15",
    brand: "Apple",
    productTypeId: "pt-smartphones",
    productType: "Smartphones",
    categoryId: "cat-iphone",
    category: "iPhone",
    description: null,
    imageUrl: null,
    variants: [{
      id: "variant-phone-15",
      productId: "phone-15",
      sku: "IPH15-128-BLU",
      modelCode: "A3090",
      storage: "128GB",
      color: "Blue",
      price: 899,
      costPrice: 620,
      quantity: 8,
      minStock: 5,
      maxStock: 50,
      status: "ACTIVE",
    }],
  },
  {
    id: "phone-15-plus",
    name: "iPhone 15 Plus",
    brand: "Apple",
    productTypeId: "pt-smartphones",
    productType: "Smartphones",
    categoryId: "cat-iphone",
    category: "iPhone",
    description: null,
    imageUrl: null,
    variants: [{
      id: "variant-phone-15-plus",
      productId: "phone-15-plus",
      sku: "IPH15P-256-BLU",
      modelCode: "A3094",
      storage: "256GB",
      color: "Blue",
      price: 999,
      costPrice: 650,
      quantity: 3,
      minStock: 5,
      maxStock: 50,
      status: "ACTIVE",
    }],
  },
];

const productForVariant = (variantId) => {
  const product = demoProducts.find((item) => item.variants.some((variant) => variant.id === variantId));
  const variant = product?.variants.find((item) => item.id === variantId);
  return product && variant
    ? { ...variant, product: { id: product.id, name: product.name, brand: product.brand, category: product.category, productType: product.productType, imageUrl: product.imageUrl } }
    : null;
};

export const demoSales = [
  {
    id: "sale-1",
    reference: "sale-1",
    variantId: "variant-phone-15-pro",
    product: { name: "iPhone 15 Pro", category: "iPhone" },
    variant: productForVariant("variant-phone-15-pro"),
    quantity: 1,
    unitPrice: 1199,
    costPrice: 850,
    customer: "Taylor",
    createdAt: "2024-06-05T22:20:00.000Z",
  },
  {
    id: "sale-2",
    reference: "sale-2",
    variantId: "variant-phone-15",
    product: { name: "iPhone 15", category: "iPhone" },
    variant: productForVariant("variant-phone-15"),
    quantity: 2,
    unitPrice: 899,
    costPrice: 620,
    customer: "Jordan",
    createdAt: "2024-06-04T19:15:00.000Z",
  },
];

export const demoMovements = [
  { id: "move-1", product: { name: "iPhone 15 Pro", category: "iPhone" }, variant: productForVariant("variant-phone-15-pro"), type: "SALE", quantity: -1, reference: "sale-1", createdAt: demoSales[0].createdAt },
  { id: "move-2", product: { name: "iPhone 15", category: "iPhone" }, variant: productForVariant("variant-phone-15"), type: "SALE", quantity: -2, reference: "sale-2", createdAt: demoSales[1].createdAt },
];

export const demoReorders = [
  {
    id: "reorder-1",
    variant: productForVariant("variant-phone-15-plus"),
    product: { name: "iPhone 15 Plus", category: "iPhone", quantity: 3, minStock: 5, maxStock: 50, costPrice: 650 },
    quantity: 47,
    status: "PENDING",
    estimatedAt: "2026-06-07T10:00:00.000Z",
    createdAt: "2026-06-07T10:00:00.000Z",
  },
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
