-- AlterTable
ALTER TABLE "body_profiles" ADD COLUMN     "measurements" JSONB NOT NULL DEFAULT '[]',
ADD COLUMN     "weight_kg" DOUBLE PRECISION;

-- CreateTable
CREATE TABLE "size_charts" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "garment_category" TEXT NOT NULL,
    "brand_id" UUID,
    "strategy" TEXT,
    "entries" JSONB NOT NULL DEFAULT '[]',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "size_charts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "size_charts_garment_category_idx" ON "size_charts"("garment_category");

-- CreateIndex
CREATE INDEX "size_charts_brand_id_idx" ON "size_charts"("brand_id");

-- CreateIndex
CREATE INDEX "size_charts_deleted_at_idx" ON "size_charts"("deleted_at");
