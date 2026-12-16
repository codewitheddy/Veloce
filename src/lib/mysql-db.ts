/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Ropenix Unified MySQL Database Engine
 * Primary and standalone database layer powered by MySQL (mysql2/promise).
 * Configured for local XAMPP and production MySQL environments.
 */

import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import crypto from 'crypto';
import { sanitizeProductImageFields } from './image-storage';
import {
  Supplier,
  SupplierProduct,
  SupplierIntakeBatch,
  SupplierPayment,
  SupplierLedgerEntry,
  SupplierStatement,
  SupplierDashboardMetrics,
  SupplierReportData,
  SupplierPaymentStatus
} from '../types/supplier';

dotenv.config();

let dbPool: mysql.Pool | null = null;
let isInitialized = false;
let isInitializing = false;

// Host sanitize helper
export function getDbHost(): string {
  let host = (process.env.DB_HOST || '127.0.0.1').trim();
  if (host === 'localhhost' || host === 'localhost') {
    host = '127.0.0.1';
  }
  return host;
}

export function getDbUser(): string {
  return (process.env.DB_USER || 'root').trim();
}

export function getDbPassword(): string {
  return process.env.DB_PASSWORD !== undefined ? process.env.DB_PASSWORD : '';
}

export function getDbName(): string {
  return (process.env.DB_NAME || 'ropenix').trim();
}

