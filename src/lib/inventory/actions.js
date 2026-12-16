"use server";

import { revalidatePath } from "next/cache";
import { forbidden } from "next/navigation";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { hexclaveServerApp, requireActiveUser, requireAdminUser } from "../auth/server";
import { syncReorderAlert } from "./min-max.mjs";
import { adjustMonthlyMinMax } from "./monthly-adjustment";

const plainText = (maxLength, minLength = 0) => z.string()
  .trim()
  .max(maxLength)
  .transform((value) => value.replace(/[\u0000-\u001f\u007f]/g, ""))
  .pipe(z.string().min(minLength).max(maxLength));

const optionalText = (maxLength) => z.preprocess(
  (value) => value === "" || value == null ? undefined : value,
  plainText(maxLength).optional(),
);

const variantSchema = z.object({
  id: optionalText(100),
  sku: plainText(100, 2),
  modelCode: optionalText(100),
  storage: optionalText(100),
  color: optionalText(100),
  price: z.coerce.number().finite().positive(),
  costPrice: z.coerce.number().finite().min(0).optional(),
  quantity: z.coerce.number().int().min(0),
  minStock: z.coerce.number().int().min(0),
  maxStock: z.coerce.number().int().positive(),
  status: z.enum(["ACTIVE", "ARCHIVED"]).optional(),
}).superRefine((variant, context) => {
  if (variant.minStock > variant.maxStock) {
    context.addIssue({ code: "custom", path: ["maxStock"], message: "Maximum stock must be at least minimum stock." });
  }
});

const productSchema = z.object({
  name: plainText(160, 2),
  brand: plainText(100, 1),
  productTypeId: z.string().trim().min(1).max(100),
  categoryId: z.string().trim().min(1).max(100),
  description: optionalText(2000),
  imageUrl: z.string().max(2048).url().optional().or(z.literal("")),
  variants: z.array(variantSchema).min(1).max(100),
}).superRefine((product, context) => {
  const skus = product.variants.map((variant) => variant.sku.toLowerCase());
  if (new Set(skus).size !== skus.length) {
    context.addIssue({ code: "custom", path: ["variants"], message: "Each variant must have a unique SKU." });
  }
});

const employeeSchema = z.object({
  displayName: plainText(120, 2),
  email: z.email().transform((value) => value.trim().toLowerCase()),
  password: z.string().min(8).max(256),
  role: z.enum(["staff", "manager", "admin"]),
});

const saleSchema = z.object({
  variantId: plainText(100, 1),
  quantity: z.coerce.number().int().positive(),
  customer: optionalText(200),
});

const reorderStatusSchema = z.object({
  id: plainText(100, 1),
  status: z.enum(["ORDERED", "RECEIVED", "DISMISSED"]),
});

const reorderQuantitySchema = z.object({
  id: plainText(100, 1),
  quantity: z.coerce.number().int().min(1).max(2_147_483_647),
});

const employeeUpdateSchema = z.object({
  userId: plainText(128, 1),
  role: z.enum(["staff", "manager", "admin"]),
  status: z.enum(["active", "inactive"]),
});

function formObject(formData, keys) {
  return Object.fromEntries(keys.map((key) => [key, formData.get(key) ?? ""]));
}

function parseProductForm(formData) {
  let variants;
  try {
    variants = JSON.parse(String(formData.get("variants") ?? "[]"));
  } catch {
    return { success: false };
  }
  return productSchema.safeParse({
    ...formObject(formData, ["name", "brand", "productTypeId", "categoryId", "description", "imageUrl"]),
    variants,
  });
}

function roleOf(user) {
  return ["admin", "manager", "staff"].includes(user.serverMetadata?.role)
    ? user.serverMetadata.role
    : "staff";
}

async function requireManager() {
  const user = await requireActiveUser();
  if (!["admin", "manager"].includes(roleOf(user))) forbidden();
  return user;
}

function productSnapshot(product, variant) {
  return {
    productName: product.name,
    productCategory: product.category.name,
    variantSku: variant.sku,
    variantStorage: variant.storage,
    variantColor: variant.color,
  };
}

function movementData(product, variant, fields = {}) {
  return {
    variantId: variant.id,
    ...productSnapshot(product, variant),
    ...fields,
  };
}

