import "server-only";
import {
  demoCategories,
  demoMovements,
  demoProducts,
  demoProductTypes,
  demoReorders,
  demoSales,
  demoUsers,
} from "./demo-data";

function mapProduct(product) {
  return {
    id: product.id,
    name: product.name,
    brand: product.brand,
    productTypeId: product.productTypeId,
    productType: product.productType.name,
    categoryId: product.categoryId,
    category: product.category.name,
    description: product.description,
    imageUrl: product.imageUrl,
    createdAt: product.createdAt?.toISOString?.() ?? product.createdAt,
    updatedAt: product.updatedAt?.toISOString?.() ?? product.updatedAt,
    variants: product.variants.map(mapVariant),
  };
}

function mapVariant(variant) {
  return {
    id: variant.id,
    productId: variant.productId,
    sku: variant.sku,
    modelCode: variant.modelCode,
    storage: variant.storage,
    color: variant.color,
    price: Number(variant.price),
    costPrice: Number(variant.costPrice),
    quantity: variant.quantity,
    minStock: variant.minStock,
    maxStock: variant.maxStock,
    status: variant.status,
  };
}

function flattenVariant(product, variant) {
  return { ...variant, ...product, variants: undefined, id: variant.id, productId: product.id };
}

function mapSale(sale, productTypeByCategory) {
  const variant = sale.variant ? mapVariant(sale.variant) : null;
  const category = sale.productCategory ?? "Other";
  const product = sale.variant?.product
    ? mapProduct({ ...sale.variant.product, variants: [] })
    : {
      name: sale.productName ?? "Deleted product",
      category,
      productType: productTypeByCategory.get(category) ?? "Other",
    };
  return {
    ...sale,
    unitPrice: Number(sale.unitPrice),
    costPrice: Number(sale.costPrice),
    createdAt: sale.createdAt.toISOString(),
    product,
    variant: variant ? { ...variant, product } : null,
  };
}

function mapMovement(movement) {
  const variant = movement.variant ? mapVariant(movement.variant) : null;
  const product = movement.variant?.product
    ? mapProduct({ ...movement.variant.product, variants: [] })
    : { name: movement.productName ?? "Deleted product", category: movement.productCategory ?? "Other" };
  return {
    ...movement,
    createdAt: movement.createdAt.toISOString(),
    product,
    variant: variant ? { ...variant, product } : null,
  };
}

function mapReorder(alert) {
  const variant = mapVariant(alert.variant);
  const product = mapProduct({ ...alert.variant.product, variants: [] });
  return {
    ...alert,
    variant: { ...variant, product },
    product: { ...product, ...variant },
    createdAt: alert.createdAt.toISOString(),
    estimatedAt: alert.estimatedAt.toISOString(),
  };
}

function flattenProduct(product) {
  return {
    ...product,
    variants: undefined,
    variantCount: product.variants.length,
  };
}