export function normalizeImageUrl(url: string | null | undefined): string {
  if (!url || typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  const uploadsMatch = trimmed.match(/\/uploads\/([^?#]+)/i);
  if (uploadsMatch && uploadsMatch[1]) {
    return `/uploads/${uploadsMatch[1].toLowerCase()}`;
  }
  try {
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      const parsed = new URL(trimmed);
      return `${parsed.host.toLowerCase()}${parsed.pathname.replace(/\/+$/, '').toLowerCase()}`;
    }
  } catch {
    // fallback
  }
  return trimmed.split('?')[0].split('#')[0].replace(/\/+$/, '').toLowerCase();
}

export function dedupeUrls(urls: (string | null | undefined)[]): string[] {
  if (!Array.isArray(urls)) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of urls) {
    if (!raw || typeof raw !== 'string') continue;
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const key = normalizeImageUrl(trimmed);
    if (key && !seen.has(key)) {
      seen.add(key);
      result.push(trimmed);
    } else if (!key && !seen.has(trimmed)) {
      seen.add(trimmed);
      result.push(trimmed);
    }
  }
  return result;
}

export function getDbPort(): number {
  return Number(process.env.DB_PORT) || 3306;
}

// Return true if MySQL credentials are ready
export function isDbConfigured(): boolean {
  return true;
}

// Get or initialize MySQL connection pool (with auto-database creation for XAMPP)
export async function getDbPool(): Promise<mysql.Pool> {
  if (dbPool) {
    return dbPool;
  }

  const host = getDbHost();
  const user = getDbUser();
  const password = getDbPassword();
  const database = getDbName();
  const port = getDbPort();

  try {
    // 1. Ensure database exists on server (creates 'ropenix' in XAMPP if not present)
    try {
      const rootConn = await mysql.createConnection({
        host,
        port,
        user,
        password,
        connectTimeout: 4000,
      });
      await rootConn.query(`CREATE DATABASE IF NOT EXISTS \`${database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`);
      await rootConn.end();
    } catch (createDbErr: any) {
      console.warn('[MySQL] Database existence check notice:', createDbErr.message || createDbErr);
    }

    // 2. Create connection pool with target database
    dbPool = mysql.createPool({
      host,
      port,
      user,
      password,
      database,
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
      connectTimeout: 6000,
      enableKeepAlive: true,
      keepAliveInitialDelay: 10000,
    });

    // Test connection
    const testConn = await dbPool.getConnection();
    console.log(`[MySQL] Successfully connected to MySQL database: ${database}@${host}:${port}`);
    testConn.release();

    if (!isInitialized && !isInitializing) {
      await initializeDatabaseSchema();
    }

    return dbPool;
  } catch (error: any) {
    console.warn('[MySQL] Connection pool attempt failed:', error.message || error);
    if (dbPool) {
      try {
        await dbPool.end();
      } catch (_) {}
    }
    dbPool = null;
    throw error;
  }
}

// Gracefully close MySQL connection pool (used in CLI scripts & tests)
export async function closeDbPool(): Promise<void> {
  if (dbPool) {
    try {
      await dbPool.end();
    } catch (_) {}
    dbPool = null;
    isInitialized = false;
    isInitializing = false;
  }
}

// Initialize all database schemas
export async function initializeDatabaseSchema(): Promise<void> {
  if (isInitialized) return;
  isInitializing = true;

  try {
    const pool = dbPool || (await getDbPool());
    console.log('[MySQL] Verifying and initializing database schema tables...');

    // 1. Users Table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS users (
        id VARCHAR(255) PRIMARY KEY,
        email VARCHAR(255) NOT NULL UNIQUE,
        username VARCHAR(255) NULL,
        password_hash VARCHAR(255) NOT NULL,
        first_name VARCHAR(255) NULL,
        last_name VARCHAR(255) NULL,
        phone VARCHAR(100) NULL,
        role VARCHAR(50) DEFAULT 'customer',
        is_staff TINYINT(1) DEFAULT 0,
        is_superuser TINYINT(1) DEFAULT 0,
        email_verified TINYINT(1) DEFAULT 1,
        avatar_url LONGTEXT NULL,
        referral_code VARCHAR(100) NULL,
        partner_tier VARCHAR(50) DEFAULT 'Silver',
        address TEXT NULL,
        city VARCHAR(100) NULL,
        country VARCHAR(100) NULL,
        created_at VARCHAR(100) NOT NULL,
        updated_at VARCHAR(100) NOT NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // 2. Products Table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS products (
        id VARCHAR(255) PRIMARY KEY,
        sku VARCHAR(255) NULL,
        slug VARCHAR(255) NULL,
        name VARCHAR(255) NOT NULL,
        brand VARCHAR(255) NULL,
        country_of_origin VARCHAR(255) NULL,
        description TEXT NULL,
        shortDescription TEXT NULL,
        detailedDescription LONGTEXT NULL,
        price DECIMAL(15, 2) NOT NULL,
        originalPrice DECIMAL(15, 2) NULL,
        costPrice DECIMAL(15, 2) NULL,
        previousPrice DECIMAL(15, 2) NULL,
        category VARCHAR(255) NULL,
        subcategory VARCHAR(255) NULL,
        tags TEXT NULL,
        type VARCHAR(50) NOT NULL,
        imageUrl LONGTEXT NULL,
        images LONGTEXT NULL,
        stock INT DEFAULT 0,
        lowStockThreshold INT DEFAULT 5,
        rating DECIMAL(3, 2) DEFAULT 0,
        reviewsCount INT DEFAULT 0,
        variations LONGTEXT NULL,
        reviews LONGTEXT NULL,
        features LONGTEXT NULL,
        specifications LONGTEXT NULL,
        whatsInTheBox LONGTEXT NULL,
        digitalFileUrl LONGTEXT NULL,
        status VARCHAR(50) DEFAULT 'Active',
        is_featured TINYINT(1) DEFAULT 0,
        paymentRestriction VARCHAR(50) DEFAULT 'both',
        backInStockAlert TINYINT(1) DEFAULT 0,
        has_size_guide TINYINT(1) DEFAULT 0,
        size_guide_type VARCHAR(100) NULL,
        size_guide LONGTEXT NULL,
        material TEXT NULL,
        care_instructions TEXT NULL,
        created_at VARCHAR(100) NULL,
        updated_at VARCHAR(100) NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // 3. Orders Table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS orders (
        id VARCHAR(255) PRIMARY KEY,
        customerName VARCHAR(255) NOT NULL,
        customerEmail VARCHAR(255) NOT NULL,
        customerPhone VARCHAR(100) NULL,
        items LONGTEXT NOT NULL,
        total DECIMAL(15, 2) NOT NULL,
        status VARCHAR(50) NOT NULL,
        date VARCHAR(100) NOT NULL,
        couponCode VARCHAR(255) NULL,
        customNote TEXT NULL,
        shippingAddress LONGTEXT NULL,
        notesHistory LONGTEXT NULL,
        statusHistory LONGTEXT NULL,
        isGuest TINYINT(1) DEFAULT 0,
        paymentMethod VARCHAR(50) DEFAULT 'cod',
        checkoutChannel VARCHAR(50) DEFAULT 'web',
        paymentStatus VARCHAR(50) DEFAULT 'pending',
        paymentReference VARCHAR(255) NULL,
        mpesaPhone VARCHAR(100) NULL,
        isPaid TINYINT(1) DEFAULT 0,
        paidAt VARCHAR(100) NULL,
        mpesaReceiptNumber VARCHAR(100) NULL,
        deliveryConfirmed TINYINT(1) DEFAULT 0,
        deliveredAt VARCHAR(100) NULL,
        deliveryPerson VARCHAR(255) NULL,
        deliveryNote TEXT NULL,
        trackingNumber VARCHAR(255) NULL,
        deliveryFee DECIMAL(15, 2) DEFAULT 0,
        tax DECIMAL(15, 2) DEFAULT 0,
        discount DECIMAL(15, 2) DEFAULT 0,
        created_at VARCHAR(100) NULL,
        updated_at VARCHAR(100) NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // 4. Categories Table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS categories (
        id VARCHAR(255) PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        slug VARCHAR(255) NULL,
        description TEXT NULL,
        image LONGTEXT NULL,
        icon VARCHAR(100) NULL,
        parentId VARCHAR(255) NULL,
        subcategories LONGTEXT NULL,
        is_active TINYINT(1) DEFAULT 1,
        display_order INT DEFAULT 0
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // 5. Suppliers Table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS suppliers (
        id VARCHAR(255) PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        email VARCHAR(255) NULL,
        phone VARCHAR(100) NULL,
        address TEXT NULL,
        contactPerson VARCHAR(255) NULL,
        category VARCHAR(255) NULL,
        notes TEXT NULL,
        productsCount INT DEFAULT 0,
        totalSpend DECIMAL(15, 2) DEFAULT 0,
        active TINYINT(1) DEFAULT 1,
        rating DECIMAL(3, 2) DEFAULT 5.0,
        currency VARCHAR(10) DEFAULT 'KSh',
        paymentTerms VARCHAR(100) DEFAULT 'Net 30',
        bankDetails LONGTEXT NULL,
        kraPin VARCHAR(50) NULL,
        dateJoined VARCHAR(100) NULL,
        tags LONGTEXT NULL,
        created_at VARCHAR(100) NULL,
        updated_at VARCHAR(100) NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // 6. Supplier Products
    await pool.query(`
      CREATE TABLE IF NOT EXISTS supplier_products (
        id VARCHAR(255) PRIMARY KEY,
        supplierId VARCHAR(255) NOT NULL,
        name VARCHAR(255) NOT NULL,
        sku VARCHAR(255) NULL,
        category VARCHAR(255) NULL,
        costPrice DECIMAL(15, 2) NOT NULL,
        sellingPrice DECIMAL(15, 2) NOT NULL,
        stock INT DEFAULT 0,
        minOrderQty INT DEFAULT 1,
        leadTimeDays INT DEFAULT 7,
        status VARCHAR(50) DEFAULT 'Active',
        notes TEXT NULL,
        created_at VARCHAR(100) NULL,
        updated_at VARCHAR(100) NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // 7. Supplier Batches
    await pool.query(`
      CREATE TABLE IF NOT EXISTS supplier_batches (
        id VARCHAR(255) PRIMARY KEY,
        supplierId VARCHAR(255) NOT NULL,
        batchNumber VARCHAR(255) NOT NULL,
        dateReceived VARCHAR(100) NOT NULL,
        items LONGTEXT NOT NULL,
        totalCost DECIMAL(15, 2) NOT NULL,
        status VARCHAR(50) DEFAULT 'Received',
        invoiceNumber VARCHAR(255) NULL,
        notes TEXT NULL,
        created_at VARCHAR(100) NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // 8. Supplier Payments
    await pool.query(`
      CREATE TABLE IF NOT EXISTS supplier_payments (
        id VARCHAR(255) PRIMARY KEY,
        supplierId VARCHAR(255) NOT NULL,
        amount DECIMAL(15, 2) NOT NULL,
        date VARCHAR(100) NOT NULL,
        paymentMethod VARCHAR(50) DEFAULT 'Bank Transfer',
        referenceNumber VARCHAR(255) NULL,
        status VARCHAR(50) DEFAULT 'Completed',
        notes TEXT NULL,
        invoiceId VARCHAR(255) NULL,
        created_at VARCHAR(100) NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // 9. Supplier Ledger
    await pool.query(`
      CREATE TABLE IF NOT EXISTS supplier_ledger (
        id VARCHAR(255) PRIMARY KEY,
        supplierId VARCHAR(255) NOT NULL,
        date VARCHAR(100) NOT NULL,
        type VARCHAR(50) NOT NULL,
        description TEXT NOT NULL,
        amount DECIMAL(15, 2) NOT NULL,
        balance DECIMAL(15, 2) NOT NULL,
        referenceId VARCHAR(255) NULL,
        created_at VARCHAR(100) NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // 10. Customers CRM Table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS customers (
        id VARCHAR(255) PRIMARY KEY,
        user VARCHAR(255) NULL,
        is_registered TINYINT(1) DEFAULT 0,
        first_name VARCHAR(255) NULL,
        last_name VARCHAR(255) NULL,
        name VARCHAR(255) NOT NULL,
        email VARCHAR(255) NOT NULL,
        phone VARCHAR(100) NULL,
        company VARCHAR(255) NULL,
        location VARCHAR(255) NULL,
        status VARCHAR(50) DEFAULT 'Active',
        notes TEXT NULL,
        open_deal_value DECIMAL(15, 2) DEFAULT 0,
        created_at VARCHAR(100) NULL,
        updated_at VARCHAR(100) NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // 11. Coupons Table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS coupons (
        id VARCHAR(255) PRIMARY KEY,
        code VARCHAR(255) NOT NULL UNIQUE,
        discountType VARCHAR(50) DEFAULT 'percentage',
        discountValue DECIMAL(10, 2) NOT NULL,
        minPurchase DECIMAL(15, 2) DEFAULT 0,
        maxDiscount DECIMAL(15, 2) NULL,
        validFrom VARCHAR(100) NULL,
        validTo VARCHAR(100) NULL,
        usageLimit INT DEFAULT 100,
        usageCount INT DEFAULT 0,
        isActive TINYINT(1) DEFAULT 1,
        applicableCategories LONGTEXT NULL,
        created_at VARCHAR(100) NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // 12. Reviews Table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS reviews (
        id VARCHAR(255) PRIMARY KEY,
        productId VARCHAR(255) NOT NULL,
        userName VARCHAR(255) NOT NULL,
        userEmail VARCHAR(255) NULL,
        rating INT NOT NULL,
        comment TEXT NOT NULL,
        verified TINYINT(1) DEFAULT 1,
        status VARCHAR(50) DEFAULT 'approved',
        helpfulCount INT DEFAULT 0,
        date VARCHAR(100) NOT NULL,
        reply TEXT NULL,
        created_at VARCHAR(100) NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // 13. Site Settings Table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS site_settings (
        id VARCHAR(50) PRIMARY KEY,
        general LONGTEXT NULL,
        appearance LONGTEXT NULL,
        tax LONGTEXT NULL,
        receipts LONGTEXT NULL,
        backup LONGTEXT NULL,
        payments LONGTEXT NULL,
        notifications LONGTEXT NULL,
        seo LONGTEXT NULL,
        access_control LONGTEXT NULL,
        updated_at VARCHAR(100) NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // 14. Hero Banners Table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS hero_banners (
        id VARCHAR(255) PRIMARY KEY,
        title VARCHAR(255) NOT NULL,
        subtitle TEXT NULL,
        imageUrl LONGTEXT NOT NULL,
        link VARCHAR(255) NULL,
        ctaText VARCHAR(100) NULL,
        badgeText VARCHAR(100) NULL,
        active TINYINT(1) DEFAULT 1,
        order_index INT DEFAULT 0,
        banner_data LONGTEXT NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // 15. Custom Clothing Requests Table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS custom_clothing_requests (
        id VARCHAR(255) PRIMARY KEY,
        reference_no VARCHAR(255) NOT NULL UNIQUE,
        full_name VARCHAR(255) NOT NULL,
        email VARCHAR(255) NOT NULL,
        phone VARCHAR(100) NULL,
        garment_type VARCHAR(255) NOT NULL,
        other_garment_type VARCHAR(255) NULL,
        material_samples LONGTEXT NULL,
        design_images LONGTEXT NULL,
        design_videos LONGTEXT NULL,
        design_links LONGTEXT NULL,
        measurements LONGTEXT NULL,
        preferred_deadline VARCHAR(100) NULL,
        budget_range VARCHAR(100) NULL,
        additional_notes TEXT NULL,
        delivery_location VARCHAR(255) NULL,
        status VARCHAR(50) DEFAULT 'Pending Review',
        created_at VARCHAR(100) NOT NULL,
        updated_at VARCHAR(100) NOT NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // 16. Inventory Audit Logs Table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS inventory_audit_logs (
        id VARCHAR(255) PRIMARY KEY,
        productId VARCHAR(255) NOT NULL,
        productName VARCHAR(255) NOT NULL,
        productSku VARCHAR(255) NULL,
        timestamp VARCHAR(100) NOT NULL,
        changeQuantity INT NOT NULL,
        newStock INT NOT NULL,
        reason VARCHAR(100) NOT NULL,
        details TEXT NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // 17. Password Reset Tokens Table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS password_reset_tokens (
        id VARCHAR(255) PRIMARY KEY,
        user_id VARCHAR(255) NOT NULL,
        token_hash VARCHAR(64) NOT NULL UNIQUE,
        expires_at VARCHAR(100) NOT NULL,
        used_at VARCHAR(100) NULL,
        created_at VARCHAR(100) NOT NULL,
        user_email VARCHAR(255) NULL,
        ip_address VARCHAR(100) NULL,
        INDEX idx_prt_user_id (user_id),
        INDEX idx_prt_expires_at (expires_at),
        INDEX idx_prt_token_hash (token_hash)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // 18. Returns Table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS returns (
        id VARCHAR(255) PRIMARY KEY,
        orderId VARCHAR(255) NOT NULL,
        customerEmail VARCHAR(255) NOT NULL,
        customerName VARCHAR(255) NOT NULL,
        items LONGTEXT NOT NULL,
        reason VARCHAR(255) NOT NULL,
        status VARCHAR(50) DEFAULT 'pending',
        refundAmount DECIMAL(15, 2) NULL,
        trackingNumber VARCHAR(255) NULL,
        adminNote TEXT NULL,
        createdAt VARCHAR(100) NOT NULL,
        updatedAt VARCHAR(100) NOT NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // 19. Email Queue Table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS email_queue (
        id VARCHAR(255) PRIMARY KEY,
        to_email VARCHAR(255) NOT NULL,
        subject VARCHAR(255) NOT NULL,
        template_name VARCHAR(100) NOT NULL,
        context LONGTEXT NOT NULL,
        status VARCHAR(50) DEFAULT 'pending',
        attempts INT DEFAULT 0,
        max_attempts INT DEFAULT 3,
        next_attempt_at VARCHAR(100) NOT NULL,
        error_message TEXT NULL,
        created_at VARCHAR(100) NOT NULL,
        sent_at VARCHAR(100) NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // 20. Email Logs Table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS email_logs (
        id VARCHAR(255) PRIMARY KEY,
        recipient VARCHAR(255) NULL,
        to_email VARCHAR(255) NULL,
        email_type VARCHAR(100) NULL,
        subject VARCHAR(255) NOT NULL,
        template_name VARCHAR(100) NULL,
        status VARCHAR(50) NOT NULL,
        attempts INT DEFAULT 1,
        error_message TEXT NULL,
        related_order_id VARCHAR(255) NULL,
        related_user_id VARCHAR(255) NULL,
        dedupe_key VARCHAR(255) NULL UNIQUE,
        sent_at VARCHAR(100) NULL,
        created_at VARCHAR(100) NULL,
        metadata LONGTEXT NULL,
        INDEX idx_el_recipient (recipient),
        INDEX idx_el_status (status)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // 21. Email Subscribers Table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS email_subscribers (
        id VARCHAR(255) PRIMARY KEY,
        email VARCHAR(255) NOT NULL UNIQUE,
        status VARCHAR(50) DEFAULT 'subscribed',
        source VARCHAR(100) DEFAULT 'website_footer',
        subscribed_at VARCHAR(100) NOT NULL,
        unsubscribed_at VARCHAR(100) NULL,
        token VARCHAR(100) NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // 22. Email Preferences Table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS email_preferences (
        id VARCHAR(255) PRIMARY KEY,
        email VARCHAR(255) NOT NULL UNIQUE,
        allow_marketing TINYINT(1) DEFAULT 1,
        allow_review_requests TINYINT(1) DEFAULT 1,
        allow_abandoned_cart TINYINT(1) DEFAULT 1,
        allow_price_drop TINYINT(1) DEFAULT 1,
        unsubscribed_all TINYINT(1) DEFAULT 0,
        order_updates TINYINT(1) DEFAULT 1,
        promotions TINYINT(1) DEFAULT 1,
        newsletter TINYINT(1) DEFAULT 1,
        security_alerts TINYINT(1) DEFAULT 1,
        updated_at VARCHAR(100) NOT NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // 23. Cart Sessions Table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS cart_sessions (
        id VARCHAR(255) PRIMARY KEY,
        session_id VARCHAR(255) NOT NULL UNIQUE,
        user_id VARCHAR(255) NULL,
        items LONGTEXT NOT NULL,
        updated_at VARCHAR(100) NOT NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // 24. App Settings Table (Themes, Backups, Audit Logs)
    await pool.query(`
      CREATE TABLE IF NOT EXISTS app_settings (
        setting_key VARCHAR(255) PRIMARY KEY,
        setting_value LONGTEXT NOT NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // 25. Email Jobs Table (Transactional Email Queue Engine)
    await pool.query(`
      CREATE TABLE IF NOT EXISTS email_jobs (
        id VARCHAR(255) PRIMARY KEY,
        email_type VARCHAR(100) NOT NULL,
        recipient VARCHAR(255) NOT NULL,
        subject VARCHAR(255) NOT NULL,
        payload LONGTEXT NOT NULL,
        status VARCHAR(50) DEFAULT 'queued',
        attempts INT DEFAULT 0,
        max_attempts INT DEFAULT 5,
        next_attempt_at VARCHAR(100) NOT NULL,
        error_message TEXT NULL,
        dedupe_key VARCHAR(255) NULL UNIQUE,
        created_at VARCHAR(100) NOT NULL,
        updated_at VARCHAR(100) NOT NULL,
        INDEX idx_ej_status (status),
        INDEX idx_ej_next_attempt (next_attempt_at)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // 26. Payment Submissions Table (M-Pesa Verification Claims)
    await pool.query(`
      CREATE TABLE IF NOT EXISTS payment_submissions (
        id VARCHAR(255) PRIMARY KEY,
        order_id VARCHAR(255) NOT NULL,
        mpesa_receipt_code VARCHAR(100) NOT NULL UNIQUE,
        phone_number VARCHAR(100) NOT NULL,
        amount_claimed DECIMAL(15, 2) NULL,
        payment_method VARCHAR(50) DEFAULT 'mpesa_paybill',
        status VARCHAR(50) DEFAULT 'pending_verification',
        admin_notes TEXT NULL,
        submitted_at VARCHAR(100) NOT NULL,
        verified_at VARCHAR(100) NULL,
        verified_by VARCHAR(255) NULL,
        INDEX idx_ps_order (order_id),
        INDEX idx_ps_status (status)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // 27. Scheduled Task Execution Logs
    await pool.query(`
      CREATE TABLE IF NOT EXISTS scheduled_task_logs (
        id VARCHAR(255) PRIMARY KEY,
        task_name VARCHAR(255) NOT NULL,
        dedupe_key VARCHAR(255) NOT NULL UNIQUE,
        executed_at VARCHAR(100) NOT NULL,
        status VARCHAR(50) DEFAULT 'success',
        details TEXT NULL,
        INDEX idx_stl_dedupe (dedupe_key)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // 28. Customer Orders Table (POS / Invoice ledger sync)
    await pool.query(`
      CREATE TABLE IF NOT EXISTS customer_orders (
        id VARCHAR(255) PRIMARY KEY,
        customer_id VARCHAR(255) NULL,
        customer_name VARCHAR(255) NOT NULL,
        customer_email VARCHAR(255) NULL,
        customer_phone VARCHAR(100) NULL,
        total DECIMAL(15, 2) NOT NULL,
        status VARCHAR(50) DEFAULT 'pending',
        payment_status VARCHAR(50) DEFAULT 'unpaid',
        payment_reference VARCHAR(255) NULL,
        payment_amount DECIMAL(15, 2) NULL,
        payment_confirmed_at VARCHAR(100) NULL,
        payment_confirmed_by VARCHAR(255) NULL,
        payment_reminder_count INT DEFAULT 0,
        last_payment_reminder_at VARCHAR(100) NULL,
        items LONGTEXT NULL,
        created_at VARCHAR(100) NULL,
        placed_at VARCHAR(100) NULL,
        updated_at VARCHAR(100) NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // 29. Pending Registrations (Email OTP flow)
    await pool.query(`
      CREATE TABLE IF NOT EXISTS pending_registrations (
        id VARCHAR(255) PRIMARY KEY,
        email VARCHAR(255) NOT NULL UNIQUE,
        otp VARCHAR(50) NULL,
        otp_hash VARCHAR(255) NULL,
        username VARCHAR(255) NULL,
        first_name VARCHAR(255) NULL,
        last_name VARCHAR(255) NULL,
        password_hash VARCHAR(255) NULL,
        phone VARCHAR(50) NULL,
        otp_expires_at VARCHAR(100) NULL,
        max_attempts INT DEFAULT 5,
        last_sent_at VARCHAR(100) NULL,
        resend_count INT DEFAULT 0,
        resend_window_start VARCHAR(100) NULL,
        ip_address VARCHAR(100) NULL,
        user_data LONGTEXT NULL,
        attempts INT DEFAULT 0,
        created_at VARCHAR(100) NOT NULL,
        expires_at VARCHAR(100) NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // 30. User Wishlists Table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS user_wishlists (
        user_id VARCHAR(255) PRIMARY KEY,
        product_ids LONGTEXT NOT NULL,
        updated_at VARCHAR(100) NOT NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // 31. CRM Deals Table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS deals (
        id VARCHAR(255) PRIMARY KEY,
        customer_id VARCHAR(255) NOT NULL,
        title VARCHAR(255) NOT NULL,
        value DECIMAL(15, 2) NOT NULL,
        stage VARCHAR(50) DEFAULT 'lead',
        probability INT DEFAULT 50,
        expected_close_date VARCHAR(100) NULL,
        created_at VARCHAR(100) NULL,
        updated_at VARCHAR(100) NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // 32. Invoices Table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS invoices (
        id VARCHAR(255) PRIMARY KEY,
        customer_id VARCHAR(255) NOT NULL,
        invoice_number VARCHAR(100) NOT NULL,
        amount DECIMAL(15, 2) NOT NULL,
        status VARCHAR(50) DEFAULT 'unpaid',
        issue_date VARCHAR(100) NOT NULL,
        due_date VARCHAR(100) NOT NULL,
        items LONGTEXT NULL,
        created_at VARCHAR(100) NULL,
        updated_at VARCHAR(100) NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // 33. Order Status History Table (Audit log for every status transition)
    await pool.query(`
      CREATE TABLE IF NOT EXISTS order_status_history (
        id VARCHAR(255) PRIMARY KEY,
        order_id VARCHAR(255) NOT NULL,
        from_status VARCHAR(50) NOT NULL,
        to_status VARCHAR(50) NOT NULL,
        changed_by VARCHAR(255) NOT NULL,
        note TEXT NULL,
        metadata LONGTEXT NULL,
        created_at VARCHAR(100) NOT NULL,
        timestamp VARCHAR(100) NOT NULL,
        INDEX idx_osh_order (order_id),
        INDEX idx_osh_timestamp (timestamp)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // 34. Refund Claims Table (Automated upon paid order cancellation)
    await pool.query(`
      CREATE TABLE IF NOT EXISTS refund_claims (
        id VARCHAR(255) PRIMARY KEY,
        order_id VARCHAR(255) NOT NULL,
        amount DECIMAL(15, 2) NOT NULL,
        reason TEXT NOT NULL,
        payment_reference VARCHAR(255) NULL,
        status VARCHAR(50) DEFAULT 'refund_requested',
        customer_name VARCHAR(255) NULL,
        customer_email VARCHAR(255) NULL,
        customer_phone VARCHAR(100) NULL,
        refund_payment_reference VARCHAR(255) NULL,
        approved_by VARCHAR(255) NULL,
        approved_at VARCHAR(100) NULL,
        refunded_by VARCHAR(255) NULL,
        refunded_at VARCHAR(100) NULL,
        rejected_by VARCHAR(255) NULL,
        rejected_at VARCHAR(100) NULL,
        rejection_reason TEXT NULL,
        created_at VARCHAR(100) NOT NULL,
        updated_at VARCHAR(100) NOT NULL,
        INDEX idx_rc_order (order_id),
        INDEX idx_rc_status (status)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // 35. Order Items Table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS order_items (
        id VARCHAR(255) PRIMARY KEY,
        order_id VARCHAR(255) NOT NULL,
        product_id VARCHAR(255) NULL,
        name VARCHAR(255) NOT NULL,
        price DECIMAL(15, 2) NOT NULL,
        quantity INT NOT NULL DEFAULT 1,
        selected_variations TEXT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_oi_order (order_id),
        INDEX idx_oi_product (product_id),
        CONSTRAINT fk_oi_order FOREIGN KEY (order_id) REFERENCES orders (id) ON DELETE CASCADE,
        CONSTRAINT fk_oi_product FOREIGN KEY (product_id) REFERENCES products (id) ON DELETE SET NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // 36. Automatic Column Migrations for Existing MySQL Tables
    const safeAddCol = async (table: string, col: string, def: string) => {
      try {
        await pool.query(`ALTER TABLE \`${table}\` ADD COLUMN \`${col}\` ${def};`);
      } catch (err: any) {
        if (err.errno !== 1060 && !err.message?.includes('Duplicate column')) {
          // column already exists
        }
      }
    };

    await safeAddCol('products', 'has_variants', 'TINYINT(1) NULL DEFAULT NULL');
    await safeAddCol('products', 'options', 'LONGTEXT NULL');
    await safeAddCol('products', 'variant_matrix', 'LONGTEXT NULL');
    await safeAddCol('products', 'color_images', 'LONGTEXT NULL');
    await safeAddCol('products', 'available_sizes', 'LONGTEXT NULL');
    await safeAddCol('products', 'color_options', 'LONGTEXT NULL');
    await safeAddCol('products', 'has_size_guide', 'TINYINT(1) DEFAULT 0');
    await safeAddCol('products', 'is_featured', 'TINYINT(1) DEFAULT 0');
    await safeAddCol('products', 'size_guide_type', 'VARCHAR(100) NULL');
    await safeAddCol('products', 'size_guide', 'LONGTEXT NULL');
    await safeAddCol('products', 'material', 'TEXT NULL');
    await safeAddCol('products', 'care_instructions', 'TEXT NULL');
    await safeAddCol('orders', 'paymentReference', 'VARCHAR(255) NULL');
    await safeAddCol('orders', 'mpesaPhone', 'VARCHAR(100) NULL');
    await safeAddCol('orders', 'cancellation_reason', 'TEXT NULL');
    await safeAddCol('orders', 'cancelled_by', 'VARCHAR(255) NULL');
    await safeAddCol('orders', 'cancelled_at', 'VARCHAR(100) NULL');
    await safeAddCol('orders', 'payment_collected_by', 'VARCHAR(255) NULL');
    await safeAddCol('orders', 'payment_collected_at', 'VARCHAR(100) NULL');
    await safeAddCol('orders', 'payment_confirmed_by', 'VARCHAR(255) NULL');
    await safeAddCol('orders', 'payment_confirmed_at', 'VARCHAR(100) NULL');
    await safeAddCol('orders', 'payment_amount', 'DECIMAL(15, 2) NULL');
    await safeAddCol('customer_orders', 'payment_reference', 'VARCHAR(255) NULL');
    await safeAddCol('customer_orders', 'payment_status', "VARCHAR(50) DEFAULT 'unpaid'");
    await safeAddCol('customer_orders', 'payment_amount', 'DECIMAL(15, 2) NULL');
    await safeAddCol('customer_orders', 'payment_confirmed_at', 'VARCHAR(100) NULL');
    await safeAddCol('customer_orders', 'payment_confirmed_by', 'VARCHAR(255) NULL');
    await safeAddCol('payment_submissions', 'amount_claimed', 'DECIMAL(15, 2) NULL');
    await safeAddCol('payment_submissions', 'payment_method', "VARCHAR(50) DEFAULT 'mpesa_paybill'");
    await safeAddCol('payment_submissions', 'admin_notes', 'TEXT NULL');
    await safeAddCol('orders', 'review_reminder_sent_at', 'DATETIME NULL');
    await safeAddCol('users', 'marketing_emails_opt_out', 'TINYINT(1) NOT NULL DEFAULT 0');
    await safeAddCol('reviews', 'mediaUrls', 'TEXT NULL');
    await safeAddCol('hero_banners', 'banner_data', 'LONGTEXT NULL');
    await safeAddCol('categories', 'parentId', 'VARCHAR(255) NULL');

    try {
      await pool.query('CREATE INDEX `idx_orders_review_reminder` ON `orders` (`review_reminder_sent_at`);');
    } catch (_) {}

    const safeModifyCol = async (table: string, col: string, def: string) => {
      try {
        await pool.query(`ALTER TABLE \`${table}\` MODIFY COLUMN \`${col}\` ${def};`);
      } catch (err: any) {
        // Ignore column modification errors
      }
    };

    // Ensure pending_registrations columns support both plain OTP and hashed OTP flows seamlessly
    await safeModifyCol('pending_registrations', 'otp', 'VARCHAR(50) NULL');
    await safeAddCol('pending_registrations', 'otp_hash', 'VARCHAR(255) NULL');
    await safeAddCol('pending_registrations', 'username', 'VARCHAR(255) NULL');
    await safeAddCol('pending_registrations', 'first_name', 'VARCHAR(255) NULL');
    await safeAddCol('pending_registrations', 'last_name', 'VARCHAR(255) NULL');
    await safeAddCol('pending_registrations', 'password_hash', 'VARCHAR(255) NULL');
    await safeAddCol('pending_registrations', 'phone', 'VARCHAR(50) NULL');
    await safeAddCol('pending_registrations', 'otp_expires_at', 'VARCHAR(100) NULL');
    await safeAddCol('pending_registrations', 'max_attempts', 'INT DEFAULT 5');
    await safeAddCol('pending_registrations', 'last_sent_at', 'VARCHAR(100) NULL');
    await safeAddCol('pending_registrations', 'resend_count', 'INT DEFAULT 0');
    await safeAddCol('pending_registrations', 'resend_window_start', 'VARCHAR(100) NULL');
    await safeAddCol('pending_registrations', 'ip_address', 'VARCHAR(100) NULL');

    // Ensure reviews table columns for review-eligibility join
    await safeAddCol('reviews', 'product_id', 'VARCHAR(255) NULL');
    await safeAddCol('reviews', 'order_item_id', 'VARCHAR(255) NULL');
    await safeAddCol('reviews', 'user_id', 'VARCHAR(255) NULL');
    await safeAddCol('reviews', 'title', 'VARCHAR(255) NULL');
    await safeAddCol('reviews', 'body', 'TEXT NULL');
    await safeAddCol('reviews', 'updated_at', 'DATETIME NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP');

    // Ensure supplier module columns
    await safeAddCol('suppliers', 'code', 'VARCHAR(50) NULL');
    await safeAddCol('suppliers', 'company_name', 'VARCHAR(255) NULL');
    await safeAddCol('suppliers', 'tax_pin', 'VARCHAR(100) NULL');
    await safeAddCol('suppliers', 'payment_terms', 'VARCHAR(100) NULL');
    await safeAddCol('suppliers', 'bank_name', 'VARCHAR(255) NULL');
    await safeAddCol('suppliers', 'bank_account_number', 'VARCHAR(255) NULL');
    await safeAddCol('suppliers', 'mpesa_number', 'VARCHAR(100) NULL');
    await safeAddCol('suppliers', 'mpesa_account_name', 'VARCHAR(255) NULL');
    await safeAddCol('suppliers', 'physical_address', 'TEXT NULL');
    await safeAddCol('suppliers', 'status', "VARCHAR(50) DEFAULT 'Active'");

    await safeAddCol('products', 'supplierId', 'VARCHAR(255) NULL');
    await safeAddCol('products', 'supplierName', 'VARCHAR(255) NULL');
    await safeAddCol('products', 'supplierSku', 'VARCHAR(255) NULL');
    await safeAddCol('products', 'agreedCostPrice', 'DECIMAL(15, 2) NULL');
    await safeAddCol('products', 'leadTimeDays', 'INT DEFAULT 3');

    await safeAddCol('supplier_products', 'productId', 'VARCHAR(255) NULL');
    await safeAddCol('supplier_products', 'supplier_sku', 'VARCHAR(255) NULL');
    await safeAddCol('supplier_products', 'quantityReceived', 'INT DEFAULT 0');
    await safeAddCol('supplier_products', 'quantitySold', 'INT DEFAULT 0');
    await safeAddCol('supplier_products', 'isPrimarySupplier', 'TINYINT(1) DEFAULT 1');

    await safeAddCol('supplier_batches', 'productId', 'VARCHAR(255) NULL');
    await safeAddCol('supplier_batches', 'productName', 'VARCHAR(255) NULL');
    await safeAddCol('supplier_batches', 'productSku', 'VARCHAR(255) NULL');
    await safeAddCol('supplier_batches', 'quantityReceived', 'INT DEFAULT 0');
    await safeAddCol('supplier_batches', 'unitCost', 'DECIMAL(15, 2) DEFAULT 0');
    await safeAddCol('supplier_batches', 'deliveryNoteRef', 'VARCHAR(255) NULL');
    await safeAddCol('supplier_batches', 'receivedBy', 'VARCHAR(255) NULL');

    await safeAddCol('supplier_payments', 'paymentMethod', "VARCHAR(50) DEFAULT 'M-PESA'");
    await safeAddCol('supplier_payments', 'transactionCode', 'VARCHAR(255) NULL');
    await safeAddCol('supplier_payments', 'processedBy', 'VARCHAR(255) NULL');

    // Automatically normalize any legacy awaiting_delivery_quote / delivery_quoted orders to pending
    try {
      await pool.query("UPDATE orders SET status = 'pending' WHERE LOWER(status) IN ('awaiting_delivery_quote', 'delivery_quoted', 'order_received');");
      await pool.query("UPDATE customer_orders SET status = 'pending' WHERE LOWER(status) IN ('awaiting_delivery_quote', 'delivery_quoted', 'order_received');");
    } catch (_) {}

    isInitialized = true;
    console.log('[MySQL] All core database tables verified and active in MySQL.');
  } catch (error) {
    console.error('[MySQL] Database table initialization failed:', error);
    throw error;
  } finally {
    isInitializing = false;
  }
}

// Check database connection & status
export async function getDbStatus(): Promise<{
  configured: boolean;
  connected: boolean;
  message: string;
  stats?: Record<string, number>;
}> {
  try {
    const pool = await getDbPool();
    const [prodCount]: any = await pool.query('SELECT COUNT(*) as count FROM products');
    const [orderCount]: any = await pool.query('SELECT COUNT(*) as count FROM orders');
    const [userCount]: any = await pool.query('SELECT COUNT(*) as count FROM users');

    return {
      configured: true,
      connected: true,
      message: `Successfully connected to MySQL database: ${getDbName()} (via local XAMPP / MySQL)`,
      stats: {
        products: prodCount[0]?.count || 0,
        orders: orderCount[0]?.count || 0,
        users: userCount[0]?.count || 0,
      },
    };
  } catch (error: any) {
    return {
      configured: true,
      connected: false,
      message: `Failed to connect to MySQL server: ${error.message || error}`,
    };
  }
}

// ============================================================================
// USERS CRUD
// ============================================================================

export async function getMysqlUserByEmail(email: string): Promise<any | null> {
  const pool = await getDbPool();
  const [rows]: any = await pool.query('SELECT * FROM users WHERE LOWER(email) = ? LIMIT 1', [
    (email || '').trim().toLowerCase(),
  ]);
  if (!rows || rows.length === 0) return null;
  return rows[0];
}

export async function getMysqlUserByEmailOrUsername(identifier: string): Promise<any | null> {
  const pool = await getDbPool();
  const clean = (identifier || '').trim().toLowerCase();
  const [rows]: any = await pool.query(
    'SELECT * FROM users WHERE LOWER(email) = ? OR LOWER(username) = ? LIMIT 1',
    [clean, clean]
  );
  if (!rows || rows.length === 0) return null;
  return rows[0];
}

export async function getMysqlUserById(userId: string): Promise<any | null> {
  const pool = await getDbPool();
  const [rows]: any = await pool.query('SELECT * FROM users WHERE id = ? LIMIT 1', [userId]);
  if (!rows || rows.length === 0) return null;
  return rows[0];
}

export async function getAllMysqlUsers(): Promise<any[]> {
  const pool = await getDbPool();
  const [rows]: any = await pool.query('SELECT * FROM users ORDER BY created_at DESC');
  return rows || [];
}

export async function saveMysqlUser(user: any): Promise<any> {
  const pool = await getDbPool();
  const id = user.id || `usr-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
  const now = new Date().toISOString();

  await pool.query(
    `INSERT INTO users (
      id, email, username, password_hash, first_name, last_name, phone, role,
      is_staff, is_superuser, email_verified, avatar_url, referral_code, partner_tier,
      address, city, country, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON DUPLICATE KEY UPDATE
      username = VALUES(username),
      password_hash = VALUES(password_hash),
      first_name = VALUES(first_name),
      last_name = VALUES(last_name),
      phone = VALUES(phone),
      role = VALUES(role),
      is_staff = VALUES(is_staff),
      is_superuser = VALUES(is_superuser),
      email_verified = VALUES(email_verified),
      avatar_url = VALUES(avatar_url),
      referral_code = VALUES(referral_code),
      partner_tier = VALUES(partner_tier),
      address = VALUES(address),
      city = VALUES(city),
      country = VALUES(country),
      updated_at = VALUES(updated_at)`,
    [
      id,
      (user.email || '').trim().toLowerCase(),
      user.username || user.email?.split('@')[0] || '',
      user.password_hash || user.password || '',
      user.first_name || '',
      user.last_name || '',
      user.phone || '',
      user.role || 'customer',
      user.is_staff ? 1 : 0,
      user.is_superuser ? 1 : 0,
      user.email_verified !== undefined ? (user.email_verified ? 1 : 0) : 1,
      user.avatar_url || '',
      user.referral_code || null,
      user.partner_tier || 'Silver',
      user.address || null,
      user.city || null,
      user.country || null,
      user.created_at || now,
      now,
    ]
  );

  return getMysqlUserById(id);
}

export async function deleteMysqlUser(id: string): Promise<boolean> {
  const pool = await getDbPool();
  const [res]: any = await pool.query('DELETE FROM users WHERE id = ?', [id]);
  return res.affectedRows > 0;
}

export async function updateMysqlUserPasswordById(userId: string, newPasswordHash: string): Promise<boolean> {
  const pool = await getDbPool();
  const [res]: any = await pool.query(
    'UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?',
    [newPasswordHash, new Date().toISOString(), userId]
  );
  return res.affectedRows > 0;
}

// ============================================================================
// PRODUCTS CRUD
// ============================================================================

function safeJsonArray<T = any>(val: unknown, fallback: T[] = []): T[] {
  if (Array.isArray(val)) return val as T[];
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed) return fallback;
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) return parsed as T[];
      if (parsed === null || parsed === undefined) return fallback;
    } catch {
      // Fallback for comma-separated plain strings when appropriate
    }
  }
  return fallback;
}

function safeJsonObject<T extends Record<string, any> = Record<string, any>>(val: unknown, fallback: T = {} as T): T {
  if (val && typeof val === 'object' && !Array.isArray(val)) return val as T;
  if (typeof val === 'string' && val.trim().startsWith('{')) {
    try {
      const parsed = JSON.parse(val);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed as T;
    } catch {}
  }
  return fallback;
}

function parseProductRow(row: any): any {
  if (!row) return null;
  const rowCategory = String(row.category || '').toLowerCase();
  const rowName = String(row.name || '').toLowerCase();
  const isFood = rowCategory.includes('food') || rowCategory.includes('beverage') || rowCategory.includes('drink') || rowCategory.includes('snack') || rowCategory.includes('grocery') || rowName.includes('pepero');

  const parsedVariations = safeJsonArray(row.variations, []);
  let parsedOptions = safeJsonArray(row.options, []);
  const parsedMatrix = safeJsonArray(row.variant_matrix ?? row.variantMatrix, []);
  const parsedColorImages = safeJsonObject(row.color_images ?? row.colorImages, {});
  let parsedAvailableSizes = safeJsonArray(row.available_sizes ?? row.availableSizes, []);
  let parsedColorOptions = safeJsonArray(row.color_options ?? row.colorOptions, []);

  if (isFood) {
    parsedAvailableSizes = [];
    parsedColorOptions = [];
  }

  const hasRealMatrix = Array.isArray(parsedMatrix) && parsedMatrix.some((v: any) => v && v.attributes && Object.keys(v.attributes).length > 0);

  // Synthesize options from variations / availableSizes / colorOptions when options is empty
  if ((!Array.isArray(parsedOptions) || parsedOptions.length === 0) && Array.isArray(parsedVariations) && parsedVariations.length > 0 && (!isFood || hasRealMatrix)) {
    parsedOptions = parsedVariations
      .filter((v: any) => v && v.name && Array.isArray(v.options) && v.options.length > 0)
      .map((v: any, idx: number) => ({
        id: `opt-${idx}`,
        name: v.name,
        position: idx,
        values: v.options.map((val: any, vIdx: number) => ({
          id: `val-${idx}-${vIdx}`,
          name: typeof val === 'string' ? val : String(val.name || val),
          position: vIdx,
        })),
      }));
  }

  const explicitFalse = Boolean(row.has_variants === 0 || row.has_variants === false || row.hasVariants === false);
  let hasVariants = false;
  if (explicitFalse) {
    hasVariants = hasRealMatrix;
  } else if (isFood) {
    hasVariants = hasRealMatrix;
  } else {
    hasVariants = Boolean(
      hasRealMatrix ||
      (Array.isArray(parsedOptions) && parsedOptions.length > 0) ||
      (Array.isArray(parsedVariations) && parsedVariations.some((v: any) => v && Array.isArray(v.options) && v.options.length > 0)) ||
      row.has_variants === 1 ||
      row.has_variants === true ||
      row.hasVariants === true
    );
  }

  if (!hasVariants) {
    parsedOptions = [];
  }

  return {
    ...row,
    price: Number(row.price),
    originalPrice: row.originalPrice ? Number(row.originalPrice) : undefined,
    costPrice: row.costPrice ? Number(row.costPrice) : undefined,
    previousPrice: row.previousPrice ? Number(row.previousPrice) : undefined,
    rating: Number(row.rating || 0),
    reviewsCount: Number(row.reviewsCount || 0),
    stock: Number(row.stock || 0),
    lowStockThreshold: Number(row.lowStockThreshold || 5),
    backInStockAlert: Boolean(row.backInStockAlert),
    isFeatured: (() => {
      const raw = row.is_featured !== undefined ? row.is_featured : row.isFeatured;
      return raw === 1 || raw === '1' || raw === true || raw === 'true';
    })(),
    is_featured: (() => {
      const raw = row.is_featured !== undefined ? row.is_featured : row.isFeatured;
      return raw === 1 || raw === '1' || raw === true || raw === 'true';
    })(),
    hasVariants,
    has_variants: hasVariants,
    options: parsedOptions,
    variantMatrix: parsedMatrix,
    variant_matrix: parsedMatrix,
    variants: parsedMatrix,
    colorImages: parsedColorImages,
    color_images: parsedColorImages,
    availableSizes: parsedAvailableSizes,
    available_sizes: parsedAvailableSizes,
    colorOptions: parsedColorOptions,
    color_options: parsedColorOptions,
    hasSizeGuide: (() => {
      const explicitFalse =
        row.has_size_guide === 0 ||
        row.has_size_guide === '0' ||
        row.has_size_guide === false ||
        row.has_size_guide === 'false' ||
        row.hasSizeGuide === 0 ||
        row.hasSizeGuide === '0' ||
        row.hasSizeGuide === false ||
        row.hasSizeGuide === 'false';
      if (explicitFalse) return false;
      return Boolean(
        row.has_size_guide === 1 ||
        row.has_size_guide === '1' ||
        row.has_size_guide === true ||
        row.has_size_guide === 'true' ||
        row.hasSizeGuide === 1 ||
        row.hasSizeGuide === '1' ||
        row.hasSizeGuide === true ||
        row.hasSizeGuide === 'true'
      );
    })(),
    has_size_guide: (() => {
      const explicitFalse =
        row.has_size_guide === 0 ||
        row.has_size_guide === '0' ||
        row.has_size_guide === false ||
        row.has_size_guide === 'false' ||
        row.hasSizeGuide === 0 ||
        row.hasSizeGuide === '0' ||
        row.hasSizeGuide === false ||
        row.hasSizeGuide === 'false';
      if (explicitFalse) return false;
      return Boolean(
        row.has_size_guide === 1 ||
        row.has_size_guide === '1' ||
        row.has_size_guide === true ||
        row.has_size_guide === 'true' ||
        row.hasSizeGuide === 1 ||
        row.hasSizeGuide === '1' ||
        row.hasSizeGuide === true ||
        row.hasSizeGuide === 'true'
      );
    })(),
    sizeGuideType: row.size_guide_type || row.sizeGuideType || 'custom_women',
    size_guide_type: row.size_guide_type || row.sizeGuideType || 'custom_women',
    sizeGuide: row.size_guide || row.sizeGuide || '',
    size_guide: row.size_guide || row.sizeGuide || '',
    material: row.material || '',
    careInstructions: row.care_instructions || row.careInstructions || '',
    care_instructions: row.care_instructions || row.careInstructions || '',
    supplierId: row.supplierId || row.supplier_id || undefined,
    supplier_id: row.supplierId || row.supplier_id || undefined,
    supplierName: row.supplierName || row.supplier_name || undefined,
    supplier_name: row.supplierName || row.supplier_name || undefined,
    supplierSku: row.supplierSku || row.supplier_sku || undefined,
    supplier_sku: row.supplierSku || row.supplier_sku || undefined,
    agreedCostPrice: row.agreedCostPrice !== null && row.agreedCostPrice !== undefined ? Number(row.agreedCostPrice) : (row.costPrice !== null && row.costPrice !== undefined ? Number(row.costPrice) : undefined),
    agreed_cost_price: row.agreedCostPrice !== null && row.agreedCostPrice !== undefined ? Number(row.agreedCostPrice) : (row.costPrice !== null && row.costPrice !== undefined ? Number(row.costPrice) : undefined),
    leadTimeDays: Number(row.leadTimeDays || row.lead_time_days || 3),
    lead_time_days: Number(row.leadTimeDays || row.lead_time_days || 3),
    tags: (() => {
      if (Array.isArray(row.tags)) return row.tags.map((t: any) => String(t ?? '').trim()).filter(Boolean);
      if (typeof row.tags === 'string') {
        const trimmed = row.tags.trim();
        if (!trimmed) return [];
        if (trimmed.startsWith('[')) {
          return safeJsonArray<any>(trimmed, []).map((t) => String(t ?? '').trim()).filter(Boolean);
        }
        return trimmed.split(',').map((t: string) => t.trim()).filter(Boolean);
      }
      return [];
    })(),
    images: (() => {
      const parsed = safeJsonArray<string>(row.images, []);
      if (parsed.length > 0) return dedupeUrls(parsed);
      return row.imageUrl ? dedupeUrls([String(row.imageUrl)]) : [];
    })(),
    variations: parsedVariations,
    reviews: safeJsonArray(row.reviews, []),
    features: safeJsonArray(row.features, []),
    specifications: safeJsonArray(row.specifications, []),
  };
}

function safeJsonParse(val: string, fallback: any): any {
  try {
    return JSON.parse(val);
  } catch (_) {
    return fallback;
  }
}

export async function getMysqlProducts(): Promise<any[]> {
  const pool = await getDbPool();
  const [rows]: any = await pool.query('SELECT * FROM products ORDER BY created_at DESC');
  const validProducts: any[] = [];
  for (const row of (rows || [])) {
    try {
      const parsed = parseProductRow(row);
      if (parsed && parsed.id) {
        validProducts.push(parsed);
      }
    } catch (rowErr) {
      console.error('[MySQL] Skipping malformed product row during getMysqlProducts:', row?.id, rowErr);
    }
  }
  return validProducts;
}

export async function getMysqlProductById(id: string): Promise<any | null> {
  const pool = await getDbPool();
  const [rows]: any = await pool.query('SELECT * FROM products WHERE id = ? LIMIT 1', [id]);
  if (!rows || rows.length === 0) return null;
  return parseProductRow(rows[0]);
}

export async function saveMysqlProduct(p: any): Promise<any> {
  await sanitizeProductImageFields(p);
  const pool = await getDbPool();
  const id = p.id || `prod-${crypto.randomUUID()}`;
  const now = new Date().toISOString();

  const catType = String(p.category || '').toLowerCase();
  const pName = String(p.name || '').toLowerCase();
  const isFood = catType.includes('food') || catType.includes('beverage') || catType.includes('drink') || catType.includes('snack') || catType.includes('grocery') || pName.includes('pepero');

  let availSizes = Array.isArray(p.availableSizes || p.available_sizes) ? (p.availableSizes || p.available_sizes) : [];
  let colorOpts = Array.isArray(p.colorOptions || p.color_options) ? (p.colorOptions || p.color_options) : [];

  if (isFood) {
    availSizes = [];
    colorOpts = [];
    p.hasSizeGuide = false;
    p.has_size_guide = false;
    p.sizeGuide = '';
  }

  const explicitSizeGuideFalse =
    p.hasSizeGuide === false ||
    p.has_size_guide === false ||
    p.hasSizeGuide === 0 ||
    p.has_size_guide === 0 ||
    p.hasSizeGuide === 'false' ||
    p.has_size_guide === 'false' ||
    p.hasSizeGuide === '0' ||
    p.has_size_guide === '0';

  const hasSizeGuideVal = isFood || explicitSizeGuideFalse
    ? 0
    : (p.hasSizeGuide === true || p.has_size_guide === true || p.hasSizeGuide === 1 || p.has_size_guide === 1 || p.hasSizeGuide === '1' || p.has_size_guide === '1' ? 1 : 0);
  const sizeGuideTypeVal = isFood ? null : (p.sizeGuideType || p.size_guide_type || 'custom_women');
  const sizeGuideVal = isFood ? '' : (p.sizeGuide || p.size_guide || '');
  const materialVal = p.material || '';
  const careInstructionsVal = p.careInstructions || p.care_instructions || '';

  const explicitFalse = Boolean(
    p.hasVariants === false ||
    p.has_variants === false ||
    p.hasVariants === 0 ||
    p.has_variants === 0 ||
    p.hasVariants === 'false' ||
    p.has_variants === 'false'
  );

  const rawMatrix = Array.isArray(p.variantMatrix || p.variant_matrix || p.variants) ? (p.variantMatrix || p.variant_matrix || p.variants) : [];
  const hasRealMatrix = rawMatrix.some((v: any) => v && v.attributes && Object.keys(v.attributes).length > 0);

  let hasVarVal = 0;
  if (explicitFalse) {
    hasVarVal = hasRealMatrix ? 1 : 0;
  } else if (isFood) {
    hasVarVal = hasRealMatrix ? 1 : 0;
  } else if (hasRealMatrix || (Array.isArray(p.options) && p.options.length > 0) || (Array.isArray(p.variations) && p.variations.length > 0)) {
    hasVarVal = 1;
  } else if (p.hasVariants || p.has_variants) {
    hasVarVal = 1;
  }

  const supplierIdVal = p.supplierId || p.supplier_id || null;
  const supplierNameVal = p.supplierName || p.supplier_name || null;
  const supplierSkuVal = p.supplierSku || p.supplier_sku || null;
  const agreedCostPriceVal = p.agreedCostPrice !== undefined && p.agreedCostPrice !== null && p.agreedCostPrice !== ''
    ? Number(p.agreedCostPrice)
    : (p.costPrice !== undefined && p.costPrice !== null && p.costPrice !== '' ? Number(p.costPrice) : null);
  const leadTimeDaysVal = Number(p.leadTimeDays || p.lead_time_days || 3);

  const isFeaturedVal =
    p.isFeatured === true || p.is_featured === true || p.isFeatured === 1 || p.is_featured === 1 || p.isFeatured === '1' || p.is_featured === '1' || p.isFeatured === 'true' || p.is_featured === 'true'
      ? 1
      : 0;

  await pool.query(
    `INSERT INTO products (
      id, sku, slug, name, brand, country_of_origin, description, shortDescription, detailedDescription,
      price, originalPrice, costPrice, previousPrice, category, subcategory, tags, type, imageUrl, images,
      stock, lowStockThreshold, rating, reviewsCount, variations, has_variants, options, variant_matrix, color_images, available_sizes, color_options,
      has_size_guide, size_guide_type, size_guide, material, care_instructions,
      reviews, features, specifications, whatsInTheBox, digitalFileUrl, status, is_featured, paymentRestriction, backInStockAlert,
      supplierId, supplierName, supplierSku, agreedCostPrice, leadTimeDays,
      created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON DUPLICATE KEY UPDATE
      sku = VALUES(sku),
      slug = VALUES(slug),
      name = VALUES(name),
      brand = VALUES(brand),
      country_of_origin = VALUES(country_of_origin),
      description = VALUES(description),
      shortDescription = VALUES(shortDescription),
      detailedDescription = VALUES(detailedDescription),
      price = VALUES(price),
      originalPrice = VALUES(originalPrice),
      costPrice = VALUES(costPrice),
      previousPrice = VALUES(previousPrice),
      category = VALUES(category),
      subcategory = VALUES(subcategory),
      tags = VALUES(tags),
      type = VALUES(type),
      imageUrl = VALUES(imageUrl),
      images = VALUES(images),
      stock = VALUES(stock),
      lowStockThreshold = VALUES(lowStockThreshold),
      rating = VALUES(rating),
      reviewsCount = VALUES(reviewsCount),
      variations = VALUES(variations),
      has_variants = VALUES(has_variants),
      options = VALUES(options),
      variant_matrix = VALUES(variant_matrix),
      color_images = VALUES(color_images),
      available_sizes = VALUES(available_sizes),
      color_options = VALUES(color_options),
      has_size_guide = VALUES(has_size_guide),
      size_guide_type = VALUES(size_guide_type),
      size_guide = VALUES(size_guide),
      material = VALUES(material),
      care_instructions = VALUES(care_instructions),
      reviews = VALUES(reviews),
      features = VALUES(features),
      specifications = VALUES(specifications),
      whatsInTheBox = VALUES(whatsInTheBox),
      digitalFileUrl = VALUES(digitalFileUrl),
      status = VALUES(status),
      is_featured = VALUES(is_featured),
      paymentRestriction = VALUES(paymentRestriction),
      backInStockAlert = VALUES(backInStockAlert),
      supplierId = VALUES(supplierId),
      supplierName = VALUES(supplierName),
      supplierSku = VALUES(supplierSku),
      agreedCostPrice = VALUES(agreedCostPrice),
      leadTimeDays = VALUES(leadTimeDays),
      updated_at = VALUES(updated_at)`,
    [
      id,
      String(p.sku || '').trim().slice(0, 250),
      String(p.slug || p.name?.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || '').slice(0, 250),
      String(p.name || 'Untitled Product').trim().slice(0, 250),
      String(p.brand || 'Ropenix').trim().slice(0, 250),
      String(p.countryOfOrigin || p.country_of_origin || 'Kenya').trim().slice(0, 250),
      p.description || '',
      p.shortDescription || '',
      p.detailedDescription || '',
      Number.isFinite(Number(p.price)) ? Number(p.price) : 0,
      p.originalPrice ? Number(p.originalPrice) : null,
      p.costPrice ? Number(p.costPrice) : null,
      p.previousPrice ? Number(p.previousPrice) : null,
      String(p.category || 'All').trim().slice(0, 250),
      String(p.subcategory || p.subcategoryId || '').trim().slice(0, 250),
      JSON.stringify(Array.isArray(p.tags) ? p.tags : []),
      p.type || 'physical',
      (() => {
        const primaryCandidate = p.imageUrl || p.image_url || (Array.isArray(p.images) ? p.images[0] : '') || '';
        const allCandidates = Array.isArray(p.images) ? p.images : (Array.isArray(p.gallery_images) ? p.gallery_images : (primaryCandidate ? [primaryCandidate] : []));
        const cleanedImgs = dedupeUrls([primaryCandidate, ...allCandidates]);
        return primaryCandidate || cleanedImgs[0] || '';
      })(),
      (() => {
        const primaryCandidate = p.imageUrl || p.image_url || (Array.isArray(p.images) ? p.images[0] : '') || '';
        const allCandidates = Array.isArray(p.images) ? p.images : (Array.isArray(p.gallery_images) ? p.gallery_images : (primaryCandidate ? [primaryCandidate] : []));
        return JSON.stringify(dedupeUrls([primaryCandidate, ...allCandidates]));
      })(),
      Number(p.stock || 0),
      Number(p.lowStockThreshold || 5),
      Number(p.rating || 0),
      Number(p.reviewsCount || 0),
      JSON.stringify(Array.isArray(p.variations) ? p.variations : []),
      hasVarVal,
      JSON.stringify(Array.isArray(p.options) ? p.options : []),
      JSON.stringify(Array.isArray(p.variantMatrix || p.variant_matrix || p.variants) ? (p.variantMatrix || p.variant_matrix || p.variants) : []),
      JSON.stringify(p.colorImages || p.color_images || {}),
      JSON.stringify(availSizes),
      JSON.stringify(colorOpts),
      hasSizeGuideVal,
      sizeGuideTypeVal,
      sizeGuideVal,
      materialVal,
      careInstructionsVal,
      JSON.stringify(Array.isArray(p.reviews) ? p.reviews : []),
      JSON.stringify(Array.isArray(p.features) ? p.features : []),
      JSON.stringify(Array.isArray(p.specifications) ? p.specifications : []),
      p.whatsInTheBox || '',
      p.digitalFileUrl || '',
      p.status || 'Active',
      isFeaturedVal,
      p.paymentRestriction || 'both',
      p.backInStockAlert ? 1 : 0,
      supplierIdVal,
      supplierNameVal,
      supplierSkuVal,
      agreedCostPriceVal,
      leadTimeDaysVal,
      p.created_at || now,
      now,
    ]
  );

  if (supplierIdVal) {
    try {
      await saveMysqlSupplierProduct({
        supplierId: supplierIdVal,
        productId: id,
        name: p.name || 'Product',
        sku: p.sku || '',
        supplierSku: supplierSkuVal || p.sku || '',
        category: p.category || 'General',
        costPrice: agreedCostPriceVal || Number(p.price || 0),
        sellingPrice: Number(p.price || 0),
        stock: Number(p.stock || 0),
        leadTimeDays: leadTimeDaysVal,
        status: p.status || 'Active',
      });
    } catch (e) {
      console.warn('[MySQL] Auto-link supplier_product note:', e);
    }
  }

  return getMysqlProductById(id);
}

export async function deleteMysqlProduct(id: string): Promise<boolean> {
  const pool = await getDbPool();
  const [res]: any = await pool.query('DELETE FROM products WHERE id = ?', [id]);
  return res.affectedRows > 0;
}

export async function updateMysqlProductStock(id: string, stock: number): Promise<any | null> {
  const pool = await getDbPool();
  await pool.query('UPDATE products SET stock = ?, updated_at = ? WHERE id = ?', [
    Number(stock),
    new Date().toISOString(),
    id,
  ]);
  return getMysqlProductById(id);
}

export interface AdjustMysqlStockOptions {
  productId: string;
  changeQuantity?: number;
  newStock?: number;
  reason?: string;
  details?: string;
}

export interface AdjustMysqlStockResult {
  product: any;
  previousStock: number;
  newStock: number;
  changeQuantity: number;
  audit: {
    id: string;
    productId: string;
    productName: string;
    productSku: string | null;
    timestamp: string;
    changeQuantity: number;
    newStock: number;
    reason: string;
    details: string;
  };
}

export async function adjustMysqlProductStockAtomic(
  options: AdjustMysqlStockOptions
): Promise<AdjustMysqlStockResult> {
  const pool = await getDbPool();
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const [rows]: any = await connection.query(
      'SELECT id, name, sku, stock FROM products WHERE id = ? FOR UPDATE',
      [options.productId]
    );

    if (!rows || rows.length === 0) {
      const err = new Error(`Product not found: ${options.productId}`);
      (err as any).code = 'PRODUCT_NOT_FOUND';
      throw err;
    }

    const currentStock = Number(rows[0].stock || 0);
    let targetStock = currentStock;
    let effectiveChange = 0;

    if (options.newStock !== undefined && options.newStock !== null) {
      targetStock = Number(options.newStock);
      effectiveChange = targetStock - currentStock;
    } else if (options.changeQuantity !== undefined && options.changeQuantity !== null) {
      effectiveChange = Number(options.changeQuantity);
      targetStock = currentStock + effectiveChange;
    } else {
      const err = new Error('Either changeQuantity or newStock must be provided.');
      (err as any).code = 'INVALID_PARAMS';
      throw err;
    }

    if (targetStock < 0) {
      const err = new Error(`Insufficient stock. Resulting stock cannot be negative (${targetStock}).`);
      (err as any).code = 'INSUFFICIENT_STOCK';
      throw err;
    }

    const now = new Date().toISOString();

    // Atomic update of stock
    await connection.query(
      'UPDATE products SET stock = ?, updated_at = ? WHERE id = ?',
      [targetStock, now, options.productId]
    );

    // Insert audit log within the same transaction
    const auditId = `inv-log-${crypto.randomUUID()}`;
    const reason = options.reason || 'Manual Stock Adjustment';
    const details = options.details || `Stock adjusted by ${effectiveChange > 0 ? `+${effectiveChange}` : effectiveChange} to ${targetStock}.`;
    const sku = rows[0].sku || null;

    await connection.query(
      `INSERT INTO inventory_audit_logs (id, productId, productName, productSku, timestamp, changeQuantity, newStock, reason, details)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        auditId,
        options.productId,
        rows[0].name,
        sku,
        now,
        effectiveChange,
        targetStock,
        reason,
        details,
      ]
    );

    await connection.commit();

    const audit = {
      id: auditId,
      productId: options.productId,
      productName: rows[0].name,
      productSku: sku,
      timestamp: now,
      changeQuantity: effectiveChange,
      newStock: targetStock,
      reason,
      details,
    };

    const updatedProduct = await getMysqlProductById(options.productId);

    return {
      product: updatedProduct,
      previousStock: currentStock,
      newStock: targetStock,
      changeQuantity: effectiveChange,
      audit,
    };
  } catch (err) {
    try {
      await connection.rollback();
    } catch (rbErr) {
      console.error('[MySQL Stock Adjust] Rollback failed:', rbErr);
    }
    throw err;
  } finally {
    connection.release();
  }
}

export async function bulkUpdateMysqlProducts(products: any[]): Promise<void> {
  for (const p of products) {
    if (p.id) {
      await saveMysqlProduct(p);
    }
  }
}

// ============================================================================
// ORDERS CRUD
// ============================================================================

function parseOrderRow(row: any): any {
  if (!row) return null;
  let status = row.status;
  if (typeof status !== 'string' || status === '[object Object]' || !status) {
    status = row.deliveryConfirmed ? 'delivered' : (row.trackingNumber ? 'shipped' : (row.isPaid || row.paymentStatus === 'paid' ? 'processing' : 'pending'));
  } else {
    const sLower = status.trim().toLowerCase();
    if (sLower === 'awaiting_delivery_quote' || sLower === 'delivery_quoted' || sLower === 'order_received') {
      status = 'pending';
    }
  }
  return {
    ...row,
    status,
    total: Number(row.total),
    deliveryFee: Number(row.deliveryFee || 0),
    tax: Number(row.tax || 0),
    discount: Number(row.discount || 0),
    isGuest: Boolean(row.isGuest),
    isPaid: Boolean(row.isPaid),
    deliveryConfirmed: Boolean(row.deliveryConfirmed),
    paymentReference: row.paymentReference || row.mpesaReceiptNumber || undefined,
    mpesaReceiptNumber: row.mpesaReceiptNumber || row.paymentReference || undefined,
    mpesaPhone: row.mpesaPhone || undefined,
    items: typeof row.items === 'string' ? safeJsonParse(row.items, []) : row.items || [],
    shippingAddress: typeof row.shippingAddress === 'string' ? safeJsonParse(row.shippingAddress, row.shippingAddress) : row.shippingAddress,
    notesHistory: typeof row.notesHistory === 'string' ? safeJsonParse(row.notesHistory, []) : row.notesHistory || [],
    statusHistory: typeof row.statusHistory === 'string' ? safeJsonParse(row.statusHistory, []) : row.statusHistory || [],
  };
}

export async function getMysqlOrders(): Promise<any[]> {
  const pool = await getDbPool();
  const [rows]: any = await pool.query('SELECT * FROM orders ORDER BY date DESC, created_at DESC');
  return (rows || []).map(parseOrderRow);
}

export async function getMysqlOrderById(id: string): Promise<any | null> {
  const pool = await getDbPool();
  const [rows]: any = await pool.query('SELECT * FROM orders WHERE id = ? LIMIT 1', [id]);
  if (!rows || rows.length === 0) return null;
  return parseOrderRow(rows[0]);
}

export async function getMysqlOrdersByCustomerEmail(email: string): Promise<any[]> {
  const pool = await getDbPool();
  const [rows]: any = await pool.query(
    'SELECT * FROM orders WHERE LOWER(customerEmail) = ? ORDER BY date DESC',
    [(email || '').trim().toLowerCase()]
  );
  return (rows || []).map(parseOrderRow);
}

export async function saveMysqlOrder(order: any): Promise<any> {
  const pool = await getDbPool();
  const id = order.id || `ORD-${Date.now()}`;
  const now = new Date().toISOString();
  const refCode = order.paymentReference || order.mpesaReceiptNumber || null;
  const phone = order.mpesaPhone || order.customerPhone || order.phone || null;

  let safeStatus = typeof order.status === 'string' && order.status !== '[object Object]' ? order.status : (typeof order.status === 'object' && typeof order.status?.status === 'string' && order.status.status !== '[object Object]' ? order.status.status : '');
  if (!safeStatus || safeStatus === '[object Object]') {
    safeStatus = order.deliveryConfirmed ? 'delivered' : (order.trackingNumber ? 'shipped' : (order.isPaid || order.paymentStatus === 'paid' ? 'processing' : 'pending'));
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    await conn.query(
      `INSERT INTO orders (
        id, customerName, customerEmail, customerPhone, items, total, status, date, couponCode,
        customNote, shippingAddress, notesHistory, statusHistory, isGuest, paymentMethod, checkoutChannel,
        paymentStatus, paymentReference, mpesaPhone, isPaid, paidAt, mpesaReceiptNumber, deliveryConfirmed, deliveredAt, deliveryPerson,
        deliveryNote, trackingNumber, deliveryFee, tax, discount, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        customerName = VALUES(customerName),
        customerEmail = VALUES(customerEmail),
        customerPhone = VALUES(customerPhone),
        items = VALUES(items),
        total = VALUES(total),
        status = VALUES(status),
        couponCode = VALUES(couponCode),
        customNote = VALUES(customNote),
        shippingAddress = VALUES(shippingAddress),
        notesHistory = VALUES(notesHistory),
        statusHistory = VALUES(statusHistory),
        isGuest = VALUES(isGuest),
        paymentMethod = VALUES(paymentMethod),
        checkoutChannel = VALUES(checkoutChannel),
        paymentStatus = VALUES(paymentStatus),
        paymentReference = VALUES(paymentReference),
        mpesaPhone = VALUES(mpesaPhone),
        isPaid = VALUES(isPaid),
        paidAt = VALUES(paidAt),
        mpesaReceiptNumber = VALUES(mpesaReceiptNumber),
        deliveryConfirmed = VALUES(deliveryConfirmed),
        deliveredAt = VALUES(deliveredAt),
        deliveryPerson = VALUES(deliveryPerson),
        deliveryNote = VALUES(deliveryNote),
        trackingNumber = VALUES(trackingNumber),
        deliveryFee = VALUES(deliveryFee),
        tax = VALUES(tax),
        discount = VALUES(discount),
        updated_at = VALUES(updated_at)`,
      [
        id,
        order.customerName || 'Customer',
        (order.customerEmail || '').trim().toLowerCase(),
        order.customerPhone || order.phone || '',
        JSON.stringify(Array.isArray(order.items) ? order.items : []),
        Number(order.total || 0),
        safeStatus,
        order.date || now,
        order.couponCode || null,
        order.customNote || null,
        typeof order.shippingAddress === 'object' ? JSON.stringify(order.shippingAddress) : order.shippingAddress || null,
        JSON.stringify(Array.isArray(order.notesHistory) ? order.notesHistory : []),
        JSON.stringify(Array.isArray(order.statusHistory) ? order.statusHistory : []),
        order.isGuest ? 1 : 0,
        order.paymentMethod || 'cod',
        order.checkoutChannel || 'web',
        order.paymentStatus || (refCode ? 'pending_verification' : 'pending'),
        refCode,
        phone,
        order.isPaid ? 1 : 0,
        order.paidAt || null,
        refCode,
        order.deliveryConfirmed ? 1 : 0,
        order.deliveredAt || null,
        order.deliveryPerson || null,
        order.deliveryNote || null,
        order.trackingNumber || null,
        Number(order.deliveryFee || 0),
        Number(order.tax || 0),
        Number(order.discount || 0),
        order.created_at || now,
        now,
      ]
    );

    // Synchronize order_items in the same atomic transaction
    const orderItems = Array.isArray(order.items) ? order.items : [];
    if (orderItems.length > 0) {
      const [tableCheck]: any = await conn.query(
        `SELECT COUNT(*) as cnt FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'order_items'`
      );

      if (tableCheck[0]?.cnt > 0) {
        const activeItemIds: string[] = [];

        for (let idx = 0; idx < orderItems.length; idx++) {
          const it = orderItems[idx];
          const rawItemId = it.id ? String(it.id).trim() : '';
          const deterministicId = rawItemId && rawItemId !== 'undefined' && rawItemId !== '[object Object]'
            ? (rawItemId.startsWith('oi_') ? rawItemId : `oi_${id}_${rawItemId}`)
            : `oi_${id}_${idx}`;
          activeItemIds.push(deterministicId);

          const rawProductId = String(it.productId || it.product_id || it.product || it.id || '').trim();
          let matchedProductId: string | null = null;
          if (rawProductId) {
            const [pRow]: any = await conn.query('SELECT id FROM products WHERE id = ? LIMIT 1', [rawProductId]);
            if (pRow && pRow.length > 0) {
              matchedProductId = pRow[0].id;
            }
          }

          const itemName = String(it.name || it.product_name || it.title || 'Item').trim();
          const itemPrice = typeof it.price === 'number'
            ? it.price
            : parseFloat(it.unit_price || it.price || '0') || 0;
          const itemQty = Math.max(1, parseInt(String(it.quantity || 1), 10) || 1);
          const variations = it.selectedVariations || it.selected_variations
            ? JSON.stringify(it.selectedVariations || it.selected_variations)
            : null;

          await conn.query(
            `INSERT INTO order_items (id, order_id, product_id, name, price, quantity, selected_variations, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE
               product_id = VALUES(product_id),
               name = VALUES(name),
               price = VALUES(price),
               quantity = VALUES(quantity),
               selected_variations = VALUES(selected_variations),
               updated_at = VALUES(updated_at)`,
            [
              deterministicId,
              id,
              matchedProductId,
              itemName,
              itemPrice,
              itemQty,
              variations,
              order.created_at || now,
              now
            ]
          );
        }

        if (activeItemIds.length > 0) {
          await conn.query(
            `DELETE FROM order_items WHERE order_id = ? AND id NOT IN (?)`,
            [id, activeItemIds]
          );
        }
      }
    }

    // Sync to customer_orders table
    try {
      await conn.query(
        `INSERT INTO customer_orders (
          id, customer_name, customer_email, customer_phone, total, status,
          payment_status, payment_reference, payment_amount, created_at, placed_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
          customer_name = VALUES(customer_name),
          customer_email = VALUES(customer_email),
          customer_phone = VALUES(customer_phone),
          total = VALUES(total),
          status = VALUES(status),
          payment_status = VALUES(payment_status),
          payment_reference = VALUES(payment_reference),
          payment_amount = VALUES(payment_amount),
          updated_at = VALUES(updated_at)`,
        [
          id,
          order.customerName || 'Customer',
          (order.customerEmail || '').trim().toLowerCase(),
          order.customerPhone || order.phone || '',
          Number(order.total || 0),
          order.status || 'Pending',
          order.paymentStatus || (refCode ? 'pending_verification' : 'unpaid'),
          refCode,
          order.total || null,
          order.created_at || now,
          order.date || now,
          now,
        ]
      );
    } catch (_) {}

    // If customer provided an M-Pesa transaction code at checkout, record in payment_submissions
    if (refCode && refCode.trim().length >= 8) {
      try {
        const claimId = `sub-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
        await conn.query(
          `INSERT INTO payment_submissions (
            id, order_id, mpesa_receipt_code, phone_number, amount_claimed, payment_method, status, admin_notes, submitted_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON DUPLICATE KEY UPDATE
            phone_number = VALUES(phone_number),
            amount_claimed = VALUES(amount_claimed),
            submitted_at = VALUES(submitted_at)`,
          [
            claimId,
            id,
            refCode.trim().toUpperCase(),
            phone || '254700000000',
            Number(order.total || 0),
            order.paymentMethod || 'mpesa_paybill',
            'pending_verification',
            'Submitted directly during checkout placement',
            now,
          ]
        );
      } catch (_) {}
    }

    await conn.commit();
  } catch (txErr) {
    await conn.rollback();
    throw txErr;
  } finally {
    conn.release();
  }

  return getMysqlOrderById(id);
}

export async function getMysqlOrderItemsByOrderId(orderId: string): Promise<any[]> {
  const pool = await getDbPool();
  const [rows]: any = await pool.query('SELECT * FROM order_items WHERE order_id = ? ORDER BY id ASC', [orderId]);
  return rows || [];
}

export async function getMysqlOrderItemsByOrderIds(orderIds: string[]): Promise<any[]> {
  if (!orderIds || orderIds.length === 0) return [];
  const pool = await getDbPool();
  const [rows]: any = await pool.query('SELECT * FROM order_items WHERE order_id IN (?) ORDER BY order_id, id ASC', [orderIds]);
  return rows || [];
}

export async function updateMysqlOrderStatus(
  id: string,
  statusOrUpdates: string | any,
  paymentStatus?: string,
  trackingNumber?: string
): Promise<any | null> {
  const pool = await getDbPool();
  
  let targetStatus = typeof statusOrUpdates === 'string' && statusOrUpdates !== '[object Object]' ? statusOrUpdates : (typeof statusOrUpdates === 'object' && typeof statusOrUpdates?.status === 'string' && statusOrUpdates.status !== '[object Object]' ? statusOrUpdates.status : undefined);
  let targetPaymentStatus = typeof statusOrUpdates === 'object' ? (statusOrUpdates?.paymentStatus || statusOrUpdates?.payment_status || paymentStatus) : paymentStatus;
  let targetTrackingNumber = typeof statusOrUpdates === 'object' ? (statusOrUpdates?.trackingNumber || statusOrUpdates?.tracking_number || trackingNumber) : trackingNumber;

  const updates: string[] = ['updated_at = ?'];
  const values: any[] = [new Date().toISOString()];

  if (targetStatus) {
    updates.push('status = ?');
    values.push(targetStatus);
  }

  if (targetPaymentStatus) {
    updates.push('paymentStatus = ?');
    values.push(targetPaymentStatus);
    if (targetPaymentStatus === 'paid' || targetPaymentStatus === 'completed') {
      updates.push('isPaid = 1');
      updates.push('paidAt = ?');
      values.push(new Date().toISOString());
    }
  }

  if (targetTrackingNumber) {
    updates.push('trackingNumber = ?');
    values.push(targetTrackingNumber);
  }

  values.push(id);
  await pool.query(`UPDATE orders SET ${updates.join(', ')} WHERE id = ?`, values);
  return getMysqlOrderById(id);
}

export async function deleteMysqlOrder(id: string): Promise<boolean> {
  const pool = await getDbPool();
  const [res]: any = await pool.query('DELETE FROM orders WHERE id = ?', [id]);
  return res.affectedRows > 0;
}

// ============================================================================
// CATEGORIES CRUD
// ============================================================================

export const DEFAULT_CORE_CATEGORIES = [
  {
    id: 'cat-fashion',
    name: 'Fashion',
    slug: 'fashion',
    description: 'Men & Women Apparel, Streetwear, Shoes, and Accessories',
    image: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=600',
    icon: 'Shirt',
    subcategories: ['Streetwear', 'Hoodies', 'T-Shirts', 'Trousers'],
    is_active: 1,
    display_order: 1,
  },
  {
    id: 'cat-electronics',
    name: 'Electronics',
    slug: 'electronics',
    description: 'Keyboards, Audio, Smartphones, Computing, and Smart Tech',
    image: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600',
    icon: 'Laptop',
    subcategories: ['Mechanical Keyboards', 'Audio', 'Accessories'],
    is_active: 1,
    display_order: 2,
  },
  {
    id: 'cat-home-living',
    name: 'Home & Living',
    slug: 'home-living',
    description: 'Desk Setup, Furniture, Decor, Kitchen and Smart Appliances',
    image: 'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?w=600',
    icon: 'Home',
    subcategories: ['Desk Accessories', 'Decor', 'Lighting'],
    is_active: 1,
    display_order: 3,
  },
  {
    id: 'cat-beauty-fragrances',
    name: 'Beauty & Fragrances',
    slug: 'beauty-fragrances',
    description: 'Handcrafted Candles, Skincare, Perfumes, and Personal Care',
    image: 'https://images.unsplash.com/photo-1603006905003-be475563bc59?w=600',
    icon: 'Sparkles',
    subcategories: ['Candles', 'Fragrances', 'Skincare'],
    is_active: 1,
    display_order: 4,
  },
];

export async function setMysqlCategoriesCleared(cleared: boolean): Promise<void> {
  try {
    const pool = await getDbPool();
    if (cleared) {
      await pool.query(
        `INSERT INTO site_settings (id, general, updated_at) VALUES ('categories_cleared', 'true', NOW())
         ON DUPLICATE KEY UPDATE general = 'true', updated_at = NOW()`
      );
    } else {
      await pool.query(`DELETE FROM site_settings WHERE id = 'categories_cleared'`);
    }
  } catch (_) {}
}

export async function getMysqlCategories(): Promise<any[]> {
  const pool = await getDbPool();
  let [rows]: any = await pool.query('SELECT * FROM categories ORDER BY display_order ASC, name ASC');
  
  if (!rows || rows.length === 0) {
    let isCleared = false;
    try {
      const [clearedCheck]: any = await pool.query('SELECT general FROM site_settings WHERE id = "categories_cleared" LIMIT 1');
      if (clearedCheck && clearedCheck.length > 0 && clearedCheck[0].general === 'true') {
        isCleared = true;
      }
    } catch (_) {}

    if (!isCleared) {
      for (const c of DEFAULT_CORE_CATEGORIES) {
        await saveMysqlCategory(c);
      }
      const [freshRows]: any = await pool.query('SELECT * FROM categories ORDER BY display_order ASC, name ASC');
      rows = freshRows || [];
    }
  }

  // Calculate live product count per category
  let productCountMap: Record<string, number> = {};
  try {
    const [counts]: any = await pool.query('SELECT category, COUNT(*) as cnt FROM products GROUP BY category');
    if (Array.isArray(counts)) {
      for (const item of counts) {
        if (item.category) {
          productCountMap[item.category.toLowerCase().trim()] = Number(item.cnt || 0);
        }
      }
    }
  } catch (_) {}

  return (rows || []).map((c: any) => {
    const catNameLower = (c.name || '').toLowerCase().trim();
    const count = productCountMap[catNameLower] || 0;
    const isActive = !(c.is_active === 0 || c.is_active === false || c.status === 'Inactive');
    return {
      id: String(c.id),
      name: c.name,
      slug: c.slug || String(c.name).toLowerCase().replace(/\s+/g, '-'),
      description: c.description || '',
      imageUrl: c.image || c.imageUrl || '',
      image: c.image || c.imageUrl || '',
      icon: c.icon || '',
      parentId: c.parentId || null,
      status: isActive ? 'Active' : 'Inactive',
      is_active: isActive,
      displayOrder: Number(c.display_order || c.displayOrder || 0),
      display_order: Number(c.display_order || c.displayOrder || 0),
      subcategories: typeof c.subcategories === 'string' ? safeJsonParse(c.subcategories, []) : c.subcategories || [],
      productCount: count,
      previousSlugs: typeof c.previousSlugs === 'string' ? safeJsonParse(c.previousSlugs, []) : (Array.isArray(c.previousSlugs) ? c.previousSlugs : []),
      createdAt: c.created_at || c.createdAt || new Date().toISOString(),
    };
  });
}

export async function saveMysqlCategory(cat: any): Promise<any> {
  const pool = await getDbPool();
  let id = cat.id;
  const nameTrimmed = String(cat.name || 'Category').trim();
  const slugTrimmed = (cat.slug ? String(cat.slug) : nameTrimmed.toLowerCase().replace(/\s+/g, '-')).trim();

  // If no ID is specified, check if a category with this name or slug already exists to prevent duplicate rows
  if (!id && nameTrimmed) {
    try {
      const [existing]: any = await pool.query(
        'SELECT id FROM categories WHERE LOWER(TRIM(name)) = LOWER(TRIM(?)) OR LOWER(TRIM(slug)) = LOWER(TRIM(?)) LIMIT 1',
        [nameTrimmed, slugTrimmed]
      );
      if (existing && existing.length > 0) {
        id = existing[0].id;
      }
    } catch (_) {}
  }
  if (!id) {
    id = `cat-${Date.now()}`;
  }

  const isActive = cat.is_active !== undefined ? (cat.is_active ? 1 : 0) : (cat.status === 'Inactive' ? 0 : 1);
  const image = cat.imageUrl || cat.image || '';
  const displayOrder = Number(cat.displayOrder || cat.display_order || 0);
  const parentId = cat.parentId !== undefined ? (cat.parentId || null) : (cat.parent_id !== undefined ? (cat.parent_id || null) : null);

  await pool.query(
    `INSERT INTO categories (id, name, slug, description, image, icon, parentId, subcategories, is_active, display_order)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       name = VALUES(name),
       slug = VALUES(slug),
       description = VALUES(description),
       image = VALUES(image),
       icon = VALUES(icon),
       parentId = VALUES(parentId),
       subcategories = VALUES(subcategories),
       is_active = VALUES(is_active),
       display_order = VALUES(display_order)`,
    [
      id,
      nameTrimmed,
      slugTrimmed,
      cat.description || '',
      image,
      cat.icon || '',
      parentId,
      JSON.stringify(Array.isArray(cat.subcategories) ? cat.subcategories : []),
      isActive,
      displayOrder,
    ]
  );

  // We saved a valid category, remove cleared flag if present
  await setMysqlCategoriesCleared(false);

  const [rows]: any = await pool.query('SELECT * FROM categories WHERE id = ? LIMIT 1', [id]);
  const row = rows[0];
  if (!row) return cat;
  return {
    ...row,
    parentId: row.parentId || null,
    imageUrl: row.image || row.imageUrl || '',
    displayOrder: Number(row.display_order || 0),
    status: row.is_active ? 'Active' : 'Inactive',
    is_active: Boolean(row.is_active),
    subcategories: typeof row.subcategories === 'string' ? safeJsonParse(row.subcategories, []) : row.subcategories || [],
  };
}

export async function deleteMysqlCategory(identifier: string): Promise<boolean> {
  if (!identifier) return false;
  const pool = await getDbPool();
  const trimmed = String(identifier).trim();
  const [res]: any = await pool.query(
    'DELETE FROM categories WHERE id = ? OR LOWER(TRIM(name)) = LOWER(TRIM(?)) OR LOWER(TRIM(slug)) = LOWER(TRIM(?))',
    [trimmed, trimmed, trimmed]
  );
  try {
    const [countRows]: any = await pool.query('SELECT COUNT(*) as total FROM categories');
    if (countRows?.[0]?.total === 0) {
      await setMysqlCategoriesCleared(true);
    }
  } catch (_) {}
  return res.affectedRows > 0;
}

export async function syncMysqlCategories(categories: any[]): Promise<any[]> {
  const pool = await getDbPool();
  if (!Array.isArray(categories) || categories.length === 0) {
    await pool.query('DELETE FROM categories');
    await setMysqlCategoriesCleared(true);
    return [];
  }

  await setMysqlCategoriesCleared(false);

  // 1. Upsert all incoming categories
  const incomingIds: string[] = [];
  const incomingNames: string[] = [];
  const incomingSlugs: string[] = [];

  for (const cat of categories) {
    const saved = await saveMysqlCategory(cat);
    if (saved?.id) incomingIds.push(String(saved.id));
    if (cat.id) incomingIds.push(String(cat.id));
    if (cat.name) incomingNames.push(String(cat.name).trim().toLowerCase());
    if (cat.slug) incomingSlugs.push(String(cat.slug).trim().toLowerCase());
  }

  // 2. Remove any category in MySQL that was not included in the sync payload
  const [allExisting]: any = await pool.query('SELECT id, name, slug FROM categories');
  const idsToDelete: string[] = [];
  for (const row of allExisting || []) {
    const rowId = String(row.id);
    const rowName = String(row.name || '').trim().toLowerCase();
    const rowSlug = String(row.slug || '').trim().toLowerCase();

    const matchesId = incomingIds.includes(rowId);
    const matchesName = incomingNames.includes(rowName);
    const matchesSlug = rowSlug && incomingSlugs.includes(rowSlug);

    if (!matchesId && !matchesName && !matchesSlug) {
      idsToDelete.push(rowId);
    }
  }

  if (idsToDelete.length > 0) {
    await pool.query('DELETE FROM categories WHERE id IN (?)', [idsToDelete]);
  }

  return getMysqlCategories();
}

// ============================================================================
// SUPPLIERS CRUD
// ============================================================================

export async function getMysqlSuppliers(statusFilter?: string): Promise<any[]> {
  const pool = await getDbPool();
  const [rows]: any = await pool.query('SELECT * FROM suppliers ORDER BY name ASC');
  const allSupplierProducts = await getMysqlSupplierProducts();
  const allPayments = await getMysqlSupplierPayments();
  const allBatches = await getMysqlSupplierBatches();

  const suppliers = (rows || []).map((s: any) => {
    const sId = String(s.id);
    const sCode = s.code && String(s.code).trim() !== ''
      ? String(s.code).trim().toUpperCase()
      : `SUP-${String(s.id).replace(/\D/g, '').slice(-4).padStart(4, '0') || '0001'}`;
    const sCompany = s.company_name || s.companyName || '';
    const sPaymentTerms = s.payment_terms || s.paymentTerms || 'Consignment Sale';
    const sTaxPin = s.tax_pin || s.kraPin || s.tax_id || '';
    const sAddress = s.physical_address || s.address || '';
    const sStatus = s.status || (s.active === 0 || s.active === false ? 'Inactive' : 'Active');

    // Match products for this supplier
    const myProducts = allSupplierProducts.filter((p) => String(p.supplier) === sId || String(p.supplierId) === sId);
    // Match payments for this supplier
    const myPayments = allPayments.filter((p) => String(p.supplierId || p.supplier) === sId);
    // Match batches for this supplier
    const myBatches = allBatches.filter((b) => String(b.supplierId || b.supplier) === sId);

    const totalSalesRevenue = myProducts.reduce((sum, p) => sum + (p.total_sales_revenue || 0), 0);
    const totalCostOwed = myProducts.reduce((sum, p) => sum + (p.total_cost_owed || 0), 0);
    const totalAmountPaid = myPayments.reduce((sum, p) => sum + Number(p.amount || 0), 0);
    const outstandingBalance = Math.max(0, totalCostOwed - totalAmountPaid);
    const grossProfit = totalSalesRevenue - totalCostOwed;
    const profitMarginPercent = totalSalesRevenue > 0
      ? Math.round(((grossProfit / totalSalesRevenue) * 100) * 10) / 10
      : 0;

    let paymentStatus: SupplierPaymentStatus = 'Pending';
    if (totalCostOwed > 0 && outstandingBalance <= 0) {
      paymentStatus = 'Paid';
    } else if (totalAmountPaid > 0 && outstandingBalance > 0) {
      paymentStatus = 'Partially Paid';
    } else {
      paymentStatus = 'Pending';
    }

    const totalReceivedValue = myBatches.reduce((sum, b) => sum + Number(b.totalCost || 0), 0) ||
      myProducts.reduce((sum, p) => sum + ((p.quantity_received || 0) * (p.agreed_cost_price || 0)), 0);

    return {
      ...s,
      id: sId,
      code: sCode,
      name: s.name || 'Artisan Supplier',
      company_name: sCompany,
      companyName: sCompany,
      email: s.email || '',
      phone: s.phone || '',
      physical_address: sAddress,
      address: sAddress,
      tax_pin: sTaxPin,
      kraPin: sTaxPin,
      payment_terms: sPaymentTerms,
      paymentTerms: sPaymentTerms,
      bank_name: s.bank_name || '',
      bank_account_number: s.bank_account_number || '',
      mpesa_number: s.mpesa_number || '',
      mpesa_account_name: s.mpesa_account_name || '',
      status: sStatus,
      active: sStatus === 'Active',
      notes: s.notes || '',

      // Computed & Aggregated Financial Metrics
      total_received_value: totalReceivedValue,
      total_sales_revenue: totalSalesRevenue,
      total_cost_owed: totalCostOwed,
      total_amount_paid: totalAmountPaid,
      outstanding_balance: outstandingBalance,
      gross_profit: grossProfit,
      profit_margin_percent: profitMarginPercent,
      payment_status: paymentStatus,
      active_products_count: myProducts.length,
      productsCount: myProducts.length,
      totalSpend: totalSalesRevenue,

      created_at: s.created_at || new Date().toISOString(),
      updated_at: s.updated_at || new Date().toISOString(),
    };
  });

  if (statusFilter && statusFilter !== 'all') {
    return suppliers.filter((s: any) => s.status?.toLowerCase() === statusFilter.toLowerCase());
  }
  return suppliers;
}

export async function saveMysqlSupplier(s: any): Promise<any> {
  const pool = await getDbPool();
  const id = s.id || `sup-${Date.now()}`;
  const now = new Date().toISOString();
  const code = s.code && String(s.code).trim() !== ''
    ? String(s.code).trim().toUpperCase()
    : `SUP-${Math.floor(1000 + Math.random() * 9000)}`;
  const companyName = s.company_name || s.companyName || '';
  const taxPin = s.tax_pin || s.kraPin || s.tax_id || '';
  const paymentTerms = s.payment_terms || s.paymentTerms || 'Consignment Sale';
  const physicalAddress = s.physical_address || s.address || '';
  const status = s.status || (s.active === 0 || s.active === false ? 'Inactive' : 'Active');
  const active = status === 'Active' ? 1 : 0;
  const bankName = s.bank_name || '';
  const bankAccountNumber = s.bank_account_number || '';
  const mpesaNumber = s.mpesa_number || '';
  const mpesaAccountName = s.mpesa_account_name || '';

  await pool.query(
    `INSERT INTO suppliers (
      id, code, name, company_name, email, phone, address, physical_address, contactPerson, category, notes, productsCount,
      totalSpend, active, rating, currency, paymentTerms, payment_terms, bankDetails, bank_name, bank_account_number,
      mpesa_number, mpesa_account_name, kraPin, tax_pin, status, dateJoined, tags, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON DUPLICATE KEY UPDATE
      code = VALUES(code),
      name = VALUES(name),
      company_name = VALUES(company_name),
      email = VALUES(email),
      phone = VALUES(phone),
      address = VALUES(address),
      physical_address = VALUES(physical_address),
      contactPerson = VALUES(contactPerson),
      category = VALUES(category),
      notes = VALUES(notes),
      productsCount = VALUES(productsCount),
      totalSpend = VALUES(totalSpend),
      active = VALUES(active),
      rating = VALUES(rating),
      currency = VALUES(currency),
      paymentTerms = VALUES(paymentTerms),
      payment_terms = VALUES(payment_terms),
      bankDetails = VALUES(bankDetails),
      bank_name = VALUES(bank_name),
      bank_account_number = VALUES(bank_account_number),
      mpesa_number = VALUES(mpesa_number),
      mpesa_account_name = VALUES(mpesa_account_name),
      kraPin = VALUES(kraPin),
      tax_pin = VALUES(tax_pin),
      status = VALUES(status),
      tags = VALUES(tags),
      updated_at = VALUES(updated_at)`,
    [
      id,
      code,
      s.name || 'Supplier',
      companyName,
      s.email || '',
      s.phone || '',
      physicalAddress,
      physicalAddress,
      s.contactPerson || '',
      s.category || 'General',
      s.notes || '',
      Number(s.productsCount || 0),
      Number(s.totalSpend || 0),
      active,
      Number(s.rating || 5.0),
      s.currency || 'KSh',
      paymentTerms,
      paymentTerms,
      s.bankDetails || '',
      bankName,
      bankAccountNumber,
      mpesaNumber,
      mpesaAccountName,
      taxPin,
      taxPin,
      status,
      s.dateJoined || now,
      JSON.stringify(Array.isArray(s.tags) ? s.tags : []),
      s.created_at || now,
      now,
    ]
  );

  return getSqliteSupplierById(id);
}

export async function deleteMysqlSupplier(id: string): Promise<boolean> {
  const pool = await getDbPool();
  const [res]: any = await pool.query('DELETE FROM suppliers WHERE id = ?', [id]);
  return res.affectedRows > 0;
}

export async function getMysqlSupplierProducts(supplierId?: string): Promise<any[]> {
  const pool = await getDbPool();
  // 1. Fetch products from products table
  const [allProductsRaw]: any = await pool.query('SELECT * FROM products');
  const allProducts = (allProductsRaw || []).map(parseProductRow);

  // 2. Fetch records from supplier_products table
  const spQuery = supplierId
    ? 'SELECT * FROM supplier_products WHERE supplierId = ? ORDER BY name ASC'
    : 'SELECT * FROM supplier_products ORDER BY name ASC';
  const spParams = supplierId ? [supplierId] : [];
  const [spRows]: any = await pool.query(spQuery, spParams);

  // 3. Fetch valid orders to calculate quantity_sold and revenue
  const [orderRows]: any = await pool.query(
    "SELECT items, status, total, date FROM orders WHERE LOWER(status) NOT IN ('cancelled', 'refunded')"
  );

  // Build a product sales aggregation map
  const salesByProduct: Record<string, { quantity_sold: number; total_revenue: number }> = {};

  for (const o of orderRows || []) {
    const items = typeof o.items === 'string' ? safeJsonParse(o.items, []) : o.items || [];
    if (!Array.isArray(items)) continue;
    for (const it of items) {
      const itQty = Number(it.quantity || 1);
      const itPrice = typeof it.price === 'number'
        ? it.price
        : (typeof it.unit_price === 'number' ? it.unit_price : parseFloat(it.price || it.unit_price || '0'));
      const revenue = itQty * itPrice;

      const keysToMap: string[] = [];
      if (it.productId) keysToMap.push(String(it.productId));
      if (it.product_id) keysToMap.push(String(it.product_id));
      if (it.product) keysToMap.push(String(it.product));
      if (it.id) keysToMap.push(String(it.id));
      if (it.name) keysToMap.push(String(it.name).trim().toLowerCase());
      if (it.product_name) keysToMap.push(String(it.product_name).trim().toLowerCase());
      if (it.sku) keysToMap.push(String(it.sku).trim().toLowerCase());

      for (const k of keysToMap) {
        if (!salesByProduct[k]) {
          salesByProduct[k] = { quantity_sold: 0, total_revenue: 0 };
        }
        salesByProduct[k].quantity_sold += itQty;
        salesByProduct[k].total_revenue += revenue;
      }
    }
  }

  // 4. Also fetch intake batches to sum quantity_received
  const [batches]: any = await pool.query('SELECT * FROM supplier_batches');
  const batchesList = (batches || []).map((b: any) => ({
    ...b,
    items: typeof b.items === 'string' ? safeJsonParse(b.items, []) : b.items || [],
  }));

  const resultMap = new Map<string, any>();

  const addSourcedProduct = (supId: string, prod: any, spRow?: any) => {
    if (!supId) return;
    if (supplierId && supId !== supplierId) return;

    const prodId = String(prod.id);
    const prodName = prod.name || spRow?.name || 'Sourced Product';
    const prodSku = prod.sku || spRow?.sku || '';
    const costPrice = Number(prod.agreedCostPrice ?? spRow?.costPrice ?? prod.costPrice ?? 0);
    const sellingPrice = Number(prod.price ?? spRow?.sellingPrice ?? 0);
    const currentStock = Number(prod.stock ?? spRow?.stock ?? 0);

    const sales = salesByProduct[prodId] ||
      (prodSku ? salesByProduct[prodSku.toLowerCase()] : null) ||
      salesByProduct[prodName.toLowerCase()] ||
      { quantity_sold: 0, total_revenue: 0 };

    const qtySold = sales.quantity_sold;
    const salesRevenue = sales.total_revenue || (qtySold * sellingPrice);
    const costOwed = qtySold * costPrice;
    const grossProfit = salesRevenue - costOwed;
    const marginPercent = salesRevenue > 0 ? (grossProfit / salesRevenue) * 100 : 0;

    let qtyReceived = currentStock + qtySold;
    for (const b of batchesList) {
      if (String(b.supplierId) === supId) {
        if (b.productId === prodId || (b.productName && b.productName.toLowerCase() === prodName.toLowerCase())) {
          qtyReceived += Number(b.quantityReceived || 0);
        }
      }
    }

    const supplierSku = prod.supplierSku || spRow?.supplier_sku || spRow?.sku || prodSku || '';

    resultMap.set(prodId, {
      id: spRow?.id || `sp-${prodId}`,
      supplier: supId,
      supplierId: supId,
      product: prodId,
      productId: prodId,
      product_name: prodName,
      name: prodName,
      product_sku: prodSku,
      sku: prodSku,
      product_image_url: prod.imageUrl || (Array.isArray(prod.images) ? prod.images[0] : '') || '',
      product_category: prod.category || spRow?.category || 'General',
      product_stock: currentStock,
      stock: currentStock,
      supplier_sku: supplierSku,
      supplierSku: supplierSku,

      agreed_cost_price: costPrice,
      costPrice: costPrice,
      selling_price: sellingPrice,
      sellingPrice: sellingPrice,
      quantity_received: qtyReceived,
      quantityReceived: qtyReceived,
      quantity_sold: qtySold,
      quantitySold: qtySold,
      remaining_stock: currentStock,

      total_cost_owed: costOwed,
      total_sales_revenue: salesRevenue,
      gross_profit: grossProfit,
      profit_margin_percent: Math.round(marginPercent * 10) / 10,

      lead_time_days: Number(prod.leadTimeDays || spRow?.leadTimeDays || 3),
      leadTimeDays: Number(prod.leadTimeDays || spRow?.leadTimeDays || 3),
      is_primary_supplier: true,
      created_at: spRow?.created_at || prod.created_at || new Date().toISOString(),
      updated_at: spRow?.updated_at || prod.updated_at || new Date().toISOString(),
    });
  };

  // Process rows from supplier_products
  for (const sp of spRows || []) {
    const linkedProd = allProducts.find(
      (p) => String(p.id) === String(sp.productId || sp.id) || (p.sku && p.sku === sp.sku) || (p.name && p.name.toLowerCase() === sp.name.toLowerCase())
    ) || {
      id: sp.productId || sp.id,
      name: sp.name,
      sku: sp.sku,
      category: sp.category,
      price: Number(sp.sellingPrice || 0),
      costPrice: Number(sp.costPrice || 0),
      stock: Number(sp.stock || 0),
      created_at: sp.created_at,
      updated_at: sp.updated_at,
    };
    addSourcedProduct(String(sp.supplierId), linkedProd, sp);
  }

  // Process products table products that have supplierId
  for (const prod of allProducts) {
    if (prod.supplierId && !resultMap.has(String(prod.id))) {
      addSourcedProduct(String(prod.supplierId), prod);
    }
  }

  return Array.from(resultMap.values());
}

export async function saveMysqlSupplierProduct(sp: any): Promise<any> {
  const pool = await getDbPool();
  const id = sp.id || `sp-${Date.now()}`;
  const now = new Date().toISOString();

  const supplierId = sp.supplierId || sp.supplier;
  const productId = sp.productId || sp.product || null;
  const name = sp.name || sp.product_name || 'Product';
  const sku = sp.sku || sp.product_sku || '';
  const supplierSku = sp.supplierSku || sp.supplier_sku || sp.sku || '';
  const costPrice = Number(sp.costPrice ?? sp.agreed_cost_price ?? sp.supplier_price ?? 0);
  const sellingPrice = Number(sp.sellingPrice ?? sp.selling_price ?? 0);
  const leadTimeDays = Number(sp.leadTimeDays ?? sp.lead_time_days ?? 7);

  await pool.query(
    `INSERT INTO supplier_products (
      id, supplierId, productId, name, sku, supplier_sku, category, costPrice, sellingPrice, stock, minOrderQty, leadTimeDays, status, notes, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON DUPLICATE KEY UPDATE
      productId = VALUES(productId),
      name = VALUES(name),
      sku = VALUES(sku),
      supplier_sku = VALUES(supplier_sku),
      category = VALUES(category),
      costPrice = VALUES(costPrice),
      sellingPrice = VALUES(sellingPrice),
      stock = VALUES(stock),
      minOrderQty = VALUES(minOrderQty),
      leadTimeDays = VALUES(leadTimeDays),
      status = VALUES(status),
      notes = VALUES(notes),
      updated_at = VALUES(updated_at)`,
    [
      id,
      supplierId,
      productId,
      name,
      sku,
      supplierSku,
      sp.category || '',
      costPrice,
      sellingPrice,
      Number(sp.stock || 0),
      Number(sp.minOrderQty || 1),
      leadTimeDays,
      sp.status || 'Active',
      sp.notes || '',
      sp.created_at || now,
      now,
    ]
  );

  // If productId is provided, ensure products table reflects supplier assignment
  if (productId) {
    try {
      await pool.query(
        'UPDATE products SET supplierId = ?, agreedCostPrice = ?, supplierSku = ? WHERE id = ?',
        [supplierId, costPrice, supplierSku, productId]
      );
    } catch (_) {}
  }

  const [rows]: any = await pool.query('SELECT * FROM supplier_products WHERE id = ? LIMIT 1', [id]);
  return rows[0];
}

export async function getMysqlSupplierBatches(supplierId?: string): Promise<any[]> {
  const pool = await getDbPool();
  const query = supplierId
    ? 'SELECT * FROM supplier_batches WHERE supplierId = ? ORDER BY dateReceived DESC'
    : 'SELECT * FROM supplier_batches ORDER BY dateReceived DESC';
  const params = supplierId ? [supplierId] : [];
  const [rows]: any = await pool.query(query, params);
  return (rows || []).map((b: any) => ({
    ...b,
    totalCost: Number(b.totalCost),
    items: typeof b.items === 'string' ? safeJsonParse(b.items, []) : b.items || [],
  }));
}

export async function saveMysqlSupplierBatch(batch: any): Promise<any> {
  const pool = await getDbPool();
  const id = batch.id || `batch-${Date.now()}`;

  await pool.query(
    `INSERT INTO supplier_batches (id, supplierId, batchNumber, dateReceived, items, totalCost, status, invoiceNumber, notes, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       items = VALUES(items),
       totalCost = VALUES(totalCost),
       status = VALUES(status),
       invoiceNumber = VALUES(invoiceNumber),
       notes = VALUES(notes)`,
    [
      id,
      batch.supplierId,
      batch.batchNumber || `BAT-${Date.now()}`,
      batch.dateReceived || new Date().toISOString(),
      JSON.stringify(Array.isArray(batch.items) ? batch.items : []),
      Number(batch.totalCost || 0),
      batch.status || 'Received',
      batch.invoiceNumber || '',
      batch.notes || '',
      batch.created_at || new Date().toISOString(),
    ]
  );

  const [rows]: any = await pool.query('SELECT * FROM supplier_batches WHERE id = ? LIMIT 1', [id]);
  return rows[0];
}

export async function getMysqlSupplierPayments(supplierId?: string): Promise<any[]> {
  const pool = await getDbPool();
  const query = supplierId
    ? 'SELECT * FROM supplier_payments WHERE supplierId = ? ORDER BY date DESC'
    : 'SELECT * FROM supplier_payments ORDER BY date DESC';
  const params = supplierId ? [supplierId] : [];
  const [rows]: any = await pool.query(query, params);
  return (rows || []).map((p: any) => ({ ...p, amount: Number(p.amount) }));
}

export async function saveMysqlSupplierPayment(p: any): Promise<any> {
  const pool = await getDbPool();
  const id = p.id || `pay-${Date.now()}`;

  await pool.query(
    `INSERT INTO supplier_payments (id, supplierId, amount, date, paymentMethod, referenceNumber, status, notes, invoiceId, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       amount = VALUES(amount),
       paymentMethod = VALUES(paymentMethod),
       referenceNumber = VALUES(referenceNumber),
       status = VALUES(status),
       notes = VALUES(notes)`,
    [
      id,
      p.supplierId,
      Number(p.amount || 0),
      p.date || new Date().toISOString(),
      p.paymentMethod || 'Bank Transfer',
      p.referenceNumber || '',
      p.status || 'Completed',
      p.notes || '',
      p.invoiceId || '',
      p.created_at || new Date().toISOString(),
    ]
  );

  const [rows]: any = await pool.query('SELECT * FROM supplier_payments WHERE id = ? LIMIT 1', [id]);
  return rows[0];
}

export async function getMysqlSupplierLedger(supplierId: string): Promise<any[]> {
  const pool = await getDbPool();
  const [rows]: any = await pool.query(
    'SELECT * FROM supplier_ledger WHERE supplierId = ? ORDER BY date ASC, created_at ASC',
    [supplierId]
  );
  return (rows || []).map((l: any) => ({
    ...l,
    amount: Number(l.amount),
    balance: Number(l.balance),
  }));
}

export async function saveMysqlSupplierLedgerEntry(entry: any): Promise<any> {
  const pool = await getDbPool();
  const id = entry.id || `led-${Date.now()}`;

  await pool.query(
    `INSERT INTO supplier_ledger (id, supplierId, date, type, description, amount, balance, referenceId, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      entry.supplierId,
      entry.date || new Date().toISOString(),
      entry.type,
      entry.description || '',
      Number(entry.amount || 0),
      Number(entry.balance || 0),
      entry.referenceId || '',
      new Date().toISOString(),
    ]
  );

  const [rows]: any = await pool.query('SELECT * FROM supplier_ledger WHERE id = ? LIMIT 1', [id]);
  return rows[0];
}

// ============================================================================
// CUSTOMERS CRM
// ============================================================================

export async function getAllMysqlCustomers(): Promise<any[]> {
  const pool = await getDbPool();
  const [rows]: any = await pool.query('SELECT * FROM customers ORDER BY name ASC');
  return (rows || []).map((c: any) => ({
    ...c,
    is_registered: Boolean(c.is_registered),
    open_deal_value: Number(c.open_deal_value || 0),
  }));
}

export async function saveMysqlCustomer(c: any): Promise<any> {
  const pool = await getDbPool();
  const id = c.id || `cust-${Date.now()}`;
  const now = new Date().toISOString();

  await pool.query(
    `INSERT INTO customers (
      id, user, is_registered, first_name, last_name, name, email, phone, company, location, status, notes, open_deal_value, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON DUPLICATE KEY UPDATE
      user = VALUES(user),
      is_registered = VALUES(is_registered),
      first_name = VALUES(first_name),
      last_name = VALUES(last_name),
      name = VALUES(name),
      email = VALUES(email),
      phone = VALUES(phone),
      company = VALUES(company),
      location = VALUES(location),
      status = VALUES(status),
      notes = VALUES(notes),
      open_deal_value = VALUES(open_deal_value),
      updated_at = VALUES(updated_at)`,
    [
      id,
      c.user || null,
      c.is_registered ? 1 : 0,
      c.first_name || '',
      c.last_name || '',
      c.name || `${c.first_name || ''} ${c.last_name || ''}`.trim() || 'Customer',
      (c.email || '').trim().toLowerCase(),
      c.phone || '',
      c.company || '',
      c.location || '',
      c.status || 'Active',
      c.notes || '',
      Number(c.open_deal_value || 0),
      c.created_at || now,
      now,
    ]
  );

  const [rows]: any = await pool.query('SELECT * FROM customers WHERE id = ? LIMIT 1', [id]);
  return rows[0];
}

// ============================================================================
// SITE SETTINGS
// ============================================================================

export async function getMysqlSiteSettings(): Promise<any | null> {
  const pool = await getDbPool();
  const [rows]: any = await pool.query('SELECT * FROM site_settings WHERE id = "default" LIMIT 1');
  if (!rows || rows.length === 0) return null;
  const raw = rows[0];
  return {
    general: safeJsonParse(raw.general, null),
    appearance: safeJsonParse(raw.appearance, null),
    tax: safeJsonParse(raw.tax, null),
    receipts: safeJsonParse(raw.receipts, null),
    backup: safeJsonParse(raw.backup, null),
    payments: safeJsonParse(raw.payments, null),
    notifications: safeJsonParse(raw.notifications, null),
    seo: safeJsonParse(raw.seo, null),
    access_control: safeJsonParse(raw.access_control, null),
  };
}

export async function saveMysqlSiteSettings(settings: any): Promise<any> {
  const pool = await getDbPool();
  const now = new Date().toISOString();

  await pool.query(
    `INSERT INTO site_settings (
      id, general, appearance, tax, receipts, backup, payments, notifications, seo, access_control, updated_at
    ) VALUES ('default', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON DUPLICATE KEY UPDATE
      general = VALUES(general),
      appearance = VALUES(appearance),
      tax = VALUES(tax),
      receipts = VALUES(receipts),
      backup = VALUES(backup),
      payments = VALUES(payments),
      notifications = VALUES(notifications),
      seo = VALUES(seo),
      access_control = VALUES(access_control),
      updated_at = VALUES(updated_at)`,
    [
      JSON.stringify(settings.general || {}),
      JSON.stringify(settings.appearance || {}),
      JSON.stringify(settings.tax || {}),
      JSON.stringify(settings.receipts || {}),
      JSON.stringify(settings.backup || {}),
      JSON.stringify(settings.payments || {}),
      JSON.stringify(settings.notifications || {}),
      JSON.stringify(settings.seo || {}),
      JSON.stringify(settings.access_control || {}),
      now,
    ]
  );

  return getMysqlSiteSettings();
}

// ============================================================================
// HERO BANNERS
// ============================================================================

export async function getMysqlHeroBanners(): Promise<any[]> {
  const pool = await getDbPool();
  const [rows]: any = await pool.query('SELECT * FROM hero_banners ORDER BY order_index ASC');
  return (rows || []).map((b: any, index: number) => {
    let extra: Record<string, any> = {};
    if (b.banner_data && typeof b.banner_data === 'string') {
      try {
        const parsed = JSON.parse(b.banner_data);
        if (parsed && typeof parsed === 'object') {
          extra = parsed;
        }
      } catch {
        // Ignore malformed JSON
      }
    }

    const isActive =
      extra.is_active !== undefined
        ? Boolean(extra.is_active)
        : b.active !== undefined
        ? Boolean(b.active)
        : true;
    const orderVal = Number(b.order_index ?? extra.display_order ?? extra.displayOrder ?? index + 1);
    const hasExtraData = Object.keys(extra).length > 0;
    const rawResolvedHeroImg = (
      hasExtraData
        ? extra.hero_image_url ?? extra.heroImage ?? extra.hero_image ?? ''
        : b.imageUrl || ''
    ).trim();
    const resolvedBgImg = (
      extra.background_image_url ??
      extra.backgroundImage ??
      extra.bgImageUrl ??
      extra.background_image ??
      ''
    ).trim();
    const resolvedHeroImg =
      resolvedBgImg && rawResolvedHeroImg === resolvedBgImg ? '' : rawResolvedHeroImg;
    const resolvedBgType =
      extra.background_type ||
      extra.backgroundType ||
      (resolvedBgImg ? 'image' : 'color');
    const resolvedImageUrl = resolvedHeroImg;

    const { banner_data: _omittedBannerData, ...cleanRow } = b;

    return {
      ...cleanRow,
      ...extra,
      id: b.id,
      title: extra.title || b.title || 'Untitled Banner',
      subtitle: extra.subtitle !== undefined ? extra.subtitle : b.subtitle || '',
      description: extra.description !== undefined ? extra.description : b.subtitle || '',
      imageUrl: resolvedImageUrl,
      hero_image_url: resolvedHeroImg,
      heroImage: resolvedHeroImg,
      background_type: resolvedBgType,
      backgroundType: resolvedBgType,
      background_gradient: extra.background_gradient || extra.backgroundGradient || '',
      backgroundGradient: extra.backgroundGradient || extra.background_gradient || '',
      background_image_url: resolvedBgImg,
      backgroundImage: resolvedBgImg,
      bgImageUrl: resolvedBgImg,
      link: extra.primary_button_url || extra.primaryButtonUrl || b.link || 'store',
      primary_button_url: extra.primary_button_url || extra.primaryButtonUrl || b.link || 'store',
      primaryButtonUrl: extra.primaryButtonUrl || extra.primary_button_url || b.link || 'store',
      ctaText: extra.primary_button_text || extra.primaryButtonText || b.ctaText || 'Shop Now',
      primary_button_text: extra.primary_button_text || extra.primaryButtonText || b.ctaText || 'Shop Now',
      primaryButtonText: extra.primaryButtonText || extra.primary_button_text || b.ctaText || 'Shop Now',
      primary_button_style: extra.primary_button_style || extra.primaryButtonStyle || 'fill',
      primaryButtonStyle: extra.primary_button_style || extra.primaryButtonStyle || 'fill',
      primary_button_color: extra.primary_button_color || extra.primaryButtonColor || '',
      primaryButtonColor: extra.primary_button_color || extra.primaryButtonColor || '',
      primary_button_text_color: extra.primary_button_text_color || extra.primaryButtonTextColor || '',
      primaryButtonTextColor: extra.primary_button_text_color || extra.primaryButtonTextColor || '',
      secondary_button_text: extra.secondary_button_text || extra.secondaryButtonText || '',
      secondaryButtonText: extra.secondary_button_text || extra.secondaryButtonText || '',
      secondary_button_url: extra.secondary_button_url || extra.secondaryButtonUrl || '',
      secondaryButtonUrl: extra.secondary_button_url || extra.secondaryButtonUrl || '',
      secondary_button_style: extra.secondary_button_style || extra.secondaryButtonStyle || 'outline',
      secondaryButtonStyle: extra.secondary_button_style || extra.secondaryButtonStyle || 'outline',
      secondary_button_color: extra.secondary_button_color || extra.secondaryButtonColor || '',
      secondaryButtonColor: extra.secondary_button_color || extra.secondaryButtonColor || '',
      secondary_button_text_color: extra.secondary_button_text_color || extra.secondaryButtonTextColor || '',
      secondaryButtonTextColor: extra.secondary_button_text_color || extra.secondaryButtonTextColor || '',
      badgeText: extra.badgeText !== undefined ? extra.badgeText : b.badgeText || '',
      badge_text: extra.badge_text !== undefined ? extra.badge_text : b.badgeText || '',
      active: isActive,
      is_active: isActive,
      order: orderVal,
      order_index: orderVal,
      display_order: extra.display_order ?? orderVal,
      displayOrder: extra.displayOrder ?? orderVal,
    };
  });
}

let heroBannerColsEnsured = false;

export async function saveMysqlHeroBanners(banners: any[]): Promise<any[]> {
  const pool = await getDbPool();
  if (!heroBannerColsEnsured) {
    try {
      await pool.query('ALTER TABLE `hero_banners` ADD COLUMN `banner_data` LONGTEXT NULL;');
    } catch {
      // Column already exists
    }
    heroBannerColsEnsured = true;
  }

  await pool.query('DELETE FROM hero_banners');
  for (let i = 0; i < banners.length; i++) {
    const b = banners[i] || {};
    const id = b.id || `banner-${i + 1}`;
    const resolvedBgImg = (b.background_image_url || b.backgroundImage || b.bgImageUrl || b.background_image || '').trim();
    const rawResolvedHeroImg = (b.hero_image_url || b.heroImage || b.hero_image || '').trim();
    const resolvedHeroImg =
      resolvedBgImg && rawResolvedHeroImg === resolvedBgImg ? '' : rawResolvedHeroImg;
    const resolvedImageUrl = resolvedHeroImg;
    const isActive = b.is_active !== undefined ? Boolean(b.is_active) : b.active !== undefined ? Boolean(b.active) : true;
    const orderIdx = typeof b.display_order === 'number' ? b.display_order : typeof b.order_index === 'number' ? b.order_index : i + 1;

    const payloadToStore = {
      ...b,
      id,
      imageUrl: resolvedImageUrl,
      hero_image_url: resolvedHeroImg,
      heroImage: resolvedHeroImg,
      background_image_url: resolvedBgImg,
      backgroundImage: resolvedBgImg,
      bgImageUrl: resolvedBgImg,
      background_type: b.background_type || b.backgroundType || (resolvedBgImg ? 'image' : 'color'),
      backgroundType: b.backgroundType || b.background_type || (resolvedBgImg ? 'image' : 'color'),
      background_gradient: b.background_gradient || b.backgroundGradient || '',
      backgroundGradient: b.backgroundGradient || b.background_gradient || '',
      is_active: isActive,
      active: isActive,
      display_order: orderIdx,
      displayOrder: orderIdx,
    };

    await pool.query(
      `INSERT INTO hero_banners (id, title, subtitle, imageUrl, link, ctaText, badgeText, active, order_index, banner_data)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        b.title || 'Untitled Banner',
        b.subtitle || b.description || '',
        resolvedImageUrl,
        b.primary_button_url || b.primaryButtonUrl || b.link || '/store',
        b.primary_button_text || b.primaryButtonText || b.ctaText || 'Shop Now',
        b.badge_text || b.badgeText || '',
        isActive ? 1 : 0,
        orderIdx,
        JSON.stringify(payloadToStore),
      ]
    );
  }
  return getMysqlHeroBanners();
}

// ============================================================================
// REVIEWS CRUD
// ============================================================================

export async function getMysqlReviews(productId?: string): Promise<any[]> {
  const pool = await getDbPool();
  const query = productId
    ? 'SELECT * FROM reviews WHERE productId = ? ORDER BY date DESC'
    : 'SELECT * FROM reviews ORDER BY date DESC';
  const params = productId ? [productId] : [];
  const [rows]: any = await pool.query(query, params);
  return (rows || []).map((r: any) => ({
    ...r,
    rating: Number(r.rating),
    helpfulCount: Number(r.helpfulCount || 0),
    verified: Boolean(r.verified),
  }));
}

export async function saveMysqlReview(r: any): Promise<any> {
  const pool = await getDbPool();
  const id = r.id || `rev-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
  const now = new Date().toISOString();

  await pool.query(
    `INSERT INTO reviews (id, productId, userName, userEmail, rating, comment, verified, status, helpfulCount, date, reply, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       rating = VALUES(rating),
       comment = VALUES(comment),
       status = VALUES(status),
       helpfulCount = VALUES(helpfulCount),
       reply = VALUES(reply)`,
    [
      id,
      r.productId,
      r.userName || 'Customer',
      (r.userEmail || '').trim().toLowerCase(),
      Number(r.rating || 5),
      r.comment || '',
      r.verified !== undefined ? (r.verified ? 1 : 0) : 1,
      r.status || 'approved',
      Number(r.helpfulCount || 0),
      r.date || now,
      r.reply || null,
      r.created_at || now,
    ]
  );

  const [rows]: any = await pool.query('SELECT * FROM reviews WHERE id = ? LIMIT 1', [id]);
  return rows[0];
}

export async function legacyDeleteMysqlReview(id: string): Promise<boolean> {
  const pool = await getDbPool();
  const [res]: any = await pool.query('DELETE FROM reviews WHERE id = ?', [id]);
  return res.affectedRows > 0;
}

// ============================================================================
// COUPONS CRUD
// ============================================================================

export async function getMysqlCoupons(): Promise<any[]> {
  const pool = await getDbPool();
  const [rows]: any = await pool.query('SELECT * FROM coupons ORDER BY created_at DESC');
  return (rows || []).map((c: any) => ({
    ...c,
    discountValue: Number(c.discountValue),
    minPurchase: Number(c.minPurchase || 0),
    maxDiscount: c.maxDiscount ? Number(c.maxDiscount) : null,
    usageLimit: Number(c.usageLimit || 100),
    usageCount: Number(c.usageCount || 0),
    isActive: Boolean(c.isActive),
    applicableCategories: typeof c.applicableCategories === 'string' ? safeJsonParse(c.applicableCategories, []) : c.applicableCategories || [],
  }));
}

export async function saveMysqlCoupon(c: any): Promise<any> {
  const pool = await getDbPool();
  const id = c.id || `cpn-${Date.now()}`;
  const now = new Date().toISOString();

  await pool.query(
    `INSERT INTO coupons (id, code, discountType, discountValue, minPurchase, maxDiscount, validFrom, validTo, usageLimit, usageCount, isActive, applicableCategories, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       code = VALUES(code),
       discountType = VALUES(discountType),
       discountValue = VALUES(discountValue),
       minPurchase = VALUES(minPurchase),
       maxDiscount = VALUES(maxDiscount),
       validFrom = VALUES(validFrom),
       validTo = VALUES(validTo),
       usageLimit = VALUES(usageLimit),
       usageCount = VALUES(usageCount),
       isActive = VALUES(isActive),
       applicableCategories = VALUES(applicableCategories)`,
    [
      id,
      (c.code || '').trim().toUpperCase(),
      c.discountType || 'percentage',
      Number(c.discountValue || 0),
      Number(c.minPurchase || 0),
      c.maxDiscount ? Number(c.maxDiscount) : null,
      c.validFrom || null,
      c.validTo || null,
      Number(c.usageLimit || 100),
      Number(c.usageCount || 0),
      c.isActive !== undefined ? (c.isActive ? 1 : 0) : 1,
      JSON.stringify(Array.isArray(c.applicableCategories) ? c.applicableCategories : []),
      c.created_at || now,
    ]
  );

  const [rows]: any = await pool.query('SELECT * FROM coupons WHERE id = ? LIMIT 1', [id]);
  return rows[0];
}

export async function deleteMysqlCoupon(id: string): Promise<boolean> {
  const pool = await getDbPool();
  const [res]: any = await pool.query('DELETE FROM coupons WHERE id = ?', [id]);
  return res.affectedRows > 0;
}

// ============================================================================
// CUSTOM CLOTHING REQUESTS
// ============================================================================

export async function getMysqlCustomClothingRequests(filters?: { status?: string; search?: string }): Promise<any[]> {
  const pool = await getDbPool();
  const [rows]: any = await pool.query('SELECT * FROM custom_clothing_requests ORDER BY created_at DESC');
  let list = (rows || []).map((r: any) => ({
    ...r,
    materialSamples: typeof r.material_samples === 'string' ? safeJsonParse(r.material_samples, []) : r.material_samples || [],
    designImages: typeof r.design_images === 'string' ? safeJsonParse(r.design_images, []) : r.design_images || [],
    designVideos: typeof r.design_videos === 'string' ? safeJsonParse(r.design_videos, []) : r.design_videos || [],
    designLinks: typeof r.design_links === 'string' ? safeJsonParse(r.design_links, []) : r.design_links || [],
    measurements: typeof r.measurements === 'string' ? safeJsonParse(r.measurements, {}) : r.measurements || {},
  }));

  if (filters?.status) {
    const s = filters.status.toLowerCase();
    list = list.filter((r: any) => r.status && r.status.toLowerCase() === s);
  }

  if (filters?.search) {
    const q = filters.search.toLowerCase();
    list = list.filter(
      (r: any) =>
        (r.reference_no && r.reference_no.toLowerCase().includes(q)) ||
        (r.full_name && r.full_name.toLowerCase().includes(q)) ||
        (r.email && r.email.toLowerCase().includes(q))
    );
  }

  return list;
}

export async function saveMysqlCustomClothingRequest(req: any): Promise<any> {
  const pool = await getDbPool();
  const id = req.id || `req-custom-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
  const refNo = req.referenceNo || req.reference_no || `ROP-CC-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
  const now = new Date().toISOString();

  await pool.query(
    `INSERT INTO custom_clothing_requests (
      id, reference_no, full_name, email, phone, garment_type, other_garment_type,
      material_samples, design_images, design_videos, design_links, measurements,
      preferred_deadline, budget_range, additional_notes, delivery_location, status, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON DUPLICATE KEY UPDATE
      status = VALUES(status),
      additional_notes = VALUES(additional_notes),
      updated_at = VALUES(updated_at)`,
    [
      id,
      refNo,
      req.fullName || req.full_name || '',
      (req.email || '').trim().toLowerCase(),
      req.phone || '',
      req.garmentType || req.garment_type || 'Custom Garment',
      req.otherGarmentType || req.other_garment_type || '',
      JSON.stringify(Array.isArray(req.materialSamples) ? req.materialSamples : []),
      JSON.stringify(Array.isArray(req.designImages) ? req.designImages : []),
      JSON.stringify(Array.isArray(req.designVideos) ? req.designVideos : []),
      JSON.stringify(Array.isArray(req.designLinks) ? req.designLinks : []),
      JSON.stringify(req.measurements || {}),
      req.preferredDeadline || req.preferred_deadline || null,
      req.budgetRange || req.budget_range || '',
      req.additionalNotes || req.additional_notes || '',
      req.deliveryLocation || req.delivery_location || '',
      req.status || 'Pending Review',
      req.created_at || now,
      now,
    ]
  );

  const [rows]: any = await pool.query('SELECT * FROM custom_clothing_requests WHERE id = ? LIMIT 1', [id]);
  return rows[0];
}

export async function updateMysqlCustomClothingRequestStatus(id: string, status: string): Promise<any | null> {
  const pool = await getDbPool();
  await pool.query(
    'UPDATE custom_clothing_requests SET status = ?, updated_at = ? WHERE id = ? OR reference_no = ?',
    [status, new Date().toISOString(), id, id]
  );
  const [rows]: any = await pool.query(
    'SELECT * FROM custom_clothing_requests WHERE id = ? OR reference_no = ? LIMIT 1',
    [id, id]
  );
  return rows[0] || null;
}

// ============================================================================
// INVENTORY AUDIT LOGS
// ============================================================================

export async function getMysqlInventoryAuditLogs(limit: number = 100): Promise<any[]> {
  const pool = await getDbPool();
  const [rows]: any = await pool.query(
    'SELECT * FROM inventory_audit_logs ORDER BY timestamp DESC LIMIT ?',
    [Number(limit)]
  );
  return (rows || []).map((l: any) => ({
    ...l,
    changeQuantity: Number(l.changeQuantity),
    newStock: Number(l.newStock),
  }));
}

export async function addMysqlInventoryAuditLog(log: {
  productId: string;
  productName: string;
  productSku?: string;
  changeQuantity: number;
  newStock: number;
  reason: string;
  details?: string;
}): Promise<any> {
  const pool = await getDbPool();
  const id = `inv-log-${crypto.randomUUID()}`;
  const timestamp = new Date().toISOString();

  await pool.query(
    `INSERT INTO inventory_audit_logs (id, productId, productName, productSku, timestamp, changeQuantity, newStock, reason, details)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      log.productId,
      log.productName,
      log.productSku || '',
      timestamp,
      Number(log.changeQuantity || 0),
      Number(log.newStock || 0),
      log.reason || 'Manual Update',
      log.details || '',
    ]
  );

  return { id, timestamp, ...log };
}

// ============================================================================
// PASSWORD RESET TOKENS
// ============================================================================

export async function createMysqlPasswordResetToken(data: {
  userId: string;
  userEmail: string;
  tokenHash: string;
  expiresAt: string;
  ipAddress?: string;
}): Promise<any> {
  const pool = await getDbPool();
  const id = `prt-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
  const now = new Date().toISOString();

  await pool.query(
    `INSERT INTO password_reset_tokens (id, user_id, token_hash, expires_at, created_at, user_email, ip_address)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      data.userId,
      data.tokenHash,
      data.expiresAt,
      now,
      data.userEmail.toLowerCase().trim(),
      data.ipAddress || null,
    ]
  );

  return { id, ...data, createdAt: now };
}

export async function getMysqlPasswordResetToken(tokenHash: string): Promise<any | null> {
  const pool = await getDbPool();
  const [rows]: any = await pool.query(
    'SELECT * FROM password_reset_tokens WHERE token_hash = ? LIMIT 1',
    [tokenHash]
  );
  if (!rows || rows.length === 0) return null;
  return rows[0];
}

export async function consumeMysqlPasswordResetToken(
  tokenHash: string,
  newPasswordHash: string,
  nowIso: string = new Date().toISOString()
): Promise<{ success: boolean; error?: string; userId?: string }> {
  const pool = await getDbPool();

  // 1. Atomically mark token as used ONLY IF currently unused and unexpired
  const [updateRes]: any = await pool.query(
    'UPDATE password_reset_tokens SET used_at = ? WHERE token_hash = ? AND used_at IS NULL AND expires_at >= ?',
    [nowIso, tokenHash, nowIso]
  );

  if (!updateRes || updateRes.affectedRows === 0) {
    const tokenRecord = await getMysqlPasswordResetToken(tokenHash);
    if (!tokenRecord) {
      return { success: false, error: 'Password reset token not found or invalid.' };
    }
    if (tokenRecord.used_at) {
      return { success: false, error: 'TOKEN_ALREADY_USED_OR_CONCURRENT_UPDATE' };
    }
    if (new Date(tokenRecord.expires_at) < new Date(nowIso)) {
      return { success: false, error: 'Password reset token has expired. Please request a new link.' };
    }
    return { success: false, error: 'TOKEN_ALREADY_USED_OR_CONCURRENT_UPDATE' };
  }

  // 2. Token was atomically consumed by this specific thread! Fetch user_id and update password.
  const tokenRecord = await getMysqlPasswordResetToken(tokenHash);
  if (!tokenRecord || !tokenRecord.user_id) {
    return { success: false, error: 'User record linked to token not found.' };
  }

  await updateMysqlUserPasswordById(tokenRecord.user_id, newPasswordHash);
  return { success: true, userId: tokenRecord.user_id };
}

export async function cleanupExpiredMysqlResetTokens(nowIso: string = new Date().toISOString()): Promise<number> {
  const pool = await getDbPool();
  const [res]: any = await pool.query(
    'DELETE FROM password_reset_tokens WHERE expires_at < ? OR used_at IS NOT NULL',
    [nowIso]
  );
  return res.affectedRows || 0;
}

export async function invalidatePreviousMysqlUserTokens(userId: string): Promise<void> {
  const pool = await getDbPool();
  await pool.query(
    'UPDATE password_reset_tokens SET used_at = ? WHERE user_id = ? AND used_at IS NULL',
    [new Date().toISOString(), userId]
  );
}

// ============================================================================
// RETURNS MANAGEMENT
// ============================================================================

export async function getMysqlReturnRequests(filters?: { status?: string; email?: string }): Promise<any[]> {
  const pool = await getDbPool();
  const [rows]: any = await pool.query('SELECT * FROM returns ORDER BY createdAt DESC');
  let list = (rows || []).map((r: any) => ({
    ...r,
    refundAmount: r.refundAmount ? Number(r.refundAmount) : null,
    items: typeof r.items === 'string' ? safeJsonParse(r.items, []) : r.items || [],
  }));

  if (filters?.status) {
    list = list.filter((r: any) => r.status && r.status.toLowerCase() === filters.status!.toLowerCase());
  }

  if (filters?.email) {
    list = list.filter((r: any) => r.customerEmail && r.customerEmail.toLowerCase() === filters.email!.toLowerCase());
  }

  return list;
}

export async function saveMysqlReturnRequest(req: any): Promise<any> {
  const pool = await getDbPool();
  const id = req.id || `ret-${Date.now()}`;
  const now = new Date().toISOString();

  await pool.query(
    `INSERT INTO returns (id, orderId, customerEmail, customerName, items, reason, status, refundAmount, trackingNumber, adminNote, createdAt, updatedAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       status = VALUES(status),
       refundAmount = VALUES(refundAmount),
       trackingNumber = VALUES(trackingNumber),
       adminNote = VALUES(adminNote),
       updatedAt = VALUES(updatedAt)`,
    [
      id,
      req.orderId,
      (req.customerEmail || '').trim().toLowerCase(),
      req.customerName || 'Customer',
      JSON.stringify(Array.isArray(req.items) ? req.items : []),
      req.reason || 'General Return',
      req.status || 'pending',
      req.refundAmount ? Number(req.refundAmount) : null,
      req.trackingNumber || null,
      req.adminNote || null,
      req.createdAt || now,
      now,
    ]
  );

  const [rows]: any = await pool.query('SELECT * FROM returns WHERE id = ? LIMIT 1', [id]);
  return rows[0];
}

export async function updateMysqlReturnRequestStatus(
  id: string,
  status: string,
  adminNote?: string,
  trackingNumber?: string
): Promise<any | null> {
  const pool = await getDbPool();
  const updates: string[] = ['status = ?', 'updatedAt = ?'];
  const values: any[] = [status, new Date().toISOString()];

  if (adminNote !== undefined) {
    updates.push('adminNote = ?');
    values.push(adminNote);
  }
  if (trackingNumber !== undefined) {
    updates.push('trackingNumber = ?');
    values.push(trackingNumber);
  }

  values.push(id);
  await pool.query(`UPDATE returns SET ${updates.join(', ')} WHERE id = ?`, values);
  const [rows]: any = await pool.query('SELECT * FROM returns WHERE id = ? LIMIT 1', [id]);
  return rows[0] || null;
}

// ============================================================================
// CART SESSIONS
// ============================================================================

export async function getMysqlCartSession(sessionId: string): Promise<any[] | null> {
  const pool = await getDbPool();
  const [rows]: any = await pool.query('SELECT items FROM cart_sessions WHERE session_id = ? LIMIT 1', [sessionId]);
  if (!rows || rows.length === 0) return null;
  return safeJsonParse(rows[0].items, []);
}

export async function saveMysqlCartSession(sessionId: string, items: any[], userId?: string): Promise<void> {
  const pool = await getDbPool();
  const id = `cart-${sessionId}`;
  const now = new Date().toISOString();

  await pool.query(
    `INSERT INTO cart_sessions (id, session_id, user_id, items, updated_at)
     VALUES (?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       items = VALUES(items),
       user_id = VALUES(user_id),
       updated_at = VALUES(updated_at)`,
    [id, sessionId, userId || null, JSON.stringify(items || []), now]
  );
}

// ============================================================================
// EMAIL QUEUE & SUBSCRIBERS
// ============================================================================

export async function getMysqlEmailQueue(status: string = 'pending', limit: number = 20): Promise<any[]> {
  const pool = await getDbPool();
  const now = new Date().toISOString();
  const [rows]: any = await pool.query(
    'SELECT * FROM email_queue WHERE status = ? AND next_attempt_at <= ? ORDER BY created_at ASC LIMIT ?',
    [status, now, Number(limit)]
  );
  return (rows || []).map((q: any) => ({
    ...q,
    context: safeJsonParse(q.context, {}),
    attempts: Number(q.attempts),
    max_attempts: Number(q.max_attempts),
  }));
}

export async function saveMysqlEmailQueueItem(item: {
  toEmail: string;
  subject: string;
  templateName: string;
  context: any;
}): Promise<any> {
  const pool = await getDbPool();
  const id = `eq-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
  const now = new Date().toISOString();

  await pool.query(
    `INSERT INTO email_queue (id, to_email, subject, template_name, context, status, attempts, max_attempts, next_attempt_at, created_at)
     VALUES (?, ?, ?, ?, ?, 'pending', 0, 3, ?, ?)`,
    [
      id,
      item.toEmail.trim().toLowerCase(),
      item.subject,
      item.templateName,
      JSON.stringify(item.context || {}),
      now,
      now,
    ]
  );

  return { id, ...item, status: 'pending', created_at: now };
}

export async function updateMysqlEmailQueueItemStatus(
  id: string,
  status: 'sent' | 'failed' | 'processing',
  errorMessage?: string,
  nextAttemptAt?: string
): Promise<void> {
  const pool = await getDbPool();
  const now = new Date().toISOString();
  if (status === 'sent') {
    await pool.query(
      'UPDATE email_queue SET status = ?, sent_at = ?, error_message = NULL WHERE id = ?',
      [status, now, id]
    );
  } else if (status === 'failed') {
    await pool.query(
      'UPDATE email_queue SET status = ?, attempts = attempts + 1, error_message = ?, next_attempt_at = ? WHERE id = ?',
      [status, errorMessage || null, nextAttemptAt || now, id]
    );
  } else {
    await pool.query('UPDATE email_queue SET status = ? WHERE id = ?', [status, id]);
  }
}

export async function addMysqlEmailLog(log: {
  toEmail: string;
  subject: string;
  templateName: string;
  status: string;
  errorMessage?: string;
  metadata?: any;
}): Promise<void> {
  const pool = await getDbPool();
  const id = `elog-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
  const now = new Date().toISOString();

  await pool.query(
    `INSERT INTO email_logs (id, to_email, subject, template_name, status, error_message, sent_at, metadata)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      log.toEmail.trim().toLowerCase(),
      log.subject,
      log.templateName,
      log.status,
      log.errorMessage || null,
      now,
      JSON.stringify(log.metadata || {}),
    ]
  );
}

export async function getMysqlEmailLogs(limit: number = 100): Promise<any[]> {
  const pool = await getDbPool();
  const [rows]: any = await pool.query('SELECT * FROM email_logs ORDER BY sent_at DESC LIMIT ?', [
    Number(limit),
  ]);
  return (rows || []).map((l: any) => ({
    ...l,
    metadata: safeJsonParse(l.metadata, {}),
  }));
}

export async function getMysqlEmailSubscribers(): Promise<any[]> {
  const pool = await getDbPool();
  const [rows]: any = await pool.query('SELECT * FROM email_subscribers ORDER BY subscribed_at DESC');
  return rows || [];
}

export async function saveMysqlEmailSubscriber(email: string, source: string = 'website_footer'): Promise<any> {
  const pool = await getDbPool();
  const normalized = email.trim().toLowerCase();
  const id = `sub-${Date.now()}`;
  const now = new Date().toISOString();
  const token = `tok-${Math.random().toString(36).substring(2, 10)}`;

  await pool.query(
    `INSERT INTO email_subscribers (id, email, status, source, subscribed_at, token)
     VALUES (?, ?, 'subscribed', ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       status = 'subscribed',
       source = VALUES(source),
       subscribed_at = VALUES(subscribed_at)`,
    [id, normalized, source, now, token]
  );

  const [rows]: any = await pool.query('SELECT * FROM email_subscribers WHERE email = ? LIMIT 1', [normalized]);
  return rows[0];
}

export async function getMysqlEmailPreferences(email: string): Promise<any> {
  const pool = await getDbPool();
  const normalized = email.trim().toLowerCase();
  const [rows]: any = await pool.query('SELECT * FROM email_preferences WHERE email = ? LIMIT 1', [normalized]);
  if (!rows || rows.length === 0) {
    return {
      email: normalized,
      order_updates: true,
      promotions: true,
      newsletter: true,
      security_alerts: true,
    };
  }
  const raw = rows[0];
  return {
    email: raw.email,
    order_updates: Boolean(raw.order_updates),
    promotions: Boolean(raw.promotions),
    newsletter: Boolean(raw.newsletter),
    security_alerts: Boolean(raw.security_alerts),
  };
}

export async function saveMysqlEmailPreferences(prefs: {
  email: string;
  order_updates?: boolean;
  promotions?: boolean;
  newsletter?: boolean;
  security_alerts?: boolean;
}): Promise<any> {
  const pool = await getDbPool();
  const normalized = prefs.email.trim().toLowerCase();
  const id = `epref-${Date.now()}`;
  const now = new Date().toISOString();

  await pool.query(
    `INSERT INTO email_preferences (id, email, order_updates, promotions, newsletter, security_alerts, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       order_updates = VALUES(order_updates),
       promotions = VALUES(promotions),
       newsletter = VALUES(newsletter),
       security_alerts = VALUES(security_alerts),
       updated_at = VALUES(updated_at)`,
    [
      id,
      normalized,
      prefs.order_updates !== undefined ? (prefs.order_updates ? 1 : 0) : 1,
      prefs.promotions !== undefined ? (prefs.promotions ? 1 : 0) : 1,
      prefs.newsletter !== undefined ? (prefs.newsletter ? 1 : 0) : 1,
      prefs.security_alerts !== undefined ? (prefs.security_alerts ? 1 : 0) : 1,
      now,
    ]
  );

  return getMysqlEmailPreferences(normalized);
}

// ============================================================================
// PUSH / PULL COMPLETE SYNC DATA
// ============================================================================

export async function pushSyncData(payload: Record<string, any>): Promise<void> {
  try {
    // 1. Sync Products
    if (Array.isArray(payload.veloce_products)) {
      for (const p of payload.veloce_products) {
        if (!p.id || !p.name) continue;
        await saveMysqlProduct(p);
      }
    }

    // 2. Sync Orders
    if (Array.isArray(payload.veloce_orders)) {
      for (const o of payload.veloce_orders) {
        if (!o.id) continue;
        await saveMysqlOrder(o);
      }
    }

    // 3. Sync Settings
    if (payload.veloce_site_settings) {
      await saveMysqlSiteSettings(payload.veloce_site_settings);
    }

    // 4. Sync Hero Banners
    if (Array.isArray(payload.veloce_hero_banners)) {
      await saveMysqlHeroBanners(payload.veloce_hero_banners);
    }

    console.log('[MySQL] Production push synchronization successfully completed.');
  } catch (error) {
    console.error('[MySQL] Production push synchronization failed:', error);
    throw error;
  }
}

export async function pullSyncData(): Promise<Record<string, any>> {
  const products = await getMysqlProducts();
  const orders = await getMysqlOrders();
  const siteSettings = await getMysqlSiteSettings();
  const heroBanners = await getMysqlHeroBanners();
  const suppliers = await getMysqlSuppliers();
  const coupons = await getMysqlCoupons();
  const reviews = await getMysqlReviews();
  const auditLogs = await getMysqlInventoryAuditLogs(100);

  return {
    veloce_products: products,
    veloce_orders: orders,
    veloce_site_settings: siteSettings,
    veloce_hero_banners: heroBanners,
    veloce_suppliers: suppliers,
    veloce_coupons: coupons,
    veloce_reviews: reviews,
    veloce_inventory_audit_logs: auditLogs,
    last_synced_at: new Date().toISOString(),
    source: 'MySQL Database',
  };
}

// ============================================================================
// DEFAULT BOOTSTRAP SEEDS (ADMIN, CUSTOMERS, PRODUCTS, HERO BANNERS)
// ============================================================================

export async function ensureDefaultAdminUser(): Promise<void> {
  const adminEmail = (process.env.ADMIN_EMAIL || 'ropenixkenya@gmail.com').trim().toLowerCase();
  const hostUser = (process.env.EMAIL_HOST_USER || 'admin@ropenix.co.ke').trim().toLowerCase();

  for (const email of [adminEmail, hostUser]) {
    if (!email || !email.includes('@')) continue;
    try {
      const existing = await getMysqlUserByEmail(email);
      if (!existing) {
        const defaultSalt = '0123456789abcdef0123456789abcdef';
        const defaultHash = '35e4d293226a31c5b88ce8325dc01c385f850e047702890538a7c88b90a61254bf52199b5ff7a988d44747eb6fa32d4323e20e8d0537f819446f28b75710609f';
        await saveMysqlUser({
          id: `usr-admin-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
          username: email.split('@')[0],
          email: email,
          password_hash: `${defaultSalt}:${defaultHash}`,
          first_name: 'Administrator',
          last_name: 'Account',
          role: 'admin',
          is_staff: 1,
          is_superuser: 1,
          email_verified: 1,
        });
        console.log(`[MySQL] Seeded default administrator account: <${email}>`);
      }
    } catch (err) {
      console.warn(`[MySQL] Admin account seed check notice for ${email}:`, err);
    }
  }

  await ensureDefaultCustomers().catch((err) => console.warn('[MySQL] Default customer seed notice:', err));
}

export async function ensureDefaultCustomers(): Promise<void> {
  const defaultCustomers = [
    {
      email: 'edwinmuliro64@gmail.com',
      username: 'edwinmuliro64',
      first_name: 'Edwin',
      last_name: 'Muliro',
      phone: '+254712345678',
      company: 'Ropenix Client Services',
      location: 'Nairobi, Kenya',
      partner_tier: 'Silver',
    },
    {
      email: 'sushisoogoong@gmail.com',
      username: 'sushisoogoong',
      first_name: 'Sushi',
      last_name: 'Soogoong',
      phone: '+254722000111',
      company: 'Soogoong Fashion Hub',
      location: 'Mombasa, Kenya',
      partner_tier: 'Silver',
    },
  ];

  const defaultSalt = '0123456789abcdef0123456789abcdef';
  const defaultHash = '35e4d293226a31c5b88ce8325dc01c385f850e047702890538a7c88b90a61254bf52199b5ff7a988d44747eb6fa32d4323e20e8d0537f819446f28b75710609f';

  for (const cust of defaultCustomers) {
    const email = cust.email.trim().toLowerCase();
    try {
      let user = await getMysqlUserByEmail(email);
      if (!user) {
        user = await saveMysqlUser({
          id: `usr-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
          username: cust.username,
          email: email,
          password_hash: `${defaultSalt}:${defaultHash}`,
          first_name: cust.first_name,
          last_name: cust.last_name,
          phone: cust.phone,
          is_staff: 0,
          is_superuser: 0,
          email_verified: 1,
          referral_code: `REF-${Math.random().toString(36).substring(2, 7).toUpperCase()}`,
          partner_tier: cust.partner_tier,
        });
        console.log(`[MySQL] Seeded registered customer user: <${email}>`);
      }

      const allCust = await getAllMysqlCustomers();
      const existingCust = allCust.find((c) => (c.email || '').toLowerCase().trim() === email);
      if (!existingCust) {
        await saveMysqlCustomer({
          id: `cust-${user?.id || Date.now()}`,
          user: user?.id || null,
          is_registered: 1,
          first_name: cust.first_name,
          last_name: cust.last_name,
          name: `${cust.first_name} ${cust.last_name}`.trim(),
          email: email,
          phone: cust.phone,
          company: cust.company,
          location: cust.location,
          status: 'Active',
          notes: `Verified registered customer (${cust.partner_tier} tier)`,
          open_deal_value: 0,
        });
        console.log(`[MySQL] Seeded CRM customer record: <${email}>`);
      }
    } catch (err) {
      console.warn(`[MySQL] Customer seed check notice for ${email}:`, err);
    }
  }
}

export async function ensureDefaultProducts(): Promise<void> {
  try {
    const existing = await getMysqlProducts();
    if (existing && existing.length > 0) {
      // Database already has live products; strictly do NOT inject hardcoded products
      return;
    }
    const existingIds = new Set(existing.map((p: any) => p.id));

    const DEFAULT_PRODUCTS: any[] = [
      {
        id: 'prod-oak-riser',
        sku: 'DSK-OAK-001',
        slug: 'solid-walnut-dual-monitor-riser',
        name: 'Solid Walnut Dual Monitor Riser with MagSafe Slot',
        brand: 'Veloce Woodcraft',
        country_of_origin: 'Kenya',
        description: 'Handcrafted from sustainable solid American walnut timber. Integrated magnetic wireless charging dock, dual display capacity, and premium anodized aluminum risers.',
        shortDescription: 'Handcrafted solid walnut dual monitor stand with integrated MagSafe charging pad.',
        detailedDescription: 'Elevate your workspace ergonomics and aesthetic with the Veloce Solid Walnut Dual Monitor Riser. Masterfully carved from kiln-dried Grade-A American Walnut, this desk shelf accommodates two 27-inch displays or an ultrawide monitor with zero flex.',
        price: 11900,
        costPrice: 6500,
        originalPrice: 13500,
        previousPrice: 13500,
        category: 'Home & Living',
        tags: ['Desk Setup', 'Walnut', 'Ergonomic', 'Workspace', 'Handmade'],
        type: 'physical',
        imageUrl: 'https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?auto=format&fit=crop&q=80&w=800',
        images: [
          'https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?auto=format&fit=crop&q=80&w=800',
          'https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&q=80&w=800'
        ],
        stock: 14,
        lowStockThreshold: 5,
        rating: 0,
        reviewsCount: 0,
        status: 'Active',
      },
      {
        id: 'prod-mag-keyboard',
        sku: 'KB-TITAN-75',
        slug: 'veloce-titan-75-cnc-magnetic-keyboard',
        name: 'Veloce Titan 75% CNC Magnetic Hall-Effect Keyboard',
        brand: 'Veloce Tech',
        country_of_origin: 'Kenya',
        description: 'Aerospace-grade CNC aluminum housing, rapid-trigger Hall effect magnetic analog switches, and dynamic per-key RGB backlighting.',
        shortDescription: 'Precision CNC 75% gaming & typing keyboard with magnetic rapid-trigger switches.',
        detailedDescription: 'The Veloce Titan 75 is engineered for uncompromising speed, tactile feedback, and endurance. Built inside an anodized 6063 aerospace aluminum case with custom sound-dampening poron foam gaskets.',
        price: 24500,
        costPrice: 14500,
        originalPrice: 28000,
        previousPrice: 28000,
        category: 'Electronics',
        tags: ['Keyboard', 'Hall-Effect', 'Gaming', 'Electronics', 'CNC Aluminum'],
        type: 'physical',
        imageUrl: 'https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&q=80&w=800',
        images: [
          'https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&q=80&w=800'
        ],
        stock: 19,
        lowStockThreshold: 4,
        rating: 0,
        reviewsCount: 0,
        status: 'Active',
      },
      {
        id: 'prod-streetwear-hoodie',
        sku: 'APP-HDY-480',
        slug: 'ropenix-heavyweight-480gsm-french-terry-hoodie',
        name: 'Ropenix Heavyweight 480GSM French Terry Hoodie',
        brand: 'Ropenix Atelier',
        country_of_origin: 'Kenya',
        description: 'Custom milled 100% organic combed cotton in 480 GSM ultra-heavyweight knit. Double-layered structured hood and signature dropped shoulder fit.',
        shortDescription: 'Luxury heavyweight 480GSM organic cotton oversized streetwear hoodie.',
        detailedDescription: 'Crafted in Nairobi with obsessive attention to fabric weight, drape, and longevity. Milled from sustainably sourced East African organic long-staple cotton, pre-shrunk to guarantee zero size change after washing.',
        price: 6800,
        costPrice: 3200,
        originalPrice: 8000,
        previousPrice: 8000,
        category: 'Fashion',
        tags: ['Streetwear', 'Hoodie', 'Apparel', 'Fashion', 'Organic Cotton'],
        type: 'physical',
        imageUrl: 'https://images.unsplash.com/photo-1556905055-8f358a7a47b2?auto=format&fit=crop&q=80&w=800',
        images: [
          'https://images.unsplash.com/photo-1556905055-8f358a7a47b2?auto=format&fit=crop&q=80&w=800'
        ],
        stock: 32,
        lowStockThreshold: 8,
        rating: 0,
        reviewsCount: 0,
        status: 'Active',
      },
      {
        id: 'prod-candle-coconut',
        sku: 'BEA-CNDL-01',
        slug: 'swahili-coast-coconut-amber-candle',
        name: 'Swahili Coast Coconut & Amber Hand-Poured Candle',
        brand: 'Kilifi Artisans',
        country_of_origin: 'Kenya',
        description: 'Hand-poured coconut wax with crackling wood wick and aromatic amber fragrance notes from the Kenyan coast.',
        shortDescription: 'Artisanal coconut wax candle with crackling wood wick and coastal amber aroma.',
        detailedDescription: 'Handcrafted in Kilifi using 100% natural coconut soy wax blended with pure essential oils and fragrance essences inspired by the Indian Ocean coastline.',
        price: 2600,
        costPrice: 1200,
        originalPrice: 3200,
        previousPrice: 3200,
        category: 'Beauty & Fragrances',
        tags: ['Candle', 'Fragrance', 'Handmade', 'Eco-friendly', 'Kilifi'],
        type: 'physical',
        imageUrl: 'https://images.unsplash.com/photo-1603006905003-be475563bc59?auto=format&fit=crop&q=80&w=800',
        images: [
          'https://images.unsplash.com/photo-1603006905003-be475563bc59?auto=format&fit=crop&q=80&w=800'
        ],
        stock: 22,
        lowStockThreshold: 6,
        rating: 0,
        reviewsCount: 0,
        status: 'Active',
      }
    ];

    for (const p of DEFAULT_PRODUCTS) {
      if (!existingIds.has(p.id)) {
        await saveMysqlProduct(p);
        console.log(`[MySQL] Seeded missing catalog product: "${p.name}" (${p.id})`);
      }
    }
  } catch (err) {
    console.warn('[MySQL] Default product seed notice:', err);
  }
}

export async function ensureDefaultHeroBanners(): Promise<void> {
  try {
    const existing = await getMysqlHeroBanners();
    if (existing.length > 0) return;

    const DEFAULT_BANNERS = [
      {
        id: 'banner-1',
        title: 'Curated Excellence. Uncompromised Quality.',
        subtitle: 'Experience precision engineering, bespoke tailoring, and timeless craftsmanship built in Kenya.',
        imageUrl: 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&q=80&w=1600',
        link: '/store',
        ctaText: 'Explore Catalog',
        badgeText: 'New Season Collections',
        active: true,
      },
      {
        id: 'banner-2',
        title: 'Bespoke Atelier Tailoring & Custom Garments',
        subtitle: 'Submit your bespoke fashion requests, upload reference mood boards, and track tailor execution in real-time.',
        imageUrl: 'https://images.unsplash.com/photo-1558769132-cb1aea458c5e?auto=format&fit=crop&q=80&w=1600',
        link: '/services',
        ctaText: 'Design Bespoke Apparel',
        badgeText: 'Handmade in Nairobi',
        active: true,
      }
    ];

    await saveMysqlHeroBanners(DEFAULT_BANNERS);
    console.log('[MySQL] Seeded default promotional hero banners.');
  } catch (err) {
    console.warn('[MySQL] Default hero banner seed notice:', err);
  }
}

// ============================================================================
// APP SETTINGS & METADATA (Themes, Backups, Audit Logs)
// ============================================================================

export async function getAppSetting(key: string, defaultValue: any = null): Promise<any> {
  try {
    const pool = await getDbPool();
    const [rows]: any = await pool.query('SELECT setting_value FROM app_settings WHERE setting_key = ? LIMIT 1', [key]);
    if (rows && rows.length > 0 && rows[0].setting_value) {
      try {
        return JSON.parse(rows[0].setting_value);
      } catch {
        return rows[0].setting_value;
      }
    }
  } catch (err) {
    console.warn(`[MySQL] getAppSetting('${key}') notice:`, err);
  }
  return defaultValue;
}

export async function setAppSetting(key: string, value: any): Promise<void> {
  try {
    const pool = await getDbPool();
    const stringVal = typeof value === 'string' ? value : JSON.stringify(value);
    await pool.query(
      `INSERT INTO app_settings (setting_key, setting_value)
       VALUES (?, ?)
       ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value);`,
      [key, stringVal]
    );
  } catch (err) {
    console.warn(`[MySQL] setAppSetting('${key}') notice:`, err);
  }
}

export async function purgeAllMysqlData(): Promise<void> {
  const pool = await getDbPool();
  const tables = [
    'orders', 'products', 'categories', 'suppliers', 'supplier_products',
    'supplier_batches', 'supplier_payments', 'supplier_ledger', 'customers',
    'coupons', 'reviews', 'hero_banners', 'custom_clothing_requests',
    'inventory_audit_logs', 'password_reset_tokens', 'returns', 'email_queue',
    'email_logs', 'email_subscribers', 'email_preferences', 'cart_sessions',
    'payment_submissions', 'email_jobs', 'scheduled_task_logs', 'customer_orders'
  ];

  for (const table of tables) {
    try {
      await pool.query(`DELETE FROM \`${table}\`;`);
    } catch (err: any) {
      console.warn(`[MySQL Purge] Could not purge table ${table}:`, err?.message);
    }
  }
  console.log('[MySQL] All application data successfully purged.');
}

// ============================================================================
// BACKWARD-COMPATIBILITY EXPORTS & DROP-IN REPLACEMENTS
// ============================================================================

export const getSqliteDb = async () => ({
  exec: () => [],
  prepare: () => ({ run: () => {}, bind: () => {}, step: () => false, getAsObject: () => ({}), free: () => {} }),
  run: () => {},
});
export const saveSqliteDb = () => {};
export const reloadSqliteDbFromDisk = async () => getSqliteDb();
export const getSqliteDbStatus = async () => {
  const status = await getDbStatus();
  return {
    connected: status.connected,
    message: status.message,
  };
};

export const getSqliteUserByEmail = getMysqlUserByEmail;
export const getSqliteUserByEmailOrUsername = getMysqlUserByEmailOrUsername;
export const getSqliteUserById = getMysqlUserById;
export const saveSqliteUser = saveMysqlUser;
export const getAllSqliteUsers = getAllMysqlUsers;
export const deleteSqliteUser = deleteMysqlUser;

export async function getMysqlPendingRegistration(email: string): Promise<any | null> {
  const pool = await getDbPool();
  const cleanEmail = (email || '').trim().toLowerCase();
  const [rows]: any = await pool.query('SELECT * FROM pending_registrations WHERE LOWER(email) = ? LIMIT 1', [
    cleanEmail
  ]);
  if (!rows || rows.length === 0) return null;
  const row = rows[0];
  let parsedUserData: any = {};
  try {
    parsedUserData = typeof row.user_data === 'string' ? JSON.parse(row.user_data) : (row.user_data || {});
  } catch {
    parsedUserData = {};
  }

  return {
    ...parsedUserData,
    ...row,
    id: row.id || parsedUserData.id,
    email: cleanEmail,
    otp: row.otp || parsedUserData.otp,
    otp_hash: row.otp_hash || parsedUserData.otp_hash,
    otp_expires_at: row.otp_expires_at || parsedUserData.otp_expires_at || row.expires_at,
    expires_at: row.expires_at || parsedUserData.expires_at || row.otp_expires_at,
    username: row.username || parsedUserData.username || cleanEmail.split('@')[0],
    first_name: row.first_name || parsedUserData.first_name || '',
    last_name: row.last_name || parsedUserData.last_name || '',
    password_hash: row.password_hash || parsedUserData.password_hash || '',
    phone: row.phone || parsedUserData.phone || '',
    attempts: row.attempts !== undefined ? row.attempts : (parsedUserData.attempts ?? 0),
    max_attempts: row.max_attempts || parsedUserData.max_attempts || 5,
    last_sent_at: row.last_sent_at || parsedUserData.last_sent_at || row.created_at,
    resend_count: row.resend_count !== undefined ? row.resend_count : (parsedUserData.resend_count ?? 0),
    resend_window_start: row.resend_window_start || parsedUserData.resend_window_start || row.created_at,
    ip_address: row.ip_address || parsedUserData.ip_address || '',
    userData: parsedUserData
  };
}

export async function saveMysqlPendingRegistration(record: any): Promise<void> {
  const pool = await getDbPool();
  const id = record.id || `pr-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
  const now = new Date().toISOString();
  const email = (record.email || '').trim().toLowerCase();
  
  // Guard against null OTP (strictly prevents MySQL error: Column 'otp' cannot be null)
  const otpValue = record.otp || record.otp_hash || '000000';
  const otpHashValue = record.otp_hash || (record.otp ? crypto.createHash('sha256').update(String(record.otp)).digest('hex') : '');
  const expiresAt = record.otp_expires_at || record.expires_at || record.expiresAt || new Date(Date.now() + 15 * 60 * 1000).toISOString();
  
  const userDataObj = {
    username: record.username || record.userData?.username || email.split('@')[0],
    first_name: record.first_name || record.userData?.first_name || '',
    last_name: record.last_name || record.userData?.last_name || '',
    password_hash: record.password_hash || record.userData?.password_hash || '',
    phone: record.phone || record.userData?.phone || '',
    otp: otpValue,
    otp_hash: otpHashValue,
    otp_expires_at: expiresAt,
    expires_at: expiresAt,
    attempts: record.attempts !== undefined ? record.attempts : 0,
    max_attempts: record.max_attempts || 5,
    last_sent_at: record.last_sent_at || now,
    resend_count: record.resend_count !== undefined ? record.resend_count : 0,
    resend_window_start: record.resend_window_start || now,
    ip_address: record.ip_address || '',
    ...(typeof record.userData === 'object' && record.userData !== null ? record.userData : {})
  };
  const userDataStr = JSON.stringify(userDataObj);

  try {
    // Primary query with expanded columns
    await pool.query(
      `INSERT INTO pending_registrations 
       (id, email, otp, otp_hash, username, first_name, last_name, password_hash, phone, otp_expires_at, max_attempts, last_sent_at, resend_count, resend_window_start, ip_address, user_data, attempts, created_at, expires_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         otp = VALUES(otp),
         otp_hash = VALUES(otp_hash),
         username = VALUES(username),
         first_name = VALUES(first_name),
         last_name = VALUES(last_name),
         password_hash = VALUES(password_hash),
         phone = VALUES(phone),
         otp_expires_at = VALUES(otp_expires_at),
         max_attempts = VALUES(max_attempts),
         last_sent_at = VALUES(last_sent_at),
         resend_count = VALUES(resend_count),
         resend_window_start = VALUES(resend_window_start),
         ip_address = VALUES(ip_address),
         user_data = VALUES(user_data),
         attempts = VALUES(attempts),
         expires_at = VALUES(expires_at);`,
      [
        id,
        email,
        otpValue,
        otpHashValue,
        userDataObj.username,
        userDataObj.first_name,
        userDataObj.last_name,
        userDataObj.password_hash,
        userDataObj.phone,
        expiresAt,
        userDataObj.max_attempts,
        userDataObj.last_sent_at,
        userDataObj.resend_count,
        userDataObj.resend_window_start,
        userDataObj.ip_address,
        userDataStr,
        userDataObj.attempts,
        record.createdAt || record.created_at || now,
        expiresAt
      ]
    );
  } catch (err: any) {
    // Resilient fallback for legacy table schema without expanded columns
    await pool.query(
      `INSERT INTO pending_registrations (id, email, otp, user_data, attempts, created_at, expires_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         otp = VALUES(otp),
         user_data = VALUES(user_data),
         attempts = VALUES(attempts),
         expires_at = VALUES(expires_at);`,
      [
        id,
        email,
        otpValue,
        userDataStr,
        userDataObj.attempts,
        record.createdAt || record.created_at || now,
        expiresAt
      ]
    );
  }
}

export async function deleteMysqlPendingRegistration(email: string): Promise<void> {
  const pool = await getDbPool();
  await pool.query('DELETE FROM pending_registrations WHERE LOWER(email) = ?', [(email || '').trim().toLowerCase()]);
}

export async function updateMysqlPendingRegistrationAttempts(email: string, attempts: number): Promise<void> {
  const pool = await getDbPool();
  await pool.query('UPDATE pending_registrations SET attempts = ? WHERE LOWER(email) = ?', [attempts, (email || '').trim().toLowerCase()]);
}

export async function cleanupExpiredPendingRegistrations(): Promise<number> {
  try {
    const pool = await getDbPool();
    const nowIso = new Date().toISOString();
    const [res]: any = await pool.query('DELETE FROM pending_registrations WHERE expires_at < ? OR otp_expires_at < ?', [nowIso, nowIso]);
    return res?.affectedRows || 0;
  } catch {
    return 0;
  }
}

export const getSqlitePendingRegistration = getMysqlPendingRegistration;
export const saveSqlitePendingRegistration = saveMysqlPendingRegistration;
export const deleteSqlitePendingRegistration = deleteMysqlPendingRegistration;
export const updateSqlitePendingRegistrationAttempts = updateMysqlPendingRegistrationAttempts;
export const getFlaggedDuplicateAccounts = async (): Promise<any[]> => [];

export async function updateSqliteUserPassword(userId: string, newPasswordHash: string): Promise<boolean> {
  const pool = await getDbPool();
  const [res]: any = await pool.query('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?', [
    newPasswordHash,
    new Date().toISOString(),
    userId
  ]);
  return (res?.affectedRows || 0) > 0;
}

export const updateSqliteUserPasswordById = updateSqliteUserPassword;

export const getSqliteProducts = getMysqlProducts;
export const getSqliteProductById = getMysqlProductById;
export const saveSqliteProduct = saveMysqlProduct;
export const deleteSqliteProduct = deleteMysqlProduct;
export const updateSqliteProductStock = updateMysqlProductStock;
export const bulkUpdateSqliteProducts = bulkUpdateMysqlProducts;

export async function deleteSqliteProductsBulk(ids: string[]): Promise<void> {
  if (!ids || ids.length === 0) return;
  const pool = await getDbPool();
  await pool.query(`DELETE FROM products WHERE id IN (?)`, [ids]);
}

export const getAllSqliteCategories = getMysqlCategories;
export const getSqliteCategories = getMysqlCategories;
export const saveSqliteCategory = saveMysqlCategory;
export const deleteSqliteCategory = deleteMysqlCategory;

export async function saveMysqlCategories(categories: any[]): Promise<any[]> {
  const saved = [];
  for (const c of categories) {
    saved.push(await saveMysqlCategory(c));
  }
  return saved;
}
export const saveSqliteCategories = saveMysqlCategories;

export async function deleteMysqlCategoriesBulk(ids: string[]): Promise<void> {
  if (!ids || ids.length === 0) return;
  const pool = await getDbPool();
  const clean = ids.map(String).map(s => s.trim()).filter(Boolean);
  if (clean.length === 0) return;
  await pool.query(
    `DELETE FROM categories WHERE id IN (?)`,
    [clean]
  );
  try {
    const [countRows]: any = await pool.query('SELECT COUNT(*) as total FROM categories');
    if (countRows?.[0]?.total === 0) {
      await setMysqlCategoriesCleared(true);
    }
  } catch (_) {}
}
export const deleteSqliteCategoriesBulk = deleteMysqlCategoriesBulk;

export const syncSqliteCategories = syncMysqlCategories;

export async function updateSqliteCategoriesBulk(categories: any[]): Promise<void> {
  for (const c of categories) {
    await saveMysqlCategory(c);
  }
}

export const getAllSqliteOrders = getMysqlOrders;
export const getSqliteOrders = getMysqlOrders;
export const getSqliteOrderById = getMysqlOrderById;
export const saveSqliteOrder = saveMysqlOrder;
export const updateSqliteOrderStatus = updateMysqlOrderStatus;
export const deleteSqliteOrder = deleteMysqlOrder;
export const getSqliteOrdersByCustomerEmail = getMysqlOrdersByCustomerEmail;

export async function getSqliteOrdersByUser(userIdOrEmail: string): Promise<any[]> {
  const pool = await getDbPool();
  const [rows]: any = await pool.query(
    'SELECT * FROM orders WHERE customerEmail = ? OR customerEmail = (SELECT email FROM users WHERE id = ? LIMIT 1) ORDER BY date DESC',
    [userIdOrEmail, userIdOrEmail]
  );
  return (rows || []).map(parseOrderRow);
}

export async function syncSqliteOrders(orders: any[]): Promise<void> {
  for (const o of orders) {
    await saveMysqlOrder(o);
  }
}

export const getAllSqliteSuppliers = getMysqlSuppliers;
export const getSqliteSuppliers = getMysqlSuppliers;
export const saveSqliteSupplier = saveMysqlSupplier;
export const deleteSqliteSupplier = deleteMysqlSupplier;

export async function getSqliteSupplierById(id: string): Promise<any | null> {
  const suppliers = await getMysqlSuppliers();
  return (
    suppliers.find(
      (s: any) =>
        String(s.id) === String(id) ||
        (s.code && String(s.code).toUpperCase() === String(id).toUpperCase())
    ) || null
  );
}

export const getAllSqliteSupplierProducts = getMysqlSupplierProducts;
export const getSqliteSupplierProducts = getMysqlSupplierProducts;
export const saveSqliteSupplierProduct = saveMysqlSupplierProduct;

export const getAllSqliteSupplierIntakes = getMysqlSupplierBatches;
export const getSqliteSupplierBatches = getMysqlSupplierBatches;
export const saveSqliteSupplierIntake = saveMysqlSupplierBatch;
export const saveSqliteSupplierBatch = saveMysqlSupplierBatch;

export const getAllSqliteSupplierPayments = getMysqlSupplierPayments;
export const getSqliteSupplierPayments = getMysqlSupplierPayments;
export const saveSqliteSupplierPayment = saveMysqlSupplierPayment;

export const getSqliteSupplierLedger = getMysqlSupplierLedger;
export const saveSqliteSupplierLedgerEntry = saveMysqlSupplierLedgerEntry;

export async function getSqliteSupplierStatement(
  supplierId: string,
  startDate?: string,
  endDate?: string
): Promise<SupplierStatement | null> {
  const supplier = await getSqliteSupplierById(supplierId);
  if (!supplier) return null;

  const products = await getMysqlSupplierProducts(supplierId);
  const payments = await getMysqlSupplierPayments(supplierId);
  const batches = await getMysqlSupplierBatches(supplierId);
  const [ordersRaw]: any = await (await getDbPool()).query(
    "SELECT id, items, status, date, total FROM orders WHERE LOWER(status) NOT IN ('cancelled', 'refunded') ORDER BY date ASC"
  );

  const transactions: Array<{
    id: string;
    date: string;
    entry_type: string;
    reference: string;
    description: string;
    debit: number;
    credit: number;
    running_balance: number;
  }> = [];

  // 1. Intake batches -> credit (liability to supplier)
  for (const b of batches) {
    transactions.push({
      id: `tx-grn-${b.id}`,
      date: b.dateReceived || b.created_at || new Date().toISOString(),
      entry_type: 'STOCK_INTAKE',
      reference: b.batchNumber || `GRN-${b.id}`,
      description: `Stock Received: ${b.quantityReceived || 0} units (${b.notes || 'Warehouse GRN'})`,
      debit: 0,
      credit: Number(b.totalCost || 0),
      running_balance: 0,
    });
  }

  // 2. Order sales of this supplier's products -> credit (amount owed to supplier upon sale)
  for (const o of ordersRaw || []) {
    const items = typeof o.items === 'string' ? safeJsonParse(o.items, []) : o.items || [];
    if (!Array.isArray(items)) continue;
    for (const it of items) {
      const itQty = Number(it.quantity || 1);
      const matchedProd = products.find(
        (p) =>
          String(p.product) === String(it.productId || it.product_id || it.id) ||
          (p.product_sku && p.product_sku.toLowerCase() === String(it.sku || '').toLowerCase()) ||
          (p.product_name && p.product_name.toLowerCase() === String(it.name || it.product_name || '').toLowerCase())
      );
      if (matchedProd) {
        const costPrice = Number(matchedProd.agreed_cost_price || 0);
        const itemCostOwed = itQty * costPrice;
        if (itemCostOwed > 0) {
          transactions.push({
            id: `tx-sale-${o.id}-${matchedProd.product}`,
            date: o.date || new Date().toISOString(),
            entry_type: 'SALE_PAYABLE',
            reference: String(o.id),
            description: `Consignment Sale: ${itQty}x ${matchedProd.product_name}`,
            debit: 0,
            credit: itemCostOwed,
            running_balance: 0,
          });
        }
      }
    }
  }

  // 3. Payments disbursed -> debit (reduces liability)
  for (const p of payments) {
    transactions.push({
      id: `tx-pmt-${p.id}`,
      date: p.date || p.payment_date || p.created_at || new Date().toISOString(),
      entry_type: 'PAYMENT_DISBURSED',
      reference: p.referenceNumber || p.payment_reference || `PAY-${p.id}`,
      description: `Settlement Disbursement via ${p.paymentMethod || 'M-PESA'} (${p.status || 'Completed'})`,
      debit: Number(p.amount || 0),
      credit: 0,
      running_balance: 0,
    });
  }

  // Sort chronological
  transactions.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  // Filter by date range if provided
  let filteredTx = transactions;
  if (startDate) {
    filteredTx = filteredTx.filter((t) => new Date(t.date).getTime() >= new Date(startDate).getTime());
  }
  if (endDate) {
    filteredTx = filteredTx.filter((t) => new Date(t.date).getTime() <= new Date(endDate).getTime());
  }

  // Compute running balance
  let currentBalance = 0;
  for (const tx of filteredTx) {
    currentBalance = currentBalance + tx.credit - tx.debit;
    tx.running_balance = Math.max(0, currentBalance);
  }

  const totalDebited = filteredTx.reduce((sum, tx) => sum + tx.debit, 0);
  const totalCredited = filteredTx.reduce((sum, tx) => sum + tx.credit, 0);

  return {
    supplier_id: supplier.id,
    supplier_name: supplier.name,
    company_name: supplier.company_name,
    code: supplier.code,
    tax_pin: supplier.tax_pin,
    payment_terms: supplier.payment_terms,
    statement_period: {
      start: startDate || (transactions[0]?.date ? transactions[0].date : supplier.created_at) || '2026-01-01',
      end: endDate || new Date().toISOString(),
    },
    total_debited: totalDebited,
    total_credited: totalCredited,
    closing_balance: Math.max(0, totalCredited - totalDebited),
    transactions: filteredTx,

    // Legacy fields for backward compatibility:
    supplier,
    openingBalance: 0,
    closingBalance: Math.max(0, totalCredited - totalDebited),
    totalInvoiced: totalCredited,
    totalPaid: totalDebited,
    batches,
    payments,
    ledgerEntries: filteredTx,
    periodStart: startDate || supplier.created_at || new Date().toISOString(),
    periodEnd: endDate || new Date().toISOString(),
  } as any;
}

export async function getSqliteSupplierDashboardAnalytics(): Promise<SupplierDashboardMetrics> {
  const suppliers = await getMysqlSuppliers();
  const products = await getMysqlSupplierProducts();
  const batches = await getMysqlSupplierBatches();
  const payments = await getMysqlSupplierPayments();

  const totalSuppliers = suppliers.length;
  const totalProducts = products.length;
  const totalUnitsReceived = products.reduce((acc, p) => acc + (p.quantity_received || 0), 0);
  const totalUnitsSold = products.reduce((acc, p) => acc + (p.quantity_sold || 0), 0);
  const totalReceivedValue = products.reduce((acc, p) => acc + ((p.quantity_received || 0) * (p.agreed_cost_price || 0)), 0);
  const totalRevenue = products.reduce((acc, p) => acc + (p.total_sales_revenue || 0), 0);
  const totalCost = products.reduce((acc, p) => acc + (p.total_cost_owed || 0), 0);
  const totalPaid = payments.reduce((acc, p) => acc + (p.amount || 0), 0);
  const totalBalance = Math.max(0, totalCost - totalPaid);
  const totalProfit = totalRevenue - totalCost;
  const margin = totalRevenue > 0 ? (totalProfit / totalRevenue) * 100 : 0;

  const topProfitableProducts = products
    .filter((p) => (p.quantity_sold || 0) > 0)
    .sort((a, b) => (b.gross_profit || 0) - (a.gross_profit || 0))
    .slice(0, 5)
    .map((p) => {
      const sup = suppliers.find((s) => s.id === p.supplier);
      return {
        product_id: p.product,
        product_name: p.product_name,
        sku: p.product_sku || '-',
        supplier_name: sup?.name || 'Artisan',
        selling_price: p.selling_price || 0,
        supplier_cost: p.agreed_cost_price || 0,
        quantity_sold: p.quantity_sold || 0,
        revenue: p.total_sales_revenue || 0,
        gross_profit: p.gross_profit || 0,
        profit_margin: p.profit_margin_percent || 0,
      };
    });

  const topSuppliers = suppliers
    .slice()
    .sort((a, b) => (b.total_sales_revenue || 0) - (a.total_sales_revenue || 0))
    .slice(0, 5)
    .map((s) => ({
      supplier_id: s.id,
      supplier_name: s.name,
      company_name: s.company_name || 'Individual',
      products_count: s.active_products_count || 0,
      total_revenue: s.total_sales_revenue || 0,
      total_cost: s.total_cost_owed || 0,
      gross_profit: s.gross_profit || 0,
      outstanding_balance: s.outstanding_balance || 0,
      margin_percent: s.profit_margin_percent || 0,
    }));

  return {
    metrics: {
      total_suppliers: totalSuppliers,
      total_products_sourced: totalProducts,
      total_units_received: totalUnitsReceived,
      total_units_sold: totalUnitsSold,
      total_received_value: totalReceivedValue,
      total_sales_revenue: totalRevenue,
      total_supplier_costs: totalCost,
      total_paid_to_suppliers: totalPaid,
      total_outstanding_balance: totalBalance,
      total_gross_profit: totalProfit,
      overall_profit_margin: Math.round(margin * 10) / 10,
    },
    status_distribution: {
      Paid: suppliers.filter((s) => s.payment_status === 'Paid' && (s.total_cost_owed || 0) > 0).length,
      'Partially Paid': suppliers.filter((s) => s.payment_status === 'Partially Paid' && (s.total_cost_owed || 0) > 0).length,
      Pending: suppliers.filter((s) => s.payment_status === 'Pending' || (s.total_cost_owed || 0) === 0).length,
    },
    top_profitable_products: topProfitableProducts,
    top_suppliers: topSuppliers,

    // Legacy backward-compatibility:
    totalSuppliers,
    activeSuppliers: suppliers.filter((s: any) => s.active).length,
    totalPurchases: totalCost,
    totalOutstanding: totalBalance,
    totalBatchesReceived: batches.length,
    pendingPaymentsCount: suppliers.filter((s: any) => s.outstanding_balance > 0).length,
    topSuppliersByVolume: topSuppliers.map((s) => ({
      supplierId: s.supplier_id,
      supplierName: s.supplier_name,
      totalVolume: s.total_revenue,
    })),
  } as any;
}

export async function getSqliteSupplierReport(
  type: string = 'outstanding_balances',
  supplierId?: string,
  startDate?: string,
  endDate?: string
): Promise<SupplierReportData> {
  const allSuppliers = await getMysqlSuppliers();
  const allProducts = await getMysqlSupplierProducts();
  const allBatches = await getMysqlSupplierBatches();
  const allPayments = await getMysqlSupplierPayments();
  const metrics = await getSqliteSupplierDashboardAnalytics();

  const suppliers = supplierId && supplierId !== 'all'
    ? allSuppliers.filter((s) => s.id === supplierId || s.code === supplierId)
    : allSuppliers;

  const products = supplierId && supplierId !== 'all'
    ? allProducts.filter((p) => p.supplier === supplierId || p.supplierId === supplierId)
    : allProducts;

  const payments = supplierId && supplierId !== 'all'
    ? allPayments.filter((p) => p.supplierId === supplierId || p.supplier === supplierId)
    : allPayments;

  const batches = supplierId && supplierId !== 'all'
    ? allBatches.filter((b) => b.supplierId === supplierId || b.supplier === supplierId)
    : allBatches;

  const reportType = type || 'outstanding_balances';
  let title = 'Supplier Outstanding Balances & Aging Summary';
  let columns: string[] = [];
  let rows: Record<string, any>[] = [];

  switch (reportType) {
    case 'outstanding_balances':
      title = 'Supplier Outstanding Balances & Aging Summary';
      columns = ['Supplier Code', 'Supplier Name', 'Company', 'Cost Owed (KSh)', 'Disbursed (KSh)', 'Outstanding Balance (KSh)', 'Payment Terms', 'Status'];
      rows = suppliers.map((s) => ({
        code: s.code,
        name: s.name,
        company: s.company_name || 'N/A',
        cost_owed: s.total_cost_owed,
        disbursed: s.total_amount_paid,
        balance: s.outstanding_balance,
        terms: s.payment_terms,
        status: s.payment_status,
      }));
      break;

    case 'payment_history':
      title = 'Supplier Payment History & Settlement Audit';
      columns = ['Date', 'Reference', 'Supplier', 'Payment Method', 'Amount (KSh)', 'Status', 'Processed By'];
      rows = payments.map((p) => {
        const sup = allSuppliers.find((s) => s.id === (p.supplierId || p.supplier));
        return {
          date: p.date ? new Date(p.date).toLocaleDateString() : '-',
          reference: p.referenceNumber || p.reference_number || `PAY-${p.id}`,
          supplier: sup ? `${sup.name} (${sup.code})` : 'Supplier',
          method: p.paymentMethod || 'M-PESA',
          amount: Number(p.amount || 0),
          status: p.status || 'Completed',
          processed_by: p.processed_by || 'Finance Admin',
        };
      });
      break;

    case 'products_received':
      title = 'Goods Received Notes (GRN) & Intake Inventory';
      columns = ['GRN Ref', 'Arrival Date', 'Supplier', 'Product Name', 'SKU', 'Qty Received', 'Unit Cost (KSh)', 'Total Value (KSh)', 'Status'];
      rows = batches.map((b) => {
        const sup = allSuppliers.find((s) => s.id === (b.supplierId || b.supplier));
        return {
          grn: b.batchNumber || `GRN-${b.id}`,
          date: b.dateReceived ? new Date(b.dateReceived).toLocaleDateString() : '-',
          supplier: sup ? `${sup.name} (${sup.code})` : 'Supplier',
          product_name: b.productName || 'Assorted Batch',
          sku: b.productSku || '-',
          qty_received: Number(b.quantityReceived || 0),
          unit_cost: Number(b.unitCost || 0),
          total_value: Number(b.totalCost || 0),
          status: b.status || 'Received',
        };
      });
      break;

    case 'products_sold':
      title = 'Consignment Products Sold & Inventory Velocity';
      columns = ['Product Name', 'SKU', 'Supplier', 'Qty Sourced', 'Units Sold', 'Remaining Stock', 'Selling Price (KSh)', 'Revenue (KSh)', 'Cost Owed (KSh)'];
      rows = products.map((sp) => {
        const sup = allSuppliers.find((s) => s.id === sp.supplier);
        return {
          product_name: sp.product_name,
          sku: sp.product_sku || '-',
          supplier: sup ? `${sup.name} (${sup.code})` : 'Supplier',
          qty_sourced: sp.quantity_received || 0,
          units_sold: sp.quantity_sold || 0,
          remaining_stock: sp.remaining_stock || 0,
          selling_price: sp.selling_price || 0,
          revenue: sp.total_sales_revenue || 0,
          cost_owed: sp.total_cost_owed || 0,
        };
      });
      break;

    case 'profitability_by_supplier':
      title = 'Gross Profitability & Margin Matrix by Supplier';
      columns = ['Supplier Name', 'Company', 'Products Sourced', 'Sales Revenue (KSh)', 'COGS Owed (KSh)', 'Gross Profit (KSh)', 'Margin %'];
      rows = suppliers.map((s) => ({
        name: s.name,
        company: s.company_name || 'Individual',
        products_count: s.active_products_count || 0,
        revenue: s.total_sales_revenue || 0,
        cost_owed: s.total_cost_owed || 0,
        gross_profit: s.gross_profit || 0,
        margin_percent: `${s.profit_margin_percent || 0}%`,
      }));
      break;

    case 'profitability_by_product':
      title = 'Product-Level Unit Economics & Profitability Breakdown';
      columns = ['Product Name', 'SKU', 'Supplier', 'Unit Cost (KSh)', 'Selling Price (KSh)', 'Units Sold', 'Sales Revenue (KSh)', 'Gross Profit (KSh)', 'Margin %'];
      rows = products.map((sp) => {
        const sup = allSuppliers.find((s) => s.id === sp.supplier);
        return {
          name: sp.product_name,
          sku: sp.product_sku || '-',
          supplier: sup ? sup.name : 'Supplier',
          unit_cost: sp.agreed_cost_price || 0,
          selling_price: sp.selling_price || 0,
          units_sold: sp.quantity_sold || 0,
          revenue: sp.total_sales_revenue || 0,
          gross_profit: sp.gross_profit || 0,
          margin_percent: `${sp.profit_margin_percent || 0}%`,
        };
      });
      break;

    case 'overall_profitability':
      title = 'Comprehensive Business Financial Health & Matrix';
      columns = ['Key Performance Indicator', 'Aggregate Metric Value', 'Operational Summary'];
      rows = [
        { kpi: 'Total Active Sourcing Suppliers', value: metrics.metrics.total_suppliers, summary: 'Registered artisan suppliers & brands' },
        { kpi: 'Total Catalog Sourced Products', value: metrics.metrics.total_products_sourced, summary: 'SKUs currently linked to external suppliers' },
        { kpi: 'Total Units Sourced / Received', value: metrics.metrics.total_units_received, summary: 'Cumulative stock received into inventory' },
        { kpi: 'Total Sourced Units Sold to Date', value: metrics.metrics.total_units_sold, summary: 'Units delivered and completed across orders' },
        { kpi: 'Total Gross Store Sales Revenue', value: metrics.metrics.total_sales_revenue, summary: 'Gross sales value collected for supplier items' },
        { kpi: 'Total Cost of Goods Sold Owed (COGS)', value: metrics.metrics.total_supplier_costs, summary: 'Accumulated supplier purchase liability' },
        { kpi: 'Total Settlement Disbursed to Suppliers', value: metrics.metrics.total_paid_to_suppliers, summary: 'Total paid out via M-PESA and Bank Transfer' },
        { kpi: 'Net Outstanding Balance Payable', value: metrics.metrics.total_outstanding_balance, summary: 'Remaining balance due for immediate disbursement' },
        { kpi: 'Store Gross Profit on Sourced Goods', value: metrics.metrics.total_gross_profit, summary: 'Net retained earnings (Revenue minus COGS)' },
        { kpi: 'Consolidated Gross Profit Margin', value: `${metrics.metrics.overall_profit_margin}%`, summary: 'Average store margin on consignment sales' },
      ];
      break;

    case 'sales_by_supplier':
      title = 'Supplier Sales Volume & Order Contribution Summary';
      columns = ['Supplier Name', 'Supplier Code', 'Products Count', 'Units Sold', 'Gross Sales Revenue (KSh)', 'Supplier Cost Owed (KSh)', 'Net Store Profit (KSh)'];
      rows = suppliers.map((s) => {
        const myProds = products.filter((p) => p.supplier === s.id);
        const unitsSold = myProds.reduce((sum, p) => sum + (p.quantity_sold || 0), 0);
        return {
          name: s.name,
          code: s.code,
          products_count: s.active_products_count || 0,
          units_sold: unitsSold,
          gross_revenue: s.total_sales_revenue || 0,
          cost_owed: s.total_cost_owed || 0,
          net_profit: s.gross_profit || 0,
        };
      });
      break;

    case 'outstanding_payments':
      title = 'Actionable Settlements & Immediate Disbursements Due';
      columns = ['Supplier Name', 'Payment Contact / Account', 'Payment Terms', 'Total Cost Owed (KSh)', 'Disbursed (KSh)', 'Amount Due Now (KSh)', 'Status'];
      rows = suppliers
        .filter((s) => s.outstanding_balance > 0 || s.total_cost_owed > 0)
        .map((s) => ({
          name: s.name,
          contact: s.mpesa_number || s.phone || s.bank_account_number || 'On File',
          terms: s.payment_terms,
          cost_owed: s.total_cost_owed,
          disbursed: s.total_amount_paid,
          due_now: s.outstanding_balance,
          status: s.payment_status,
        }));
      break;

    case 'supplier_statement':
      title = supplierId && supplierId !== 'all'
        ? `Statement of Account — ${suppliers[0]?.name || 'Supplier'}`
        : 'Consolidated Statement of Accounts Ledger';
      columns = ['Date', 'Entry Type', 'Reference', 'Description', 'Debit / Paid (KSh)', 'Credit / Owed (KSh)', 'Running Balance (KSh)'];
      if (supplierId && supplierId !== 'all') {
        const stmt = await getSqliteSupplierStatement(supplierId, startDate, endDate);
        rows = (stmt?.transactions || []).map((t) => ({
          date: t.date ? new Date(t.date).toLocaleDateString() : '-',
          entry_type: t.entry_type,
          reference: t.reference,
          description: t.description,
          debit: t.debit,
          credit: t.credit,
          running_balance: t.running_balance,
        }));
      } else {
        // Consolidated statement of all suppliers
        const allTransactions: any[] = [];
        for (const s of suppliers) {
          const sStmt = await getSqliteSupplierStatement(s.id, startDate, endDate);
          if (sStmt?.transactions) {
            allTransactions.push(...sStmt.transactions.map((t) => ({ ...t, supplier_name: s.name })));
          }
        }
        allTransactions.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
        rows = allTransactions.map((t) => ({
          date: t.date ? new Date(t.date).toLocaleDateString() : '-',
          entry_type: t.entry_type,
          reference: t.reference,
          description: `[${t.supplier_name}] ${t.description}`,
          debit: t.debit,
          credit: t.credit,
          running_balance: t.running_balance,
        }));
      }
      break;

    default:
      title = 'Supplier Outstanding Balances & Aging Summary';
      columns = ['Supplier Code', 'Supplier Name', 'Company', 'Cost Owed (KSh)', 'Disbursed (KSh)', 'Outstanding Balance (KSh)', 'Payment Terms', 'Status'];
      rows = suppliers.map((s) => ({
        code: s.code,
        name: s.name,
        company: s.company_name || 'N/A',
        cost_owed: s.total_cost_owed,
        disbursed: s.total_amount_paid,
        balance: s.outstanding_balance,
        terms: s.payment_terms,
        status: s.payment_status,
      }));
      break;
  }

  return {
    report_type: reportType,
    title,
    generated_at: new Date().toISOString(),
    columns,
    rows,
    // Legacy fields for backward compatibility
    generatedAt: new Date().toISOString(),
    metrics,
    suppliers,
    batches,
    payments,
  } as any;
}

export const getAllSqliteCustomers = getAllMysqlCustomers;
export const saveSqliteCustomer = saveMysqlCustomer;

export async function getSqliteCustomerById(id: string): Promise<any | null> {
  const pool = await getDbPool();
  const [rows]: any = await pool.query('SELECT * FROM customers WHERE id = ? LIMIT 1', [id]);
  return rows[0] || null;
}

export async function deleteSqliteCustomer(id: string): Promise<void> {
  const pool = await getDbPool();
  await pool.query('DELETE FROM customers WHERE id = ?', [id]);
}

export async function saveSqliteDeal(deal: any): Promise<any> {
  const pool = await getDbPool();
  const id = deal.id || `deal-${Date.now()}`;
  const now = new Date().toISOString();
  await pool.query(
    `INSERT INTO deals (id, customer_id, title, value, stage, probability, expected_close_date, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       title = VALUES(title),
       value = VALUES(value),
       stage = VALUES(stage),
       probability = VALUES(probability),
       expected_close_date = VALUES(expected_close_date),
       updated_at = VALUES(updated_at);`,
    [
      id,
      deal.customerId || deal.customer_id || '',
      deal.title || 'Deal',
      Number(deal.value || 0),
      deal.stage || 'lead',
      deal.probability || 50,
      deal.expectedCloseDate || null,
      deal.createdAt || now,
      now
    ]
  );
  return { ...deal, id };
}

export async function deleteSqliteDeal(id: string): Promise<void> {
  const pool = await getDbPool();
  await pool.query('DELETE FROM deals WHERE id = ?', [id]);
}

export async function saveSqliteInvoice(inv: any): Promise<any> {
  const pool = await getDbPool();
  const id = inv.id || `inv-${Date.now()}`;
  const now = new Date().toISOString();
  const itemsStr = typeof inv.items === 'string' ? inv.items : JSON.stringify(inv.items || []);
  await pool.query(
    `INSERT INTO invoices (id, customer_id, invoice_number, amount, status, issue_date, due_date, items, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       invoice_number = VALUES(invoice_number),
       amount = VALUES(amount),
       status = VALUES(status),
       issue_date = VALUES(issue_date),
       due_date = VALUES(due_date),
       items = VALUES(items),
       updated_at = VALUES(updated_at);`,
    [
      id,
      inv.customerId || inv.customer_id || '',
      inv.invoiceNumber || inv.invoice_number || `INV-${Date.now()}`,
      Number(inv.amount || 0),
      inv.status || 'unpaid',
      inv.issueDate || inv.issue_date || now,
      inv.dueDate || inv.due_date || now,
      itemsStr,
      inv.createdAt || now,
      now
    ]
  );
  return { ...inv, id };
}

export async function deleteSqliteInvoice(id: string): Promise<void> {
  const pool = await getDbPool();
  await pool.query('DELETE FROM invoices WHERE id = ?', [id]);
}

export async function saveSqliteCustomerOrder(order: any): Promise<any> {
  const pool = await getDbPool();
  const id = order.id || `co-${Date.now()}`;
  const now = new Date().toISOString();
  const itemsStr = typeof order.items === 'string' ? order.items : JSON.stringify(order.items || []);
  await pool.query(
    `INSERT INTO customer_orders (id, customer_id, customer_name, customer_email, customer_phone, total, status, payment_status, payment_reference, payment_amount, items, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       customer_name = VALUES(customer_name),
       customer_email = VALUES(customer_email),
       customer_phone = VALUES(customer_phone),
       total = VALUES(total),
       status = VALUES(status),
       payment_status = VALUES(payment_status),
       payment_reference = VALUES(payment_reference),
       payment_amount = VALUES(payment_amount),
       items = VALUES(items),
       updated_at = VALUES(updated_at);`,
    [
      id,
      order.customerId || order.customer_id || null,
      order.customerName || order.customer_name || 'Customer',
      order.customerEmail || order.customer_email || '',
      order.customerPhone || order.customer_phone || '',
      Number(order.total || 0),
      order.status || 'pending',
      order.paymentStatus || order.payment_status || 'unpaid',
      order.paymentReference || order.payment_reference || null,
      order.paymentAmount || order.payment_amount || null,
      itemsStr,
      order.createdAt || now,
      now
    ]
  );
  return { ...order, id };
}

export const getSqliteSiteSettings = getMysqlSiteSettings;
export const saveSqliteSiteSettings = saveMysqlSiteSettings;

export const getAllSqliteHeroBanners = getMysqlHeroBanners;
export const getSqliteHeroBanners = getMysqlHeroBanners;
export const saveSqliteHeroBanners = saveMysqlHeroBanners;

export const getAllSqliteReviews = getMysqlReviews;
export const getSqliteReviews = getMysqlReviews;
export const saveSqliteReview = saveMysqlReview;
export const deleteSqliteReview = legacyDeleteMysqlReview;

export async function getSqliteReviewsByProduct(productId: string): Promise<any[]> {
  const pool = await getDbPool();
  const [rows]: any = await pool.query('SELECT * FROM reviews WHERE productId = ? AND status = "approved" ORDER BY date DESC', [productId]);
  return rows || [];
}

export async function updateSqliteReview(review: any): Promise<void> {
  await saveMysqlReview(review);
}

export async function toggleSqliteReviewHelpful(reviewId: string): Promise<number> {
  const pool = await getDbPool();
  await pool.query('UPDATE reviews SET helpfulCount = helpfulCount + 1 WHERE id = ?', [reviewId]);
  const [rows]: any = await pool.query('SELECT helpfulCount FROM reviews WHERE id = ? LIMIT 1', [reviewId]);
  return rows[0]?.helpfulCount || 0;
}

export async function updateSqliteReviewStatus(reviewId: string, status: string): Promise<void> {
  const pool = await getDbPool();
  await pool.query('UPDATE reviews SET status = ? WHERE id = ?', [status, reviewId]);
}

export async function recomputeSqliteProductRating(productId: string): Promise<void> {
  const pool = await getDbPool();
  const [rows]: any = await pool.query('SELECT AVG(rating) as avgRating, COUNT(*) as count FROM reviews WHERE productId = ? AND status = "approved"', [productId]);
  const avg = rows[0]?.avgRating || 0;
  const count = rows[0]?.count || 0;
  await pool.query('UPDATE products SET rating = ?, reviewsCount = ? WHERE id = ?', [Number(avg).toFixed(1), count, productId]);
}

export const getSqliteReviewRequestLogs = async (): Promise<any[]> => [];
export const getSqliteReviewRequestSettings = async (): Promise<any> => getAppSetting('review_request_settings', { enabled: true, delayDays: 7 });
export const saveSqliteReviewRequestSettings = async (s: any): Promise<void> => setAppSetting('review_request_settings', s);
export const addSqliteReviewOptOut = async (email: string): Promise<void> => setAppSetting(`optout_review_${email}`, true);
export const getSqliteReviewOptOutsCount = async (): Promise<number> => 0;

export const getSqliteCoupons = getMysqlCoupons;
export const saveSqliteCoupon = saveMysqlCoupon;
export const deleteSqliteCoupon = deleteMysqlCoupon;

export const getSqliteCustomClothingRequests = getMysqlCustomClothingRequests;
export const saveSqliteCustomClothingRequest = saveMysqlCustomClothingRequest;
export const updateSqliteCustomClothingRequestStatus = updateMysqlCustomClothingRequestStatus;

export async function getSqliteCustomClothingRequestById(id: string): Promise<any | null> {
  const pool = await getDbPool();
  const [rows]: any = await pool.query('SELECT * FROM custom_clothing_requests WHERE id = ? LIMIT 1', [id]);
  return rows[0] || null;
}

export const getSqliteInventoryAuditLogs = getMysqlInventoryAuditLogs;
export const addSqliteInventoryAuditLog = addMysqlInventoryAuditLog;

export const createSqlitePasswordResetToken = createMysqlPasswordResetToken;
export const getSqlitePasswordResetToken = getMysqlPasswordResetToken;
export const consumeSqlitePasswordResetToken = consumeMysqlPasswordResetToken;
export const cleanupExpiredSqliteResetTokens = cleanupExpiredMysqlResetTokens;

export const saveSqlitePasswordReset = createMysqlPasswordResetToken;
export const getSqliteActivePasswordReset = getMysqlPasswordResetToken;
export const markSqlitePasswordResetUsed = consumeMysqlPasswordResetToken;
export const incrementSqlitePasswordResetAttempts = async () => {};

export const getSqliteReturnRequests = getMysqlReturnRequests;
export const saveSqliteReturnRequest = saveMysqlReturnRequest;
export const updateSqliteReturnRequestStatus = updateMysqlReturnRequestStatus;

export const getSqliteCartSession = getMysqlCartSession;
export const saveSqliteCartSession = saveMysqlCartSession;

export async function getSqliteWishlist(userId: string): Promise<string[]> {
  const pool = await getDbPool();
  const [rows]: any = await pool.query('SELECT product_ids FROM user_wishlists WHERE user_id = ? LIMIT 1', [userId]);
  if (!rows || rows.length === 0) return [];
  try {
    return JSON.parse(rows[0].product_ids || '[]');
  } catch {
    return [];
  }
}

export async function addToSqliteWishlist(userId: string, productId: string): Promise<string[]> {
  const current = await getSqliteWishlist(userId);
  if (!current.includes(productId)) {
    current.push(productId);
  }
  const pool = await getDbPool();
  await pool.query(
    `INSERT INTO user_wishlists (user_id, product_ids, updated_at)
     VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE product_ids = VALUES(product_ids), updated_at = VALUES(updated_at);`,
    [userId, JSON.stringify(current), new Date().toISOString()]
  );
  return current;
}

export async function removeFromSqliteWishlist(userId: string, productId: string): Promise<string[]> {
  const current = await getSqliteWishlist(userId);
  const next = current.filter(id => id !== productId);
  const pool = await getDbPool();
  await pool.query(
    `INSERT INTO user_wishlists (user_id, product_ids, updated_at)
     VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE product_ids = VALUES(product_ids), updated_at = VALUES(updated_at);`,
    [userId, JSON.stringify(next), new Date().toISOString()]
  );
  return next;
}

export async function getSqliteCart(userIdOrSession: string): Promise<any[]> {
  const session = await getMysqlCartSession(userIdOrSession);
  return session ? (session as any).items ?? [] : [];
}

export async function saveSqliteCart(userIdOrSession: string, items: any[]): Promise<void> {
  await saveMysqlCartSession(userIdOrSession, items);
}

export async function clearSqliteCart(userIdOrSession: string): Promise<void> {
  await saveMysqlCartSession(userIdOrSession, []);
}

export const purgeAllSqliteData = purgeAllMysqlData;
export const pullSyncDataSqlite = pullSyncData;
export const pushSyncDataSqlite = pushSyncData;

// ============================================================================
// ORDER STATUS WORKFLOW & REFUND CLAIMS
// ============================================================================

export interface OrderStatusHistoryRecord {
  id: string;
  order_id: string;
  from_status: string;
  to_status: string;
  changed_by: string;
  note?: string;
  metadata?: any;
  created_at: string;
  timestamp: string;
}

export interface RefundClaimRecord {
  id: string;
  order_id: string;
  amount: number;
  reason: string;
  payment_reference?: string;
  status: 'refund_requested' | 'refund_approved' | 'refund_paid' | 'refund_rejected';
  customer_name?: string;
  customer_email?: string;
  customer_phone?: string;
  refund_payment_reference?: string;
  approved_by?: string;
  approved_at?: string;
  refunded_by?: string;
  refunded_at?: string;
  rejected_by?: string;
  rejected_at?: string;
  rejection_reason?: string;
  created_at: string;
  updated_at: string;
}

export async function getMysqlOrderStatusHistory(orderId: string): Promise<OrderStatusHistoryRecord[]> {
  const pool = await getDbPool();
  const [rows]: any = await pool.query(
    'SELECT * FROM order_status_history WHERE order_id = ? ORDER BY timestamp ASC, created_at ASC',
    [orderId]
  );
  return (rows || []).map((r: any) => ({
    ...r,
    metadata: typeof r.metadata === 'string' ? safeJsonParse(r.metadata, null) : r.metadata,
  }));
}

export async function addMysqlOrderStatusHistory(entry: Partial<OrderStatusHistoryRecord>): Promise<OrderStatusHistoryRecord> {
  const pool = await getDbPool();
  const id = entry.id || `osh-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
  const now = new Date().toISOString();
  const timestamp = entry.timestamp || now;

  await pool.query(
    `INSERT INTO order_status_history (id, order_id, from_status, to_status, changed_by, note, metadata, created_at, timestamp)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      entry.order_id,
      entry.from_status || 'order_received',
      entry.to_status,
      entry.changed_by || 'System',
      entry.note || null,
      entry.metadata ? JSON.stringify(entry.metadata) : null,
      entry.created_at || now,
      timestamp,
    ]
  );

  return {
    id,
    order_id: entry.order_id!,
    from_status: entry.from_status || 'order_received',
    to_status: entry.to_status!,
    changed_by: entry.changed_by || 'System',
    note: entry.note,
    metadata: entry.metadata,
    created_at: now,
    timestamp,
  };
}

export async function getMysqlRefundClaimByOrderId(orderId: string): Promise<RefundClaimRecord | null> {
  const pool = await getDbPool();
  const [rows]: any = await pool.query('SELECT * FROM refund_claims WHERE order_id = ? LIMIT 1', [orderId]);
  if (!rows || rows.length === 0) return null;
  const r = rows[0];
  return {
    ...r,
    amount: Number(r.amount),
  };
}

export async function getAllMysqlRefundClaims(statusFilter?: string): Promise<RefundClaimRecord[]> {
  const pool = await getDbPool();
  let query = 'SELECT * FROM refund_claims ORDER BY created_at DESC';
  const params: any[] = [];
  if (statusFilter && statusFilter !== 'all') {
    query = 'SELECT * FROM refund_claims WHERE status = ? ORDER BY created_at DESC';
    params.push(statusFilter);
  }
  const [rows]: any = await pool.query(query, params);
  return (rows || []).map((r: any) => ({
    ...r,
    amount: Number(r.amount),
  }));
}

export async function getMysqlRefundClaimById(claimId: string): Promise<RefundClaimRecord | null> {
  const pool = await getDbPool();
  const [rows]: any = await pool.query('SELECT * FROM refund_claims WHERE id = ? LIMIT 1', [claimId]);
  if (!rows || rows.length === 0) return null;
  const r = rows[0];
  return {
    ...r,
    amount: Number(r.amount),
  };
}

export async function updateMysqlRefundClaim(claimId: string, updates: Partial<RefundClaimRecord>): Promise<RefundClaimRecord | null> {
  const pool = await getDbPool();
  const sets: string[] = ['updated_at = ?'];
  const values: any[] = [new Date().toISOString()];

  if (updates.status !== undefined) {
    sets.push('status = ?');
    values.push(updates.status);
  }
  if (updates.refund_payment_reference !== undefined) {
    sets.push('refund_payment_reference = ?');
    values.push(updates.refund_payment_reference);
  }
  if (updates.approved_by !== undefined) {
    sets.push('approved_by = ?');
    values.push(updates.approved_by);
  }
  if (updates.approved_at !== undefined) {
    sets.push('approved_at = ?');
    values.push(updates.approved_at);
  }
  if (updates.refunded_by !== undefined) {
    sets.push('refunded_by = ?');
    values.push(updates.refunded_by);
  }
  if (updates.refunded_at !== undefined) {
    sets.push('refunded_at = ?');
    values.push(updates.refunded_at);
  }
  if (updates.rejected_by !== undefined) {
    sets.push('rejected_by = ?');
    values.push(updates.rejected_by);
  }
  if (updates.rejected_at !== undefined) {
    sets.push('rejected_at = ?');
    values.push(updates.rejected_at);
  }
  if (updates.rejection_reason !== undefined) {
    sets.push('rejection_reason = ?');
    values.push(updates.rejection_reason);
  }

  values.push(claimId);
  await pool.query(`UPDATE refund_claims SET ${sets.join(', ')} WHERE id = ?`, values);
  return getMysqlRefundClaimById(claimId);
}

export const getSqliteOrderStatusHistory = getMysqlOrderStatusHistory;
export const addSqliteOrderStatusHistory = addMysqlOrderStatusHistory;
export const getSqliteRefundClaimByOrderId = getMysqlRefundClaimByOrderId;
export const getAllSqliteRefundClaims = getAllMysqlRefundClaims;
export const getSqliteRefundClaimById = getMysqlRefundClaimById;
export const updateSqliteRefundClaim = updateMysqlRefundClaim;

// ============================================================================
// PRODUCT REVIEWS & RATING SYNCHRONIZATION (STEP 2)
// ============================================================================

export function sanitizeReviewPlainText(input: string | undefined | null): string {
  if (!input) return '';
  return String(input)
    .replace(/<[^>]*>?/gm, '') // Strip HTML tags
    .replace(/[\r\n]{3,}/g, '\n\n') // Normalize multiple line breaks
    .trim();
}

export interface MysqlReviewRecord {
  id: number | string;
  product_id: string;
  user_id: string;
  order_item_id: string;
  rating: number;
  title: string;
  body: string;
  status: 'published' | 'hidden';
  created_at: string;
  updated_at: string;
  userName?: string;
  productName?: string;
}

/**
 * Recomputes and synchronizes products.rating and products.reviewsCount
 * within an existing database transaction connection.
 */
export async function syncProductRatingInTx(conn: any, productId: string): Promise<{ rating: number; reviewsCount: number }> {
  const [stats]: any = await conn.query(
    `SELECT COUNT(*) as count, COALESCE(ROUND(AVG(rating), 2), 0) as avg_rating
     FROM reviews 
     WHERE product_id = ? AND status = 'published'`,
    [productId]
  );

  const reviewsCount = Number(stats[0]?.count || 0);
  const rating = Number(stats[0]?.avg_rating || 0);

  await conn.query(
    `UPDATE products 
     SET rating = ?, reviewsCount = ?, updated_at = NOW() 
     WHERE id = ?`,
    [rating, reviewsCount, productId]
  );

  return { rating, reviewsCount };
}

/**
 * Single aggregate query returning reviews summary for a product (average, total, count per star)
 */
export async function getMysqlProductReviewsSummary(productId: string) {
  const pool = await getDbPool();
  const cleanPid = String(productId).trim();

  let targetProductId = cleanPid;
  try {
    const [pRows]: any = await pool.query('SELECT id FROM products WHERE id = ? OR slug = ? LIMIT 1', [cleanPid, cleanPid]);
    if (pRows && pRows[0]?.id) {
      targetProductId = pRows[0].id;
    }
  } catch (_) {}

  const [rows]: any = await pool.query(
    `SELECT 
       COUNT(*) as total,
       ROUND(COALESCE(AVG(rating), 0), 1) as average,
       COUNT(CASE WHEN rating = 5 THEN 1 END) as star_5,
       COUNT(CASE WHEN rating = 4 THEN 1 END) as star_4,
       COUNT(CASE WHEN rating = 3 THEN 1 END) as star_3,
       COUNT(CASE WHEN rating = 2 THEN 1 END) as star_2,
       COUNT(CASE WHEN rating = 1 THEN 1 END) as star_1
     FROM reviews
     WHERE (product_id = ? OR product_id = ? OR productId = ? OR productId = ?) AND status = 'published'`,
    [targetProductId, cleanPid, targetProductId, cleanPid]
  );

  const row = rows[0] || {};
  const total = Number(row.total || 0);
  const average = Number(row.average || 0);
  const countPerStar: Record<number, number> = {
    5: Number(row.star_5 || 0),
    4: Number(row.star_4 || 0),
    3: Number(row.star_3 || 0),
    2: Number(row.star_2 || 0),
    1: Number(row.star_1 || 0),
  };

  return {
    productId: targetProductId,
    average,
    total,
    countPerStar,
    distribution: countPerStar,
  };
}

/**
 * Retrieves public published reviews for a product with rating breakdown and optional pagination
 */
export async function getMysqlReviewsByProduct(
  productId: string,
  options: { rating?: number; sort?: string; page?: number; limit?: number } = {}
) {
  const pool = await getDbPool();
  const cleanPid = String(productId).trim();

  let targetProductId = cleanPid;
  try {
    const [pRows]: any = await pool.query('SELECT id FROM products WHERE id = ? OR slug = ? LIMIT 1', [cleanPid, cleanPid]);
    if (pRows && pRows[0]?.id) {
      targetProductId = pRows[0].id;
    }
  } catch (_) {}

  let query = `
    SELECT r.id, r.product_id, r.user_id, r.order_item_id, r.rating, r.title, r.body, r.mediaUrls, r.status, r.created_at, r.updated_at,
           u.first_name, u.last_name, u.username
    FROM reviews r
    LEFT JOIN users u ON u.id = r.user_id
    WHERE (r.product_id = ? OR r.product_id = ? OR r.productId = ? OR r.productId = ?) AND r.status = 'published'
  `;
  const params: any[] = [targetProductId, cleanPid, targetProductId, cleanPid];

  if (options.rating && options.rating >= 1 && options.rating <= 5) {
    query += ` AND r.rating = ?`;
    params.push(Math.round(options.rating));
  }

  if (options.sort === 'highest') {
    query += ` ORDER BY r.rating DESC, r.created_at DESC`;
  } else if (options.sort === 'lowest') {
    query += ` ORDER BY r.rating ASC, r.created_at DESC`;
  } else {
    query += ` ORDER BY r.created_at DESC`;
  }

  // Get total matching reviews for pagination metadata
  let totalMatching = 0;
  if (options.page && options.limit) {
    let countQuery = `SELECT COUNT(*) as total FROM reviews WHERE (product_id = ? OR product_id = ? OR productId = ? OR productId = ?) AND status = 'published'`;
    const countParams: any[] = [targetProductId, cleanPid, targetProductId, cleanPid];
    if (options.rating && options.rating >= 1 && options.rating <= 5) {
      countQuery += ` AND rating = ?`;
      countParams.push(Math.round(options.rating));
    }
    const [countRows]: any = await pool.query(countQuery, countParams);
    totalMatching = Number(countRows[0]?.total || 0);

    const page = Math.max(1, Number(options.page) || 1);
    const limit = Math.max(1, Math.min(100, Number(options.limit) || 10));
    const offset = (page - 1) * limit;

    query += ` LIMIT ? OFFSET ?`;
    params.push(limit, offset);
  }

  const [rows]: any = await pool.query(query, params);

  const reviews = (rows || []).map((r: any) => {
    const fullName = `${r.first_name || ''} ${r.last_name || ''}`.trim();
    const displayName = fullName || r.username || 'Verified Customer';
    return {
      id: String(r.id),
      productId: r.product_id || targetProductId,
      userId: r.user_id,
      orderItemId: r.order_item_id,
      rating: Number(r.rating),
      title: r.title,
      body: r.body,
      comment: r.body,
      mediaUrls: typeof r.mediaUrls === 'string' ? safeJsonParse(r.mediaUrls, []) : (r.mediaUrls || []),
      status: r.status,
      reviewerDisplayName: displayName,
      userName: displayName,
      verifiedPurchase: true,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    };
  });

  // Calculate rating stats across all published reviews
  const summary = await getMysqlProductReviewsSummary(targetProductId);

  return {
    productId: targetProductId,
    total: summary.total,
    matchingTotal: options.page && options.limit ? totalMatching : reviews.length,
    page: options.page ? Number(options.page) : 1,
    limit: options.limit ? Number(options.limit) : reviews.length,
    totalPages: options.limit ? Math.ceil((totalMatching || reviews.length) / Number(options.limit)) : 1,
    averageRating: summary.average,
    ratingDistribution: summary.countPerStar,
    reviews,
  };
}

/**
 * Checks if a customer is eligible to review an order item
 */
export async function checkMysqlReviewEligibility(
  user: { id: string; email: string; role?: string; is_staff?: boolean; is_superuser?: boolean },
  orderItemId: string,
  orderIdParam?: string
) {
  const pool = await getDbPool();
  const cleanItemId = String(orderItemId || '').trim();
  let cleanOrderId = String(orderIdParam || '').trim();

  // If orderIdParam was not passed directly, see if orderItemId is formatted as oi_<orderId>_<suffix>
  if (!cleanOrderId && cleanItemId.startsWith('oi_')) {
    const parts = cleanItemId.split('_');
    if (parts.length >= 3) {
      cleanOrderId = parts.slice(1, -1).join('_');
    }
  }

  // 1. Fetch order item:
  // Step 1a: Try direct match on oi.id
  let oiRows: any[] = [];
  if (cleanItemId) {
    const [rows]: any = await pool.query(
      `SELECT oi.*, p.name as catalogProductName
       FROM order_items oi
       LEFT JOIN products p ON p.id = oi.product_id
       WHERE oi.id = ? LIMIT 1`,
      [cleanItemId]
    );
    oiRows = rows || [];
  }

  // Step 1b: If not found and orderId is known, try finding inside order_items by order_id
  if (oiRows.length === 0 && cleanOrderId) {
    const [rows]: any = await pool.query(
      `SELECT oi.*, p.name as catalogProductName
       FROM order_items oi
       LEFT JOIN products p ON p.id = oi.product_id
       WHERE oi.order_id = ?
         AND (
           oi.id = ?
           OR oi.product_id = ?
           OR oi.id LIKE ?
         )
       LIMIT 1`,
      [cleanOrderId, cleanItemId, cleanItemId, `%_${cleanItemId}`]
    );
    oiRows = rows || [];
  }

  // Step 1c: If still not found and cleanOrderId is known, check if order_items has any rows for this order at all.
  // If order_items has 0 rows for this order, or the order exists in orders table, backfill from orders.items!
  if (cleanOrderId) {
    const [orderCheck]: any = await pool.query(
      `SELECT id, customerEmail, customerName, status, deliveryConfirmed, deliveredAt, items
       FROM orders
       WHERE id = ? LIMIT 1`,
      [cleanOrderId]
    );

    if (orderCheck && orderCheck.length > 0) {
      const parentOrder = orderCheck[0];

      // If oiRows is still 0, check if we need to sync order_items from parentOrder.items
      if (oiRows.length === 0) {
        let rawItems: any[] = [];
        try {
          rawItems = Array.isArray(parentOrder.items)
            ? parentOrder.items
            : JSON.parse(parentOrder.items || '[]');
        } catch {
          rawItems = [];
        }

        if (rawItems.length > 0) {
          // Sync items into order_items
          for (let idx = 0; idx < rawItems.length; idx++) {
            const it = rawItems[idx];
            const rawId = it.id ? String(it.id).trim() : '';
            const deterministicId = rawId && rawId !== 'undefined' && rawId !== '[object Object]'
              ? (rawId.startsWith('oi_') ? rawId : `oi_${parentOrder.id}_${rawId}`)
              : `oi_${parentOrder.id}_${idx}`;

            const rawProductId = String(it.productId || it.product_id || it.product || it.id || '').trim();
            let matchedProductId: string | null = null;
            if (rawProductId) {
              const [pRow]: any = await pool.query('SELECT id FROM products WHERE id = ? LIMIT 1', [rawProductId]);
              if (pRow && pRow.length > 0) {
                matchedProductId = pRow[0].id;
              }
            }

            const itemName = String(it.name || it.product_name || it.title || 'Item').trim();
            const itemPrice = typeof it.price === 'number'
              ? it.price
              : parseFloat(it.unit_price || it.price || '0') || 0;
            const itemQty = Math.max(1, parseInt(String(it.quantity || 1), 10) || 1);
            const variations = it.selectedVariations || it.selected_variations
              ? JSON.stringify(it.selectedVariations || it.selected_variations)
              : null;

            await pool.query(
              `INSERT INTO order_items (id, order_id, product_id, name, price, quantity, selected_variations, created_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, NOW())
               ON DUPLICATE KEY UPDATE
                 product_id = VALUES(product_id),
                 name = VALUES(name),
                 price = VALUES(price),
                 quantity = VALUES(quantity),
                 selected_variations = VALUES(selected_variations)`,
              [deterministicId, parentOrder.id, matchedProductId, itemName, itemPrice, itemQty, variations]
            );
          }

          // Now re-query
          const [retryRows]: any = await pool.query(
            `SELECT oi.*, p.name as catalogProductName
             FROM order_items oi
             LEFT JOIN products p ON p.id = oi.product_id
             WHERE oi.order_id = ?
               AND (
                 oi.id = ?
                 OR oi.product_id = ?
                 OR oi.id LIKE ?
               )
             LIMIT 1`,
            [cleanOrderId, cleanItemId, cleanItemId, `%_${cleanItemId}`]
          );
          oiRows = retryRows || [];

          // If still 0 and the order has exactly 1 item, use that single item!
          if (oiRows.length === 0) {
            const [singleRows]: any = await pool.query(
              `SELECT oi.*, p.name as catalogProductName
               FROM order_items oi
               LEFT JOIN products p ON p.id = oi.product_id
               WHERE oi.order_id = ? LIMIT 2`,
              [cleanOrderId]
            );
            if (singleRows && singleRows.length === 1) {
              oiRows = singleRows;
            }
          }
        }
      }
    }
  }

  // Step 1d: If still no rows found, check if cleanItemId is a productId or single item of order
  if (oiRows.length === 0 && cleanOrderId) {
    const [fallbackRows]: any = await pool.query(
      `SELECT oi.*, p.name as catalogProductName
       FROM order_items oi
       LEFT JOIN products p ON p.id = oi.product_id
       WHERE oi.order_id = ? LIMIT 1`,
      [cleanOrderId]
    );
    if (fallbackRows && fallbackRows.length === 1) {
      oiRows = fallbackRows;
    }
  }

  if (!oiRows || oiRows.length === 0) {
    return {
      eligible: false,
      reason: 'ITEM_NOT_FOUND',
      message: 'Order item does not exist.',
    };
  }

  const orderItem = oiRows[0];
  const orderId = orderItem.order_id;
  const actualOrderItemId = orderItem.id;

  // 2. Fetch order
  const [orderRows]: any = await pool.query(
    `SELECT id, customerEmail, customerName, status, deliveryConfirmed, deliveredAt
     FROM orders 
     WHERE id = ? LIMIT 1`,
    [orderId]
  );

  if (!orderRows || orderRows.length === 0) {
    return {
      eligible: false,
      reason: 'ORDER_NOT_FOUND',
      message: 'Parent order not found.',
    };
  }

  const order = orderRows[0];
  const orderEmail = (order.customerEmail || '').trim().toLowerCase();
  const userEmail = (user.email || '').trim().toLowerCase();

  // 3. Ownership Verification
  const isOwner = (
    (orderEmail !== '' && orderEmail === userEmail) ||
    user.role === 'admin' ||
    Boolean(user.is_staff) ||
    Boolean(user.is_superuser)
  );

  if (!isOwner) {
    return {
      eligible: false,
      reason: 'FORBIDDEN_NOT_OWNER',
      message: 'Forbidden: You can only review items from your own orders.',
    };
  }

  // 4. Ineligible status precedence: cancelled, canceled, refunded take precedence over delivery
  const status = String(order.status || '').toLowerCase();
  if (status === 'cancelled' || status === 'canceled' || status === 'refunded') {
    return {
      eligible: false,
      reason: 'ORDER_INELIGIBLE_STATUS',
      message: `Orders with status '${order.status}' are not eligible for review.`,
    };
  }

  // 5. Must be delivered/completed
  const isDelivered = (
    status === 'completed' ||
    status === 'delivered' ||
    order.deliveryConfirmed === true ||
    order.deliveryConfirmed === 1 ||
    String(order.deliveryConfirmed) === '1' ||
    Boolean(order.deliveredAt)
  );
  if (!isDelivered) {
    return {
      eligible: false,
      reason: 'ORDER_NOT_DELIVERED',
      message: 'You can review this product once your order has been delivered.',
    };
  }

  // 6. Check if already reviewed (check both actualOrderItemId and cleanItemId)
  const [revRows]: any = await pool.query(
    `SELECT id, rating, title, body, status, created_at 
     FROM reviews 
     WHERE order_item_id = ? OR order_item_id = ? 
     LIMIT 1`,
    [actualOrderItemId, cleanItemId]
  );

  if (revRows && revRows.length > 0) {
    return {
      eligible: false,
      reason: 'ALREADY_REVIEWED',
      message: 'You have already reviewed this item.',
      existingReview: revRows[0],
      orderItem,
      order,
    };
  }

  return {
    eligible: true,
    reason: 'ELIGIBLE',
    message: 'Eligible to review this item.',
    orderItem,
    order,
  };
}

/**
 * Creates a verified review and synchronizes product rating within an atomic transaction
 */
export async function createMysqlReview(data: {
  userId: string;
  userEmail: string;
  orderItemId: string;
  orderId?: string;
  rating: number;
  title?: string;
  body: string;
  mediaUrls?: string[];
  images?: string[];
}) {
  const rating = Math.round(Number(data.rating));
  if (rating < 1 || rating > 5) {
    throw new Error('Rating must be an integer between 1 and 5.');
  }

  const cleanTitle = sanitizeReviewPlainText(data.title || '').slice(0, 120);
  const cleanBody = sanitizeReviewPlainText(data.body || '');

  if (cleanBody.length < 10) {
    throw new Error('Review statement must be at least 10 characters long.');
  }
  if (cleanBody.length > 2000) {
    throw new Error('Review statement cannot exceed 2000 characters.');
  }

  // Check eligibility (passing optional orderId for reliable resolution)
  const eligibility = await checkMysqlReviewEligibility(
    { id: data.userId, email: data.userEmail },
    data.orderItemId,
    data.orderId
  );

  if (!eligibility.eligible) {
    const error: any = new Error(eligibility.message);
    error.code = eligibility.reason;
    error.status = eligibility.reason === 'FORBIDDEN_NOT_OWNER' ? 403 : 400;
    throw error;
  }

  const orderItem = eligibility.orderItem;
  const productId = orderItem.product_id;

  if (!productId) {
    throw new Error('Cannot review an item whose product is no longer in the catalog.');
  }

  const pool = await getDbPool();
  const conn = await pool.getConnection();

  try {
    await conn.beginTransaction();

    // Enforce one review per user per product (or per order item)
    const [existingRev]: any = await conn.query(
      `SELECT id FROM reviews 
       WHERE (order_item_id = ?) 
          OR (user_id = ? AND (product_id = ? OR productId = ?)) 
       LIMIT 1`,
      [orderItem.id, data.userId, productId, productId]
    );

    if (existingRev && existingRev.length > 0) {
      const conflictErr: any = new Error('You have already submitted a review for this product. Reviews are final once submitted.');
      conflictErr.status = 409;
      conflictErr.code = 'ALREADY_REVIEWED';
      throw conflictErr;
    }

    const revId = `rev-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const [uRows]: any = await conn.query('SELECT username, first_name, last_name, email FROM users WHERE id = ? LIMIT 1', [data.userId]);
    const u = uRows && uRows[0] ? uRows[0] : null;
    const displayName = u ? (`${u.first_name || ''} ${u.last_name || ''}`.trim() || u.username || u.email) : (data.userEmail.split('@')[0] || 'Verified Customer');

    const mediaList = Array.isArray(data.mediaUrls) && data.mediaUrls.length > 0
      ? data.mediaUrls
      : (Array.isArray(data.images) ? data.images : []);
    const mediaUrlsJson = JSON.stringify(mediaList);

    await conn.query(
      `INSERT INTO reviews (id, product_id, productId, user_id, userName, userEmail, order_item_id, rating, title, body, comment, mediaUrls, verified, status, date, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'published', CURDATE(), NOW(), NOW())`,
      [revId, productId, productId, data.userId, displayName, data.userEmail, orderItem.id, rating, cleanTitle, cleanBody, cleanBody, mediaUrlsJson]
    );

    // Atomically synchronize products.rating and products.reviewsCount
    const updatedStats = await syncProductRatingInTx(conn, productId);

    await conn.commit();

    return {
      id: revId,
      productId,
      userId: data.userId,
      orderItemId: orderItem.id,
      rating,
      title: cleanTitle,
      body: cleanBody,
      mediaUrls: mediaList,
      status: 'published',
      productRating: updatedStats.rating,
      productReviewsCount: updatedStats.reviewsCount,
    };
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

/**
 * Updates a review - BLOCKED: Reviews are final once submitted and cannot be edited
 */
export async function updateMysqlReview(
  _reviewId: string | number,
  _userId: string,
  _updates: { rating?: number; title?: string; body?: string },
  _isAdmin = false
) {
  const err: any = new Error('Reviews are final once submitted and cannot be edited.');
  err.status = 405;
}

/**
 * Deletes a review and synchronizes product rating within an atomic transaction
 */
export async function deleteMysqlReview(reviewId: string | number, userId: string, isAdmin = false) {
  const pool = await getDbPool();
  const conn = await pool.getConnection();

  try {
    await conn.beginTransaction();

    const [revRows]: any = await conn.query(
      `SELECT * FROM reviews WHERE id = ? LIMIT 1`,
      [reviewId]
    );

    if (!revRows || revRows.length === 0) {
      const err: any = new Error('Review not found.');
      err.status = 404;
      throw err;
    }

    const review = revRows[0];
    if (!isAdmin && String(review.user_id) !== String(userId)) {
      const err: any = new Error('Forbidden: You can only delete your own reviews.');
      err.status = 403;
      throw err;
    }

    await conn.query(`DELETE FROM reviews WHERE id = ?`, [reviewId]);

    // Synchronize product rating
    const updatedStats = await syncProductRatingInTx(conn, review.product_id);

    await conn.commit();

    return {
      success: true,
      deletedId: String(reviewId),
      productId: review.product_id,
      productRating: updatedStats.rating,
      productReviewsCount: updatedStats.reviewsCount,
    };
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

/**
 * Admin action to hide or publish a review, updating product rating atomically
 */
export async function adminUpdateMysqlReviewStatus(reviewId: string | number, status: 'published' | 'hidden') {
  if (status !== 'published' && status !== 'hidden') {
    throw new Error("Status must be either 'published' or 'hidden'.");
  }

  const pool = await getDbPool();
  const conn = await pool.getConnection();

  try {
    await conn.beginTransaction();

    const [revRows]: any = await conn.query(
      `SELECT * FROM reviews WHERE id = ? LIMIT 1`,
      [reviewId]
    );

    if (!revRows || revRows.length === 0) {
      const err: any = new Error('Review not found.');
      err.status = 404;
      throw err;
    }

    const review = revRows[0];
    await conn.query(
      `UPDATE reviews SET status = ?, updated_at = NOW() WHERE id = ?`,
      [status, reviewId]
    );

    // Synchronize product rating (only published reviews count)
    const updatedStats = await syncProductRatingInTx(conn, review.product_id);

    await conn.commit();

    return {
      success: true,
      reviewId: String(reviewId),
      status,
      productId: review.product_id,
      productRating: updatedStats.rating,
      productReviewsCount: updatedStats.reviewsCount,
    };
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

/**
 * Admin listing of all reviews (published & hidden) with pagination
 */
export async function getMysqlAllReviewsForAdmin(options: { status?: string; limit?: number; offset?: number } = {}) {
  const pool = await getDbPool();
  const limit = Math.max(1, Math.min(100, options.limit || 50));
  const offset = Math.max(0, options.offset || 0);

  let query = `
    SELECT r.*, p.name as productName, u.email as userEmail, u.first_name, u.last_name, u.username
    FROM reviews r
    LEFT JOIN products p ON p.id = r.product_id
    LEFT JOIN users u ON u.id = r.user_id
  `;
  const params: any[] = [];

  if (options.status) {
    query += ` WHERE r.status = ?`;
    params.push(options.status);
  }

  query += ` ORDER BY r.created_at DESC LIMIT ? OFFSET ?`;
  params.push(limit, offset);

  const [rows]: any = await pool.query(query, params);
  const [cntRes]: any = await pool.query(`SELECT COUNT(*) as total FROM reviews`);

  return {
    total: Number(cntRes[0]?.total || 0),
    reviews: rows || [],
  };
}

/**
 * Fetch per-item review status for orders list using a 2nd query (merged in code)
 * Prevents multiplying order rows in queries (Requirement 12).
 */
export async function getMysqlOrderItemsWithReviews(orderIds: string[]): Promise<Map<string, any[]>> {
  const map = new Map<string, any[]>();
  if (!orderIds || orderIds.length === 0) return map;

  const pool = await getDbPool();

  // Query 1: Get order_items
  let items: any[] = [];
  try {
    const [dbItems]: any = await pool.query(
      `SELECT * FROM order_items WHERE order_id IN (?) ORDER BY order_id, id ASC`,
      [orderIds]
    );
    items = dbItems || [];
  } catch (err) {
    console.warn('[MySQL] Could not query order_items:', err);
  }

  // Collect item IDs and order prefixes to query reviews defensively
  const itemIds = items.map((it: any) => String(it.id));
  for (const it of items) {
    const oid = String(it.order_id);
    const prodId = String(it.product_id || it.productId || '');
    if (prodId) {
      itemIds.push(prodId);
      itemIds.push(`oi_${oid}_${prodId}`);
    }
  }

  // Query 2: Get reviews for these item IDs and order prefixes
  let reviews: any[] = [];
  try {
    const likeClauses = orderIds.map(() => 'order_item_id LIKE ?').join(' OR ');
    const likeParams = orderIds.map((oid) => `oi_${oid}_%`);

    let query = `SELECT id, product_id, productId, order_item_id, rating, title, body, status, userEmail, user_id, created_at FROM reviews WHERE `;
    const params: any[] = [];

    if (itemIds.length > 0) {
      query += `(order_item_id IN (?) OR (${likeClauses}))`;
      params.push(itemIds, ...likeParams);
    } else {
      query += `(${likeClauses})`;
      params.push(...likeParams);
    }

    const [revRows]: any = await pool.query(query, params);
    reviews = revRows || [];
  } catch (revErr) {
    console.warn('[MySQL] Could not query reviews for order items:', revErr);
  }

  const reviewsList = reviews || [];

  // Merge in memory
  for (const it of items) {
    const oid = String(it.order_id);
    const existing = map.get(oid) || [];
    const prodId = String(it.product_id || it.productId || '');
    const itemId = String(it.id);

    // Find matching review by ID, prefix, or product ID
    const rev = reviewsList.find((r: any) => {
      const rItemId = String(r.order_item_id || '');
      const rProdId = String(r.product_id || r.productId || '');
      return (
        rItemId === itemId ||
        rItemId === `oi_${oid}_${prodId}` ||
        rItemId === `oi_${oid}_${itemId}` ||
        (prodId && rItemId === prodId) ||
        (prodId && rItemId.startsWith(`oi_${oid}_`) && rItemId.endsWith(`_${prodId}`)) ||
        (prodId && rProdId === prodId && rItemId.startsWith(`oi_${oid}_`))
      );
    });

    const hasReviewed = Boolean(rev);
    existing.push({
      ...it,
      hasReview: hasReviewed,
      hasReviewed,
      reviewId: rev ? String(rev.id) : null,
      rating: rev ? Number(rev.rating) : null,
      review: rev ? {
        id: String(rev.id),
        productId: rev.product_id || rev.productId,
        orderItemId: rev.order_item_id,
        rating: Number(rev.rating),
        title: rev.title,
        body: rev.body,
        status: rev.status,
        createdAt: rev.created_at,
      } : null,
    });
    map.set(oid, existing);
  }

  return map;
}

/**
 * Enriches a list of orders with per-item review state and order-level unreviewedCount
 * Uses a single batch query on order_items + reviews, never one query per order.
 */
export async function enrichOrdersWithReviewEligibility(orders: any[]): Promise<any[]> {
  if (!orders || !Array.isArray(orders) || orders.length === 0) return [];
  const orderIds = orders.map((o: any) => String(o.id)).filter(Boolean);
  if (orderIds.length === 0) return orders;

  const pool = await getDbPool();
  const itemsMap = await getMysqlOrderItemsWithReviews(orderIds);

  // Also query reviews by order prefix or customer email for orders with fallback JSON items
  let fallbackReviews: any[] = [];
  try {
    const emails = orders.map((o: any) => (o.customerEmail || o.customer_email || '').toLowerCase().trim()).filter(Boolean);
    const likeClauses = orderIds.map(() => 'order_item_id LIKE ?').join(' OR ');
    const params: any[] = orderIds.map((oid) => `oi_${oid}_%`);

    let query = `SELECT id, product_id, productId, order_item_id, rating, title, body, status, userEmail, user_id, created_at FROM reviews WHERE (${likeClauses})`;
    if (emails.length > 0) {
      query += ` OR userEmail IN (?)`;
      params.push(emails);
    }

    const [rows]: any = await pool.query(query, params);
    fallbackReviews = rows || [];
  } catch (err) {
    console.warn('[MySQL] Could not query fallback reviews for orders:', err);
  }

  return orders.map((order: any) => {
    const oid = String(order.id);
    const dbItems = itemsMap.get(oid);
    const orderEmail = (order.customerEmail || order.customer_email || '').toLowerCase().trim();

    const isDelivered = (
      order.status === 'delivered' ||
      order.status === 'completed' ||
      order.deliveryConfirmed === true ||
      order.deliveryConfirmed === 1 ||
      order.delivery_confirmed === true ||
      order.delivery_confirmed === 1
    ) && order.status !== 'cancelled' && order.status !== 'refunded';

    let enrichedItems: any[] = [];
    if (dbItems && dbItems.length > 0) {
      enrichedItems = dbItems.map((item: any) => {
        const canReview = Boolean(isDelivered && !item.hasReviewed && (item.product_id || item.productId));
        return {
          ...item,
          productId: item.product_id || item.productId,
          name: item.product_name || item.name,
          canReview,
        };
      });
    } else {
      // Fallback to legacy JSON items array if no order_items rows exist
      const rawItems = Array.isArray(order.items)
        ? order.items
        : typeof order.items === 'string'
        ? (() => { try { return JSON.parse(order.items); } catch { return []; } })()
        : [];

      enrichedItems = rawItems.map((item: any, idx: number) => {
        const prodId = String(item.productId || item.product_id || item.id || '');
        const rawItemId = item.id ? String(item.id).trim() : '';
        const effectiveId = rawItemId && rawItemId !== 'undefined' && rawItemId !== '[object Object]'
          ? (rawItemId.startsWith('oi_') ? rawItemId : `oi_${oid}_${rawItemId}`)
          : `oi_${oid}_${idx}`;

        // Look for matching review in fallbackReviews
        const rev = fallbackReviews.find((r: any) => {
          const rItemId = String(r.order_item_id || '');
          const rProdId = String(r.product_id || r.productId || '');
          const rEmail = (r.userEmail || '').toLowerCase().trim();
          return (
            rItemId === effectiveId ||
            rItemId === rawItemId ||
            rItemId === `oi_${oid}_${prodId}` ||
            rItemId === `oi_${oid}_${idx}` ||
            (prodId && rItemId.startsWith(`oi_${oid}_`) && rItemId.endsWith(`_${prodId}`)) ||
            (prodId && (rItemId === prodId || rProdId === prodId) && (rItemId.startsWith(`oi_${oid}_`) || (orderEmail && rEmail === orderEmail)))
          );
        });

        const hasReviewed = Boolean(rev);
        const canReview = Boolean(isDelivered && !hasReviewed && prodId);

        return {
          ...item,
          id: effectiveId,
          productId: prodId,
          name: item.name || item.product_name,
          canReview,
          hasReviewed,
          hasReview: hasReviewed,
          reviewId: rev ? String(rev.id) : null,
          rating: rev ? Number(rev.rating) : null,
          review: rev ? {
            id: String(rev.id),
            productId: rev.product_id || rev.productId,
            orderItemId: rev.order_item_id,
            rating: Number(rev.rating),
            title: rev.title,
            body: rev.body,
            status: rev.status,
            createdAt: rev.created_at,
          } : null,
        };
      });
    }

    const reviewedCount = enrichedItems.filter((it: any) => it.hasReviewed || it.hasReview || it.reviewId).length;
    const hasReviewed = reviewedCount > 0;
    const allReviewed = enrichedItems.length > 0 && enrichedItems.every((it: any) => it.hasReviewed || it.hasReview || it.reviewId);
    const unreviewedCount = isDelivered
      ? enrichedItems.filter((it: any) => it.canReview).length
      : 0;

    return {
      ...order,
      items: enrichedItems,
      hasReviewed,
      allReviewed,
      reviewedCount,
      unreviewedCount,
    };
  });
}

/**
 * Updates marketing email opt-out status for a user by email
 */
export async function setMysqlMarketingEmailOptOut(email: string, optOut: boolean): Promise<boolean> {
  const pool = await getDbPool();
  const cleanEmail = (email || '').trim().toLowerCase();
  const [result]: any = await pool.query(
    `UPDATE users SET marketing_emails_opt_out = ?, updated_at = NOW() WHERE LOWER(email) = ?`,
    [optOut ? 1 : 0, cleanEmail]
  );
  return (result?.affectedRows || 0) > 0;
}

/**
 * Updates marketing email opt-out status for a user by user ID
 */
export async function setMysqlMarketingEmailOptOutByUserId(userId: string, optOut: boolean): Promise<boolean> {
  const pool = await getDbPool();
  const [result]: any = await pool.query(
    `UPDATE users SET marketing_emails_opt_out = ?, updated_at = NOW() WHERE id = ?`,
    [optOut ? 1 : 0, userId]
  );
  return (result?.affectedRows || 0) > 0;
}

/**
 * Checks if a user has opted out of marketing emails
 */
export async function isMysqlUserOptedOutOfMarketing(email: string): Promise<boolean> {
  const pool = await getDbPool();
  const cleanEmail = (email || '').trim().toLowerCase();
  const [rows]: any = await pool.query(
    `SELECT marketing_emails_opt_out FROM users WHERE LOWER(email) = ? LIMIT 1`,
    [cleanEmail]
  );
  if (!rows || rows.length === 0) return false;
  return Boolean(rows[0].marketing_emails_opt_out);
}