function variantSummary(variant) {
  return [
    `SKU ${variant.sku}`,
    variant.modelCode ? `model ${variant.modelCode}` : null,
    variant.storage ? `storage ${variant.storage}` : null,
    variant.color ? `color ${variant.color}` : null,
    `price ${variant.price}`,
    `cost ${variant.costPrice}`,
    `stock ${variant.quantity}`,
    `min ${variant.minStock}`,
    `max ${variant.maxStock}`,
  ].filter(Boolean).join("; ");
}

function revalidateInventory() {
  for (const path of [
    "/inventory",
    "/products",
    "/dashboard",
    "/reports",
    "/sales",
    "/stock-movements",
    "/reorder-alerts",
  ]) revalidatePath(path);
  revalidatePath("/", "layout");
}

export async function recalculateMinMaxThresholds(_previousState) {
  await requireManager();
  if (!process.env.DATABASE_URL) {
    return { error: "Connect Neon before recalculating inventory thresholds." };
  }

  try {
    const result = await adjustMonthlyMinMax({ includeCurrentMonth: true });
    revalidateInventory();
    return {
      success: true,
      message: `${result.adjusted} variant${result.adjusted === 1 ? "" : "s"} adjusted for ${result.period}.`,
      ...result,
    };
  } catch (error) {
    console.error("Manual Min-Max recalculation failed:", error);
    return { error: "Could not recalculate thresholds. Please try again." };
  }
}

export async function createProduct(_previousState, formData) {
  const user = await requireManager();
  const role = roleOf(user);
  const actorName = user.displayName || user.primaryEmail || "Team member";
  const parsed = parseProductForm(formData);
  if (!parsed.success) return { error: "Check the product details and variations, including unique SKUs and stock limits." };
  if (parsed.data.variants.some((variant) => variant.costPrice === undefined)) {
    return { error: "A cost price is required for every variation." };
  }
  if (!process.env.DATABASE_URL) return { error: "Connect Neon before saving inventory. See SETUP.md." };

  const { getPrismaClient } = await import("../db");
  const prisma = getPrismaClient();
  try {
    await prisma.$transaction(async (transaction) => {
      const category = await transaction.category.findFirst({
        where: { id: parsed.data.categoryId, productTypeId: parsed.data.productTypeId },
        include: { productType: true },
      });
      if (!category) throw new Error("Choose a category belonging to the selected product type.");
      const product = await transaction.product.create({
        data: {
          name: parsed.data.name,
          brand: parsed.data.brand,
          productTypeId: parsed.data.productTypeId,
          categoryId: parsed.data.categoryId,
          description: parsed.data.description || null,
          imageUrl: parsed.data.imageUrl || null,
        },
        include: { category: true },
      });
      const createdVariants = [];
      for (const input of parsed.data.variants) {
        const variant = await transaction.productVariant.create({
          data: {
            productId: product.id,
            sku: input.sku,
            modelCode: input.modelCode || null,
            storage: input.storage || null,
            color: input.color || null,
            price: input.price,
            costPrice: input.costPrice,
            quantity: input.quantity,
            minStock: input.minStock,
            maxStock: input.maxStock,
          },
        });
        createdVariants.push(variant);
        if (variant.quantity > 0) {
          await transaction.stockMovement.create({
            data: movementData(product, variant, {
              actorName,
              actorRole: role,
              type: "RESTOCK",
              quantity: variant.quantity,
              reference: "initial-stock",
              note: "Opening stock",
            }),
          });
        }
        await syncReorderAlert(transaction, variant);
      }
      await transaction.stockMovement.create({
        data: movementData(product, createdVariants[0], {
          actorName,
          actorRole: role,
          type: "ADJUSTMENT",
          quantity: 0,
          reference: "product-add",
          note: `Added product: ${parsed.data.name}; brand ${parsed.data.brand}; category ${product.category.name}; variations: ${createdVariants.map(variantSummary).join(" | ")}`,
        }),
      });
    });
  } catch (error) {
    if (error?.code === "P2002") return { error: "That SKU is already assigned to another variant." };
    if (error instanceof Error && error.message.startsWith("Choose a category")) return { error: error.message };
    console.error("Product creation failed:", error);
    return { error: "Could not save this product. Please try again." };
  }
  revalidateInventory();
  return { success: true };
}

