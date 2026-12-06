import "server-only";
import { demoMovements, demoProducts, demoReorders, demoSales, demoUsers } from "./demo-data";

export async function getInventoryData() {
  if (!process.env.DATABASE_URL) {
    return { products: demoProducts, sales: demoSales, movements: demoMovements, reorders: demoReorders };
  }

  const { isAuthConfigured } = await import("../auth/server");
  if (!isAuthConfigured) throw new Error("Refusing to read inventory before authentication is fully configured.");

  const { getPrismaClient } = await import("../db");
  const prisma = getPrismaClient();
  const [products, sales, movements, reorders] = await Promise.all([
    prisma.product.findMany({ orderBy: { createdAt: "desc" } }),
    prisma.sale.findMany({ include: { product: { select: { name: true, category: true } } }, orderBy: { createdAt: "desc" } }),
    prisma.stockMovement.findMany({ include: { product: true }, orderBy: { createdAt: "desc" }, take: 250 }),
    prisma.reorderRequest.findMany({ include: { product: true }, orderBy: { createdAt: "desc" } }),
  ]);

  return {
    products: products.map((product) => ({ ...product, price: Number(product.price), costPrice: Number(product.costPrice) })),
    sales: sales.map((sale) => ({ ...sale, product: sale.product ?? { name: sale.productName ?? "Deleted product", category: sale.productCategory ?? "Other" }, unitPrice: Number(sale.unitPrice), costPrice: Number(sale.costPrice), createdAt: sale.createdAt.toISOString() })),
    movements: movements.map((movement) => ({ ...movement, product: movement.product ? { ...movement.product, price: Number(movement.product.price), costPrice: Number(movement.product.costPrice) } : { name: movement.productName ?? "Deleted product", category: movement.productCategory ?? "Other" }, createdAt: movement.createdAt.toISOString() })),
    reorders: reorders.map((reorder) => ({ ...reorder, product: { ...reorder.product, price: Number(reorder.product.price), costPrice: Number(reorder.product.costPrice) }, createdAt: reorder.createdAt.toISOString(), estimatedAt: reorder.estimatedAt.toISOString() })),
  };
}

export async function getProductById(id) {
  if (!process.env.DATABASE_URL) {
    const product = demoProducts.find((item) => item.id === id);
    return product ?? null;
  }

  const { getPrismaClient } = await import("../db");
  const prisma = getPrismaClient();
  const product = await prisma.product.findUnique({ where: { id } });
  return product
    ? { ...product, price: Number(product.price), costPrice: Number(product.costPrice) }
    : null;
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