export async function getInventoryData() {
  if (!process.env.DATABASE_URL) {
    return {
      productTypes: demoProductTypes,
      categories: demoCategories,
      baseProducts: demoProducts.map(flattenProduct),
      products: demoProducts.flatMap((product) =>
        product.variants.map((variant) => flattenVariant(product, variant)),
      ),
      sales: demoSales,
      movements: demoMovements,
      reorders: demoReorders,
    };
  }

  const { isAuthConfigured } = await import("../auth/server");
  if (!isAuthConfigured) throw new Error("Refusing to read inventory before authentication is fully configured.");

  const { getPrismaClient } = await import("../db");
  const prisma = getPrismaClient();
  const variantsToSync = await prisma.productVariant.findMany({
    select: { id: true, quantity: true, minStock: true, maxStock: true },
  });
  for (const variant of variantsToSync) {
    if (variant.quantity <= variant.minStock) {
      const existing = await prisma.reorderAlert.findUnique({ where: { variantId: variant.id } });
      if (!existing) {
        await prisma.reorderAlert.create({
          data: {
            variantId: variant.id,
            quantity: Math.max(0, variant.maxStock - variant.quantity),
            status: "PENDING",
          },
        });
      } else if (existing.status === "RECEIVED") {
        await prisma.reorderAlert.update({
          where: { variantId: variant.id },
          data: {
            quantity: Math.max(0, variant.maxStock - variant.quantity),
            status: existing.status === "RECEIVED" ? "PENDING" : existing.status,
          },
        });
      }
    } else {
      await prisma.reorderAlert.deleteMany({
        where: { variantId: variant.id, status: { in: ["PENDING", "ORDERED"] } },
      });
    }
  }
  const [products, productTypes, categories, sales, movements, reorders] = await Promise.all([
    prisma.product.findMany({
      include: { productType: true, category: true, variants: true },
      orderBy: { createdAt: "desc" },
    }),
    prisma.productType.findMany({ orderBy: { name: "asc" } }),
    prisma.category.findMany({ include: { productType: true }, orderBy: { name: "asc" } }),
    prisma.saleItem.findMany({
      include: { variant: { include: { product: { include: { productType: true, category: true } } } } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.stockMovement.findMany({
      include: { variant: { include: { product: { include: { productType: true, category: true } } } } },
      orderBy: { createdAt: "desc" },
      take: 250,
    }),
    prisma.reorderAlert.findMany({
      include: { variant: { include: { product: { include: { productType: true, category: true } } } } },
      orderBy: { createdAt: "desc" },
    }),
  ]);
  const mappedProducts = products.map(mapProduct);
  const productTypeByCategory = new Map(categories.map(({ name, productType }) => [name, productType.name]));

  return {
    productTypes: productTypes.map(({ id, name, slug }) => ({ id, name, slug })),
    categories: categories.map(({ id, name, productTypeId }) => ({ id, name, productTypeId })),
    baseProducts: mappedProducts.map(flattenProduct),
    products: mappedProducts.flatMap((product) =>
      product.variants.map((variant) => flattenVariant(product, variant)),
    ),
    sales: sales.map((sale) => mapSale(sale, productTypeByCategory)),
    movements: movements.map(mapMovement),
    reorders: reorders.map(mapReorder),
  };
}

export async function getProductTaxonomy() {
  if (!process.env.DATABASE_URL) {
    return { productTypes: demoProductTypes, categories: demoCategories };
  }
  const { getPrismaClient } = await import("../db");
  const prisma = getPrismaClient();
  const [productTypes, categories] = await Promise.all([
    prisma.productType.findMany({ orderBy: { name: "asc" } }),
    prisma.category.findMany({ orderBy: { name: "asc" } }),
  ]);
  return {
    productTypes: productTypes.map(({ id, name, slug }) => ({ id, name, slug })),
    categories: categories.map(({ id, name, productTypeId }) => ({ id, name, productTypeId })),
  };
}

export async function getProductById(id) {
  if (!process.env.DATABASE_URL) {
    const product = demoProducts.find((item) => item.id === id);
    return product ?? null;
  }

  const { getPrismaClient } = await import("../db");
  const prisma = getPrismaClient();
  const product = await prisma.product.findUnique({
    where: { id },
    include: { productType: true, category: true, variants: true },
  });
  return product ? mapProduct(product) : null;
}

export async function getManagedUsers() {
  const { hexclaveServerApp } = await import("../auth/server");
  if (!hexclaveServerApp) return demoUsers;

  const users = [];
  let cursor;
  do {
    const page = await hexclaveServerApp.listUsers({
      limit: 1000,
      orderBy: "signedUpAt",
      desc: true,
      includeRestricted: true,
      cursor,
    });
    users.push(...page);
    cursor = page.nextCursor ?? undefined;
  } while (cursor);

  return users.filter((user) => user && typeof user.id === "string").map((user) => ({
    id: user.id,
    displayName: user.displayName,
    primaryEmail: user.primaryEmail,
    role: user.serverMetadata?.role === "admin" ? "admin" : user.serverMetadata?.role === "manager" ? "manager" : "staff",
    status: user.serverMetadata?.status === "inactive" ? "inactive" : "active",
    signedUpAt: user.signedUpAt.toISOString(),
  }));
}
