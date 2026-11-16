-- Migration: Add Size Guide, Preset, Notes, Materials, and Care Instructions to Products table
-- Date: 2026-11-09

ALTER TABLE `products` 
  ADD COLUMN IF NOT EXISTS `has_size_guide` TINYINT(1) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS `size_guide_type` VARCHAR(100) NULL,
  ADD COLUMN IF NOT EXISTS `size_guide` LONGTEXT NULL,
  ADD COLUMN IF NOT EXISTS `material` TEXT NULL,
  ADD COLUMN IF NOT EXISTS `care_instructions` TEXT NULL;