export async function updateProduct(_previousState, formData) {
  const user = await requireActiveUser();
  const role = roleOf(user);
  const actorName = user.displayName || user.primaryEmail || "Team member";
  const productIdResult = plainText(100, 1).safeParse(formData.get("productId"));
  if (!productIdResult.success) return { error: "Product ID is missing or invalid." };
  const productId = productIdResult.data;
  const parsed = parseProductForm(formData);
  if (!parsed.success) return { error: "Check the product details and variations, including unique SKUs and stock limits." };
  if (role !== "staff" && parsed.data.variants.some((variant) => variant.costPrice === undefined)) {
    return { error: "A cost price is required for every variation." };
  }
  if (!process.env.DATABASE_URL) return { error: "Connect Neon before editing inventory. See SETUP.md." };

  const { getPrismaClient } = await import("../db");
  const prisma = getPrismaClient();
  try {
    await prisma.$transaction(async (transaction) => {
      const existing = await transaction.product.findUnique({
        where: { id: productId },
        include: { category: true, productType: true, variants: true },
      });
      if (!existing) throw new Error("Product not found.");
      const category = await transaction.category.findFirst({
        where: { id: parsed.data.categoryId, productTypeId: parsed.data.productTypeId },
        include: { productType: true },
      });
      if (!category) throw new Error("Choose a category belonging to the selected product type.");
      const productChanges = [
        ["name", existing.name, parsed.data.name],
        ["brand", existing.brand, parsed.data.brand],
        ["product type", existing.productType.name, category.productType?.name ?? existing.productType.name],
        ["category", existing.category.name, category.name],
        ["description", existing.description ?? "(none)", parsed.data.description || "(none)"],
        ["image", existing.imageUrl ?? "(none)", parsed.data.imageUrl || "(none)"],
      ].filter(([, previous, next]) => previous !== next);

      const existingById = new Map(existing.variants.map((variant) => [variant.id, variant]));
      const submittedIds = new Set();
      for (const input of parsed.data.variants) {
        if (!input.id) {
          if (role === "staff") throw new Error("Staff cannot add product variations.");
          continue;
        }
        if (!existingById.has(input.id) || submittedIds.has(input.id)) {
          throw new Error("A submitted variation does not belong to this product.");
        }
        submittedIds.add(input.id);
        const previous = existingById.get(input.id);
        const status = input.status ?? previous.status;
        if (role === "staff" && (
          input.price !== Number(previous.price)
          || input.quantity !== previous.quantity
          || input.minStock !== previous.minStock
          || input.maxStock !== previous.maxStock
          || status !== previous.status
        )) {
          throw new Error("Price, stock settings, and status can only be changed by a manager.");
        }
        if (status === "ARCHIVED" && input.quantity > 0) {
          throw new Error("Set a variation's stock to zero before archiving it.");
        }
      }
      if (existing.variants.some((variant) => !submittedIds.has(variant.id))) {
        throw new Error("Keep every existing variation in the form. Archive unused variations instead.");
      }

      const product = await transaction.product.update({
        where: { id: productId },
        data: {
          name: parsed.data.name,
          brand: parsed.data.brand,
          productTypeId: parsed.data.productTypeId,
          categoryId: parsed.data.categoryId,
          description: parsed.data.description || null,
          imageUrl: parsed.data.imageUrl || null,
        },
        include: { category: true },
      });

      let editMovementVariant = null;
      for (const input of parsed.data.variants) {
        const data = {
          sku: input.sku,
          modelCode: input.modelCode || null,
          storage: input.storage || null,
          color: input.color || null,
          price: input.price,
          costPrice: role === "staff" ? Number(existingById.get(input.id).costPrice) : input.costPrice,
          quantity: input.quantity,
          minStock: input.minStock,
          maxStock: input.maxStock,
        };
        if (!input.id) {
          const variant = await transaction.productVariant.create({
            data: { ...data, productId, status: "ACTIVE" },
          });
          await transaction.stockMovement.create({
            data: movementData(product, variant, {
              actorName,
              actorRole: role,
              type: "ADJUSTMENT",
              quantity: variant.quantity,
              reference: "variation-add",
              note: `Added variation: ${variantSummary(variant)}`,
            }),
          });
          await syncReorderAlert(transaction, variant);
          continue;
        }
        const previous = existingById.get(input.id);
        const variant = await transaction.productVariant.update({
          where: { id: input.id },
          data: { ...data, status: input.status ?? previous.status },
        });
        editMovementVariant ||= variant;
        const quantityChange = variant.quantity - previous.quantity;
        const variantChanges = [
          ["SKU", previous.sku, variant.sku],
          ["model code", previous.modelCode ?? "(none)", variant.modelCode ?? "(none)"],
          ["storage", previous.storage ?? "(none)", variant.storage ?? "(none)"],
          ["color", previous.color ?? "(none)", variant.color ?? "(none)"],
          ["price", Number(previous.price), Number(variant.price)],
          ["cost price", Number(previous.costPrice), Number(variant.costPrice)],
          ["minimum stock", previous.minStock, variant.minStock],
          ["maximum stock", previous.maxStock, variant.maxStock],
          ["status", previous.status, variant.status],
        ].filter(([, before, after]) => before !== after);
        await syncReorderAlert(transaction, variant);
        if (quantityChange !== 0 || variantChanges.length > 0) {
          const details = [
            quantityChange !== 0 ? `stock ${previous.quantity} -> ${variant.quantity}` : null,
            ...variantChanges.map(([field, before, after]) => `${field}: ${before} -> ${after}`),
          ].filter(Boolean).join("; ");
          await transaction.stockMovement.create({
            data: movementData(product, variant, {
              actorName,
              actorRole: role,
              type: "ADJUSTMENT",
              quantity: quantityChange,
              reference: "variant-edit",
              note: `Updated variation: ${details}`,
            }),
          });
        }
      }
      if (productChanges.length > 0 && editMovementVariant) {
        await transaction.stockMovement.create({
          data: movementData(product, editMovementVariant, {
            actorName,
            actorRole: role,
            type: "ADJUSTMENT",
            quantity: 0,
            reference: "product-edit",
            note: `Updated product: ${productChanges.map(([field, previous, next]) => `${field}: ${previous} -> ${next}`).join("; ")}`,
          }),
        });
      }
    });
  } catch (error) {
    if (error?.code === "P2002") return { error: "That SKU is already assigned to another variant." };
    if (error instanceof Error && ["Product not found.", "Choose a category belonging to the selected product type.", "A submitted variation does not belong to this product.", "Staff cannot add product variations.", "Price, stock settings, and status can only be changed by a manager.", "Set a variation's stock to zero before archiving it.", "Keep every existing variation in the form. Archive unused variations instead."].includes(error.message)) {
      return { error: error.message };
    }
    console.error("Product update failed:", error);
    return { error: "Could not update this product. Please try again." };
  }
  revalidateInventory();
  return { success: true };
}

