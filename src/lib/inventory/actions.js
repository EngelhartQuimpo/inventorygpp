"use server";

import { revalidatePath } from "next/cache";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { hexclaveServerApp, requireActiveUser, requireAdminUser } from "../auth/server";

const productSchema = z.object({
  name: z.string().trim().min(2),
  category: z.string().trim().min(1),
  sku: z.string().trim().min(2),
  price: z.coerce.number().positive(),
  costPrice: z.coerce.number().min(0),
  quantity: z.coerce.number().int().min(0),
  minStock: z.coerce.number().int().min(0),
  maxStock: z.coerce.number().int().positive(),
  model: z.string().trim().optional(),
  storage: z.string().trim().optional(),
  color: z.string().trim().optional(),
  description: z.string().trim().optional(),
  imageUrl: z.string().url().optional().or(z.literal("")),
});

const employeeSchema = z.object({
  displayName: z.string().trim().min(2),
  email: z.email().transform((value) => value.trim().toLowerCase()),
  password: z.string().min(12),
  role: z.enum(["staff", "manager", "admin"]),
});

function formObject(formData, keys) {
  return Object.fromEntries(keys.map((key) => [key, formData.get(key) ?? ""]));
}

export async function createProduct(_previousState, formData) {
  const user = await requireActiveUser();
  if (user.serverMetadata?.role === "staff") return { error: "Staff accounts cannot add products." };
  const role = user.serverMetadata?.role === "manager" ? "manager" : user.serverMetadata?.role === "admin" ? "admin" : "staff";
  const actorName = user.displayName || user.primaryEmail || "Team member";
  const parsed = productSchema.safeParse(formObject(formData, ["name", "category", "sku", "price", "costPrice", "quantity", "minStock", "maxStock", "model", "storage", "color", "description", "imageUrl"]));
  if (!parsed.success) return { error: "Check the product details and try again." };
  if (!process.env.DATABASE_URL) return { error: "Connect Neon before saving inventory. See SETUP.md." };

  const { getPrismaClient } = await import("../db");
  const prisma = getPrismaClient();
  try {
    await prisma.$transaction(async (transaction) => {
      const product = await transaction.product.create({
        data: {
          ...parsed.data,
          imageUrl: parsed.data.imageUrl || null,
          model: parsed.data.model || null,
          storage: parsed.data.storage || null,
          color: parsed.data.color || null,
          description: parsed.data.description || null,
        },
      });
      if (product.quantity > 0) {
        await transaction.stockMovement.create({ data: { productId: product.id, productName: product.name, productCategory: product.category, actorName, actorRole: role, type: "RESTOCK", quantity: product.quantity, reference: "initial-stock", note: "Opening stock" } });
      }
    });
  } catch (error) {
    if (error?.code === "P2002") return { error: "That SKU is already assigned to another product." };
    if (error?.code === "P2028" && error instanceof Error && error.message.includes("Unable to start a transaction in the given time")) {
      console.error("Product creation transaction timed out:", error);
      return { error: "The database took too long to respond. Please try again in a few seconds." };
    }
    console.error("Product creation failed:", error);
    return { error: "Could not save this product. Please try again." };
  }
  revalidatePath("/inventory");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function updateProduct(_previousState, formData) {
  const user = await requireActiveUser();
  const role = user.serverMetadata?.role === "manager" ? "manager" : user.serverMetadata?.role === "admin" ? "admin" : "staff";
  const actorName = user.displayName || user.primaryEmail || "Team member";
  const productId = String(formData.get("productId") ?? "");
  if (!productId) return { error: "Product ID is missing." };
  if (role === "staff" && process.env.DATABASE_URL) {
    const { getPrismaClient } = await import("../db");
    const existing = await getPrismaClient().product.findUnique({ where: { id: productId } });
    if (existing) {
      formData.set("price", String(existing.price));
      formData.set("costPrice", String(existing.costPrice));
      formData.set("quantity", String(existing.quantity));
      formData.set("minStock", String(existing.minStock));
      formData.set("maxStock", String(existing.maxStock));
    }
  }
  const parsed = productSchema.safeParse(formObject(formData, ["name", "category", "sku", "price", "costPrice", "quantity", "minStock", "maxStock", "model", "storage", "color", "description", "imageUrl"]));
  if (!parsed.success) return { error: "Check the product details and try again." };
  if (!process.env.DATABASE_URL) return { error: "Connect Neon before editing inventory. See SETUP.md." };

  const { getPrismaClient } = await import("../db");
  const prisma = getPrismaClient();
  try {
    await prisma.$transaction(async (transaction) => {
      const existing = await transaction.product.findUnique({ where: { id: productId } });
      if (!existing) throw new Error("Product not found.");
      const staffPreservedData = role === "staff" ? {
        price: existing.price,
        costPrice: existing.costPrice,
        quantity: existing.quantity,
        minStock: existing.minStock,
        maxStock: existing.maxStock,
      } : {};
      const updated = await transaction.product.update({
        where: { id: productId },
        data: {
          ...parsed.data,
          ...staffPreservedData,
          imageUrl: parsed.data.imageUrl || null,
          model: parsed.data.model || null,
          storage: parsed.data.storage || null,
          color: parsed.data.color || null,
          description: parsed.data.description || null,
        },
      });
      const quantityChange = updated.quantity - existing.quantity;
      await transaction.stockMovement.create({
        data: {
          productId,
          productName: updated.name,
          productCategory: updated.category,
          type: "ADJUSTMENT",
          quantity: quantityChange,
          reference: "product-edit",
          note: quantityChange === 0 ? "Product details edited" : "Stock changed while editing product",
          actorName,
          actorRole: role,
        },
      });
    });
  } catch (error) {
    return { error: error?.code === "P2002" ? "That SKU is already assigned to another product." : error instanceof Error ? error.message : "Could not update this product." };
  }
  revalidatePath("/inventory");
  revalidatePath("/dashboard");
  revalidatePath("/reports");
  revalidatePath("/stock-movements");
  return { success: true };
}

export async function deleteProduct(formData) {
  const user = await requireActiveUser();
  const role = user.serverMetadata?.role === "manager" ? "manager" : user.serverMetadata?.role === "admin" ? "admin" : "staff";
  const actorName = user.displayName || user.primaryEmail || "Team member";
  const productId = String(formData.get("productId") ?? "");
  if (!productId) return { error: "Product ID is missing." };
  if (!process.env.DATABASE_URL) return { error: "Connect Neon before deleting inventory. See SETUP.md." };

  const { getPrismaClient } = await import("../db");
  const prisma = getPrismaClient();
  try {
    await prisma.$transaction(async (transaction) => {
      const product = await transaction.product.findUnique({ where: { id: productId } });
      if (!product) throw new Error("Product not found.");
      await transaction.sale.updateMany({
        where: { productId },
        data: { productName: product.name, productCategory: product.category },
      });
      await transaction.stockMovement.updateMany({
        where: { productId },
        data: { productName: product.name, productCategory: product.category },
      });
      await transaction.stockMovement.create({
        data: {
          productId,
          productName: product.name,
          productCategory: product.category,
          type: "DELETE",
          quantity: -product.quantity,
          reference: "product-deletion",
          note: "Product deleted from inventory",
          actorName,
          actorRole: role,
        },
      });
      await transaction.product.delete({ where: { id: productId } });
    });
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "P2025") return { error: "Product not found." };
    if (error instanceof Error && "code" in error && error.code === "P2028") {
      console.error("Product deletion transaction failed:", error);
      return { error: "The database took too long to respond. Please try again in a few seconds." };
    }
    console.error("Product deletion failed:", error);
    return { error: "Could not delete the product. Check the server logs for details." };
  }
  revalidatePath("/inventory");
  revalidatePath("/dashboard");
  revalidatePath("/reports");
  revalidatePath("/sales");
  revalidatePath("/stock-movements");
  revalidatePath("/reorder-alerts");
  return { success: true };
}

