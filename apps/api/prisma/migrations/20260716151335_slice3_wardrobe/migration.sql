-- CreateEnum
CREATE TYPE "wardrobe_category" AS ENUM ('top', 'bottom', 'one_piece', 'outerwear', 'footwear', 'accessory', 'undergarment', 'other');

-- CreateEnum
CREATE TYPE "pattern" AS ENUM ('solid', 'striped', 'checked', 'floral', 'graphic', 'dotted', 'textured', 'other');

-- CreateEnum
CREATE TYPE "season" AS ENUM ('spring', 'summer', 'fall', 'winter', 'all_season');

-- CreateEnum
CREATE TYPE "occasion" AS ENUM ('casual', 'work', 'formal', 'active', 'lounge', 'evening', 'special');

-- CreateEnum
CREATE TYPE "formality" AS ENUM ('very_casual', 'casual', 'smart_casual', 'business', 'formal');

-- CreateEnum
CREATE TYPE "condition" AS ENUM ('like_new', 'good', 'fair', 'worn');

-- CreateEnum
CREATE TYPE "color_family" AS ENUM ('black', 'white', 'gray', 'beige', 'brown', 'red', 'orange', 'yellow', 'green', 'blue', 'purple', 'pink', 'multi', 'other');

-- CreateEnum
CREATE TYPE "item_status" AS ENUM ('active', 'archived');

-- CreateEnum
CREATE TYPE "provenance" AS ENUM ('owned', 'wishlist', 'gifted');

-- AlterTable
ALTER TABLE "wardrobe_images" ADD COLUMN     "is_primary" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "position" INTEGER;

-- CreateTable
CREATE TABLE "wardrobe_items" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "name" TEXT,
    "category" "wardrobe_category" NOT NULL,
    "subcategory" TEXT,
    "brand" TEXT,
    "size" TEXT,
    "pattern" "pattern",
    "formality" "formality",
    "condition" "condition",
    "primary_color_family" "color_family",
    "colors" JSONB NOT NULL DEFAULT '[]',
    "materials" JSONB NOT NULL DEFAULT '[]',
    "seasons" "season"[],
    "occasions" "occasion"[],
    "is_favorite" BOOLEAN NOT NULL DEFAULT false,
    "status" "item_status" NOT NULL DEFAULT 'active',
    "provenance" "provenance" NOT NULL DEFAULT 'owned',
    "wear_count" INTEGER NOT NULL DEFAULT 0,
    "last_worn_at" TIMESTAMP(3),
    "ai_metadata" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "wardrobe_items_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "wardrobe_items_user_id_idx" ON "wardrobe_items"("user_id");

-- CreateIndex
CREATE INDEX "wardrobe_items_category_idx" ON "wardrobe_items"("category");

-- CreateIndex
CREATE INDEX "wardrobe_items_status_idx" ON "wardrobe_items"("status");

-- CreateIndex
CREATE INDEX "wardrobe_items_deleted_at_idx" ON "wardrobe_items"("deleted_at");

-- AddForeignKey
ALTER TABLE "wardrobe_images" ADD CONSTRAINT "wardrobe_images_wardrobe_item_id_fkey" FOREIGN KEY ("wardrobe_item_id") REFERENCES "wardrobe_items"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wardrobe_items" ADD CONSTRAINT "wardrobe_items_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

