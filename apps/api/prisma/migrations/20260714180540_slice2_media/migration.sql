-- CreateEnum
CREATE TYPE "wardrobe_image_status" AS ENUM ('pending', 'uploaded', 'processed', 'failed');

-- CreateTable
CREATE TABLE "wardrobe_images" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "wardrobe_item_id" UUID,
    "storage_key" TEXT NOT NULL,
    "content_type" TEXT NOT NULL,
    "size_bytes" INTEGER,
    "width" INTEGER,
    "height" INTEGER,
    "status" "wardrobe_image_status" NOT NULL DEFAULT 'pending',
    "detection_meta" JSONB,
    "processed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "wardrobe_images_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "wardrobe_images_storage_key_key" ON "wardrobe_images"("storage_key");

-- CreateIndex
CREATE INDEX "wardrobe_images_user_id_idx" ON "wardrobe_images"("user_id");

-- CreateIndex
CREATE INDEX "wardrobe_images_wardrobe_item_id_idx" ON "wardrobe_images"("wardrobe_item_id");

-- CreateIndex
CREATE INDEX "wardrobe_images_deleted_at_idx" ON "wardrobe_images"("deleted_at");

-- AddForeignKey
ALTER TABLE "wardrobe_images" ADD CONSTRAINT "wardrobe_images_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

