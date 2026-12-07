-- Migration: Add unique constraints to products and categories
-- Database: MySQL (veloce_db)
-- Phase 2: Data integrity and persistence

-- 1. Ensure unique SKU for products
-- In MySQL InnoDB, UNIQUE indexes allow multiple NULL entries (for products without an assigned SKU)
-- while enforcing uniqueness for non-null SKUs.
ALTER TABLE `products` ADD UNIQUE INDEX `uq_products_sku` (`sku`);

-- 2. Ensure unique name and slug for categories
ALTER TABLE `categories` ADD UNIQUE INDEX `uq_categories_name` (`name`);
ALTER TABLE `categories` ADD UNIQUE INDEX `uq_categories_slug` (`slug`);
