BEGIN;

CREATE TYPE "ProductVariantStatus" AS ENUM ('ACTIVE', 'ARCHIVED');

CREATE TABLE "ProductType" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ProductType_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Category" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "productTypeId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Category_pkey" PRIMARY KEY ("id")
);

INSERT INTO "ProductType" ("id", "name", "slug") VALUES
    ('pt-smartphones', 'Smartphones', 'smartphones'),
    ('pt-laptops-pc', 'Laptops & PC', 'laptops-pc'),
    ('pt-peripherals', 'Peripherals', 'peripherals'),
    ('pt-accessories', 'Accessories', 'accessories'),
    ('pt-gadgets', 'Gadgets', 'gadgets');

INSERT INTO "Category" ("id", "name", "productTypeId") VALUES
    ('cat-iphone', 'iPhone', 'pt-smartphones'),
    ('cat-android', 'Android', 'pt-smartphones'),
    ('cat-ipad', 'iPad', 'pt-gadgets'),
    ('cat-mac', 'Mac', 'pt-laptops-pc'),
    ('cat-accessories', 'Accessories', 'pt-accessories'),
    ('cat-other', 'Other', 'pt-gadgets'),
    ('cat-chargers-cables', 'Chargers & Cables', 'pt-accessories'),
    ('cat-cases-protection', 'Cases & Protection', 'pt-accessories'),
    ('cat-audio', 'Audio', 'pt-accessories');

INSERT INTO "Category" ("id", "name", "productTypeId")
SELECT
    'cat-' || md5(legacy."name"),
    legacy."name",
    CASE lower(legacy."name")
        WHEN 'iphone' THEN 'pt-smartphones'
        WHEN 'android' THEN 'pt-smartphones'
        WHEN 'mac' THEN 'pt-laptops-pc'
        WHEN 'accessories' THEN 'pt-accessories'
        ELSE 'pt-gadgets'
    END
FROM (
    SELECT DISTINCT COALESCE(NULLIF(BTRIM("category"), ''), 'Other') AS "name"
    FROM "Product"
) AS legacy
WHERE NOT EXISTS (
    SELECT 1 FROM "Category" category WHERE category."name" = legacy."name"
);

ALTER TABLE "Product"
    ADD COLUMN "brand" TEXT NOT NULL DEFAULT 'Unbranded',
    ADD COLUMN "productTypeId" TEXT,
    ADD COLUMN "categoryId" TEXT;

UPDATE "Product" product
SET
    "brand" = CASE lower(COALESCE(product."category", ''))
        WHEN 'iphone' THEN 'Apple'
        WHEN 'ipad' THEN 'Apple'
        WHEN 'mac' THEN 'Apple'
        ELSE 'Unbranded'
    END,
    "productTypeId" = category."productTypeId",
    "categoryId" = category."id"
FROM "Category" category
WHERE category."name" = COALESCE(NULLIF(BTRIM(product."category"), ''), 'Other');

ALTER TABLE "Product"
    ALTER COLUMN "productTypeId" SET NOT NULL,
    ALTER COLUMN "categoryId" SET NOT NULL;

CREATE TABLE "ProductVariant" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "sku" TEXT NOT NULL,
    "modelCode" TEXT,
    "storage" TEXT,
    "color" TEXT,
    "price" DECIMAL(12,2) NOT NULL,
    "costPrice" DECIMAL(12,2) NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 0,
    "minStock" INTEGER NOT NULL DEFAULT 5,
    "maxStock" INTEGER NOT NULL DEFAULT 50,
    "status" "ProductVariantStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ProductVariant_pkey" PRIMARY KEY ("id")
);

INSERT INTO "ProductVariant" (
    "id", "productId", "sku", "modelCode", "storage", "color", "price",
    "costPrice", "quantity", "minStock", "maxStock", "status", "createdAt", "updatedAt"
)
SELECT
    'legacy-' || product."id",
    product."id",
    product."sku",
    product."model",
    product."storage",
    product."color",
    product."price",
    product."costPrice",
    product."quantity",
    product."minStock",
    product."maxStock",
    'ACTIVE',
    product."createdAt",
    product."updatedAt"
FROM "Product" product;

ALTER TABLE "Sale"
    ADD COLUMN "variantId" TEXT,
    ADD COLUMN "variantSku" TEXT,
    ADD COLUMN "variantStorage" TEXT,
    ADD COLUMN "variantColor" TEXT;

UPDATE "Sale" sale
SET
    "variantId" = variant."id",
    "variantSku" = variant."sku",
    "variantStorage" = variant."storage",
    "variantColor" = variant."color",
    "productName" = COALESCE(sale."productName", product."name"),
    "productCategory" = COALESCE(sale."productCategory", category."name")
FROM "ProductVariant" variant
JOIN "Product" product ON product."id" = variant."productId"
JOIN "Category" category ON category."id" = product."categoryId"
WHERE sale."productId" = variant."productId";

ALTER TABLE "StockMovement"
    ADD COLUMN "variantId" TEXT,
    ADD COLUMN "variantSku" TEXT,
    ADD COLUMN "variantStorage" TEXT,
    ADD COLUMN "variantColor" TEXT;