export async function deleteProduct(formData) {
  const user = await requireManager();
  const role = roleOf(user);
  const actorName = user.displayName || user.primaryEmail || "Team member";
  const productIdResult = plainText(100, 1).safeParse(formData.get("productId"));
  if (!productIdResult.success) return { error: "Product ID is missing or invalid." };
  const productId = productIdResult.data;
  if (!process.env.DATABASE_URL) return { error: "Connect Neon before deleting inventory. See SETUP.md." };

  const { getPrismaClient } = await import("../db");
  const prisma = getPrismaClient();
  try {
    await prisma.$transaction(async (transaction) => {
      const product = await transaction.product.findUnique({
        where: { id: productId },
        include: { category: true, variants: true },
      });
      if (!product) throw new Error("Product not found.");
      for (const variant of product.variants) {
        await transaction.stockMovement.create({
          data: movementData(product, variant, {
            actorName,
            actorRole: role,
            type: "DELETE",
            quantity: -variant.quantity,
            reference: "product-deletion",
            note: "Product deleted from inventory",
          }),
        });
      }
      await transaction.product.delete({ where: { id: productId } });
    });
  } catch (error) {
    if (error?.code === "P2025") return { error: "Product not found." };
    console.error("Product deletion failed:", error);
    return { error: "Could not delete the product. Please try again." };
  }
  revalidateInventory();
  return { success: true };
}