export async function recordSale(_previousState, formData) {
  const user = await requireActiveUser();
  const role = user.serverMetadata?.role === "manager" ? "manager" : user.serverMetadata?.role === "admin" ? "admin" : "staff";
  const actorName = user.displayName || user.primaryEmail || "Team member";
  const productId = String(formData.get("productId") ?? "");
  const quantity = Number(formData.get("quantity"));
  const customer = String(formData.get("customer") ?? "").trim();
  if (!productId || !Number.isInteger(quantity) || quantity < 1) return { error: "Choose a product and a quantity of at least one." };
  if (!process.env.DATABASE_URL) return { error: "Connect Neon before recording sales. See SETUP.md." };

  const { getPrismaClient } = await import("../db");
  const prisma = getPrismaClient();
  const reference = `SALE-${randomUUID()}`;
  try {
    await prisma.$transaction(async (transaction) => {
      const product = await transaction.product.findUnique({ where: { id: productId } });
      if (!product || product.quantity < quantity) throw new Error("Not enough stock available.");
      const stockUpdate = await transaction.product.updateMany({
        where: { id: productId, quantity: { gte: quantity } },
        data: { quantity: { decrement: quantity } },
      });
      if (stockUpdate.count !== 1) throw new Error("Not enough stock available.");
      await transaction.sale.create({ data: { reference, productId, productName: product.name, productCategory: product.category, actorName, actorRole: role, quantity, unitPrice: product.price, costPrice: product.costPrice, customer: customer || null } });
      const updated = await transaction.product.findUnique({ where: { id: productId } });
      if (!updated) throw new Error("Product not found.");
      await transaction.stockMovement.create({ data: { productId, productName: product.name, productCategory: product.category, actorName, actorRole: role, type: "SALE", quantity: -quantity, reference } });
      if (updated.quantity <= updated.minStock) {
        await transaction.reorderRequest.upsert({ where: { productId }, create: { productId, quantity: Math.max(0, updated.maxStock - updated.quantity) }, update: { quantity: Math.max(0, updated.maxStock - updated.quantity), status: "PENDING" } });
      }
    });
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Could not record the sale." };
  }
  revalidatePath("/sales");
  revalidatePath("/inventory");
  revalidatePath("/stock-movements");
  revalidatePath("/reorder-alerts");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function updateReorderStatus(formData) {
  await requireActiveUser();
  const id = String(formData.get("id") ?? "");
  const status = String(formData.get("status") ?? "");
  if (!id || !["ORDERED", "RECEIVED", "DISMISSED"].includes(status)) return { error: "Invalid reorder update." };
  if (!process.env.DATABASE_URL) return { error: "Connect Neon before updating reorder requests." };
  const { getPrismaClient } = await import("../db");
  const prisma = getPrismaClient();
  try {
    await prisma.$transaction(async (transaction) => {
      const request = await transaction.reorderRequest.findUnique({ where: { id }, include: { product: { select: { name: true, category: true } } } });
      if (!request) throw new Error("Reorder request not found.");
      const allowed = status === "ORDERED"
        ? request.status === "PENDING"
        : ["PENDING", "ORDERED"].includes(request.status);
      if (!allowed) throw new Error("This reorder request has already been processed.");
      const changed = await transaction.reorderRequest.updateMany({
        where: { id, status: request.status },
        data: { status },
      });
      if (changed.count !== 1) throw new Error("This reorder request has already been processed.");
      if (status === "RECEIVED") {
        await transaction.product.update({ where: { id: request.productId }, data: { quantity: { increment: request.quantity } } });
        await transaction.stockMovement.create({ data: { productId: request.productId, productName: request.product.name, productCategory: request.product.category, type: "RESTOCK", quantity: request.quantity, reference: id } });
      }
    });
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Could not update this reorder request." };
  }
  revalidatePath("/reorder-alerts");
  revalidatePath("/inventory");
  revalidatePath("/stock-movements");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function createEmployee(_previousState, formData) {
  await requireAdminUser();
  if (!hexclaveServerApp) return { error: "Configure Hexclave before creating accounts." };
  const parsed = employeeSchema.safeParse(formObject(formData, ["displayName", "email", "password", "role"]));
  if (!parsed.success) return { error: "Use a valid email, a name, and a password of at least 12 characters." };

  try {
    const employee = await hexclaveServerApp.createUser({
      primaryEmail: parsed.data.email,
      primaryEmailVerified: true,
      primaryEmailAuthEnabled: true,
      password: parsed.data.password,
      displayName: parsed.data.displayName,
    });
    await employee.setServerMetadata({ role: parsed.data.role, status: "active" });
    await employee.setClientReadOnlyMetadata({ role: parsed.data.role, status: "active" });
  } catch {
    return { error: "Could not create the employee. Check whether this email already has an account." };
  }
  revalidatePath("/users");
  return { success: true };
}

export async function updateEmployee(formData) {
  const admin = await requireAdminUser();
  if (!hexclaveServerApp) return { error: "Configure Hexclave before managing accounts." };
  const userId = String(formData.get("userId") ?? "");
  const role = String(formData.get("role") ?? "");
  const status = String(formData.get("status") ?? "");
  if (!userId || !["staff", "manager", "admin"].includes(role) || !["active", "inactive"].includes(status)) return { error: "Invalid account update." };
  if (userId === admin.id && (role !== "admin" || status !== "active")) return { error: "You cannot deactivate or remove your own administrator access." };

  const target = await hexclaveServerApp.getUser(userId);
  if (!target) return { error: "Employee account not found." };
  if (target.serverMetadata?.role === "admin" && target.serverMetadata?.status !== "inactive" && (role !== "admin" || status === "inactive")) {
    const users = await hexclaveServerApp.listUsers({ limit: 1000 });
    const otherActiveAdmins = users.filter((user) => user.id !== userId && user.serverMetadata?.role === "admin" && user.serverMetadata?.status !== "inactive");
    if (otherActiveAdmins.length === 0) return { error: "At least one active administrator account must remain." };
  }

  await target.setServerMetadata({ ...target.serverMetadata, role, status });
  await target.setClientReadOnlyMetadata({ role, status });
  revalidatePath("/users");
  return { success: true };
}