UPDATE "StockMovement" movement
SET
    "variantId" = variant."id",
    "variantSku" = variant."sku",
    "variantStorage" = variant."storage",
    "variantColor" = variant."color",
    "productName" = COALESCE(movement."productName", product."name"),
    "productCategory" = COALESCE(movement."productCategory", category."name")
FROM "ProductVariant" variant
JOIN "Product" product ON product."id" = variant."productId"
JOIN "Category" category ON category."id" = product."categoryId"
WHERE movement."productId" = variant."productId";

ALTER TABLE "ReorderRequest" ADD COLUMN "variantId" TEXT;
UPDATE "ReorderRequest" request
SET "variantId" = variant."id"
FROM "ProductVariant" variant
WHERE request."productId" = variant."productId";
ALTER TABLE "ReorderRequest" ALTER COLUMN "variantId" SET NOT NULL;

ALTER TABLE "Sale" DROP CONSTRAINT "Sale_productId_fkey";
ALTER TABLE "StockMovement" DROP CONSTRAINT "StockMovement_productId_fkey";
ALTER TABLE "ReorderRequest" DROP CONSTRAINT "ReorderRequest_productId_fkey";

ALTER TABLE "Sale" RENAME TO "SaleItem";
ALTER TABLE "SaleItem" RENAME CONSTRAINT "Sale_pkey" TO "SaleItem_pkey";
ALTER INDEX "Sale_reference_key" RENAME TO "SaleItem_reference_key";
ALTER INDEX "Sale_createdAt_idx" RENAME TO "SaleItem_createdAt_idx";
DROP INDEX "Sale_productId_idx";
ALTER TABLE "SaleItem" DROP COLUMN "productId";

ALTER TABLE "ReorderRequest" RENAME TO "ReorderAlert";
ALTER TABLE "ReorderAlert" RENAME CONSTRAINT "ReorderRequest_pkey" TO "ReorderAlert_pkey";
DROP INDEX "ReorderRequest_productId_key";
ALTER TABLE "ReorderAlert" DROP COLUMN "productId";

DROP INDEX "StockMovement_productId_idx";
ALTER TABLE "StockMovement" DROP COLUMN "productId";

DROP INDEX "Product_sku_key";
DROP INDEX "Product_category_idx";
DROP INDEX "Product_quantity_minStock_idx";
ALTER TABLE "Product"
    DROP COLUMN "category",
    DROP COLUMN "model",
    DROP COLUMN "storage",
    DROP COLUMN "color",
    DROP COLUMN "sku",
    DROP COLUMN "price",
    DROP COLUMN "costPrice",
    DROP COLUMN "quantity",
    DROP COLUMN "minStock",
    DROP COLUMN "maxStock";

CREATE UNIQUE INDEX "ProductType_name_key" ON "ProductType"("name");
CREATE UNIQUE INDEX "ProductType_slug_key" ON "ProductType"("slug");
CREATE UNIQUE INDEX "Category_name_key" ON "Category"("name");
CREATE INDEX "Category_productTypeId_idx" ON "Category"("productTypeId");
CREATE INDEX "Product_productTypeId_categoryId_idx" ON "Product"("productTypeId", "categoryId");
CREATE UNIQUE INDEX "ProductVariant_sku_key" ON "ProductVariant"("sku");
CREATE INDEX "ProductVariant_productId_idx" ON "ProductVariant"("productId");
CREATE INDEX "ProductVariant_quantity_minStock_idx" ON "ProductVariant"("quantity", "minStock");
CREATE INDEX "ProductVariant_status_idx" ON "ProductVariant"("status");
CREATE INDEX "SaleItem_variantId_idx" ON "SaleItem"("variantId");
CREATE INDEX "StockMovement_variantId_idx" ON "StockMovement"("variantId");
CREATE UNIQUE INDEX "ReorderAlert_variantId_key" ON "ReorderAlert"("variantId");
CREATE INDEX "ReorderAlert_status_idx" ON "ReorderAlert"("status");

ALTER TABLE "Category"
    ADD CONSTRAINT "Category_productTypeId_fkey"
    FOREIGN KEY ("productTypeId") REFERENCES "ProductType"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Product"
    ADD CONSTRAINT "Product_productTypeId_fkey"
    FOREIGN KEY ("productTypeId") REFERENCES "ProductType"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Product"
    ADD CONSTRAINT "Product_categoryId_fkey"
    FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ProductVariant"
    ADD CONSTRAINT "ProductVariant_productId_fkey"
    FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SaleItem"
    ADD CONSTRAINT "SaleItem_variantId_fkey"
    FOREIGN KEY ("variantId") REFERENCES "ProductVariant"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "StockMovement"
    ADD CONSTRAINT "StockMovement_variantId_fkey"
    FOREIGN KEY ("variantId") REFERENCES "ProductVariant"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ReorderAlert"
    ADD CONSTRAINT "ReorderAlert_variantId_fkey"
    FOREIGN KEY ("variantId") REFERENCES "ProductVariant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

COMMIT;