export async function recordSale(_previousState, formData) {
  const user = await requireActiveUser();
  const role = roleOf(user);
  const actorName = user.displayName || user.primaryEmail || "Team member";
  const parsed = saleSchema.safeParse({
    variantId: formData.get("variantId"),
    quantity: formData.get("quantity"),
    customer: formData.get("customer"),
  });
  if (!parsed.success) {
    return { error: "Choose a variation, enter a valid quantity, and check the customer name." };
  }
  const { variantId, quantity, customer } = parsed.data;
  if (!process.env.DATABASE_URL) return { error: "Connect Neon before recording sales. See SETUP.md." };

  const { getPrismaClient } = await import("../db");
  const prisma = getPrismaClient();
  const reference = `SALE-${randomUUID()}`;
  try {
    await prisma.$transaction(async (transaction) => {
      const variant = await transaction.productVariant.findUnique({
        where: { id: variantId },
        include: { product: { include: { category: true } } },
      });
      if (!variant || variant.status !== "ACTIVE") throw new Error("Choose an active variation.");
      const stockUpdate = await transaction.productVariant.updateMany({
        where: { id: variantId, status: "ACTIVE", quantity: { gte: quantity } },
        data: { quantity: { decrement: quantity } },
      });
      if (stockUpdate.count !== 1) throw new Error("Not enough stock available.");
      await transaction.saleItem.create({
        data: {
          reference,
          variantId,
          ...productSnapshot(variant.product, variant),
          actorName,
          actorRole: role,
          quantity,
          unitPrice: variant.price,
          costPrice: variant.costPrice,
          customer: customer || null,
        },
      });
      const updated = await transaction.productVariant.findUnique({ where: { id: variantId } });
      if (!updated) throw new Error("Variation not found.");
      await transaction.stockMovement.create({
        data: movementData(variant.product, variant, {
          actorName,
          actorRole: role,
          type: "SALE",
          quantity: -quantity,
          reference,
        }),
      });
      await syncReorderAlert(transaction, updated);
    });
  } catch (error) {
    if (error instanceof Error && ["Choose an active variation.", "Not enough stock available.", "Variation not found."].includes(error.message)) {
      return { error: error.message };
    }
    console.error("Sale recording failed:", error);
    return { error: "Could not record this sale. Please try again." };
  }
  revalidateInventory();
  return { success: true };
}

export async function updateReorderStatus(formData) {
  const user = await requireManager();
  const role = roleOf(user);
  const actorName = user.displayName || user.primaryEmail || "Team member";
  const parsed = reorderStatusSchema.safeParse(formObject(formData, ["id", "status"]));
  if (!parsed.success) return { error: "Invalid reorder update." };
  const { id, status } = parsed.data;
  if (!process.env.DATABASE_URL) return { error: "Connect Neon before updating reorder alerts." };
  const { getPrismaClient } = await import("../db");
  const prisma = getPrismaClient();
  try {
    await prisma.$transaction(async (transaction) => {
      const alert = await transaction.reorderAlert.findUnique({
        where: { id },
        include: { variant: { include: { product: { include: { category: true } } } } },
      });
      if (!alert) throw new Error("Reorder alert not found.");
      const allowed = status === "ORDERED"
        ? alert.status === "PENDING"
        : ["PENDING", "ORDERED"].includes(alert.status);
      if (!allowed) throw new Error("This reorder alert has already been processed.");
      const changed = await transaction.reorderAlert.updateMany({
        where: { id, status: alert.status },
        data: { status },
      });
      if (changed.count !== 1) throw new Error("This reorder alert has already been processed.");
      if (status === "RECEIVED") {
        const variant = await transaction.productVariant.update({
          where: { id: alert.variantId },
          data: { quantity: { increment: alert.quantity } },
        });
        await transaction.stockMovement.create({
          data: movementData(alert.variant.product, variant, {
            type: "RESTOCK",
            quantity: alert.quantity,
            reference: id,
            actorName,
            actorRole: role,
          }),
        });
      }
    });
  } catch (error) {
    if (error instanceof Error && ["Reorder alert not found.", "This reorder alert has already been processed."].includes(error.message)) {
      return { error: error.message };
    }
    console.error("Reorder update failed:", error);
    return { error: "Could not update this reorder alert. Please try again." };
  }
  revalidateInventory();
  return { success: true };
}

export async function updateReorderQuantity(formData) {
  await requireManager();
  const parsed = reorderQuantitySchema.safeParse(formObject(formData, ["id", "quantity"]));
  if (!parsed.success) return { error: "Enter a reorder quantity of at least 1." };
  const { id, quantity } = parsed.data;
  if (!process.env.DATABASE_URL) return { error: "Connect Neon before updating reorder alerts." };
  const { getPrismaClient } = await import("../db");
  const prisma = getPrismaClient();
  try {
    await prisma.$transaction(async (transaction) => {
      const alert = await transaction.reorderAlert.findUnique({
        where: { id },
        select: { id: true, status: true },
      });
      if (!alert) throw new Error("Reorder alert not found.");
      if (alert.status !== "PENDING") throw new Error("Only pending reorder alerts can be edited.");
      const changed = await transaction.reorderAlert.updateMany({
        where: { id, status: "PENDING" },
        data: { quantity },
      });
      if (changed.count !== 1) throw new Error("Only pending reorder alerts can be edited.");
    });
  } catch (error) {
    if (error instanceof Error && [
      "Reorder alert not found.",
      "Only pending reorder alerts can be edited.",
    ].includes(error.message)) {
      return { error: error.message };
    }
    console.error("Reorder quantity update failed:", error);
    return { error: "Could not update this reorder quantity. Please try again." };
  }
  revalidateInventory();
  return { success: true };
}

export async function createEmployee(_previousState, formData) {
  await requireAdminUser();
  if (!hexclaveServerApp) return { error: "Configure Hexclave before creating accounts." };
  const parsed = employeeSchema.safeParse(formObject(formData, ["displayName", "email", "password", "role"]));
  if (!parsed.success) return { error: "Use a valid email, a name, and a password of at least 8 characters." };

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
  } catch (error) {
    console.error("Employee creation failed:", error);
    return { error: "Could not create the employee. Check whether this email already has an account." };
  }
  revalidatePath("/users");
  return { success: true };
}

export async function updateEmployee(formData) {
  const admin = await requireAdminUser();
  if (!hexclaveServerApp) return { error: "Configure Hexclave before managing accounts." };
  const parsed = employeeUpdateSchema.safeParse(formObject(formData, ["userId", "role", "status"]));
  if (!parsed.success) return { error: "Invalid account update." };
  const { userId, role, status } = parsed.data;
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

export async function deleteEmployee(formData) {
  const admin = await requireAdminUser();
  if (!hexclaveServerApp) return { error: "Configure Hexclave before managing accounts." };

  const parsed = z.object({
    userId: plainText(128, 1),
  }).safeParse(formObject(formData, ["userId"]));
  if (!parsed.success) return { error: "Invalid account." };

  const { userId } = parsed.data;
  if (userId === admin.id) return { error: "You cannot delete your own administrator account." };

  const target = await hexclaveServerApp.getUser(userId);
  if (!target) return { error: "Employee account not found." };

  if (target.serverMetadata?.role === "admin" && target.serverMetadata?.status !== "inactive") {
    const users = await hexclaveServerApp.listUsers({ limit: 1000 });
    const otherActiveAdmins = users.filter((user) => user.id !== userId && user.serverMetadata?.role === "admin" && user.serverMetadata?.status !== "inactive");
    if (otherActiveAdmins.length === 0) return { error: "At least one active administrator account must remain." };
  }

  try {
    await target.delete();
  } catch (error) {
    console.error("Employee deletion failed:", error);
    return { error: "Could not delete this employee account. Please try again." };
  }

  revalidatePath("/users");
  return { success: true };
}

export async function resetEmployeePassword(formData) {
  await requireAdminUser();
  if (!hexclaveServerApp) return { error: "Configure Hexclave before managing accounts." };

  const parsed = z.object({
    userId: plainText(128, 1),
    password: z.string().min(8).max(256),
  }).safeParse(formObject(formData, ["userId", "password"]));
  if (!parsed.success) return { error: "Enter a password of at least 8 characters." };

  const target = await hexclaveServerApp.getUser(parsed.data.userId);
  if (!target) return { error: "Employee account not found." };
  if (!["staff", "manager"].includes(target.serverMetadata?.role)) {
    return { error: "Only staff and manager passwords can be reset here." };
  }

  try {
    const passwordResult = await target.setPassword({ password: parsed.data.password });
    if (passwordResult) return { error: "The new password does not meet the authentication requirements." };
  } catch (error) {
    console.error("Employee password reset failed:", error);
    return { error: "Could not reset this employee's password." };
  }

  revalidatePath("/users");
  return { success: true };
}
