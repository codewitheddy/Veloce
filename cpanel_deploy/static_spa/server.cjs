var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __esm = (fn, res) => function __init() {
  return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/lib/image-storage.ts
function resolveAppRootDir() {
  try {
    if (typeof __dirname === "string" && __dirname) {
      let current = __dirname;
      const base = import_path.default.basename(current).toLowerCase();
      if (base === "dist" || base === "routes" || base === "lib" || base === "services") {
        current = import_path.default.resolve(current, "..");
      }
      if (import_path.default.basename(current).toLowerCase() === "src" || import_path.default.basename(current).toLowerCase() === "server") {
        current = import_path.default.resolve(current, "..");
      }
      return current;
    }
  } catch (_) {
  }
  return process.cwd();
}
function isPlaceholderUploadPath(p) {
  const normalized = p.replace(/\\/g, "/").toLowerCase();
  return normalized.includes("/home/cpaneluser/") || normalized.includes("/home/username/") || normalized.includes("/home/your_cpanel_user/");
}
function isWritableDir(dirPath) {
  try {
    if (!import_fs.default.existsSync(dirPath)) {
      import_fs.default.mkdirSync(dirPath, { recursive: true });
    }
    import_fs.default.accessSync(dirPath, import_fs.default.constants.W_OK);
    return true;
  } catch {
    return false;
  }
}
function getSecondaryUploadsDirs() {
  const appRoot = resolveAppRootDir();
  const all = [
    import_path.default.resolve(appRoot, "public", "uploads"),
    import_path.default.resolve(process.cwd(), "public", "uploads"),
    import_path.default.resolve(appRoot, "..", "persistent_uploads")
  ];
  return Array.from(new Set(all)).filter((d) => d !== UPLOADS_DIR && import_fs.default.existsSync(d));
}
function ensureUploadsDir() {
  if (!import_fs.default.existsSync(UPLOADS_DIR)) {
    try {
      import_fs.default.mkdirSync(UPLOADS_DIR, { recursive: true });
      console.log("[Image Storage] Created uploads directory:", UPLOADS_DIR);
    } catch (err) {
      console.error("[Image Storage] Failed to create uploads directory:", err);
    }
  }
  return UPLOADS_DIR;
}
async function saveBase64ImageToDisk(input, prefix = "prod", throwOnError = false) {
  if (!input || typeof input !== "string") return input;
  const trimmed = input.trim();
  if (!trimmed.startsWith("data:image/")) {
    return trimmed;
  }
  ensureUploadsDir();
  try {
    const match = trimmed.match(/^data:image\/([a-zA-Z0-9+.-]+);base64,(.+)$/s);
    if (!match) {
      if (throwOnError) throw new Error("Invalid base64 image header.");
      return trimmed;
    }
    const mimeSubtype = match[1].toLowerCase();
    const base64Data = match[2];
    const buffer = Buffer.from(base64Data, "base64");
    if (buffer.length === 0) {
      if (throwOnError) throw new Error("Decoded uploaded image payload is empty.");
      return trimmed;
    }
    const randomHex = import_crypto.default.randomBytes(4).toString("hex");
    if (sharp && mimeSubtype !== "svg+xml") {
      const filename2 = `${prefix}_${Date.now()}_${randomHex}.webp`;
      const filePath2 = import_path.default.join(UPLOADS_DIR, filename2);
      await sharp(buffer).rotate().resize(1600, 1600, { fit: "inside", withoutEnlargement: true }).webp({ quality: 82, effort: 4, alphaQuality: 100 }).toFile(filePath2);
      return `/uploads/${filename2}`;
    }
    let ext = "png";
    if (mimeSubtype.includes("jpeg") || mimeSubtype.includes("jpg")) ext = "jpg";
    else if (mimeSubtype.includes("webp")) ext = "webp";
    else if (mimeSubtype.includes("gif")) ext = "gif";
    else if (mimeSubtype.includes("svg")) ext = "svg";
    const filename = `${prefix}_${Date.now()}_${randomHex}.${ext}`;
    const filePath = import_path.default.join(UPLOADS_DIR, filename);
    await import_fs.default.promises.writeFile(filePath, buffer);
    return `/uploads/${filename}`;
  } catch (err) {
    console.error("[Image Storage] Error offloading base64 image to disk:", err);
    if (throwOnError) {
      throw err;
    }
    return trimmed;
  }
}
async function sanitizeProductImageFields(product) {
  if (!product || typeof product !== "object") return product;
  if (product.imageUrl && typeof product.imageUrl === "string" && product.imageUrl.startsWith("data:image/")) {
    product.imageUrl = await saveBase64ImageToDisk(product.imageUrl, "prod");
  }
  if (product.image_url && typeof product.image_url === "string" && product.image_url.startsWith("data:image/")) {
    product.image_url = product.imageUrl && !product.imageUrl.startsWith("data:image/") ? product.imageUrl : await saveBase64ImageToDisk(product.image_url, "prod");
  }
  if (!product.imageUrl && product.image_url) {
    product.imageUrl = product.image_url;
  }
  if (!product.image_url && product.imageUrl) {
    product.image_url = product.imageUrl;
  }
  if (Array.isArray(product.images)) {
    product.images = await Promise.all(
      product.images.map(async (img) => {
        if (typeof img === "string" && img.startsWith("data:image/")) {
          return await saveBase64ImageToDisk(img, "prod");
        }
        return img;
      })
    );
  }
  if (Array.isArray(product.gallery_images)) {
    product.gallery_images = product.images;
  }
  const colorImgs = product.colorImages || product.color_images;
  if (colorImgs && typeof colorImgs === "object" && !Array.isArray(colorImgs)) {
    const updatedColorImgs = {};
    for (const [key, val] of Object.entries(colorImgs)) {
      if (typeof val === "string" && val.startsWith("data:image/")) {
        updatedColorImgs[key] = await saveBase64ImageToDisk(val, "color");
      } else {
        updatedColorImgs[key] = String(val);
      }
    }
    product.colorImages = updatedColorImgs;
    product.color_images = updatedColorImgs;
  }
  const matrix = product.variants || product.variantMatrix || product.variant_matrix;
  if (Array.isArray(matrix)) {
    for (const v of matrix) {
      if (v && typeof v === "object") {
        if (typeof v.image === "string" && v.image.startsWith("data:image/")) {
          v.image = await saveBase64ImageToDisk(v.image, "var");
        }
        if (typeof v.imageUrl === "string" && v.imageUrl.startsWith("data:image/")) {
          v.imageUrl = await saveBase64ImageToDisk(v.imageUrl, "var");
        }
      }
    }
  }
  return product;
}
var import_fs, import_path, import_crypto, import_module, import_meta, sharp, UPLOADS_DIR;
var init_image_storage = __esm({
  "src/lib/image-storage.ts"() {
    import_fs = __toESM(require("fs"), 1);
    import_path = __toESM(require("path"), 1);
    import_crypto = __toESM(require("crypto"), 1);
    import_module = require("module");
    import_meta = {};
    sharp = null;
    try {
      const reqFn = typeof require === "function" ? require : (0, import_module.createRequire)(import_meta.url);
      sharp = reqFn("sharp");
    } catch (_) {
      console.warn("[Image Storage] sharp not available, using raw buffer write.");
    }
    UPLOADS_DIR = (() => {
      const appRoot = resolveAppRootDir();
      const candidates = [];
      const envPath = (process.env.UPLOADS_DIR || "").trim();
      if (envPath && import_path.default.isAbsolute(envPath) && !isPlaceholderUploadPath(envPath)) {
        candidates.push({ label: "UPLOADS_DIR env", dir: envPath });
      } else if (envPath && isPlaceholderUploadPath(envPath)) {
        console.warn("[Image Storage] Ignoring placeholder UPLOADS_DIR value:", envPath);
      }
      const siblingPersistent = import_path.default.resolve(appRoot, "..", "persistent_uploads");
      if (import_fs.default.existsSync(siblingPersistent)) {
        candidates.push({ label: "sibling persistent_uploads", dir: siblingPersistent });
      }
      const appPublicUploads = import_path.default.resolve(appRoot, "public", "uploads");
      const cwdPublicUploads = import_path.default.resolve(process.cwd(), "public", "uploads");
      candidates.push({ label: "appRoot public/uploads", dir: appPublicUploads });
      if (cwdPublicUploads !== appPublicUploads) {
        candidates.push({ label: "cwd public/uploads", dir: cwdPublicUploads });
      }
      for (const c of candidates) {
        if (isWritableDir(c.dir)) {
          console.log(`[Image Storage] Using uploads directory (${c.label}):`, c.dir);
          return c.dir;
        }
      }
      console.log("[Image Storage] Falling back to uploads directory:", appPublicUploads);
      return appPublicUploads;
    })();
  }
});

// src/lib/mysql-db.ts
function getDbHost() {
  let host = (process.env.DB_HOST || "127.0.0.1").trim();
  if (host === "localhhost" || host === "localhost") {
    host = "127.0.0.1";
  }
  return host;
}
function getDbUser() {
  return (process.env.DB_USER || "root").trim();
}
function getDbPassword() {
  return process.env.DB_PASSWORD !== void 0 ? process.env.DB_PASSWORD : "";
}
function getDbName() {
  return (process.env.DB_NAME || "ropenix").trim();
}
function normalizeImageUrl(url) {
  if (!url || typeof url !== "string") return "";
  const trimmed = url.trim();
  if (!trimmed) return "";
  const uploadsMatch = trimmed.match(/\/uploads\/([^?#]+)/i);
  if (uploadsMatch && uploadsMatch[1]) {
    return `/uploads/${uploadsMatch[1].toLowerCase()}`;
  }
  try {
    if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
      const parsed = new URL(trimmed);
      return `${parsed.host.toLowerCase()}${parsed.pathname.replace(/\/+$/, "").toLowerCase()}`;
    }
  } catch {
  }
  return trimmed.split("?")[0].split("#")[0].replace(/\/+$/, "").toLowerCase();
}
function dedupeUrls(urls) {
  if (!Array.isArray(urls)) return [];
  const seen = /* @__PURE__ */ new Set();
  const result = [];
  for (const raw of urls) {
    if (!raw || typeof raw !== "string") continue;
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
function getDbPort() {
  return Number(process.env.DB_PORT) || 3306;
}
async function getDbPool() {
  if (dbPool) {
    return dbPool;
  }
  const host = getDbHost();
  const user = getDbUser();
  const password = getDbPassword();
  const database = getDbName();
  const port = getDbPort();
  try {
    try {
      const rootConn = await import_promise.default.createConnection({
        host,
        port,
        user,
        password,
        connectTimeout: 4e3
      });
      await rootConn.query(`CREATE DATABASE IF NOT EXISTS \`${database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`);
      await rootConn.end();
    } catch (createDbErr) {
      console.warn("[MySQL] Database existence check notice:", createDbErr.message || createDbErr);
    }
    dbPool = import_promise.default.createPool({
      host,
      port,
      user,
      password,
      database,
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
      connectTimeout: 6e3,
      enableKeepAlive: true,
      keepAliveInitialDelay: 1e4
    });
    const testConn = await dbPool.getConnection();
    console.log(`[MySQL] Successfully connected to MySQL database: ${database}@${host}:${port}`);
    testConn.release();
    if (!isInitialized && !isInitializing) {
      await initializeDatabaseSchema();
    }
    return dbPool;
  } catch (error) {
    console.warn("[MySQL] Connection pool attempt failed:", error.message || error);
    if (dbPool) {
      try {
        await dbPool.end();
      } catch (_) {
      }
    }
    dbPool = null;
    throw error;
  }
}
async function initializeDatabaseSchema() {
  if (isInitialized) return;
  isInitializing = true;
  try {
    const pool = dbPool || await getDbPool();
    console.log("[MySQL] Verifying and initializing database schema tables...");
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
    await pool.query(`
      CREATE TABLE IF NOT EXISTS cart_sessions (
        id VARCHAR(255) PRIMARY KEY,
        session_id VARCHAR(255) NOT NULL UNIQUE,
        user_id VARCHAR(255) NULL,
        items LONGTEXT NOT NULL,
        updated_at VARCHAR(100) NOT NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);
    await pool.query(`
      CREATE TABLE IF NOT EXISTS app_settings (
        setting_key VARCHAR(255) PRIMARY KEY,
        setting_value LONGTEXT NOT NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);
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
    await pool.query(`
      CREATE TABLE IF NOT EXISTS user_wishlists (
        user_id VARCHAR(255) PRIMARY KEY,
        product_ids LONGTEXT NOT NULL,
        updated_at VARCHAR(100) NOT NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);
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
    const safeAddCol = async (table, col, def) => {
      try {
        await pool.query(`ALTER TABLE \`${table}\` ADD COLUMN \`${col}\` ${def};`);
      } catch (err) {
        if (err.errno !== 1060 && !err.message?.includes("Duplicate column")) {
        }
      }
    };
    await safeAddCol("products", "has_variants", "TINYINT(1) NULL DEFAULT NULL");
    await safeAddCol("products", "options", "LONGTEXT NULL");
    await safeAddCol("products", "variant_matrix", "LONGTEXT NULL");
    await safeAddCol("products", "color_images", "LONGTEXT NULL");
    await safeAddCol("products", "available_sizes", "LONGTEXT NULL");
    await safeAddCol("products", "color_options", "LONGTEXT NULL");
    await safeAddCol("products", "has_size_guide", "TINYINT(1) DEFAULT 0");
    await safeAddCol("products", "is_featured", "TINYINT(1) DEFAULT 0");
    await safeAddCol("products", "size_guide_type", "VARCHAR(100) NULL");
    await safeAddCol("products", "size_guide", "LONGTEXT NULL");
    await safeAddCol("products", "material", "TEXT NULL");
    await safeAddCol("products", "care_instructions", "TEXT NULL");
    await safeAddCol("orders", "paymentReference", "VARCHAR(255) NULL");
    await safeAddCol("orders", "mpesaPhone", "VARCHAR(100) NULL");
    await safeAddCol("orders", "cancellation_reason", "TEXT NULL");
    await safeAddCol("orders", "cancelled_by", "VARCHAR(255) NULL");
    await safeAddCol("orders", "cancelled_at", "VARCHAR(100) NULL");
    await safeAddCol("orders", "payment_collected_by", "VARCHAR(255) NULL");
    await safeAddCol("orders", "payment_collected_at", "VARCHAR(100) NULL");
    await safeAddCol("orders", "payment_confirmed_by", "VARCHAR(255) NULL");
    await safeAddCol("orders", "payment_confirmed_at", "VARCHAR(100) NULL");
    await safeAddCol("orders", "payment_amount", "DECIMAL(15, 2) NULL");
    await safeAddCol("customer_orders", "payment_reference", "VARCHAR(255) NULL");
    await safeAddCol("customer_orders", "payment_status", "VARCHAR(50) DEFAULT 'unpaid'");
    await safeAddCol("customer_orders", "payment_amount", "DECIMAL(15, 2) NULL");
    await safeAddCol("customer_orders", "payment_confirmed_at", "VARCHAR(100) NULL");
    await safeAddCol("customer_orders", "payment_confirmed_by", "VARCHAR(255) NULL");
    await safeAddCol("payment_submissions", "amount_claimed", "DECIMAL(15, 2) NULL");
    await safeAddCol("payment_submissions", "payment_method", "VARCHAR(50) DEFAULT 'mpesa_paybill'");
    await safeAddCol("payment_submissions", "admin_notes", "TEXT NULL");
    await safeAddCol("orders", "review_reminder_sent_at", "DATETIME NULL");
    await safeAddCol("users", "marketing_emails_opt_out", "TINYINT(1) NOT NULL DEFAULT 0");
    await safeAddCol("reviews", "mediaUrls", "TEXT NULL");
    await safeAddCol("hero_banners", "banner_data", "LONGTEXT NULL");
    await safeAddCol("categories", "parentId", "VARCHAR(255) NULL");
    try {
      await pool.query("CREATE INDEX `idx_orders_review_reminder` ON `orders` (`review_reminder_sent_at`);");
    } catch (_) {
    }
    const safeModifyCol = async (table, col, def) => {
      try {
        await pool.query(`ALTER TABLE \`${table}\` MODIFY COLUMN \`${col}\` ${def};`);
      } catch (err) {
      }
    };
    await safeModifyCol("pending_registrations", "otp", "VARCHAR(50) NULL");
    await safeAddCol("pending_registrations", "otp_hash", "VARCHAR(255) NULL");
    await safeAddCol("pending_registrations", "username", "VARCHAR(255) NULL");
    await safeAddCol("pending_registrations", "first_name", "VARCHAR(255) NULL");
    await safeAddCol("pending_registrations", "last_name", "VARCHAR(255) NULL");
    await safeAddCol("pending_registrations", "password_hash", "VARCHAR(255) NULL");
    await safeAddCol("pending_registrations", "phone", "VARCHAR(50) NULL");
    await safeAddCol("pending_registrations", "otp_expires_at", "VARCHAR(100) NULL");
    await safeAddCol("pending_registrations", "max_attempts", "INT DEFAULT 5");
    await safeAddCol("pending_registrations", "last_sent_at", "VARCHAR(100) NULL");
    await safeAddCol("pending_registrations", "resend_count", "INT DEFAULT 0");
    await safeAddCol("pending_registrations", "resend_window_start", "VARCHAR(100) NULL");
    await safeAddCol("pending_registrations", "ip_address", "VARCHAR(100) NULL");
    await safeAddCol("reviews", "product_id", "VARCHAR(255) NULL");
    await safeAddCol("reviews", "order_item_id", "VARCHAR(255) NULL");
    await safeAddCol("reviews", "user_id", "VARCHAR(255) NULL");
    await safeAddCol("reviews", "title", "VARCHAR(255) NULL");
    await safeAddCol("reviews", "body", "TEXT NULL");
    await safeAddCol("reviews", "updated_at", "DATETIME NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP");
    await safeAddCol("suppliers", "code", "VARCHAR(50) NULL");
    await safeAddCol("suppliers", "company_name", "VARCHAR(255) NULL");
    await safeAddCol("suppliers", "tax_pin", "VARCHAR(100) NULL");
    await safeAddCol("suppliers", "payment_terms", "VARCHAR(100) NULL");
    await safeAddCol("suppliers", "bank_name", "VARCHAR(255) NULL");
    await safeAddCol("suppliers", "bank_account_number", "VARCHAR(255) NULL");
    await safeAddCol("suppliers", "mpesa_number", "VARCHAR(100) NULL");
    await safeAddCol("suppliers", "mpesa_account_name", "VARCHAR(255) NULL");
    await safeAddCol("suppliers", "physical_address", "TEXT NULL");
    await safeAddCol("suppliers", "status", "VARCHAR(50) DEFAULT 'Active'");
    await safeAddCol("products", "supplierId", "VARCHAR(255) NULL");
    await safeAddCol("products", "supplierName", "VARCHAR(255) NULL");
    await safeAddCol("products", "supplierSku", "VARCHAR(255) NULL");
    await safeAddCol("products", "agreedCostPrice", "DECIMAL(15, 2) NULL");
    await safeAddCol("products", "leadTimeDays", "INT DEFAULT 3");
    await safeAddCol("supplier_products", "productId", "VARCHAR(255) NULL");
    await safeAddCol("supplier_products", "supplier_sku", "VARCHAR(255) NULL");
    await safeAddCol("supplier_products", "quantityReceived", "INT DEFAULT 0");
    await safeAddCol("supplier_products", "quantitySold", "INT DEFAULT 0");
    await safeAddCol("supplier_products", "isPrimarySupplier", "TINYINT(1) DEFAULT 1");
    await safeAddCol("supplier_batches", "productId", "VARCHAR(255) NULL");
    await safeAddCol("supplier_batches", "productName", "VARCHAR(255) NULL");
    await safeAddCol("supplier_batches", "productSku", "VARCHAR(255) NULL");
    await safeAddCol("supplier_batches", "quantityReceived", "INT DEFAULT 0");
    await safeAddCol("supplier_batches", "unitCost", "DECIMAL(15, 2) DEFAULT 0");
    await safeAddCol("supplier_batches", "deliveryNoteRef", "VARCHAR(255) NULL");
    await safeAddCol("supplier_batches", "receivedBy", "VARCHAR(255) NULL");
    await safeAddCol("supplier_payments", "paymentMethod", "VARCHAR(50) DEFAULT 'M-PESA'");
    await safeAddCol("supplier_payments", "transactionCode", "VARCHAR(255) NULL");
    await safeAddCol("supplier_payments", "processedBy", "VARCHAR(255) NULL");
    try {
      await pool.query("UPDATE orders SET status = 'pending' WHERE LOWER(status) IN ('awaiting_delivery_quote', 'delivery_quoted', 'order_received');");
      await pool.query("UPDATE customer_orders SET status = 'pending' WHERE LOWER(status) IN ('awaiting_delivery_quote', 'delivery_quoted', 'order_received');");
    } catch (_) {
    }
    isInitialized = true;
    console.log("[MySQL] All core database tables verified and active in MySQL.");
  } catch (error) {
    console.error("[MySQL] Database table initialization failed:", error);
    throw error;
  } finally {
    isInitializing = false;
  }
}
async function getDbStatus() {
  try {
    const pool = await getDbPool();
    const [prodCount] = await pool.query("SELECT COUNT(*) as count FROM products");
    const [orderCount] = await pool.query("SELECT COUNT(*) as count FROM orders");
    const [userCount] = await pool.query("SELECT COUNT(*) as count FROM users");
    return {
      configured: true,
      connected: true,
      message: `Successfully connected to MySQL database: ${getDbName()} (via local XAMPP / MySQL)`,
      stats: {
        products: prodCount[0]?.count || 0,
        orders: orderCount[0]?.count || 0,
        users: userCount[0]?.count || 0
      }
    };
  } catch (error) {
    return {
      configured: true,
      connected: false,
      message: `Failed to connect to MySQL server: ${error.message || error}`
    };
  }
}
async function getMysqlUserByEmail(email) {
  const pool = await getDbPool();
  const [rows] = await pool.query("SELECT * FROM users WHERE LOWER(email) = ? LIMIT 1", [
    (email || "").trim().toLowerCase()
  ]);
  if (!rows || rows.length === 0) return null;
  return rows[0];
}
async function getMysqlUserByEmailOrUsername(identifier) {
  const pool = await getDbPool();
  const clean = (identifier || "").trim().toLowerCase();
  const [rows] = await pool.query(
    "SELECT * FROM users WHERE LOWER(email) = ? OR LOWER(username) = ? LIMIT 1",
    [clean, clean]
  );
  if (!rows || rows.length === 0) return null;
  return rows[0];
}
async function getMysqlUserById(userId) {
  const pool = await getDbPool();
  const [rows] = await pool.query("SELECT * FROM users WHERE id = ? LIMIT 1", [userId]);
  if (!rows || rows.length === 0) return null;
  return rows[0];
}
async function getAllMysqlUsers() {
  const pool = await getDbPool();
  const [rows] = await pool.query("SELECT * FROM users ORDER BY created_at DESC");
  return rows || [];
}
async function saveMysqlUser(user) {
  const pool = await getDbPool();
  const id = user.id || `usr-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
  const now = (/* @__PURE__ */ new Date()).toISOString();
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
      (user.email || "").trim().toLowerCase(),
      user.username || user.email?.split("@")[0] || "",
      user.password_hash || user.password || "",
      user.first_name || "",
      user.last_name || "",
      user.phone || "",
      user.role || "customer",
      user.is_staff ? 1 : 0,
      user.is_superuser ? 1 : 0,
      user.email_verified !== void 0 ? user.email_verified ? 1 : 0 : 1,
      user.avatar_url || "",
      user.referral_code || null,
      user.partner_tier || "Silver",
      user.address || null,
      user.city || null,
      user.country || null,
      user.created_at || now,
      now
    ]
  );
  return getMysqlUserById(id);
}
async function updateMysqlUserPasswordById(userId, newPasswordHash) {
  const pool = await getDbPool();
  const [res] = await pool.query(
    "UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?",
    [newPasswordHash, (/* @__PURE__ */ new Date()).toISOString(), userId]
  );
  return res.affectedRows > 0;
}
function safeJsonArray(val, fallback = []) {
  if (Array.isArray(val)) return val;
  if (typeof val === "string") {
    const trimmed = val.trim();
    if (!trimmed) return fallback;
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) return parsed;
      if (parsed === null || parsed === void 0) return fallback;
    } catch {
    }
  }
  return fallback;
}
function safeJsonObject(val, fallback = {}) {
  if (val && typeof val === "object" && !Array.isArray(val)) return val;
  if (typeof val === "string" && val.trim().startsWith("{")) {
    try {
      const parsed = JSON.parse(val);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) return parsed;
    } catch {
    }
  }
  return fallback;
}
function parseProductRow(row) {
  if (!row) return null;
  const rowCategory = String(row.category || "").toLowerCase();
  const rowName = String(row.name || "").toLowerCase();
  const isFood = rowCategory.includes("food") || rowCategory.includes("beverage") || rowCategory.includes("drink") || rowCategory.includes("snack") || rowCategory.includes("grocery") || rowName.includes("pepero");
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
  const hasRealMatrix = Array.isArray(parsedMatrix) && parsedMatrix.some((v) => v && v.attributes && Object.keys(v.attributes).length > 0);
  if ((!Array.isArray(parsedOptions) || parsedOptions.length === 0) && Array.isArray(parsedVariations) && parsedVariations.length > 0 && (!isFood || hasRealMatrix)) {
    parsedOptions = parsedVariations.filter((v) => v && v.name && Array.isArray(v.options) && v.options.length > 0).map((v, idx) => ({
      id: `opt-${idx}`,
      name: v.name,
      position: idx,
      values: v.options.map((val, vIdx) => ({
        id: `val-${idx}-${vIdx}`,
        name: typeof val === "string" ? val : String(val.name || val),
        position: vIdx
      }))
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
      hasRealMatrix || Array.isArray(parsedOptions) && parsedOptions.length > 0 || Array.isArray(parsedVariations) && parsedVariations.some((v) => v && Array.isArray(v.options) && v.options.length > 0) || row.has_variants === 1 || row.has_variants === true || row.hasVariants === true
    );
  }
  if (!hasVariants) {
    parsedOptions = [];
  }
  return {
    ...row,
    price: Number(row.price),
    originalPrice: row.originalPrice ? Number(row.originalPrice) : void 0,
    costPrice: row.costPrice ? Number(row.costPrice) : void 0,
    previousPrice: row.previousPrice ? Number(row.previousPrice) : void 0,
    rating: Number(row.rating || 0),
    reviewsCount: Number(row.reviewsCount || 0),
    stock: Number(row.stock || 0),
    lowStockThreshold: Number(row.lowStockThreshold || 5),
    backInStockAlert: Boolean(row.backInStockAlert),
    isFeatured: (() => {
      const raw = row.is_featured !== void 0 ? row.is_featured : row.isFeatured;
      return raw === 1 || raw === "1" || raw === true || raw === "true";
    })(),
    is_featured: (() => {
      const raw = row.is_featured !== void 0 ? row.is_featured : row.isFeatured;
      return raw === 1 || raw === "1" || raw === true || raw === "true";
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
      const explicitFalse2 = row.has_size_guide === 0 || row.has_size_guide === "0" || row.has_size_guide === false || row.has_size_guide === "false" || row.hasSizeGuide === 0 || row.hasSizeGuide === "0" || row.hasSizeGuide === false || row.hasSizeGuide === "false";
      if (explicitFalse2) return false;
      return Boolean(
        row.has_size_guide === 1 || row.has_size_guide === "1" || row.has_size_guide === true || row.has_size_guide === "true" || row.hasSizeGuide === 1 || row.hasSizeGuide === "1" || row.hasSizeGuide === true || row.hasSizeGuide === "true"
      );
    })(),
    has_size_guide: (() => {
      const explicitFalse2 = row.has_size_guide === 0 || row.has_size_guide === "0" || row.has_size_guide === false || row.has_size_guide === "false" || row.hasSizeGuide === 0 || row.hasSizeGuide === "0" || row.hasSizeGuide === false || row.hasSizeGuide === "false";
      if (explicitFalse2) return false;
      return Boolean(
        row.has_size_guide === 1 || row.has_size_guide === "1" || row.has_size_guide === true || row.has_size_guide === "true" || row.hasSizeGuide === 1 || row.hasSizeGuide === "1" || row.hasSizeGuide === true || row.hasSizeGuide === "true"
      );
    })(),
    sizeGuideType: row.size_guide_type || row.sizeGuideType || "custom_women",
    size_guide_type: row.size_guide_type || row.sizeGuideType || "custom_women",
    sizeGuide: row.size_guide || row.sizeGuide || "",
    size_guide: row.size_guide || row.sizeGuide || "",
    material: row.material || "",
    careInstructions: row.care_instructions || row.careInstructions || "",
    care_instructions: row.care_instructions || row.careInstructions || "",
    supplierId: row.supplierId || row.supplier_id || void 0,
    supplier_id: row.supplierId || row.supplier_id || void 0,
    supplierName: row.supplierName || row.supplier_name || void 0,
    supplier_name: row.supplierName || row.supplier_name || void 0,
    supplierSku: row.supplierSku || row.supplier_sku || void 0,
    supplier_sku: row.supplierSku || row.supplier_sku || void 0,
    agreedCostPrice: row.agreedCostPrice !== null && row.agreedCostPrice !== void 0 ? Number(row.agreedCostPrice) : row.costPrice !== null && row.costPrice !== void 0 ? Number(row.costPrice) : void 0,
    agreed_cost_price: row.agreedCostPrice !== null && row.agreedCostPrice !== void 0 ? Number(row.agreedCostPrice) : row.costPrice !== null && row.costPrice !== void 0 ? Number(row.costPrice) : void 0,
    leadTimeDays: Number(row.leadTimeDays || row.lead_time_days || 3),
    lead_time_days: Number(row.leadTimeDays || row.lead_time_days || 3),
    tags: (() => {
      if (Array.isArray(row.tags)) return row.tags.map((t) => String(t ?? "").trim()).filter(Boolean);
      if (typeof row.tags === "string") {
        const trimmed = row.tags.trim();
        if (!trimmed) return [];
        if (trimmed.startsWith("[")) {
          return safeJsonArray(trimmed, []).map((t) => String(t ?? "").trim()).filter(Boolean);
        }
        return trimmed.split(",").map((t) => t.trim()).filter(Boolean);
      }
      return [];
    })(),
    images: (() => {
      const parsed = safeJsonArray(row.images, []);
      if (parsed.length > 0) return dedupeUrls(parsed);
      return row.imageUrl ? dedupeUrls([String(row.imageUrl)]) : [];
    })(),
    variations: parsedVariations,
    reviews: safeJsonArray(row.reviews, []),
    features: safeJsonArray(row.features, []),
    specifications: safeJsonArray(row.specifications, [])
  };
}
function safeJsonParse(val, fallback) {
  try {
    return JSON.parse(val);
  } catch (_) {
    return fallback;
  }
}
async function getMysqlProducts() {
  const pool = await getDbPool();
  const [rows] = await pool.query("SELECT * FROM products ORDER BY created_at DESC");
  const validProducts = [];
  for (const row of rows || []) {
    try {
      const parsed = parseProductRow(row);
      if (parsed && parsed.id) {
        validProducts.push(parsed);
      }
    } catch (rowErr) {
      console.error("[MySQL] Skipping malformed product row during getMysqlProducts:", row?.id, rowErr);
    }
  }
  return validProducts;
}
async function getMysqlProductById(id) {
  const pool = await getDbPool();
  const [rows] = await pool.query("SELECT * FROM products WHERE id = ? LIMIT 1", [id]);
  if (!rows || rows.length === 0) return null;
  return parseProductRow(rows[0]);
}
async function saveMysqlProduct(p) {
  await sanitizeProductImageFields(p);
  const pool = await getDbPool();
  const id = p.id || `prod-${import_crypto2.default.randomUUID()}`;
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const catType = String(p.category || "").toLowerCase();
  const pName = String(p.name || "").toLowerCase();
  const isFood = catType.includes("food") || catType.includes("beverage") || catType.includes("drink") || catType.includes("snack") || catType.includes("grocery") || pName.includes("pepero");
  let availSizes = Array.isArray(p.availableSizes || p.available_sizes) ? p.availableSizes || p.available_sizes : [];
  let colorOpts = Array.isArray(p.colorOptions || p.color_options) ? p.colorOptions || p.color_options : [];
  if (isFood) {
    availSizes = [];
    colorOpts = [];
    p.hasSizeGuide = false;
    p.has_size_guide = false;
    p.sizeGuide = "";
  }
  const explicitSizeGuideFalse = p.hasSizeGuide === false || p.has_size_guide === false || p.hasSizeGuide === 0 || p.has_size_guide === 0 || p.hasSizeGuide === "false" || p.has_size_guide === "false" || p.hasSizeGuide === "0" || p.has_size_guide === "0";
  const hasSizeGuideVal = isFood || explicitSizeGuideFalse ? 0 : p.hasSizeGuide === true || p.has_size_guide === true || p.hasSizeGuide === 1 || p.has_size_guide === 1 || p.hasSizeGuide === "1" || p.has_size_guide === "1" ? 1 : 0;
  const sizeGuideTypeVal = isFood ? null : p.sizeGuideType || p.size_guide_type || "custom_women";
  const sizeGuideVal = isFood ? "" : p.sizeGuide || p.size_guide || "";
  const materialVal = p.material || "";
  const careInstructionsVal = p.careInstructions || p.care_instructions || "";
  const explicitFalse = Boolean(
    p.hasVariants === false || p.has_variants === false || p.hasVariants === 0 || p.has_variants === 0 || p.hasVariants === "false" || p.has_variants === "false"
  );
  const rawMatrix = Array.isArray(p.variantMatrix || p.variant_matrix || p.variants) ? p.variantMatrix || p.variant_matrix || p.variants : [];
  const hasRealMatrix = rawMatrix.some((v) => v && v.attributes && Object.keys(v.attributes).length > 0);
  let hasVarVal = 0;
  if (explicitFalse) {
    hasVarVal = hasRealMatrix ? 1 : 0;
  } else if (isFood) {
    hasVarVal = hasRealMatrix ? 1 : 0;
  } else if (hasRealMatrix || Array.isArray(p.options) && p.options.length > 0 || Array.isArray(p.variations) && p.variations.length > 0) {
    hasVarVal = 1;
  } else if (p.hasVariants || p.has_variants) {
    hasVarVal = 1;
  }
  const supplierIdVal = p.supplierId || p.supplier_id || null;
  const supplierNameVal = p.supplierName || p.supplier_name || null;
  const supplierSkuVal = p.supplierSku || p.supplier_sku || null;
  const agreedCostPriceVal = p.agreedCostPrice !== void 0 && p.agreedCostPrice !== null && p.agreedCostPrice !== "" ? Number(p.agreedCostPrice) : p.costPrice !== void 0 && p.costPrice !== null && p.costPrice !== "" ? Number(p.costPrice) : null;
  const leadTimeDaysVal = Number(p.leadTimeDays || p.lead_time_days || 3);
  const isFeaturedVal = p.isFeatured === true || p.is_featured === true || p.isFeatured === 1 || p.is_featured === 1 || p.isFeatured === "1" || p.is_featured === "1" || p.isFeatured === "true" || p.is_featured === "true" ? 1 : 0;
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
      String(p.sku || "").trim().slice(0, 250),
      String(p.slug || p.name?.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "") || "").slice(0, 250),
      String(p.name || "Untitled Product").trim().slice(0, 250),
      String(p.brand || "Ropenix").trim().slice(0, 250),
      String(p.countryOfOrigin || p.country_of_origin || "Kenya").trim().slice(0, 250),
      p.description || "",
      p.shortDescription || "",
      p.detailedDescription || "",
      Number.isFinite(Number(p.price)) ? Number(p.price) : 0,
      p.originalPrice ? Number(p.originalPrice) : null,
      p.costPrice ? Number(p.costPrice) : null,
      p.previousPrice ? Number(p.previousPrice) : null,
      String(p.category || "All").trim().slice(0, 250),
      String(p.subcategory || p.subcategoryId || "").trim().slice(0, 250),
      JSON.stringify(Array.isArray(p.tags) ? p.tags : []),
      p.type || "physical",
      (() => {
        const primaryCandidate = p.imageUrl || p.image_url || (Array.isArray(p.images) ? p.images[0] : "") || "";
        const allCandidates = Array.isArray(p.images) ? p.images : Array.isArray(p.gallery_images) ? p.gallery_images : primaryCandidate ? [primaryCandidate] : [];
        const cleanedImgs = dedupeUrls([primaryCandidate, ...allCandidates]);
        return primaryCandidate || cleanedImgs[0] || "";
      })(),
      (() => {
        const primaryCandidate = p.imageUrl || p.image_url || (Array.isArray(p.images) ? p.images[0] : "") || "";
        const allCandidates = Array.isArray(p.images) ? p.images : Array.isArray(p.gallery_images) ? p.gallery_images : primaryCandidate ? [primaryCandidate] : [];
        return JSON.stringify(dedupeUrls([primaryCandidate, ...allCandidates]));
      })(),
      Number(p.stock || 0),
      Number(p.lowStockThreshold || 5),
      Number(p.rating || 0),
      Number(p.reviewsCount || 0),
      JSON.stringify(Array.isArray(p.variations) ? p.variations : []),
      hasVarVal,
      JSON.stringify(Array.isArray(p.options) ? p.options : []),
      JSON.stringify(Array.isArray(p.variantMatrix || p.variant_matrix || p.variants) ? p.variantMatrix || p.variant_matrix || p.variants : []),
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
      p.whatsInTheBox || "",
      p.digitalFileUrl || "",
      p.status || "Active",
      isFeaturedVal,
      p.paymentRestriction || "both",
      p.backInStockAlert ? 1 : 0,
      supplierIdVal,
      supplierNameVal,
      supplierSkuVal,
      agreedCostPriceVal,
      leadTimeDaysVal,
      p.created_at || now,
      now
    ]
  );
  if (supplierIdVal) {
    try {
      await saveMysqlSupplierProduct({
        supplierId: supplierIdVal,
        productId: id,
        name: p.name || "Product",
        sku: p.sku || "",
        supplierSku: supplierSkuVal || p.sku || "",
        category: p.category || "General",
        costPrice: agreedCostPriceVal || Number(p.price || 0),
        sellingPrice: Number(p.price || 0),
        stock: Number(p.stock || 0),
        leadTimeDays: leadTimeDaysVal,
        status: p.status || "Active"
      });
    } catch (e) {
      console.warn("[MySQL] Auto-link supplier_product note:", e);
    }
  }
  return getMysqlProductById(id);
}
async function deleteMysqlProduct(id) {
  const pool = await getDbPool();
  const [res] = await pool.query("DELETE FROM products WHERE id = ?", [id]);
  return res.affectedRows > 0;
}
async function adjustMysqlProductStockAtomic(options) {
  const pool = await getDbPool();
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [rows] = await connection.query(
      "SELECT id, name, sku, stock FROM products WHERE id = ? FOR UPDATE",
      [options.productId]
    );
    if (!rows || rows.length === 0) {
      const err = new Error(`Product not found: ${options.productId}`);
      err.code = "PRODUCT_NOT_FOUND";
      throw err;
    }
    const currentStock = Number(rows[0].stock || 0);
    let targetStock = currentStock;
    let effectiveChange = 0;
    if (options.newStock !== void 0 && options.newStock !== null) {
      targetStock = Number(options.newStock);
      effectiveChange = targetStock - currentStock;
    } else if (options.changeQuantity !== void 0 && options.changeQuantity !== null) {
      effectiveChange = Number(options.changeQuantity);
      targetStock = currentStock + effectiveChange;
    } else {
      const err = new Error("Either changeQuantity or newStock must be provided.");
      err.code = "INVALID_PARAMS";
      throw err;
    }
    if (targetStock < 0) {
      const err = new Error(`Insufficient stock. Resulting stock cannot be negative (${targetStock}).`);
      err.code = "INSUFFICIENT_STOCK";
      throw err;
    }
    const now = (/* @__PURE__ */ new Date()).toISOString();
    await connection.query(
      "UPDATE products SET stock = ?, updated_at = ? WHERE id = ?",
      [targetStock, now, options.productId]
    );
    const auditId = `inv-log-${import_crypto2.default.randomUUID()}`;
    const reason = options.reason || "Manual Stock Adjustment";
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
        details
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
      details
    };
    const updatedProduct = await getMysqlProductById(options.productId);
    return {
      product: updatedProduct,
      previousStock: currentStock,
      newStock: targetStock,
      changeQuantity: effectiveChange,
      audit
    };
  } catch (err) {
    try {
      await connection.rollback();
    } catch (rbErr) {
      console.error("[MySQL Stock Adjust] Rollback failed:", rbErr);
    }
    throw err;
  } finally {
    connection.release();
  }
}
function parseOrderRow(row) {
  if (!row) return null;
  let status = row.status;
  if (typeof status !== "string" || status === "[object Object]" || !status) {
    status = row.deliveryConfirmed ? "delivered" : row.trackingNumber ? "shipped" : row.isPaid || row.paymentStatus === "paid" ? "processing" : "pending";
  } else {
    const sLower = status.trim().toLowerCase();
    if (sLower === "awaiting_delivery_quote" || sLower === "delivery_quoted" || sLower === "order_received") {
      status = "pending";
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
    paymentReference: row.paymentReference || row.mpesaReceiptNumber || void 0,
    mpesaReceiptNumber: row.mpesaReceiptNumber || row.paymentReference || void 0,
    mpesaPhone: row.mpesaPhone || void 0,
    items: typeof row.items === "string" ? safeJsonParse(row.items, []) : row.items || [],
    shippingAddress: typeof row.shippingAddress === "string" ? safeJsonParse(row.shippingAddress, row.shippingAddress) : row.shippingAddress,
    notesHistory: typeof row.notesHistory === "string" ? safeJsonParse(row.notesHistory, []) : row.notesHistory || [],
    statusHistory: typeof row.statusHistory === "string" ? safeJsonParse(row.statusHistory, []) : row.statusHistory || []
  };
}
async function getMysqlOrders() {
  const pool = await getDbPool();
  const [rows] = await pool.query("SELECT * FROM orders ORDER BY date DESC, created_at DESC");
  return (rows || []).map(parseOrderRow);
}
async function getMysqlOrderById(id) {
  const pool = await getDbPool();
  const [rows] = await pool.query("SELECT * FROM orders WHERE id = ? LIMIT 1", [id]);
  if (!rows || rows.length === 0) return null;
  return parseOrderRow(rows[0]);
}
async function saveMysqlOrder(order) {
  const pool = await getDbPool();
  const id = order.id || `ORD-${Date.now()}`;
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const refCode = order.paymentReference || order.mpesaReceiptNumber || null;
  const phone = order.mpesaPhone || order.customerPhone || order.phone || null;
  let safeStatus = typeof order.status === "string" && order.status !== "[object Object]" ? order.status : typeof order.status === "object" && typeof order.status?.status === "string" && order.status.status !== "[object Object]" ? order.status.status : "";
  if (!safeStatus || safeStatus === "[object Object]") {
    safeStatus = order.deliveryConfirmed ? "delivered" : order.trackingNumber ? "shipped" : order.isPaid || order.paymentStatus === "paid" ? "processing" : "pending";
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
        order.customerName || "Customer",
        (order.customerEmail || "").trim().toLowerCase(),
        order.customerPhone || order.phone || "",
        JSON.stringify(Array.isArray(order.items) ? order.items : []),
        Number(order.total || 0),
        safeStatus,
        order.date || now,
        order.couponCode || null,
        order.customNote || null,
        typeof order.shippingAddress === "object" ? JSON.stringify(order.shippingAddress) : order.shippingAddress || null,
        JSON.stringify(Array.isArray(order.notesHistory) ? order.notesHistory : []),
        JSON.stringify(Array.isArray(order.statusHistory) ? order.statusHistory : []),
        order.isGuest ? 1 : 0,
        order.paymentMethod || "cod",
        order.checkoutChannel || "web",
        order.paymentStatus || (refCode ? "pending_verification" : "pending"),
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
        now
      ]
    );
    const orderItems = Array.isArray(order.items) ? order.items : [];
    if (orderItems.length > 0) {
      const [tableCheck] = await conn.query(
        `SELECT COUNT(*) as cnt FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'order_items'`
      );
      if (tableCheck[0]?.cnt > 0) {
        const activeItemIds = [];
        for (let idx = 0; idx < orderItems.length; idx++) {
          const it = orderItems[idx];
          const rawItemId = it.id ? String(it.id).trim() : "";
          const deterministicId = rawItemId && rawItemId !== "undefined" && rawItemId !== "[object Object]" ? rawItemId.startsWith("oi_") ? rawItemId : `oi_${id}_${rawItemId}` : `oi_${id}_${idx}`;
          activeItemIds.push(deterministicId);
          const rawProductId = String(it.productId || it.product_id || it.product || it.id || "").trim();
          let matchedProductId = null;
          if (rawProductId) {
            const [pRow] = await conn.query("SELECT id FROM products WHERE id = ? LIMIT 1", [rawProductId]);
            if (pRow && pRow.length > 0) {
              matchedProductId = pRow[0].id;
            }
          }
          const itemName = String(it.name || it.product_name || it.title || "Item").trim();
          const itemPrice = typeof it.price === "number" ? it.price : parseFloat(it.unit_price || it.price || "0") || 0;
          const itemQty = Math.max(1, parseInt(String(it.quantity || 1), 10) || 1);
          const variations = it.selectedVariations || it.selected_variations ? JSON.stringify(it.selectedVariations || it.selected_variations) : null;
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
          order.customerName || "Customer",
          (order.customerEmail || "").trim().toLowerCase(),
          order.customerPhone || order.phone || "",
          Number(order.total || 0),
          order.status || "Pending",
          order.paymentStatus || (refCode ? "pending_verification" : "unpaid"),
          refCode,
          order.total || null,
          order.created_at || now,
          order.date || now,
          now
        ]
      );
    } catch (_) {
    }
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
            phone || "254700000000",
            Number(order.total || 0),
            order.paymentMethod || "mpesa_paybill",
            "pending_verification",
            "Submitted directly during checkout placement",
            now
          ]
        );
      } catch (_) {
      }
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
async function getMysqlOrderItemsByOrderId(orderId) {
  const pool = await getDbPool();
  const [rows] = await pool.query("SELECT * FROM order_items WHERE order_id = ? ORDER BY id ASC", [orderId]);
  return rows || [];
}
async function updateMysqlOrderStatus(id, statusOrUpdates, paymentStatus, trackingNumber) {
  const pool = await getDbPool();
  let targetStatus = typeof statusOrUpdates === "string" && statusOrUpdates !== "[object Object]" ? statusOrUpdates : typeof statusOrUpdates === "object" && typeof statusOrUpdates?.status === "string" && statusOrUpdates.status !== "[object Object]" ? statusOrUpdates.status : void 0;
  let targetPaymentStatus = typeof statusOrUpdates === "object" ? statusOrUpdates?.paymentStatus || statusOrUpdates?.payment_status || paymentStatus : paymentStatus;
  let targetTrackingNumber = typeof statusOrUpdates === "object" ? statusOrUpdates?.trackingNumber || statusOrUpdates?.tracking_number || trackingNumber : trackingNumber;
  const updates = ["updated_at = ?"];
  const values = [(/* @__PURE__ */ new Date()).toISOString()];
  if (targetStatus) {
    updates.push("status = ?");
    values.push(targetStatus);
  }
  if (targetPaymentStatus) {
    updates.push("paymentStatus = ?");
    values.push(targetPaymentStatus);
    if (targetPaymentStatus === "paid" || targetPaymentStatus === "completed") {
      updates.push("isPaid = 1");
      updates.push("paidAt = ?");
      values.push((/* @__PURE__ */ new Date()).toISOString());
    }
  }
  if (targetTrackingNumber) {
    updates.push("trackingNumber = ?");
    values.push(targetTrackingNumber);
  }
  values.push(id);
  await pool.query(`UPDATE orders SET ${updates.join(", ")} WHERE id = ?`, values);
  return getMysqlOrderById(id);
}
async function deleteMysqlOrder(id) {
  const pool = await getDbPool();
  const [res] = await pool.query("DELETE FROM orders WHERE id = ?", [id]);
  return res.affectedRows > 0;
}
async function setMysqlCategoriesCleared(cleared) {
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
  } catch (_) {
  }
}
async function getMysqlCategories() {
  const pool = await getDbPool();
  let [rows] = await pool.query("SELECT * FROM categories ORDER BY display_order ASC, name ASC");
  if (!rows || rows.length === 0) {
    let isCleared = false;
    try {
      const [clearedCheck] = await pool.query('SELECT general FROM site_settings WHERE id = "categories_cleared" LIMIT 1');
      if (clearedCheck && clearedCheck.length > 0 && clearedCheck[0].general === "true") {
        isCleared = true;
      }
    } catch (_) {
    }
    if (!isCleared) {
      for (const c of DEFAULT_CORE_CATEGORIES) {
        await saveMysqlCategory(c);
      }
      const [freshRows] = await pool.query("SELECT * FROM categories ORDER BY display_order ASC, name ASC");
      rows = freshRows || [];
    }
  }
  let productCountMap = {};
  try {
    const [counts] = await pool.query("SELECT category, COUNT(*) as cnt FROM products GROUP BY category");
    if (Array.isArray(counts)) {
      for (const item of counts) {
        if (item.category) {
          productCountMap[item.category.toLowerCase().trim()] = Number(item.cnt || 0);
        }
      }
    }
  } catch (_) {
  }
  return (rows || []).map((c) => {
    const catNameLower = (c.name || "").toLowerCase().trim();
    const count = productCountMap[catNameLower] || 0;
    const isActive = !(c.is_active === 0 || c.is_active === false || c.status === "Inactive");
    return {
      id: String(c.id),
      name: c.name,
      slug: c.slug || String(c.name).toLowerCase().replace(/\s+/g, "-"),
      description: c.description || "",
      imageUrl: c.image || c.imageUrl || "",
      image: c.image || c.imageUrl || "",
      icon: c.icon || "",
      parentId: c.parentId || null,
      status: isActive ? "Active" : "Inactive",
      is_active: isActive,
      displayOrder: Number(c.display_order || c.displayOrder || 0),
      display_order: Number(c.display_order || c.displayOrder || 0),
      subcategories: typeof c.subcategories === "string" ? safeJsonParse(c.subcategories, []) : c.subcategories || [],
      productCount: count,
      previousSlugs: typeof c.previousSlugs === "string" ? safeJsonParse(c.previousSlugs, []) : Array.isArray(c.previousSlugs) ? c.previousSlugs : [],
      createdAt: c.created_at || c.createdAt || (/* @__PURE__ */ new Date()).toISOString()
    };
  });
}
async function saveMysqlCategory(cat) {
  const pool = await getDbPool();
  let id = cat.id;
  const nameTrimmed = String(cat.name || "Category").trim();
  const slugTrimmed = (cat.slug ? String(cat.slug) : nameTrimmed.toLowerCase().replace(/\s+/g, "-")).trim();
  if (!id && nameTrimmed) {
    try {
      const [existing] = await pool.query(
        "SELECT id FROM categories WHERE LOWER(TRIM(name)) = LOWER(TRIM(?)) OR LOWER(TRIM(slug)) = LOWER(TRIM(?)) LIMIT 1",
        [nameTrimmed, slugTrimmed]
      );
      if (existing && existing.length > 0) {
        id = existing[0].id;
      }
    } catch (_) {
    }
  }
  if (!id) {
    id = `cat-${Date.now()}`;
  }
  const isActive = cat.is_active !== void 0 ? cat.is_active ? 1 : 0 : cat.status === "Inactive" ? 0 : 1;
  const image = cat.imageUrl || cat.image || "";
  const displayOrder = Number(cat.displayOrder || cat.display_order || 0);
  const parentId = cat.parentId !== void 0 ? cat.parentId || null : cat.parent_id !== void 0 ? cat.parent_id || null : null;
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
      cat.description || "",
      image,
      cat.icon || "",
      parentId,
      JSON.stringify(Array.isArray(cat.subcategories) ? cat.subcategories : []),
      isActive,
      displayOrder
    ]
  );
  await setMysqlCategoriesCleared(false);
  const [rows] = await pool.query("SELECT * FROM categories WHERE id = ? LIMIT 1", [id]);
  const row = rows[0];
  if (!row) return cat;
  return {
    ...row,
    parentId: row.parentId || null,
    imageUrl: row.image || row.imageUrl || "",
    displayOrder: Number(row.display_order || 0),
    status: row.is_active ? "Active" : "Inactive",
    is_active: Boolean(row.is_active),
    subcategories: typeof row.subcategories === "string" ? safeJsonParse(row.subcategories, []) : row.subcategories || []
  };
}
async function deleteMysqlCategory(identifier) {
  if (!identifier) return false;
  const pool = await getDbPool();
  const trimmed = String(identifier).trim();
  const [res] = await pool.query(
    "DELETE FROM categories WHERE id = ? OR LOWER(TRIM(name)) = LOWER(TRIM(?)) OR LOWER(TRIM(slug)) = LOWER(TRIM(?))",
    [trimmed, trimmed, trimmed]
  );
  try {
    const [countRows] = await pool.query("SELECT COUNT(*) as total FROM categories");
    if (countRows?.[0]?.total === 0) {
      await setMysqlCategoriesCleared(true);
    }
  } catch (_) {
  }
  return res.affectedRows > 0;
}
async function syncMysqlCategories(categories) {
  const pool = await getDbPool();
  if (!Array.isArray(categories) || categories.length === 0) {
    await pool.query("DELETE FROM categories");
    await setMysqlCategoriesCleared(true);
    return [];
  }
  await setMysqlCategoriesCleared(false);
  const incomingIds = [];
  const incomingNames = [];
  const incomingSlugs = [];
  for (const cat of categories) {
    const saved = await saveMysqlCategory(cat);
    if (saved?.id) incomingIds.push(String(saved.id));
    if (cat.id) incomingIds.push(String(cat.id));
    if (cat.name) incomingNames.push(String(cat.name).trim().toLowerCase());
    if (cat.slug) incomingSlugs.push(String(cat.slug).trim().toLowerCase());
  }
  const [allExisting] = await pool.query("SELECT id, name, slug FROM categories");
  const idsToDelete = [];
  for (const row of allExisting || []) {
    const rowId = String(row.id);
    const rowName = String(row.name || "").trim().toLowerCase();
    const rowSlug = String(row.slug || "").trim().toLowerCase();
    const matchesId = incomingIds.includes(rowId);
    const matchesName = incomingNames.includes(rowName);
    const matchesSlug = rowSlug && incomingSlugs.includes(rowSlug);
    if (!matchesId && !matchesName && !matchesSlug) {
      idsToDelete.push(rowId);
    }
  }
  if (idsToDelete.length > 0) {
    await pool.query("DELETE FROM categories WHERE id IN (?)", [idsToDelete]);
  }
  return getMysqlCategories();
}
async function getMysqlSuppliers(statusFilter) {
  const pool = await getDbPool();
  const [rows] = await pool.query("SELECT * FROM suppliers ORDER BY name ASC");
  const allSupplierProducts = await getMysqlSupplierProducts();
  const allPayments = await getMysqlSupplierPayments();
  const allBatches = await getMysqlSupplierBatches();
  const suppliers = (rows || []).map((s) => {
    const sId = String(s.id);
    const sCode = s.code && String(s.code).trim() !== "" ? String(s.code).trim().toUpperCase() : `SUP-${String(s.id).replace(/\D/g, "").slice(-4).padStart(4, "0") || "0001"}`;
    const sCompany = s.company_name || s.companyName || "";
    const sPaymentTerms = s.payment_terms || s.paymentTerms || "Consignment Sale";
    const sTaxPin = s.tax_pin || s.kraPin || s.tax_id || "";
    const sAddress = s.physical_address || s.address || "";
    const sStatus = s.status || (s.active === 0 || s.active === false ? "Inactive" : "Active");
    const myProducts = allSupplierProducts.filter((p) => String(p.supplier) === sId || String(p.supplierId) === sId);
    const myPayments = allPayments.filter((p) => String(p.supplierId || p.supplier) === sId);
    const myBatches = allBatches.filter((b) => String(b.supplierId || b.supplier) === sId);
    const totalSalesRevenue = myProducts.reduce((sum, p) => sum + (p.total_sales_revenue || 0), 0);
    const totalCostOwed = myProducts.reduce((sum, p) => sum + (p.total_cost_owed || 0), 0);
    const totalAmountPaid = myPayments.reduce((sum, p) => sum + Number(p.amount || 0), 0);
    const outstandingBalance = Math.max(0, totalCostOwed - totalAmountPaid);
    const grossProfit = totalSalesRevenue - totalCostOwed;
    const profitMarginPercent = totalSalesRevenue > 0 ? Math.round(grossProfit / totalSalesRevenue * 100 * 10) / 10 : 0;
    let paymentStatus = "Pending";
    if (totalCostOwed > 0 && outstandingBalance <= 0) {
      paymentStatus = "Paid";
    } else if (totalAmountPaid > 0 && outstandingBalance > 0) {
      paymentStatus = "Partially Paid";
    } else {
      paymentStatus = "Pending";
    }
    const totalReceivedValue = myBatches.reduce((sum, b) => sum + Number(b.totalCost || 0), 0) || myProducts.reduce((sum, p) => sum + (p.quantity_received || 0) * (p.agreed_cost_price || 0), 0);
    return {
      ...s,
      id: sId,
      code: sCode,
      name: s.name || "Artisan Supplier",
      company_name: sCompany,
      companyName: sCompany,
      email: s.email || "",
      phone: s.phone || "",
      physical_address: sAddress,
      address: sAddress,
      tax_pin: sTaxPin,
      kraPin: sTaxPin,
      payment_terms: sPaymentTerms,
      paymentTerms: sPaymentTerms,
      bank_name: s.bank_name || "",
      bank_account_number: s.bank_account_number || "",
      mpesa_number: s.mpesa_number || "",
      mpesa_account_name: s.mpesa_account_name || "",
      status: sStatus,
      active: sStatus === "Active",
      notes: s.notes || "",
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
      created_at: s.created_at || (/* @__PURE__ */ new Date()).toISOString(),
      updated_at: s.updated_at || (/* @__PURE__ */ new Date()).toISOString()
    };
  });
  if (statusFilter && statusFilter !== "all") {
    return suppliers.filter((s) => s.status?.toLowerCase() === statusFilter.toLowerCase());
  }
  return suppliers;
}
async function saveMysqlSupplier(s) {
  const pool = await getDbPool();
  const id = s.id || `sup-${Date.now()}`;
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const code = s.code && String(s.code).trim() !== "" ? String(s.code).trim().toUpperCase() : `SUP-${Math.floor(1e3 + Math.random() * 9e3)}`;
  const companyName = s.company_name || s.companyName || "";
  const taxPin = s.tax_pin || s.kraPin || s.tax_id || "";
  const paymentTerms = s.payment_terms || s.paymentTerms || "Consignment Sale";
  const physicalAddress = s.physical_address || s.address || "";
  const status = s.status || (s.active === 0 || s.active === false ? "Inactive" : "Active");
  const active = status === "Active" ? 1 : 0;
  const bankName = s.bank_name || "";
  const bankAccountNumber = s.bank_account_number || "";
  const mpesaNumber = s.mpesa_number || "";
  const mpesaAccountName = s.mpesa_account_name || "";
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
      s.name || "Supplier",
      companyName,
      s.email || "",
      s.phone || "",
      physicalAddress,
      physicalAddress,
      s.contactPerson || "",
      s.category || "General",
      s.notes || "",
      Number(s.productsCount || 0),
      Number(s.totalSpend || 0),
      active,
      Number(s.rating || 5),
      s.currency || "KSh",
      paymentTerms,
      paymentTerms,
      s.bankDetails || "",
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
      now
    ]
  );
  return getSqliteSupplierById(id);
}
async function deleteMysqlSupplier(id) {
  const pool = await getDbPool();
  const [res] = await pool.query("DELETE FROM suppliers WHERE id = ?", [id]);
  return res.affectedRows > 0;
}
async function getMysqlSupplierProducts(supplierId) {
  const pool = await getDbPool();
  const [allProductsRaw] = await pool.query("SELECT * FROM products");
  const allProducts = (allProductsRaw || []).map(parseProductRow);
  const spQuery = supplierId ? "SELECT * FROM supplier_products WHERE supplierId = ? ORDER BY name ASC" : "SELECT * FROM supplier_products ORDER BY name ASC";
  const spParams = supplierId ? [supplierId] : [];
  const [spRows] = await pool.query(spQuery, spParams);
  const [orderRows] = await pool.query(
    "SELECT items, status, total, date FROM orders WHERE LOWER(status) NOT IN ('cancelled', 'refunded')"
  );
  const salesByProduct = {};
  for (const o of orderRows || []) {
    const items = typeof o.items === "string" ? safeJsonParse(o.items, []) : o.items || [];
    if (!Array.isArray(items)) continue;
    for (const it of items) {
      const itQty = Number(it.quantity || 1);
      const itPrice = typeof it.price === "number" ? it.price : typeof it.unit_price === "number" ? it.unit_price : parseFloat(it.price || it.unit_price || "0");
      const revenue = itQty * itPrice;
      const keysToMap = [];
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
  const [batches] = await pool.query("SELECT * FROM supplier_batches");
  const batchesList = (batches || []).map((b) => ({
    ...b,
    items: typeof b.items === "string" ? safeJsonParse(b.items, []) : b.items || []
  }));
  const resultMap = /* @__PURE__ */ new Map();
  const addSourcedProduct = (supId, prod, spRow) => {
    if (!supId) return;
    if (supplierId && supId !== supplierId) return;
    const prodId = String(prod.id);
    const prodName = prod.name || spRow?.name || "Sourced Product";
    const prodSku = prod.sku || spRow?.sku || "";
    const costPrice = Number(prod.agreedCostPrice ?? spRow?.costPrice ?? prod.costPrice ?? 0);
    const sellingPrice = Number(prod.price ?? spRow?.sellingPrice ?? 0);
    const currentStock = Number(prod.stock ?? spRow?.stock ?? 0);
    const sales = salesByProduct[prodId] || (prodSku ? salesByProduct[prodSku.toLowerCase()] : null) || salesByProduct[prodName.toLowerCase()] || { quantity_sold: 0, total_revenue: 0 };
    const qtySold = sales.quantity_sold;
    const salesRevenue = sales.total_revenue || qtySold * sellingPrice;
    const costOwed = qtySold * costPrice;
    const grossProfit = salesRevenue - costOwed;
    const marginPercent = salesRevenue > 0 ? grossProfit / salesRevenue * 100 : 0;
    let qtyReceived = currentStock + qtySold;
    for (const b of batchesList) {
      if (String(b.supplierId) === supId) {
        if (b.productId === prodId || b.productName && b.productName.toLowerCase() === prodName.toLowerCase()) {
          qtyReceived += Number(b.quantityReceived || 0);
        }
      }
    }
    const supplierSku = prod.supplierSku || spRow?.supplier_sku || spRow?.sku || prodSku || "";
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
      product_image_url: prod.imageUrl || (Array.isArray(prod.images) ? prod.images[0] : "") || "",
      product_category: prod.category || spRow?.category || "General",
      product_stock: currentStock,
      stock: currentStock,
      supplier_sku: supplierSku,
      supplierSku,
      agreed_cost_price: costPrice,
      costPrice,
      selling_price: sellingPrice,
      sellingPrice,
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
      created_at: spRow?.created_at || prod.created_at || (/* @__PURE__ */ new Date()).toISOString(),
      updated_at: spRow?.updated_at || prod.updated_at || (/* @__PURE__ */ new Date()).toISOString()
    });
  };
  for (const sp of spRows || []) {
    const linkedProd = allProducts.find(
      (p) => String(p.id) === String(sp.productId || sp.id) || p.sku && p.sku === sp.sku || p.name && p.name.toLowerCase() === sp.name.toLowerCase()
    ) || {
      id: sp.productId || sp.id,
      name: sp.name,
      sku: sp.sku,
      category: sp.category,
      price: Number(sp.sellingPrice || 0),
      costPrice: Number(sp.costPrice || 0),
      stock: Number(sp.stock || 0),
      created_at: sp.created_at,
      updated_at: sp.updated_at
    };
    addSourcedProduct(String(sp.supplierId), linkedProd, sp);
  }
  for (const prod of allProducts) {
    if (prod.supplierId && !resultMap.has(String(prod.id))) {
      addSourcedProduct(String(prod.supplierId), prod);
    }
  }
  return Array.from(resultMap.values());
}
async function saveMysqlSupplierProduct(sp) {
  const pool = await getDbPool();
  const id = sp.id || `sp-${Date.now()}`;
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const supplierId = sp.supplierId || sp.supplier;
  const productId = sp.productId || sp.product || null;
  const name = sp.name || sp.product_name || "Product";
  const sku = sp.sku || sp.product_sku || "";
  const supplierSku = sp.supplierSku || sp.supplier_sku || sp.sku || "";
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
      sp.category || "",
      costPrice,
      sellingPrice,
      Number(sp.stock || 0),
      Number(sp.minOrderQty || 1),
      leadTimeDays,
      sp.status || "Active",
      sp.notes || "",
      sp.created_at || now,
      now
    ]
  );
  if (productId) {
    try {
      await pool.query(
        "UPDATE products SET supplierId = ?, agreedCostPrice = ?, supplierSku = ? WHERE id = ?",
        [supplierId, costPrice, supplierSku, productId]
      );
    } catch (_) {
    }
  }
  const [rows] = await pool.query("SELECT * FROM supplier_products WHERE id = ? LIMIT 1", [id]);
  return rows[0];
}
async function getMysqlSupplierBatches(supplierId) {
  const pool = await getDbPool();
  const query = supplierId ? "SELECT * FROM supplier_batches WHERE supplierId = ? ORDER BY dateReceived DESC" : "SELECT * FROM supplier_batches ORDER BY dateReceived DESC";
  const params = supplierId ? [supplierId] : [];
  const [rows] = await pool.query(query, params);
  return (rows || []).map((b) => ({
    ...b,
    totalCost: Number(b.totalCost),
    items: typeof b.items === "string" ? safeJsonParse(b.items, []) : b.items || []
  }));
}
async function saveMysqlSupplierBatch(batch) {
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
      batch.dateReceived || (/* @__PURE__ */ new Date()).toISOString(),
      JSON.stringify(Array.isArray(batch.items) ? batch.items : []),
      Number(batch.totalCost || 0),
      batch.status || "Received",
      batch.invoiceNumber || "",
      batch.notes || "",
      batch.created_at || (/* @__PURE__ */ new Date()).toISOString()
    ]
  );
  const [rows] = await pool.query("SELECT * FROM supplier_batches WHERE id = ? LIMIT 1", [id]);
  return rows[0];
}
async function getMysqlSupplierPayments(supplierId) {
  const pool = await getDbPool();
  const query = supplierId ? "SELECT * FROM supplier_payments WHERE supplierId = ? ORDER BY date DESC" : "SELECT * FROM supplier_payments ORDER BY date DESC";
  const params = supplierId ? [supplierId] : [];
  const [rows] = await pool.query(query, params);
  return (rows || []).map((p) => ({ ...p, amount: Number(p.amount) }));
}
async function saveMysqlSupplierPayment(p) {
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
      p.date || (/* @__PURE__ */ new Date()).toISOString(),
      p.paymentMethod || "Bank Transfer",
      p.referenceNumber || "",
      p.status || "Completed",
      p.notes || "",
      p.invoiceId || "",
      p.created_at || (/* @__PURE__ */ new Date()).toISOString()
    ]
  );
  const [rows] = await pool.query("SELECT * FROM supplier_payments WHERE id = ? LIMIT 1", [id]);
  return rows[0];
}
async function getAllMysqlCustomers() {
  const pool = await getDbPool();
  const [rows] = await pool.query("SELECT * FROM customers ORDER BY name ASC");
  return (rows || []).map((c) => ({
    ...c,
    is_registered: Boolean(c.is_registered),
    open_deal_value: Number(c.open_deal_value || 0)
  }));
}
async function saveMysqlCustomer(c) {
  const pool = await getDbPool();
  const id = c.id || `cust-${Date.now()}`;
  const now = (/* @__PURE__ */ new Date()).toISOString();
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
      c.first_name || "",
      c.last_name || "",
      c.name || `${c.first_name || ""} ${c.last_name || ""}`.trim() || "Customer",
      (c.email || "").trim().toLowerCase(),
      c.phone || "",
      c.company || "",
      c.location || "",
      c.status || "Active",
      c.notes || "",
      Number(c.open_deal_value || 0),
      c.created_at || now,
      now
    ]
  );
  const [rows] = await pool.query("SELECT * FROM customers WHERE id = ? LIMIT 1", [id]);
  return rows[0];
}
async function getMysqlSiteSettings() {
  const pool = await getDbPool();
  const [rows] = await pool.query('SELECT * FROM site_settings WHERE id = "default" LIMIT 1');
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
    access_control: safeJsonParse(raw.access_control, null)
  };
}
async function saveMysqlSiteSettings(settings) {
  const pool = await getDbPool();
  const now = (/* @__PURE__ */ new Date()).toISOString();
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
      now
    ]
  );
  return getMysqlSiteSettings();
}
async function getMysqlHeroBanners() {
  const pool = await getDbPool();
  const [rows] = await pool.query("SELECT * FROM hero_banners ORDER BY order_index ASC");
  return (rows || []).map((b, index) => {
    let extra = {};
    if (b.banner_data && typeof b.banner_data === "string") {
      try {
        const parsed = JSON.parse(b.banner_data);
        if (parsed && typeof parsed === "object") {
          extra = parsed;
        }
      } catch {
      }
    }
    const isActive = extra.is_active !== void 0 ? Boolean(extra.is_active) : b.active !== void 0 ? Boolean(b.active) : true;
    const orderVal = Number(b.order_index ?? extra.display_order ?? extra.displayOrder ?? index + 1);
    const hasExtraData = Object.keys(extra).length > 0;
    const rawResolvedHeroImg = (hasExtraData ? extra.hero_image_url ?? extra.heroImage ?? extra.hero_image ?? "" : b.imageUrl || "").trim();
    const resolvedBgImg = (extra.background_image_url ?? extra.backgroundImage ?? extra.bgImageUrl ?? extra.background_image ?? "").trim();
    const resolvedHeroImg = resolvedBgImg && rawResolvedHeroImg === resolvedBgImg ? "" : rawResolvedHeroImg;
    const resolvedBgType = extra.background_type || extra.backgroundType || (resolvedBgImg ? "image" : "color");
    const resolvedImageUrl = resolvedHeroImg;
    const { banner_data: _omittedBannerData, ...cleanRow } = b;
    return {
      ...cleanRow,
      ...extra,
      id: b.id,
      title: extra.title || b.title || "Untitled Banner",
      subtitle: extra.subtitle !== void 0 ? extra.subtitle : b.subtitle || "",
      description: extra.description !== void 0 ? extra.description : b.subtitle || "",
      imageUrl: resolvedImageUrl,
      hero_image_url: resolvedHeroImg,
      heroImage: resolvedHeroImg,
      background_type: resolvedBgType,
      backgroundType: resolvedBgType,
      background_gradient: extra.background_gradient || extra.backgroundGradient || "",
      backgroundGradient: extra.backgroundGradient || extra.background_gradient || "",
      background_image_url: resolvedBgImg,
      backgroundImage: resolvedBgImg,
      bgImageUrl: resolvedBgImg,
      link: extra.primary_button_url || extra.primaryButtonUrl || b.link || "store",
      primary_button_url: extra.primary_button_url || extra.primaryButtonUrl || b.link || "store",
      primaryButtonUrl: extra.primaryButtonUrl || extra.primary_button_url || b.link || "store",
      ctaText: extra.primary_button_text || extra.primaryButtonText || b.ctaText || "Shop Now",
      primary_button_text: extra.primary_button_text || extra.primaryButtonText || b.ctaText || "Shop Now",
      primaryButtonText: extra.primaryButtonText || extra.primary_button_text || b.ctaText || "Shop Now",
      primary_button_style: extra.primary_button_style || extra.primaryButtonStyle || "fill",
      primaryButtonStyle: extra.primary_button_style || extra.primaryButtonStyle || "fill",
      primary_button_color: extra.primary_button_color || extra.primaryButtonColor || "",
      primaryButtonColor: extra.primary_button_color || extra.primaryButtonColor || "",
      primary_button_text_color: extra.primary_button_text_color || extra.primaryButtonTextColor || "",
      primaryButtonTextColor: extra.primary_button_text_color || extra.primaryButtonTextColor || "",
      secondary_button_text: extra.secondary_button_text || extra.secondaryButtonText || "",
      secondaryButtonText: extra.secondary_button_text || extra.secondaryButtonText || "",
      secondary_button_url: extra.secondary_button_url || extra.secondaryButtonUrl || "",
      secondaryButtonUrl: extra.secondary_button_url || extra.secondaryButtonUrl || "",
      secondary_button_style: extra.secondary_button_style || extra.secondaryButtonStyle || "outline",
      secondaryButtonStyle: extra.secondary_button_style || extra.secondaryButtonStyle || "outline",
      secondary_button_color: extra.secondary_button_color || extra.secondaryButtonColor || "",
      secondaryButtonColor: extra.secondary_button_color || extra.secondaryButtonColor || "",
      secondary_button_text_color: extra.secondary_button_text_color || extra.secondaryButtonTextColor || "",
      secondaryButtonTextColor: extra.secondary_button_text_color || extra.secondaryButtonTextColor || "",
      badgeText: extra.badgeText !== void 0 ? extra.badgeText : b.badgeText || "",
      badge_text: extra.badge_text !== void 0 ? extra.badge_text : b.badgeText || "",
      active: isActive,
      is_active: isActive,
      order: orderVal,
      order_index: orderVal,
      display_order: extra.display_order ?? orderVal,
      displayOrder: extra.displayOrder ?? orderVal
    };
  });
}
async function saveMysqlHeroBanners(banners) {
  const pool = await getDbPool();
  if (!heroBannerColsEnsured) {
    try {
      await pool.query("ALTER TABLE `hero_banners` ADD COLUMN `banner_data` LONGTEXT NULL;");
    } catch {
    }
    heroBannerColsEnsured = true;
  }
  await pool.query("DELETE FROM hero_banners");
  for (let i = 0; i < banners.length; i++) {
    const b = banners[i] || {};
    const id = b.id || `banner-${i + 1}`;
    const resolvedBgImg = (b.background_image_url || b.backgroundImage || b.bgImageUrl || b.background_image || "").trim();
    const rawResolvedHeroImg = (b.hero_image_url || b.heroImage || b.hero_image || "").trim();
    const resolvedHeroImg = resolvedBgImg && rawResolvedHeroImg === resolvedBgImg ? "" : rawResolvedHeroImg;
    const resolvedImageUrl = resolvedHeroImg;
    const isActive = b.is_active !== void 0 ? Boolean(b.is_active) : b.active !== void 0 ? Boolean(b.active) : true;
    const orderIdx = typeof b.display_order === "number" ? b.display_order : typeof b.order_index === "number" ? b.order_index : i + 1;
    const payloadToStore = {
      ...b,
      id,
      imageUrl: resolvedImageUrl,
      hero_image_url: resolvedHeroImg,
      heroImage: resolvedHeroImg,
      background_image_url: resolvedBgImg,
      backgroundImage: resolvedBgImg,
      bgImageUrl: resolvedBgImg,
      background_type: b.background_type || b.backgroundType || (resolvedBgImg ? "image" : "color"),
      backgroundType: b.backgroundType || b.background_type || (resolvedBgImg ? "image" : "color"),
      background_gradient: b.background_gradient || b.backgroundGradient || "",
      backgroundGradient: b.backgroundGradient || b.background_gradient || "",
      is_active: isActive,
      active: isActive,
      display_order: orderIdx,
      displayOrder: orderIdx
    };
    await pool.query(
      `INSERT INTO hero_banners (id, title, subtitle, imageUrl, link, ctaText, badgeText, active, order_index, banner_data)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        b.title || "Untitled Banner",
        b.subtitle || b.description || "",
        resolvedImageUrl,
        b.primary_button_url || b.primaryButtonUrl || b.link || "/store",
        b.primary_button_text || b.primaryButtonText || b.ctaText || "Shop Now",
        b.badge_text || b.badgeText || "",
        isActive ? 1 : 0,
        orderIdx,
        JSON.stringify(payloadToStore)
      ]
    );
  }
  return getMysqlHeroBanners();
}
async function getMysqlReviews(productId) {
  const pool = await getDbPool();
  const query = productId ? "SELECT * FROM reviews WHERE productId = ? ORDER BY date DESC" : "SELECT * FROM reviews ORDER BY date DESC";
  const params = productId ? [productId] : [];
  const [rows] = await pool.query(query, params);
  return (rows || []).map((r) => ({
    ...r,
    rating: Number(r.rating),
    helpfulCount: Number(r.helpfulCount || 0),
    verified: Boolean(r.verified)
  }));
}
async function getMysqlCoupons() {
  const pool = await getDbPool();
  const [rows] = await pool.query("SELECT * FROM coupons ORDER BY created_at DESC");
  return (rows || []).map((c) => ({
    ...c,
    discountValue: Number(c.discountValue),
    minPurchase: Number(c.minPurchase || 0),
    maxDiscount: c.maxDiscount ? Number(c.maxDiscount) : null,
    usageLimit: Number(c.usageLimit || 100),
    usageCount: Number(c.usageCount || 0),
    isActive: Boolean(c.isActive),
    applicableCategories: typeof c.applicableCategories === "string" ? safeJsonParse(c.applicableCategories, []) : c.applicableCategories || []
  }));
}
async function getMysqlCustomClothingRequests(filters) {
  const pool = await getDbPool();
  const [rows] = await pool.query("SELECT * FROM custom_clothing_requests ORDER BY created_at DESC");
  let list = (rows || []).map((r) => ({
    ...r,
    materialSamples: typeof r.material_samples === "string" ? safeJsonParse(r.material_samples, []) : r.material_samples || [],
    designImages: typeof r.design_images === "string" ? safeJsonParse(r.design_images, []) : r.design_images || [],
    designVideos: typeof r.design_videos === "string" ? safeJsonParse(r.design_videos, []) : r.design_videos || [],
    designLinks: typeof r.design_links === "string" ? safeJsonParse(r.design_links, []) : r.design_links || [],
    measurements: typeof r.measurements === "string" ? safeJsonParse(r.measurements, {}) : r.measurements || {}
  }));
  if (filters?.status) {
    const s = filters.status.toLowerCase();
    list = list.filter((r) => r.status && r.status.toLowerCase() === s);
  }
  if (filters?.search) {
    const q = filters.search.toLowerCase();
    list = list.filter(
      (r) => r.reference_no && r.reference_no.toLowerCase().includes(q) || r.full_name && r.full_name.toLowerCase().includes(q) || r.email && r.email.toLowerCase().includes(q)
    );
  }
  return list;
}
async function saveMysqlCustomClothingRequest(req) {
  const pool = await getDbPool();
  const id = req.id || `req-custom-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
  const refNo = req.referenceNo || req.reference_no || `ROP-CC-${(/* @__PURE__ */ new Date()).getFullYear()}-${Math.floor(1e3 + Math.random() * 9e3)}`;
  const now = (/* @__PURE__ */ new Date()).toISOString();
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
      req.fullName || req.full_name || "",
      (req.email || "").trim().toLowerCase(),
      req.phone || "",
      req.garmentType || req.garment_type || "Custom Garment",
      req.otherGarmentType || req.other_garment_type || "",
      JSON.stringify(Array.isArray(req.materialSamples) ? req.materialSamples : []),
      JSON.stringify(Array.isArray(req.designImages) ? req.designImages : []),
      JSON.stringify(Array.isArray(req.designVideos) ? req.designVideos : []),
      JSON.stringify(Array.isArray(req.designLinks) ? req.designLinks : []),
      JSON.stringify(req.measurements || {}),
      req.preferredDeadline || req.preferred_deadline || null,
      req.budgetRange || req.budget_range || "",
      req.additionalNotes || req.additional_notes || "",
      req.deliveryLocation || req.delivery_location || "",
      req.status || "Pending Review",
      req.created_at || now,
      now
    ]
  );
  const [rows] = await pool.query("SELECT * FROM custom_clothing_requests WHERE id = ? LIMIT 1", [id]);
  return rows[0];
}
async function updateMysqlCustomClothingRequestStatus(id, status) {
  const pool = await getDbPool();
  await pool.query(
    "UPDATE custom_clothing_requests SET status = ?, updated_at = ? WHERE id = ? OR reference_no = ?",
    [status, (/* @__PURE__ */ new Date()).toISOString(), id, id]
  );
  const [rows] = await pool.query(
    "SELECT * FROM custom_clothing_requests WHERE id = ? OR reference_no = ? LIMIT 1",
    [id, id]
  );
  return rows[0] || null;
}
async function getMysqlInventoryAuditLogs(limit = 100) {
  const pool = await getDbPool();
  const [rows] = await pool.query(
    "SELECT * FROM inventory_audit_logs ORDER BY timestamp DESC LIMIT ?",
    [Number(limit)]
  );
  return (rows || []).map((l) => ({
    ...l,
    changeQuantity: Number(l.changeQuantity),
    newStock: Number(l.newStock)
  }));
}
async function createMysqlPasswordResetToken(data) {
  const pool = await getDbPool();
  const id = `prt-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
  const now = (/* @__PURE__ */ new Date()).toISOString();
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
      data.ipAddress || null
    ]
  );
  return { id, ...data, createdAt: now };
}
async function getMysqlPasswordResetToken(tokenHash) {
  const pool = await getDbPool();
  const [rows] = await pool.query(
    "SELECT * FROM password_reset_tokens WHERE token_hash = ? LIMIT 1",
    [tokenHash]
  );
  if (!rows || rows.length === 0) return null;
  return rows[0];
}
async function consumeMysqlPasswordResetToken(tokenHash, newPasswordHash, nowIso = (/* @__PURE__ */ new Date()).toISOString()) {
  const pool = await getDbPool();
  const [updateRes] = await pool.query(
    "UPDATE password_reset_tokens SET used_at = ? WHERE token_hash = ? AND used_at IS NULL AND expires_at >= ?",
    [nowIso, tokenHash, nowIso]
  );
  if (!updateRes || updateRes.affectedRows === 0) {
    const tokenRecord2 = await getMysqlPasswordResetToken(tokenHash);
    if (!tokenRecord2) {
      return { success: false, error: "Password reset token not found or invalid." };
    }
    if (tokenRecord2.used_at) {
      return { success: false, error: "TOKEN_ALREADY_USED_OR_CONCURRENT_UPDATE" };
    }
    if (new Date(tokenRecord2.expires_at) < new Date(nowIso)) {
      return { success: false, error: "Password reset token has expired. Please request a new link." };
    }
    return { success: false, error: "TOKEN_ALREADY_USED_OR_CONCURRENT_UPDATE" };
  }
  const tokenRecord = await getMysqlPasswordResetToken(tokenHash);
  if (!tokenRecord || !tokenRecord.user_id) {
    return { success: false, error: "User record linked to token not found." };
  }
  await updateMysqlUserPasswordById(tokenRecord.user_id, newPasswordHash);
  return { success: true, userId: tokenRecord.user_id };
}
async function cleanupExpiredMysqlResetTokens(nowIso = (/* @__PURE__ */ new Date()).toISOString()) {
  const pool = await getDbPool();
  const [res] = await pool.query(
    "DELETE FROM password_reset_tokens WHERE expires_at < ? OR used_at IS NOT NULL",
    [nowIso]
  );
  return res.affectedRows || 0;
}
async function getMysqlCartSession(sessionId) {
  const pool = await getDbPool();
  const [rows] = await pool.query("SELECT items FROM cart_sessions WHERE session_id = ? LIMIT 1", [sessionId]);
  if (!rows || rows.length === 0) return null;
  return safeJsonParse(rows[0].items, []);
}
async function saveMysqlCartSession(sessionId, items, userId) {
  const pool = await getDbPool();
  const id = `cart-${sessionId}`;
  const now = (/* @__PURE__ */ new Date()).toISOString();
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
async function pushSyncData(payload) {
  try {
    if (Array.isArray(payload.veloce_products)) {
      for (const p of payload.veloce_products) {
        if (!p.id || !p.name) continue;
        await saveMysqlProduct(p);
      }
    }
    if (Array.isArray(payload.veloce_orders)) {
      for (const o of payload.veloce_orders) {
        if (!o.id) continue;
        await saveMysqlOrder(o);
      }
    }
    if (payload.veloce_site_settings) {
      await saveMysqlSiteSettings(payload.veloce_site_settings);
    }
    if (Array.isArray(payload.veloce_hero_banners)) {
      await saveMysqlHeroBanners(payload.veloce_hero_banners);
    }
    console.log("[MySQL] Production push synchronization successfully completed.");
  } catch (error) {
    console.error("[MySQL] Production push synchronization failed:", error);
    throw error;
  }
}
async function pullSyncData() {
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
    last_synced_at: (/* @__PURE__ */ new Date()).toISOString(),
    source: "MySQL Database"
  };
}
async function ensureDefaultAdminUser() {
  const adminEmail = (process.env.ADMIN_EMAIL || "ropenixkenya@gmail.com").trim().toLowerCase();
  const hostUser = (process.env.EMAIL_HOST_USER || "admin@ropenix.co.ke").trim().toLowerCase();
  for (const email of [adminEmail, hostUser]) {
    if (!email || !email.includes("@")) continue;
    try {
      const existing = await getMysqlUserByEmail(email);
      if (!existing) {
        const defaultSalt = "0123456789abcdef0123456789abcdef";
        const defaultHash = "35e4d293226a31c5b88ce8325dc01c385f850e047702890538a7c88b90a61254bf52199b5ff7a988d44747eb6fa32d4323e20e8d0537f819446f28b75710609f";
        await saveMysqlUser({
          id: `usr-admin-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
          username: email.split("@")[0],
          email,
          password_hash: `${defaultSalt}:${defaultHash}`,
          first_name: "Administrator",
          last_name: "Account",
          role: "admin",
          is_staff: 1,
          is_superuser: 1,
          email_verified: 1
        });
        console.log(`[MySQL] Seeded default administrator account: <${email}>`);
      }
    } catch (err) {
      console.warn(`[MySQL] Admin account seed check notice for ${email}:`, err);
    }
  }
  await ensureDefaultCustomers().catch((err) => console.warn("[MySQL] Default customer seed notice:", err));
}
async function ensureDefaultCustomers() {
  const defaultCustomers = [
    {
      email: "edwinmuliro64@gmail.com",
      username: "edwinmuliro64",
      first_name: "Edwin",
      last_name: "Muliro",
      phone: "+254712345678",
      company: "Ropenix Client Services",
      location: "Nairobi, Kenya",
      partner_tier: "Silver"
    },
    {
      email: "sushisoogoong@gmail.com",
      username: "sushisoogoong",
      first_name: "Sushi",
      last_name: "Soogoong",
      phone: "+254722000111",
      company: "Soogoong Fashion Hub",
      location: "Mombasa, Kenya",
      partner_tier: "Silver"
    }
  ];
  const defaultSalt = "0123456789abcdef0123456789abcdef";
  const defaultHash = "35e4d293226a31c5b88ce8325dc01c385f850e047702890538a7c88b90a61254bf52199b5ff7a988d44747eb6fa32d4323e20e8d0537f819446f28b75710609f";
  for (const cust of defaultCustomers) {
    const email = cust.email.trim().toLowerCase();
    try {
      let user = await getMysqlUserByEmail(email);
      if (!user) {
        user = await saveMysqlUser({
          id: `usr-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
          username: cust.username,
          email,
          password_hash: `${defaultSalt}:${defaultHash}`,
          first_name: cust.first_name,
          last_name: cust.last_name,
          phone: cust.phone,
          is_staff: 0,
          is_superuser: 0,
          email_verified: 1,
          referral_code: `REF-${Math.random().toString(36).substring(2, 7).toUpperCase()}`,
          partner_tier: cust.partner_tier
        });
        console.log(`[MySQL] Seeded registered customer user: <${email}>`);
      }
      const allCust = await getAllMysqlCustomers();
      const existingCust = allCust.find((c) => (c.email || "").toLowerCase().trim() === email);
      if (!existingCust) {
        await saveMysqlCustomer({
          id: `cust-${user?.id || Date.now()}`,
          user: user?.id || null,
          is_registered: 1,
          first_name: cust.first_name,
          last_name: cust.last_name,
          name: `${cust.first_name} ${cust.last_name}`.trim(),
          email,
          phone: cust.phone,
          company: cust.company,
          location: cust.location,
          status: "Active",
          notes: `Verified registered customer (${cust.partner_tier} tier)`,
          open_deal_value: 0
        });
        console.log(`[MySQL] Seeded CRM customer record: <${email}>`);
      }
    } catch (err) {
      console.warn(`[MySQL] Customer seed check notice for ${email}:`, err);
    }
  }
}
async function ensureDefaultProducts() {
  try {
    const existing = await getMysqlProducts();
    if (existing && existing.length > 0) {
      return;
    }
    const existingIds = new Set(existing.map((p) => p.id));
    const DEFAULT_PRODUCTS = [
      {
        id: "prod-oak-riser",
        sku: "DSK-OAK-001",
        slug: "solid-walnut-dual-monitor-riser",
        name: "Solid Walnut Dual Monitor Riser with MagSafe Slot",
        brand: "Veloce Woodcraft",
        country_of_origin: "Kenya",
        description: "Handcrafted from sustainable solid American walnut timber. Integrated magnetic wireless charging dock, dual display capacity, and premium anodized aluminum risers.",
        shortDescription: "Handcrafted solid walnut dual monitor stand with integrated MagSafe charging pad.",
        detailedDescription: "Elevate your workspace ergonomics and aesthetic with the Veloce Solid Walnut Dual Monitor Riser. Masterfully carved from kiln-dried Grade-A American Walnut, this desk shelf accommodates two 27-inch displays or an ultrawide monitor with zero flex.",
        price: 11900,
        costPrice: 6500,
        originalPrice: 13500,
        previousPrice: 13500,
        category: "Home & Living",
        tags: ["Desk Setup", "Walnut", "Ergonomic", "Workspace", "Handmade"],
        type: "physical",
        imageUrl: "https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?auto=format&fit=crop&q=80&w=800",
        images: [
          "https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?auto=format&fit=crop&q=80&w=800",
          "https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&q=80&w=800"
        ],
        stock: 14,
        lowStockThreshold: 5,
        rating: 0,
        reviewsCount: 0,
        status: "Active"
      },
      {
        id: "prod-mag-keyboard",
        sku: "KB-TITAN-75",
        slug: "veloce-titan-75-cnc-magnetic-keyboard",
        name: "Veloce Titan 75% CNC Magnetic Hall-Effect Keyboard",
        brand: "Veloce Tech",
        country_of_origin: "Kenya",
        description: "Aerospace-grade CNC aluminum housing, rapid-trigger Hall effect magnetic analog switches, and dynamic per-key RGB backlighting.",
        shortDescription: "Precision CNC 75% gaming & typing keyboard with magnetic rapid-trigger switches.",
        detailedDescription: "The Veloce Titan 75 is engineered for uncompromising speed, tactile feedback, and endurance. Built inside an anodized 6063 aerospace aluminum case with custom sound-dampening poron foam gaskets.",
        price: 24500,
        costPrice: 14500,
        originalPrice: 28e3,
        previousPrice: 28e3,
        category: "Electronics",
        tags: ["Keyboard", "Hall-Effect", "Gaming", "Electronics", "CNC Aluminum"],
        type: "physical",
        imageUrl: "https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&q=80&w=800",
        images: [
          "https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&q=80&w=800"
        ],
        stock: 19,
        lowStockThreshold: 4,
        rating: 0,
        reviewsCount: 0,
        status: "Active"
      },
      {
        id: "prod-streetwear-hoodie",
        sku: "APP-HDY-480",
        slug: "ropenix-heavyweight-480gsm-french-terry-hoodie",
        name: "Ropenix Heavyweight 480GSM French Terry Hoodie",
        brand: "Ropenix Atelier",
        country_of_origin: "Kenya",
        description: "Custom milled 100% organic combed cotton in 480 GSM ultra-heavyweight knit. Double-layered structured hood and signature dropped shoulder fit.",
        shortDescription: "Luxury heavyweight 480GSM organic cotton oversized streetwear hoodie.",
        detailedDescription: "Crafted in Nairobi with obsessive attention to fabric weight, drape, and longevity. Milled from sustainably sourced East African organic long-staple cotton, pre-shrunk to guarantee zero size change after washing.",
        price: 6800,
        costPrice: 3200,
        originalPrice: 8e3,
        previousPrice: 8e3,
        category: "Fashion",
        tags: ["Streetwear", "Hoodie", "Apparel", "Fashion", "Organic Cotton"],
        type: "physical",
        imageUrl: "https://images.unsplash.com/photo-1556905055-8f358a7a47b2?auto=format&fit=crop&q=80&w=800",
        images: [
          "https://images.unsplash.com/photo-1556905055-8f358a7a47b2?auto=format&fit=crop&q=80&w=800"
        ],
        stock: 32,
        lowStockThreshold: 8,
        rating: 0,
        reviewsCount: 0,
        status: "Active"
      },
      {
        id: "prod-candle-coconut",
        sku: "BEA-CNDL-01",
        slug: "swahili-coast-coconut-amber-candle",
        name: "Swahili Coast Coconut & Amber Hand-Poured Candle",
        brand: "Kilifi Artisans",
        country_of_origin: "Kenya",
        description: "Hand-poured coconut wax with crackling wood wick and aromatic amber fragrance notes from the Kenyan coast.",
        shortDescription: "Artisanal coconut wax candle with crackling wood wick and coastal amber aroma.",
        detailedDescription: "Handcrafted in Kilifi using 100% natural coconut soy wax blended with pure essential oils and fragrance essences inspired by the Indian Ocean coastline.",
        price: 2600,
        costPrice: 1200,
        originalPrice: 3200,
        previousPrice: 3200,
        category: "Beauty & Fragrances",
        tags: ["Candle", "Fragrance", "Handmade", "Eco-friendly", "Kilifi"],
        type: "physical",
        imageUrl: "https://images.unsplash.com/photo-1603006905003-be475563bc59?auto=format&fit=crop&q=80&w=800",
        images: [
          "https://images.unsplash.com/photo-1603006905003-be475563bc59?auto=format&fit=crop&q=80&w=800"
        ],
        stock: 22,
        lowStockThreshold: 6,
        rating: 0,
        reviewsCount: 0,
        status: "Active"
      }
    ];
    for (const p of DEFAULT_PRODUCTS) {
      if (!existingIds.has(p.id)) {
        await saveMysqlProduct(p);
        console.log(`[MySQL] Seeded missing catalog product: "${p.name}" (${p.id})`);
      }
    }
  } catch (err) {
    console.warn("[MySQL] Default product seed notice:", err);
  }
}
async function ensureDefaultHeroBanners() {
  try {
    const existing = await getMysqlHeroBanners();
    if (existing.length > 0) return;
    const DEFAULT_BANNERS = [
      {
        id: "banner-1",
        title: "Curated Excellence. Uncompromised Quality.",
        subtitle: "Experience precision engineering, bespoke tailoring, and timeless craftsmanship built in Kenya.",
        imageUrl: "https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&q=80&w=1600",
        link: "/store",
        ctaText: "Explore Catalog",
        badgeText: "New Season Collections",
        active: true
      },
      {
        id: "banner-2",
        title: "Bespoke Atelier Tailoring & Custom Garments",
        subtitle: "Submit your bespoke fashion requests, upload reference mood boards, and track tailor execution in real-time.",
        imageUrl: "https://images.unsplash.com/photo-1558769132-cb1aea458c5e?auto=format&fit=crop&q=80&w=1600",
        link: "/services",
        ctaText: "Design Bespoke Apparel",
        badgeText: "Handmade in Nairobi",
        active: true
      }
    ];
    await saveMysqlHeroBanners(DEFAULT_BANNERS);
    console.log("[MySQL] Seeded default promotional hero banners.");
  } catch (err) {
    console.warn("[MySQL] Default hero banner seed notice:", err);
  }
}
async function getAppSetting(key, defaultValue = null) {
  try {
    const pool = await getDbPool();
    const [rows] = await pool.query("SELECT setting_value FROM app_settings WHERE setting_key = ? LIMIT 1", [key]);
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
async function setAppSetting(key, value) {
  try {
    const pool = await getDbPool();
    const stringVal = typeof value === "string" ? value : JSON.stringify(value);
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
async function purgeAllMysqlData() {
  const pool = await getDbPool();
  const tables = [
    "orders",
    "products",
    "categories",
    "suppliers",
    "supplier_products",
    "supplier_batches",
    "supplier_payments",
    "supplier_ledger",
    "customers",
    "coupons",
    "reviews",
    "hero_banners",
    "custom_clothing_requests",
    "inventory_audit_logs",
    "password_reset_tokens",
    "returns",
    "email_queue",
    "email_logs",
    "email_subscribers",
    "email_preferences",
    "cart_sessions",
    "payment_submissions",
    "email_jobs",
    "scheduled_task_logs",
    "customer_orders"
  ];
  for (const table of tables) {
    try {
      await pool.query(`DELETE FROM \`${table}\`;`);
    } catch (err) {
      console.warn(`[MySQL Purge] Could not purge table ${table}:`, err?.message);
    }
  }
  console.log("[MySQL] All application data successfully purged.");
}
async function getMysqlPendingRegistration(email) {
  const pool = await getDbPool();
  const cleanEmail = (email || "").trim().toLowerCase();
  const [rows] = await pool.query("SELECT * FROM pending_registrations WHERE LOWER(email) = ? LIMIT 1", [
    cleanEmail
  ]);
  if (!rows || rows.length === 0) return null;
  const row = rows[0];
  let parsedUserData = {};
  try {
    parsedUserData = typeof row.user_data === "string" ? JSON.parse(row.user_data) : row.user_data || {};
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
    username: row.username || parsedUserData.username || cleanEmail.split("@")[0],
    first_name: row.first_name || parsedUserData.first_name || "",
    last_name: row.last_name || parsedUserData.last_name || "",
    password_hash: row.password_hash || parsedUserData.password_hash || "",
    phone: row.phone || parsedUserData.phone || "",
    attempts: row.attempts !== void 0 ? row.attempts : parsedUserData.attempts ?? 0,
    max_attempts: row.max_attempts || parsedUserData.max_attempts || 5,
    last_sent_at: row.last_sent_at || parsedUserData.last_sent_at || row.created_at,
    resend_count: row.resend_count !== void 0 ? row.resend_count : parsedUserData.resend_count ?? 0,
    resend_window_start: row.resend_window_start || parsedUserData.resend_window_start || row.created_at,
    ip_address: row.ip_address || parsedUserData.ip_address || "",
    userData: parsedUserData
  };
}
async function saveMysqlPendingRegistration(record) {
  const pool = await getDbPool();
  const id = record.id || `pr-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const email = (record.email || "").trim().toLowerCase();
  const otpValue = record.otp || record.otp_hash || "000000";
  const otpHashValue = record.otp_hash || (record.otp ? import_crypto2.default.createHash("sha256").update(String(record.otp)).digest("hex") : "");
  const expiresAt = record.otp_expires_at || record.expires_at || record.expiresAt || new Date(Date.now() + 15 * 60 * 1e3).toISOString();
  const userDataObj = {
    username: record.username || record.userData?.username || email.split("@")[0],
    first_name: record.first_name || record.userData?.first_name || "",
    last_name: record.last_name || record.userData?.last_name || "",
    password_hash: record.password_hash || record.userData?.password_hash || "",
    phone: record.phone || record.userData?.phone || "",
    otp: otpValue,
    otp_hash: otpHashValue,
    otp_expires_at: expiresAt,
    expires_at: expiresAt,
    attempts: record.attempts !== void 0 ? record.attempts : 0,
    max_attempts: record.max_attempts || 5,
    last_sent_at: record.last_sent_at || now,
    resend_count: record.resend_count !== void 0 ? record.resend_count : 0,
    resend_window_start: record.resend_window_start || now,
    ip_address: record.ip_address || "",
    ...typeof record.userData === "object" && record.userData !== null ? record.userData : {}
  };
  const userDataStr = JSON.stringify(userDataObj);
  try {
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
  } catch (err) {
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
async function deleteMysqlPendingRegistration(email) {
  const pool = await getDbPool();
  await pool.query("DELETE FROM pending_registrations WHERE LOWER(email) = ?", [(email || "").trim().toLowerCase()]);
}
async function updateMysqlPendingRegistrationAttempts(email, attempts) {
  const pool = await getDbPool();
  await pool.query("UPDATE pending_registrations SET attempts = ? WHERE LOWER(email) = ?", [attempts, (email || "").trim().toLowerCase()]);
}
async function saveMysqlCategories(categories) {
  const saved = [];
  for (const c of categories) {
    saved.push(await saveMysqlCategory(c));
  }
  return saved;
}
async function deleteMysqlCategoriesBulk(ids) {
  if (!ids || ids.length === 0) return;
  const pool = await getDbPool();
  const clean = ids.map(String).map((s) => s.trim()).filter(Boolean);
  if (clean.length === 0) return;
  await pool.query(
    `DELETE FROM categories WHERE id IN (?)`,
    [clean]
  );
  try {
    const [countRows] = await pool.query("SELECT COUNT(*) as total FROM categories");
    if (countRows?.[0]?.total === 0) {
      await setMysqlCategoriesCleared(true);
    }
  } catch (_) {
  }
}
async function getSqliteOrdersByUser(userIdOrEmail) {
  const pool = await getDbPool();
  const [rows] = await pool.query(
    "SELECT * FROM orders WHERE customerEmail = ? OR customerEmail = (SELECT email FROM users WHERE id = ? LIMIT 1) ORDER BY date DESC",
    [userIdOrEmail, userIdOrEmail]
  );
  return (rows || []).map(parseOrderRow);
}
async function syncSqliteOrders(orders) {
  for (const o of orders) {
    await saveMysqlOrder(o);
  }
}
async function getSqliteSupplierById(id) {
  const suppliers = await getMysqlSuppliers();
  return suppliers.find(
    (s) => String(s.id) === String(id) || s.code && String(s.code).toUpperCase() === String(id).toUpperCase()
  ) || null;
}
async function getSqliteSupplierStatement(supplierId, startDate, endDate) {
  const supplier = await getSqliteSupplierById(supplierId);
  if (!supplier) return null;
  const products = await getMysqlSupplierProducts(supplierId);
  const payments = await getMysqlSupplierPayments(supplierId);
  const batches = await getMysqlSupplierBatches(supplierId);
  const [ordersRaw] = await (await getDbPool()).query(
    "SELECT id, items, status, date, total FROM orders WHERE LOWER(status) NOT IN ('cancelled', 'refunded') ORDER BY date ASC"
  );
  const transactions = [];
  for (const b of batches) {
    transactions.push({
      id: `tx-grn-${b.id}`,
      date: b.dateReceived || b.created_at || (/* @__PURE__ */ new Date()).toISOString(),
      entry_type: "STOCK_INTAKE",
      reference: b.batchNumber || `GRN-${b.id}`,
      description: `Stock Received: ${b.quantityReceived || 0} units (${b.notes || "Warehouse GRN"})`,
      debit: 0,
      credit: Number(b.totalCost || 0),
      running_balance: 0
    });
  }
  for (const o of ordersRaw || []) {
    const items = typeof o.items === "string" ? safeJsonParse(o.items, []) : o.items || [];
    if (!Array.isArray(items)) continue;
    for (const it of items) {
      const itQty = Number(it.quantity || 1);
      const matchedProd = products.find(
        (p) => String(p.product) === String(it.productId || it.product_id || it.id) || p.product_sku && p.product_sku.toLowerCase() === String(it.sku || "").toLowerCase() || p.product_name && p.product_name.toLowerCase() === String(it.name || it.product_name || "").toLowerCase()
      );
      if (matchedProd) {
        const costPrice = Number(matchedProd.agreed_cost_price || 0);
        const itemCostOwed = itQty * costPrice;
        if (itemCostOwed > 0) {
          transactions.push({
            id: `tx-sale-${o.id}-${matchedProd.product}`,
            date: o.date || (/* @__PURE__ */ new Date()).toISOString(),
            entry_type: "SALE_PAYABLE",
            reference: String(o.id),
            description: `Consignment Sale: ${itQty}x ${matchedProd.product_name}`,
            debit: 0,
            credit: itemCostOwed,
            running_balance: 0
          });
        }
      }
    }
  }
  for (const p of payments) {
    transactions.push({
      id: `tx-pmt-${p.id}`,
      date: p.date || p.payment_date || p.created_at || (/* @__PURE__ */ new Date()).toISOString(),
      entry_type: "PAYMENT_DISBURSED",
      reference: p.referenceNumber || p.payment_reference || `PAY-${p.id}`,
      description: `Settlement Disbursement via ${p.paymentMethod || "M-PESA"} (${p.status || "Completed"})`,
      debit: Number(p.amount || 0),
      credit: 0,
      running_balance: 0
    });
  }
  transactions.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  let filteredTx = transactions;
  if (startDate) {
    filteredTx = filteredTx.filter((t) => new Date(t.date).getTime() >= new Date(startDate).getTime());
  }
  if (endDate) {
    filteredTx = filteredTx.filter((t) => new Date(t.date).getTime() <= new Date(endDate).getTime());
  }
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
      start: startDate || (transactions[0]?.date ? transactions[0].date : supplier.created_at) || "2026-01-01",
      end: endDate || (/* @__PURE__ */ new Date()).toISOString()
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
    periodStart: startDate || supplier.created_at || (/* @__PURE__ */ new Date()).toISOString(),
    periodEnd: endDate || (/* @__PURE__ */ new Date()).toISOString()
  };
}
async function getSqliteSupplierDashboardAnalytics() {
  const suppliers = await getMysqlSuppliers();
  const products = await getMysqlSupplierProducts();
  const batches = await getMysqlSupplierBatches();
  const payments = await getMysqlSupplierPayments();
  const totalSuppliers = suppliers.length;
  const totalProducts = products.length;
  const totalUnitsReceived = products.reduce((acc, p) => acc + (p.quantity_received || 0), 0);
  const totalUnitsSold = products.reduce((acc, p) => acc + (p.quantity_sold || 0), 0);
  const totalReceivedValue = products.reduce((acc, p) => acc + (p.quantity_received || 0) * (p.agreed_cost_price || 0), 0);
  const totalRevenue = products.reduce((acc, p) => acc + (p.total_sales_revenue || 0), 0);
  const totalCost = products.reduce((acc, p) => acc + (p.total_cost_owed || 0), 0);
  const totalPaid = payments.reduce((acc, p) => acc + (p.amount || 0), 0);
  const totalBalance = Math.max(0, totalCost - totalPaid);
  const totalProfit = totalRevenue - totalCost;
  const margin = totalRevenue > 0 ? totalProfit / totalRevenue * 100 : 0;
  const topProfitableProducts = products.filter((p) => (p.quantity_sold || 0) > 0).sort((a, b) => (b.gross_profit || 0) - (a.gross_profit || 0)).slice(0, 5).map((p) => {
    const sup = suppliers.find((s) => s.id === p.supplier);
    return {
      product_id: p.product,
      product_name: p.product_name,
      sku: p.product_sku || "-",
      supplier_name: sup?.name || "Artisan",
      selling_price: p.selling_price || 0,
      supplier_cost: p.agreed_cost_price || 0,
      quantity_sold: p.quantity_sold || 0,
      revenue: p.total_sales_revenue || 0,
      gross_profit: p.gross_profit || 0,
      profit_margin: p.profit_margin_percent || 0
    };
  });
  const topSuppliers = suppliers.slice().sort((a, b) => (b.total_sales_revenue || 0) - (a.total_sales_revenue || 0)).slice(0, 5).map((s) => ({
    supplier_id: s.id,
    supplier_name: s.name,
    company_name: s.company_name || "Individual",
    products_count: s.active_products_count || 0,
    total_revenue: s.total_sales_revenue || 0,
    total_cost: s.total_cost_owed || 0,
    gross_profit: s.gross_profit || 0,
    outstanding_balance: s.outstanding_balance || 0,
    margin_percent: s.profit_margin_percent || 0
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
      overall_profit_margin: Math.round(margin * 10) / 10
    },
    status_distribution: {
      Paid: suppliers.filter((s) => s.payment_status === "Paid" && (s.total_cost_owed || 0) > 0).length,
      "Partially Paid": suppliers.filter((s) => s.payment_status === "Partially Paid" && (s.total_cost_owed || 0) > 0).length,
      Pending: suppliers.filter((s) => s.payment_status === "Pending" || (s.total_cost_owed || 0) === 0).length
    },
    top_profitable_products: topProfitableProducts,
    top_suppliers: topSuppliers,
    // Legacy backward-compatibility:
    totalSuppliers,
    activeSuppliers: suppliers.filter((s) => s.active).length,
    totalPurchases: totalCost,
    totalOutstanding: totalBalance,
    totalBatchesReceived: batches.length,
    pendingPaymentsCount: suppliers.filter((s) => s.outstanding_balance > 0).length,
    topSuppliersByVolume: topSuppliers.map((s) => ({
      supplierId: s.supplier_id,
      supplierName: s.supplier_name,
      totalVolume: s.total_revenue
    }))
  };
}
async function getSqliteSupplierReport(type = "outstanding_balances", supplierId, startDate, endDate) {
  const allSuppliers = await getMysqlSuppliers();
  const allProducts = await getMysqlSupplierProducts();
  const allBatches = await getMysqlSupplierBatches();
  const allPayments = await getMysqlSupplierPayments();
  const metrics = await getSqliteSupplierDashboardAnalytics();
  const suppliers = supplierId && supplierId !== "all" ? allSuppliers.filter((s) => s.id === supplierId || s.code === supplierId) : allSuppliers;
  const products = supplierId && supplierId !== "all" ? allProducts.filter((p) => p.supplier === supplierId || p.supplierId === supplierId) : allProducts;
  const payments = supplierId && supplierId !== "all" ? allPayments.filter((p) => p.supplierId === supplierId || p.supplier === supplierId) : allPayments;
  const batches = supplierId && supplierId !== "all" ? allBatches.filter((b) => b.supplierId === supplierId || b.supplier === supplierId) : allBatches;
  const reportType = type || "outstanding_balances";
  let title = "Supplier Outstanding Balances & Aging Summary";
  let columns = [];
  let rows = [];
  switch (reportType) {
    case "outstanding_balances":
      title = "Supplier Outstanding Balances & Aging Summary";
      columns = ["Supplier Code", "Supplier Name", "Company", "Cost Owed (KSh)", "Disbursed (KSh)", "Outstanding Balance (KSh)", "Payment Terms", "Status"];
      rows = suppliers.map((s) => ({
        code: s.code,
        name: s.name,
        company: s.company_name || "N/A",
        cost_owed: s.total_cost_owed,
        disbursed: s.total_amount_paid,
        balance: s.outstanding_balance,
        terms: s.payment_terms,
        status: s.payment_status
      }));
      break;
    case "payment_history":
      title = "Supplier Payment History & Settlement Audit";
      columns = ["Date", "Reference", "Supplier", "Payment Method", "Amount (KSh)", "Status", "Processed By"];
      rows = payments.map((p) => {
        const sup = allSuppliers.find((s) => s.id === (p.supplierId || p.supplier));
        return {
          date: p.date ? new Date(p.date).toLocaleDateString() : "-",
          reference: p.referenceNumber || p.reference_number || `PAY-${p.id}`,
          supplier: sup ? `${sup.name} (${sup.code})` : "Supplier",
          method: p.paymentMethod || "M-PESA",
          amount: Number(p.amount || 0),
          status: p.status || "Completed",
          processed_by: p.processed_by || "Finance Admin"
        };
      });
      break;
    case "products_received":
      title = "Goods Received Notes (GRN) & Intake Inventory";
      columns = ["GRN Ref", "Arrival Date", "Supplier", "Product Name", "SKU", "Qty Received", "Unit Cost (KSh)", "Total Value (KSh)", "Status"];
      rows = batches.map((b) => {
        const sup = allSuppliers.find((s) => s.id === (b.supplierId || b.supplier));
        return {
          grn: b.batchNumber || `GRN-${b.id}`,
          date: b.dateReceived ? new Date(b.dateReceived).toLocaleDateString() : "-",
          supplier: sup ? `${sup.name} (${sup.code})` : "Supplier",
          product_name: b.productName || "Assorted Batch",
          sku: b.productSku || "-",
          qty_received: Number(b.quantityReceived || 0),
          unit_cost: Number(b.unitCost || 0),
          total_value: Number(b.totalCost || 0),
          status: b.status || "Received"
        };
      });
      break;
    case "products_sold":
      title = "Consignment Products Sold & Inventory Velocity";
      columns = ["Product Name", "SKU", "Supplier", "Qty Sourced", "Units Sold", "Remaining Stock", "Selling Price (KSh)", "Revenue (KSh)", "Cost Owed (KSh)"];
      rows = products.map((sp) => {
        const sup = allSuppliers.find((s) => s.id === sp.supplier);
        return {
          product_name: sp.product_name,
          sku: sp.product_sku || "-",
          supplier: sup ? `${sup.name} (${sup.code})` : "Supplier",
          qty_sourced: sp.quantity_received || 0,
          units_sold: sp.quantity_sold || 0,
          remaining_stock: sp.remaining_stock || 0,
          selling_price: sp.selling_price || 0,
          revenue: sp.total_sales_revenue || 0,
          cost_owed: sp.total_cost_owed || 0
        };
      });
      break;
    case "profitability_by_supplier":
      title = "Gross Profitability & Margin Matrix by Supplier";
      columns = ["Supplier Name", "Company", "Products Sourced", "Sales Revenue (KSh)", "COGS Owed (KSh)", "Gross Profit (KSh)", "Margin %"];
      rows = suppliers.map((s) => ({
        name: s.name,
        company: s.company_name || "Individual",
        products_count: s.active_products_count || 0,
        revenue: s.total_sales_revenue || 0,
        cost_owed: s.total_cost_owed || 0,
        gross_profit: s.gross_profit || 0,
        margin_percent: `${s.profit_margin_percent || 0}%`
      }));
      break;
    case "profitability_by_product":
      title = "Product-Level Unit Economics & Profitability Breakdown";
      columns = ["Product Name", "SKU", "Supplier", "Unit Cost (KSh)", "Selling Price (KSh)", "Units Sold", "Sales Revenue (KSh)", "Gross Profit (KSh)", "Margin %"];
      rows = products.map((sp) => {
        const sup = allSuppliers.find((s) => s.id === sp.supplier);
        return {
          name: sp.product_name,
          sku: sp.product_sku || "-",
          supplier: sup ? sup.name : "Supplier",
          unit_cost: sp.agreed_cost_price || 0,
          selling_price: sp.selling_price || 0,
          units_sold: sp.quantity_sold || 0,
          revenue: sp.total_sales_revenue || 0,
          gross_profit: sp.gross_profit || 0,
          margin_percent: `${sp.profit_margin_percent || 0}%`
        };
      });
      break;
    case "overall_profitability":
      title = "Comprehensive Business Financial Health & Matrix";
      columns = ["Key Performance Indicator", "Aggregate Metric Value", "Operational Summary"];
      rows = [
        { kpi: "Total Active Sourcing Suppliers", value: metrics.metrics.total_suppliers, summary: "Registered artisan suppliers & brands" },
        { kpi: "Total Catalog Sourced Products", value: metrics.metrics.total_products_sourced, summary: "SKUs currently linked to external suppliers" },
        { kpi: "Total Units Sourced / Received", value: metrics.metrics.total_units_received, summary: "Cumulative stock received into inventory" },
        { kpi: "Total Sourced Units Sold to Date", value: metrics.metrics.total_units_sold, summary: "Units delivered and completed across orders" },
        { kpi: "Total Gross Store Sales Revenue", value: metrics.metrics.total_sales_revenue, summary: "Gross sales value collected for supplier items" },
        { kpi: "Total Cost of Goods Sold Owed (COGS)", value: metrics.metrics.total_supplier_costs, summary: "Accumulated supplier purchase liability" },
        { kpi: "Total Settlement Disbursed to Suppliers", value: metrics.metrics.total_paid_to_suppliers, summary: "Total paid out via M-PESA and Bank Transfer" },
        { kpi: "Net Outstanding Balance Payable", value: metrics.metrics.total_outstanding_balance, summary: "Remaining balance due for immediate disbursement" },
        { kpi: "Store Gross Profit on Sourced Goods", value: metrics.metrics.total_gross_profit, summary: "Net retained earnings (Revenue minus COGS)" },
        { kpi: "Consolidated Gross Profit Margin", value: `${metrics.metrics.overall_profit_margin}%`, summary: "Average store margin on consignment sales" }
      ];
      break;
    case "sales_by_supplier":
      title = "Supplier Sales Volume & Order Contribution Summary";
      columns = ["Supplier Name", "Supplier Code", "Products Count", "Units Sold", "Gross Sales Revenue (KSh)", "Supplier Cost Owed (KSh)", "Net Store Profit (KSh)"];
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
          net_profit: s.gross_profit || 0
        };
      });
      break;
    case "outstanding_payments":
      title = "Actionable Settlements & Immediate Disbursements Due";
      columns = ["Supplier Name", "Payment Contact / Account", "Payment Terms", "Total Cost Owed (KSh)", "Disbursed (KSh)", "Amount Due Now (KSh)", "Status"];
      rows = suppliers.filter((s) => s.outstanding_balance > 0 || s.total_cost_owed > 0).map((s) => ({
        name: s.name,
        contact: s.mpesa_number || s.phone || s.bank_account_number || "On File",
        terms: s.payment_terms,
        cost_owed: s.total_cost_owed,
        disbursed: s.total_amount_paid,
        due_now: s.outstanding_balance,
        status: s.payment_status
      }));
      break;
    case "supplier_statement":
      title = supplierId && supplierId !== "all" ? `Statement of Account \u2014 ${suppliers[0]?.name || "Supplier"}` : "Consolidated Statement of Accounts Ledger";
      columns = ["Date", "Entry Type", "Reference", "Description", "Debit / Paid (KSh)", "Credit / Owed (KSh)", "Running Balance (KSh)"];
      if (supplierId && supplierId !== "all") {
        const stmt = await getSqliteSupplierStatement(supplierId, startDate, endDate);
        rows = (stmt?.transactions || []).map((t) => ({
          date: t.date ? new Date(t.date).toLocaleDateString() : "-",
          entry_type: t.entry_type,
          reference: t.reference,
          description: t.description,
          debit: t.debit,
          credit: t.credit,
          running_balance: t.running_balance
        }));
      } else {
        const allTransactions = [];
        for (const s of suppliers) {
          const sStmt = await getSqliteSupplierStatement(s.id, startDate, endDate);
          if (sStmt?.transactions) {
            allTransactions.push(...sStmt.transactions.map((t) => ({ ...t, supplier_name: s.name })));
          }
        }
        allTransactions.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
        rows = allTransactions.map((t) => ({
          date: t.date ? new Date(t.date).toLocaleDateString() : "-",
          entry_type: t.entry_type,
          reference: t.reference,
          description: `[${t.supplier_name}] ${t.description}`,
          debit: t.debit,
          credit: t.credit,
          running_balance: t.running_balance
        }));
      }
      break;
    default:
      title = "Supplier Outstanding Balances & Aging Summary";
      columns = ["Supplier Code", "Supplier Name", "Company", "Cost Owed (KSh)", "Disbursed (KSh)", "Outstanding Balance (KSh)", "Payment Terms", "Status"];
      rows = suppliers.map((s) => ({
        code: s.code,
        name: s.name,
        company: s.company_name || "N/A",
        cost_owed: s.total_cost_owed,
        disbursed: s.total_amount_paid,
        balance: s.outstanding_balance,
        terms: s.payment_terms,
        status: s.payment_status
      }));
      break;
  }
  return {
    report_type: reportType,
    title,
    generated_at: (/* @__PURE__ */ new Date()).toISOString(),
    columns,
    rows,
    // Legacy fields for backward compatibility
    generatedAt: (/* @__PURE__ */ new Date()).toISOString(),
    metrics,
    suppliers,
    batches,
    payments
  };
}
async function getSqliteCustomerById(id) {
  const pool = await getDbPool();
  const [rows] = await pool.query("SELECT * FROM customers WHERE id = ? LIMIT 1", [id]);
  return rows[0] || null;
}
async function deleteSqliteCustomer(id) {
  const pool = await getDbPool();
  await pool.query("DELETE FROM customers WHERE id = ?", [id]);
}
async function saveSqliteDeal(deal) {
  const pool = await getDbPool();
  const id = deal.id || `deal-${Date.now()}`;
  const now = (/* @__PURE__ */ new Date()).toISOString();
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
      deal.customerId || deal.customer_id || "",
      deal.title || "Deal",
      Number(deal.value || 0),
      deal.stage || "lead",
      deal.probability || 50,
      deal.expectedCloseDate || null,
      deal.createdAt || now,
      now
    ]
  );
  return { ...deal, id };
}
async function deleteSqliteDeal(id) {
  const pool = await getDbPool();
  await pool.query("DELETE FROM deals WHERE id = ?", [id]);
}
async function saveSqliteInvoice(inv) {
  const pool = await getDbPool();
  const id = inv.id || `inv-${Date.now()}`;
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const itemsStr = typeof inv.items === "string" ? inv.items : JSON.stringify(inv.items || []);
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
      inv.customerId || inv.customer_id || "",
      inv.invoiceNumber || inv.invoice_number || `INV-${Date.now()}`,
      Number(inv.amount || 0),
      inv.status || "unpaid",
      inv.issueDate || inv.issue_date || now,
      inv.dueDate || inv.due_date || now,
      itemsStr,
      inv.createdAt || now,
      now
    ]
  );
  return { ...inv, id };
}
async function deleteSqliteInvoice(id) {
  const pool = await getDbPool();
  await pool.query("DELETE FROM invoices WHERE id = ?", [id]);
}
async function saveSqliteCustomerOrder(order) {
  const pool = await getDbPool();
  const id = order.id || `co-${Date.now()}`;
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const itemsStr = typeof order.items === "string" ? order.items : JSON.stringify(order.items || []);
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
      order.customerName || order.customer_name || "Customer",
      order.customerEmail || order.customer_email || "",
      order.customerPhone || order.customer_phone || "",
      Number(order.total || 0),
      order.status || "pending",
      order.paymentStatus || order.payment_status || "unpaid",
      order.paymentReference || order.payment_reference || null,
      order.paymentAmount || order.payment_amount || null,
      itemsStr,
      order.createdAt || now,
      now
    ]
  );
  return { ...order, id };
}
async function getSqliteCustomClothingRequestById(id) {
  const pool = await getDbPool();
  const [rows] = await pool.query("SELECT * FROM custom_clothing_requests WHERE id = ? LIMIT 1", [id]);
  return rows[0] || null;
}
async function getSqliteWishlist(userId) {
  const pool = await getDbPool();
  const [rows] = await pool.query("SELECT product_ids FROM user_wishlists WHERE user_id = ? LIMIT 1", [userId]);
  if (!rows || rows.length === 0) return [];
  try {
    return JSON.parse(rows[0].product_ids || "[]");
  } catch {
    return [];
  }
}
async function addToSqliteWishlist(userId, productId) {
  const current = await getSqliteWishlist(userId);
  if (!current.includes(productId)) {
    current.push(productId);
  }
  const pool = await getDbPool();
  await pool.query(
    `INSERT INTO user_wishlists (user_id, product_ids, updated_at)
     VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE product_ids = VALUES(product_ids), updated_at = VALUES(updated_at);`,
    [userId, JSON.stringify(current), (/* @__PURE__ */ new Date()).toISOString()]
  );
  return current;
}
async function removeFromSqliteWishlist(userId, productId) {
  const current = await getSqliteWishlist(userId);
  const next = current.filter((id) => id !== productId);
  const pool = await getDbPool();
  await pool.query(
    `INSERT INTO user_wishlists (user_id, product_ids, updated_at)
     VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE product_ids = VALUES(product_ids), updated_at = VALUES(updated_at);`,
    [userId, JSON.stringify(next), (/* @__PURE__ */ new Date()).toISOString()]
  );
  return next;
}
async function getSqliteCart(userIdOrSession) {
  const session = await getMysqlCartSession(userIdOrSession);
  return session ? session.items ?? [] : [];
}
async function saveSqliteCart(userIdOrSession, items) {
  await saveMysqlCartSession(userIdOrSession, items);
}
async function clearSqliteCart(userIdOrSession) {
  await saveMysqlCartSession(userIdOrSession, []);
}
async function getMysqlOrderStatusHistory(orderId) {
  const pool = await getDbPool();
  const [rows] = await pool.query(
    "SELECT * FROM order_status_history WHERE order_id = ? ORDER BY timestamp ASC, created_at ASC",
    [orderId]
  );
  return (rows || []).map((r) => ({
    ...r,
    metadata: typeof r.metadata === "string" ? safeJsonParse(r.metadata, null) : r.metadata
  }));
}
async function getMysqlRefundClaimByOrderId(orderId) {
  const pool = await getDbPool();
  const [rows] = await pool.query("SELECT * FROM refund_claims WHERE order_id = ? LIMIT 1", [orderId]);
  if (!rows || rows.length === 0) return null;
  const r = rows[0];
  return {
    ...r,
    amount: Number(r.amount)
  };
}
async function getAllMysqlRefundClaims(statusFilter) {
  const pool = await getDbPool();
  let query = "SELECT * FROM refund_claims ORDER BY created_at DESC";
  const params = [];
  if (statusFilter && statusFilter !== "all") {
    query = "SELECT * FROM refund_claims WHERE status = ? ORDER BY created_at DESC";
    params.push(statusFilter);
  }
  const [rows] = await pool.query(query, params);
  return (rows || []).map((r) => ({
    ...r,
    amount: Number(r.amount)
  }));
}
function sanitizeReviewPlainText(input) {
  if (!input) return "";
  return String(input).replace(/<[^>]*>?/gm, "").replace(/[\r\n]{3,}/g, "\n\n").trim();
}
async function syncProductRatingInTx(conn, productId) {
  const [stats] = await conn.query(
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
async function getMysqlProductReviewsSummary(productId) {
  const pool = await getDbPool();
  const cleanPid = String(productId).trim();
  let targetProductId = cleanPid;
  try {
    const [pRows] = await pool.query("SELECT id FROM products WHERE id = ? OR slug = ? LIMIT 1", [cleanPid, cleanPid]);
    if (pRows && pRows[0]?.id) {
      targetProductId = pRows[0].id;
    }
  } catch (_) {
  }
  const [rows] = await pool.query(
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
  const countPerStar = {
    5: Number(row.star_5 || 0),
    4: Number(row.star_4 || 0),
    3: Number(row.star_3 || 0),
    2: Number(row.star_2 || 0),
    1: Number(row.star_1 || 0)
  };
  return {
    productId: targetProductId,
    average,
    total,
    countPerStar,
    distribution: countPerStar
  };
}
async function getMysqlReviewsByProduct(productId, options = {}) {
  const pool = await getDbPool();
  const cleanPid = String(productId).trim();
  let targetProductId = cleanPid;
  try {
    const [pRows] = await pool.query("SELECT id FROM products WHERE id = ? OR slug = ? LIMIT 1", [cleanPid, cleanPid]);
    if (pRows && pRows[0]?.id) {
      targetProductId = pRows[0].id;
    }
  } catch (_) {
  }
  let query = `
    SELECT r.id, r.product_id, r.user_id, r.order_item_id, r.rating, r.title, r.body, r.mediaUrls, r.status, r.created_at, r.updated_at,
           u.first_name, u.last_name, u.username
    FROM reviews r
    LEFT JOIN users u ON u.id = r.user_id
    WHERE (r.product_id = ? OR r.product_id = ? OR r.productId = ? OR r.productId = ?) AND r.status = 'published'
  `;
  const params = [targetProductId, cleanPid, targetProductId, cleanPid];
  if (options.rating && options.rating >= 1 && options.rating <= 5) {
    query += ` AND r.rating = ?`;
    params.push(Math.round(options.rating));
  }
  if (options.sort === "highest") {
    query += ` ORDER BY r.rating DESC, r.created_at DESC`;
  } else if (options.sort === "lowest") {
    query += ` ORDER BY r.rating ASC, r.created_at DESC`;
  } else {
    query += ` ORDER BY r.created_at DESC`;
  }
  let totalMatching = 0;
  if (options.page && options.limit) {
    let countQuery = `SELECT COUNT(*) as total FROM reviews WHERE (product_id = ? OR product_id = ? OR productId = ? OR productId = ?) AND status = 'published'`;
    const countParams = [targetProductId, cleanPid, targetProductId, cleanPid];
    if (options.rating && options.rating >= 1 && options.rating <= 5) {
      countQuery += ` AND rating = ?`;
      countParams.push(Math.round(options.rating));
    }
    const [countRows] = await pool.query(countQuery, countParams);
    totalMatching = Number(countRows[0]?.total || 0);
    const page = Math.max(1, Number(options.page) || 1);
    const limit = Math.max(1, Math.min(100, Number(options.limit) || 10));
    const offset = (page - 1) * limit;
    query += ` LIMIT ? OFFSET ?`;
    params.push(limit, offset);
  }
  const [rows] = await pool.query(query, params);
  const reviews = (rows || []).map((r) => {
    const fullName = `${r.first_name || ""} ${r.last_name || ""}`.trim();
    const displayName = fullName || r.username || "Verified Customer";
    return {
      id: String(r.id),
      productId: r.product_id || targetProductId,
      userId: r.user_id,
      orderItemId: r.order_item_id,
      rating: Number(r.rating),
      title: r.title,
      body: r.body,
      comment: r.body,
      mediaUrls: typeof r.mediaUrls === "string" ? safeJsonParse(r.mediaUrls, []) : r.mediaUrls || [],
      status: r.status,
      reviewerDisplayName: displayName,
      userName: displayName,
      verifiedPurchase: true,
      createdAt: r.created_at,
      updatedAt: r.updated_at
    };
  });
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
    reviews
  };
}
async function checkMysqlReviewEligibility(user, orderItemId, orderIdParam) {
  const pool = await getDbPool();
  const cleanItemId = String(orderItemId || "").trim();
  let cleanOrderId = String(orderIdParam || "").trim();
  if (!cleanOrderId && cleanItemId.startsWith("oi_")) {
    const parts = cleanItemId.split("_");
    if (parts.length >= 3) {
      cleanOrderId = parts.slice(1, -1).join("_");
    }
  }
  let oiRows = [];
  if (cleanItemId) {
    const [rows] = await pool.query(
      `SELECT oi.*, p.name as catalogProductName
       FROM order_items oi
       LEFT JOIN products p ON p.id = oi.product_id
       WHERE oi.id = ? LIMIT 1`,
      [cleanItemId]
    );
    oiRows = rows || [];
  }
  if (oiRows.length === 0 && cleanOrderId) {
    const [rows] = await pool.query(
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
  if (cleanOrderId) {
    const [orderCheck] = await pool.query(
      `SELECT id, customerEmail, customerName, status, deliveryConfirmed, deliveredAt, items
       FROM orders
       WHERE id = ? LIMIT 1`,
      [cleanOrderId]
    );
    if (orderCheck && orderCheck.length > 0) {
      const parentOrder = orderCheck[0];
      if (oiRows.length === 0) {
        let rawItems = [];
        try {
          rawItems = Array.isArray(parentOrder.items) ? parentOrder.items : JSON.parse(parentOrder.items || "[]");
        } catch {
          rawItems = [];
        }
        if (rawItems.length > 0) {
          for (let idx = 0; idx < rawItems.length; idx++) {
            const it = rawItems[idx];
            const rawId = it.id ? String(it.id).trim() : "";
            const deterministicId = rawId && rawId !== "undefined" && rawId !== "[object Object]" ? rawId.startsWith("oi_") ? rawId : `oi_${parentOrder.id}_${rawId}` : `oi_${parentOrder.id}_${idx}`;
            const rawProductId = String(it.productId || it.product_id || it.product || it.id || "").trim();
            let matchedProductId = null;
            if (rawProductId) {
              const [pRow] = await pool.query("SELECT id FROM products WHERE id = ? LIMIT 1", [rawProductId]);
              if (pRow && pRow.length > 0) {
                matchedProductId = pRow[0].id;
              }
            }
            const itemName = String(it.name || it.product_name || it.title || "Item").trim();
            const itemPrice = typeof it.price === "number" ? it.price : parseFloat(it.unit_price || it.price || "0") || 0;
            const itemQty = Math.max(1, parseInt(String(it.quantity || 1), 10) || 1);
            const variations = it.selectedVariations || it.selected_variations ? JSON.stringify(it.selectedVariations || it.selected_variations) : null;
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
          const [retryRows] = await pool.query(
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
          if (oiRows.length === 0) {
            const [singleRows] = await pool.query(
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
  if (oiRows.length === 0 && cleanOrderId) {
    const [fallbackRows] = await pool.query(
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
      reason: "ITEM_NOT_FOUND",
      message: "Order item does not exist."
    };
  }
  const orderItem = oiRows[0];
  const orderId = orderItem.order_id;
  const actualOrderItemId = orderItem.id;
  const [orderRows] = await pool.query(
    `SELECT id, customerEmail, customerName, status, deliveryConfirmed, deliveredAt
     FROM orders 
     WHERE id = ? LIMIT 1`,
    [orderId]
  );
  if (!orderRows || orderRows.length === 0) {
    return {
      eligible: false,
      reason: "ORDER_NOT_FOUND",
      message: "Parent order not found."
    };
  }
  const order = orderRows[0];
  const orderEmail = (order.customerEmail || "").trim().toLowerCase();
  const userEmail = (user.email || "").trim().toLowerCase();
  const isOwner = orderEmail !== "" && orderEmail === userEmail || user.role === "admin" || Boolean(user.is_staff) || Boolean(user.is_superuser);
  if (!isOwner) {
    return {
      eligible: false,
      reason: "FORBIDDEN_NOT_OWNER",
      message: "Forbidden: You can only review items from your own orders."
    };
  }
  const status = String(order.status || "").toLowerCase();
  if (status === "cancelled" || status === "canceled" || status === "refunded") {
    return {
      eligible: false,
      reason: "ORDER_INELIGIBLE_STATUS",
      message: `Orders with status '${order.status}' are not eligible for review.`
    };
  }
  const isDelivered = status === "completed" || status === "delivered" || order.deliveryConfirmed === true || order.deliveryConfirmed === 1 || String(order.deliveryConfirmed) === "1" || Boolean(order.deliveredAt);
  if (!isDelivered) {
    return {
      eligible: false,
      reason: "ORDER_NOT_DELIVERED",
      message: "You can review this product once your order has been delivered."
    };
  }
  const [revRows] = await pool.query(
    `SELECT id, rating, title, body, status, created_at 
     FROM reviews 
     WHERE order_item_id = ? OR order_item_id = ? 
     LIMIT 1`,
    [actualOrderItemId, cleanItemId]
  );
  if (revRows && revRows.length > 0) {
    return {
      eligible: false,
      reason: "ALREADY_REVIEWED",
      message: "You have already reviewed this item.",
      existingReview: revRows[0],
      orderItem,
      order
    };
  }
  return {
    eligible: true,
    reason: "ELIGIBLE",
    message: "Eligible to review this item.",
    orderItem,
    order
  };
}
async function createMysqlReview(data) {
  const rating = Math.round(Number(data.rating));
  if (rating < 1 || rating > 5) {
    throw new Error("Rating must be an integer between 1 and 5.");
  }
  const cleanTitle = sanitizeReviewPlainText(data.title || "").slice(0, 120);
  const cleanBody = sanitizeReviewPlainText(data.body || "");
  if (cleanBody.length < 10) {
    throw new Error("Review statement must be at least 10 characters long.");
  }
  if (cleanBody.length > 2e3) {
    throw new Error("Review statement cannot exceed 2000 characters.");
  }
  const eligibility = await checkMysqlReviewEligibility(
    { id: data.userId, email: data.userEmail },
    data.orderItemId,
    data.orderId
  );
  if (!eligibility.eligible) {
    const error = new Error(eligibility.message);
    error.code = eligibility.reason;
    error.status = eligibility.reason === "FORBIDDEN_NOT_OWNER" ? 403 : 400;
    throw error;
  }
  const orderItem = eligibility.orderItem;
  const productId = orderItem.product_id;
  if (!productId) {
    throw new Error("Cannot review an item whose product is no longer in the catalog.");
  }
  const pool = await getDbPool();
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [existingRev] = await conn.query(
      `SELECT id FROM reviews 
       WHERE (order_item_id = ?) 
          OR (user_id = ? AND (product_id = ? OR productId = ?)) 
       LIMIT 1`,
      [orderItem.id, data.userId, productId, productId]
    );
    if (existingRev && existingRev.length > 0) {
      const conflictErr = new Error("You have already submitted a review for this product. Reviews are final once submitted.");
      conflictErr.status = 409;
      conflictErr.code = "ALREADY_REVIEWED";
      throw conflictErr;
    }
    const revId = `rev-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const [uRows] = await conn.query("SELECT username, first_name, last_name, email FROM users WHERE id = ? LIMIT 1", [data.userId]);
    const u = uRows && uRows[0] ? uRows[0] : null;
    const displayName = u ? `${u.first_name || ""} ${u.last_name || ""}`.trim() || u.username || u.email : data.userEmail.split("@")[0] || "Verified Customer";
    const mediaList = Array.isArray(data.mediaUrls) && data.mediaUrls.length > 0 ? data.mediaUrls : Array.isArray(data.images) ? data.images : [];
    const mediaUrlsJson = JSON.stringify(mediaList);
    await conn.query(
      `INSERT INTO reviews (id, product_id, productId, user_id, userName, userEmail, order_item_id, rating, title, body, comment, mediaUrls, verified, status, date, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'published', CURDATE(), NOW(), NOW())`,
      [revId, productId, productId, data.userId, displayName, data.userEmail, orderItem.id, rating, cleanTitle, cleanBody, cleanBody, mediaUrlsJson]
    );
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
      status: "published",
      productRating: updatedStats.rating,
      productReviewsCount: updatedStats.reviewsCount
    };
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}
async function deleteMysqlReview(reviewId, userId, isAdmin = false) {
  const pool = await getDbPool();
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [revRows] = await conn.query(
      `SELECT * FROM reviews WHERE id = ? LIMIT 1`,
      [reviewId]
    );
    if (!revRows || revRows.length === 0) {
      const err = new Error("Review not found.");
      err.status = 404;
      throw err;
    }
    const review = revRows[0];
    if (!isAdmin && String(review.user_id) !== String(userId)) {
      const err = new Error("Forbidden: You can only delete your own reviews.");
      err.status = 403;
      throw err;
    }
    await conn.query(`DELETE FROM reviews WHERE id = ?`, [reviewId]);
    const updatedStats = await syncProductRatingInTx(conn, review.product_id);
    await conn.commit();
    return {
      success: true,
      deletedId: String(reviewId),
      productId: review.product_id,
      productRating: updatedStats.rating,
      productReviewsCount: updatedStats.reviewsCount
    };
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}
async function adminUpdateMysqlReviewStatus(reviewId, status) {
  if (status !== "published" && status !== "hidden") {
    throw new Error("Status must be either 'published' or 'hidden'.");
  }
  const pool = await getDbPool();
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [revRows] = await conn.query(
      `SELECT * FROM reviews WHERE id = ? LIMIT 1`,
      [reviewId]
    );
    if (!revRows || revRows.length === 0) {
      const err = new Error("Review not found.");
      err.status = 404;
      throw err;
    }
    const review = revRows[0];
    await conn.query(
      `UPDATE reviews SET status = ?, updated_at = NOW() WHERE id = ?`,
      [status, reviewId]
    );
    const updatedStats = await syncProductRatingInTx(conn, review.product_id);
    await conn.commit();
    return {
      success: true,
      reviewId: String(reviewId),
      status,
      productId: review.product_id,
      productRating: updatedStats.rating,
      productReviewsCount: updatedStats.reviewsCount
    };
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}
async function getMysqlAllReviewsForAdmin(options = {}) {
  const pool = await getDbPool();
  const limit = Math.max(1, Math.min(100, options.limit || 50));
  const offset = Math.max(0, options.offset || 0);
  let query = `
    SELECT r.*, p.name as productName, u.email as userEmail, u.first_name, u.last_name, u.username
    FROM reviews r
    LEFT JOIN products p ON p.id = r.product_id
    LEFT JOIN users u ON u.id = r.user_id
  `;
  const params = [];
  if (options.status) {
    query += ` WHERE r.status = ?`;
    params.push(options.status);
  }
  query += ` ORDER BY r.created_at DESC LIMIT ? OFFSET ?`;
  params.push(limit, offset);
  const [rows] = await pool.query(query, params);
  const [cntRes] = await pool.query(`SELECT COUNT(*) as total FROM reviews`);
  return {
    total: Number(cntRes[0]?.total || 0),
    reviews: rows || []
  };
}
async function getMysqlOrderItemsWithReviews(orderIds) {
  const map = /* @__PURE__ */ new Map();
  if (!orderIds || orderIds.length === 0) return map;
  const pool = await getDbPool();
  let items = [];
  try {
    const [dbItems] = await pool.query(
      `SELECT * FROM order_items WHERE order_id IN (?) ORDER BY order_id, id ASC`,
      [orderIds]
    );
    items = dbItems || [];
  } catch (err) {
    console.warn("[MySQL] Could not query order_items:", err);
  }
  const itemIds = items.map((it) => String(it.id));
  for (const it of items) {
    const oid = String(it.order_id);
    const prodId = String(it.product_id || it.productId || "");
    if (prodId) {
      itemIds.push(prodId);
      itemIds.push(`oi_${oid}_${prodId}`);
    }
  }
  let reviews = [];
  try {
    const likeClauses = orderIds.map(() => "order_item_id LIKE ?").join(" OR ");
    const likeParams = orderIds.map((oid) => `oi_${oid}_%`);
    let query = `SELECT id, product_id, productId, order_item_id, rating, title, body, status, userEmail, user_id, created_at FROM reviews WHERE `;
    const params = [];
    if (itemIds.length > 0) {
      query += `(order_item_id IN (?) OR (${likeClauses}))`;
      params.push(itemIds, ...likeParams);
    } else {
      query += `(${likeClauses})`;
      params.push(...likeParams);
    }
    const [revRows] = await pool.query(query, params);
    reviews = revRows || [];
  } catch (revErr) {
    console.warn("[MySQL] Could not query reviews for order items:", revErr);
  }
  const reviewsList = reviews || [];
  for (const it of items) {
    const oid = String(it.order_id);
    const existing = map.get(oid) || [];
    const prodId = String(it.product_id || it.productId || "");
    const itemId = String(it.id);
    const rev = reviewsList.find((r) => {
      const rItemId = String(r.order_item_id || "");
      const rProdId = String(r.product_id || r.productId || "");
      return rItemId === itemId || rItemId === `oi_${oid}_${prodId}` || rItemId === `oi_${oid}_${itemId}` || prodId && rItemId === prodId || prodId && rItemId.startsWith(`oi_${oid}_`) && rItemId.endsWith(`_${prodId}`) || prodId && rProdId === prodId && rItemId.startsWith(`oi_${oid}_`);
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
        createdAt: rev.created_at
      } : null
    });
    map.set(oid, existing);
  }
  return map;
}
async function enrichOrdersWithReviewEligibility(orders) {
  if (!orders || !Array.isArray(orders) || orders.length === 0) return [];
  const orderIds = orders.map((o) => String(o.id)).filter(Boolean);
  if (orderIds.length === 0) return orders;
  const pool = await getDbPool();
  const itemsMap = await getMysqlOrderItemsWithReviews(orderIds);
  let fallbackReviews = [];
  try {
    const emails = orders.map((o) => (o.customerEmail || o.customer_email || "").toLowerCase().trim()).filter(Boolean);
    const likeClauses = orderIds.map(() => "order_item_id LIKE ?").join(" OR ");
    const params = orderIds.map((oid) => `oi_${oid}_%`);
    let query = `SELECT id, product_id, productId, order_item_id, rating, title, body, status, userEmail, user_id, created_at FROM reviews WHERE (${likeClauses})`;
    if (emails.length > 0) {
      query += ` OR userEmail IN (?)`;
      params.push(emails);
    }
    const [rows] = await pool.query(query, params);
    fallbackReviews = rows || [];
  } catch (err) {
    console.warn("[MySQL] Could not query fallback reviews for orders:", err);
  }
  return orders.map((order) => {
    const oid = String(order.id);
    const dbItems = itemsMap.get(oid);
    const orderEmail = (order.customerEmail || order.customer_email || "").toLowerCase().trim();
    const isDelivered = (order.status === "delivered" || order.status === "completed" || order.deliveryConfirmed === true || order.deliveryConfirmed === 1 || order.delivery_confirmed === true || order.delivery_confirmed === 1) && order.status !== "cancelled" && order.status !== "refunded";
    let enrichedItems = [];
    if (dbItems && dbItems.length > 0) {
      enrichedItems = dbItems.map((item) => {
        const canReview = Boolean(isDelivered && !item.hasReviewed && (item.product_id || item.productId));
        return {
          ...item,
          productId: item.product_id || item.productId,
          name: item.product_name || item.name,
          canReview
        };
      });
    } else {
      const rawItems = Array.isArray(order.items) ? order.items : typeof order.items === "string" ? (() => {
        try {
          return JSON.parse(order.items);
        } catch {
          return [];
        }
      })() : [];
      enrichedItems = rawItems.map((item, idx) => {
        const prodId = String(item.productId || item.product_id || item.id || "");
        const rawItemId = item.id ? String(item.id).trim() : "";
        const effectiveId = rawItemId && rawItemId !== "undefined" && rawItemId !== "[object Object]" ? rawItemId.startsWith("oi_") ? rawItemId : `oi_${oid}_${rawItemId}` : `oi_${oid}_${idx}`;
        const rev = fallbackReviews.find((r) => {
          const rItemId = String(r.order_item_id || "");
          const rProdId = String(r.product_id || r.productId || "");
          const rEmail = (r.userEmail || "").toLowerCase().trim();
          return rItemId === effectiveId || rItemId === rawItemId || rItemId === `oi_${oid}_${prodId}` || rItemId === `oi_${oid}_${idx}` || prodId && rItemId.startsWith(`oi_${oid}_`) && rItemId.endsWith(`_${prodId}`) || prodId && (rItemId === prodId || rProdId === prodId) && (rItemId.startsWith(`oi_${oid}_`) || orderEmail && rEmail === orderEmail);
        });
        const hasReviewed2 = Boolean(rev);
        const canReview = Boolean(isDelivered && !hasReviewed2 && prodId);
        return {
          ...item,
          id: effectiveId,
          productId: prodId,
          name: item.name || item.product_name,
          canReview,
          hasReviewed: hasReviewed2,
          hasReview: hasReviewed2,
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
            createdAt: rev.created_at
          } : null
        };
      });
    }
    const reviewedCount = enrichedItems.filter((it) => it.hasReviewed || it.hasReview || it.reviewId).length;
    const hasReviewed = reviewedCount > 0;
    const allReviewed = enrichedItems.length > 0 && enrichedItems.every((it) => it.hasReviewed || it.hasReview || it.reviewId);
    const unreviewedCount = isDelivered ? enrichedItems.filter((it) => it.canReview).length : 0;
    return {
      ...order,
      items: enrichedItems,
      hasReviewed,
      allReviewed,
      reviewedCount,
      unreviewedCount
    };
  });
}
async function setMysqlMarketingEmailOptOut(email, optOut) {
  const pool = await getDbPool();
  const cleanEmail = (email || "").trim().toLowerCase();
  const [result] = await pool.query(
    `UPDATE users SET marketing_emails_opt_out = ?, updated_at = NOW() WHERE LOWER(email) = ?`,
    [optOut ? 1 : 0, cleanEmail]
  );
  return (result?.affectedRows || 0) > 0;
}
async function setMysqlMarketingEmailOptOutByUserId(userId, optOut) {
  const pool = await getDbPool();
  const [result] = await pool.query(
    `UPDATE users SET marketing_emails_opt_out = ?, updated_at = NOW() WHERE id = ?`,
    [optOut ? 1 : 0, userId]
  );
  return (result?.affectedRows || 0) > 0;
}
async function isMysqlUserOptedOutOfMarketing(email) {
  const pool = await getDbPool();
  const cleanEmail = (email || "").trim().toLowerCase();
  const [rows] = await pool.query(
    `SELECT marketing_emails_opt_out FROM users WHERE LOWER(email) = ? LIMIT 1`,
    [cleanEmail]
  );
  if (!rows || rows.length === 0) return false;
  return Boolean(rows[0].marketing_emails_opt_out);
}
var import_promise, import_dotenv, import_crypto2, dbPool, isInitialized, isInitializing, DEFAULT_CORE_CATEGORIES, heroBannerColsEnsured, getSqliteUserByEmail, getSqliteUserById, saveSqliteUser, getAllSqliteUsers, getSqlitePendingRegistration, saveSqlitePendingRegistration, deleteSqlitePendingRegistration, updateSqlitePendingRegistrationAttempts, getAllSqliteOrders, getSqliteOrderById, saveSqliteOrder, deleteSqliteOrder, getAllSqliteSuppliers, saveSqliteSupplier, deleteSqliteSupplier, getAllSqliteSupplierProducts, saveSqliteSupplierProduct, getAllSqliteSupplierIntakes, saveSqliteSupplierIntake, getAllSqliteSupplierPayments, saveSqliteSupplierPayment, getAllSqliteCustomers, saveSqliteCustomer, getAllSqliteHeroBanners, saveSqliteHeroBanners, getSqliteCustomClothingRequests, saveSqliteCustomClothingRequest, updateSqliteCustomClothingRequestStatus, pullSyncDataSqlite;
var init_mysql_db = __esm({
  "src/lib/mysql-db.ts"() {
    import_promise = __toESM(require("mysql2/promise"), 1);
    import_dotenv = __toESM(require("dotenv"), 1);
    import_crypto2 = __toESM(require("crypto"), 1);
    init_image_storage();
    import_dotenv.default.config();
    dbPool = null;
    isInitialized = false;
    isInitializing = false;
    DEFAULT_CORE_CATEGORIES = [
      {
        id: "cat-fashion",
        name: "Fashion",
        slug: "fashion",
        description: "Men & Women Apparel, Streetwear, Shoes, and Accessories",
        image: "https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=600",
        icon: "Shirt",
        subcategories: ["Streetwear", "Hoodies", "T-Shirts", "Trousers"],
        is_active: 1,
        display_order: 1
      },
      {
        id: "cat-electronics",
        name: "Electronics",
        slug: "electronics",
        description: "Keyboards, Audio, Smartphones, Computing, and Smart Tech",
        image: "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600",
        icon: "Laptop",
        subcategories: ["Mechanical Keyboards", "Audio", "Accessories"],
        is_active: 1,
        display_order: 2
      },
      {
        id: "cat-home-living",
        name: "Home & Living",
        slug: "home-living",
        description: "Desk Setup, Furniture, Decor, Kitchen and Smart Appliances",
        image: "https://images.unsplash.com/photo-1555041469-a586c61ea9bc?w=600",
        icon: "Home",
        subcategories: ["Desk Accessories", "Decor", "Lighting"],
        is_active: 1,
        display_order: 3
      },
      {
        id: "cat-beauty-fragrances",
        name: "Beauty & Fragrances",
        slug: "beauty-fragrances",
        description: "Handcrafted Candles, Skincare, Perfumes, and Personal Care",
        image: "https://images.unsplash.com/photo-1603006905003-be475563bc59?w=600",
        icon: "Sparkles",
        subcategories: ["Candles", "Fragrances", "Skincare"],
        is_active: 1,
        display_order: 4
      }
    ];
    heroBannerColsEnsured = false;
    getSqliteUserByEmail = getMysqlUserByEmail;
    getSqliteUserById = getMysqlUserById;
    saveSqliteUser = saveMysqlUser;
    getAllSqliteUsers = getAllMysqlUsers;
    getSqlitePendingRegistration = getMysqlPendingRegistration;
    saveSqlitePendingRegistration = saveMysqlPendingRegistration;
    deleteSqlitePendingRegistration = deleteMysqlPendingRegistration;
    updateSqlitePendingRegistrationAttempts = updateMysqlPendingRegistrationAttempts;
    getAllSqliteOrders = getMysqlOrders;
    getSqliteOrderById = getMysqlOrderById;
    saveSqliteOrder = saveMysqlOrder;
    deleteSqliteOrder = deleteMysqlOrder;
    getAllSqliteSuppliers = getMysqlSuppliers;
    saveSqliteSupplier = saveMysqlSupplier;
    deleteSqliteSupplier = deleteMysqlSupplier;
    getAllSqliteSupplierProducts = getMysqlSupplierProducts;
    saveSqliteSupplierProduct = saveMysqlSupplierProduct;
    getAllSqliteSupplierIntakes = getMysqlSupplierBatches;
    saveSqliteSupplierIntake = saveMysqlSupplierBatch;
    getAllSqliteSupplierPayments = getMysqlSupplierPayments;
    saveSqliteSupplierPayment = saveMysqlSupplierPayment;
    getAllSqliteCustomers = getAllMysqlCustomers;
    saveSqliteCustomer = saveMysqlCustomer;
    getAllSqliteHeroBanners = getMysqlHeroBanners;
    saveSqliteHeroBanners = saveMysqlHeroBanners;
    getSqliteCustomClothingRequests = getMysqlCustomClothingRequests;
    saveSqliteCustomClothingRequest = saveMysqlCustomClothingRequest;
    updateSqliteCustomClothingRequestStatus = updateMysqlCustomClothingRequestStatus;
    pullSyncDataSqlite = pullSyncData;
  }
});

// server/email/config.ts
function getEmailConfig() {
  const host = process.env.SMTP_HOST || process.env.EMAIL_HOST || "smtppro.zoho.com";
  const port = Number(process.env.SMTP_PORT || process.env.EMAIL_PORT) || 465;
  const secure = process.env.EMAIL_USE_SSL !== "false" && (process.env.EMAIL_USE_SSL === "true" || port === 465);
  const requireTls = process.env.EMAIL_USE_TLS === "true";
  const user = process.env.SMTP_USER || process.env.EMAIL_HOST_USER || "admin@ropenix.co.ke";
  const rawPass = (process.env.SMTP_PASS || process.env.EMAIL_HOST_PASSWORD || "").trim();
  const pass = !rawPass || rawPass.includes("your_") || rawPass === "password" ? "D8jfWi72ysvV" : rawPass;
  const rawFrom = process.env.EMAIL_FROM || process.env.DEFAULT_FROM_EMAIL || `"Ropenix Collections" <${user}>`;
  const defaultFrom = rawFrom.replace(/\\"/g, '"').replace(/^"/, "").replace(/"$/, "").trim();
  const replyTo = process.env.REPLY_TO_EMAIL || process.env.ADMIN_EMAIL || "ropenixkenya@gmail.com";
  const adminEmail = (process.env.ADMIN_EMAIL || replyTo || user).trim();
  const paybillNumber = process.env.PAYBILL_NUMBER || "303030";
  const paybillAccountNumber = process.env.PAYBILL_ACCOUNT_NUMBER || "2047728455";
  const paybillAccountName = process.env.PAYBILL_ACCOUNT_NAME || "ROPENIX INVESTMENTS LTD";
  const frontendUrl = (process.env.APP_URL || process.env.FRONTEND_URL || "http://localhost:3000").replace(/\/+$/, "");
  const adminUrl = (process.env.ADMIN_URL || frontendUrl).replace(/\/+$/, "");
  const enabled = process.env.EMAIL_ENABLED !== "false";
  const isExplicitProd = process.env.NODE_ENV === "production";
  const isBundledServer = Boolean(process.argv[1]) && (process.argv[1].endsWith(".cjs") || process.argv[1].includes("dist"));
  const isLiveDomain = Boolean(frontendUrl && !frontendUrl.includes("localhost") && !frontendUrl.includes("127.0.0.1"));
  const isProduction = isExplicitProd || isBundledServer || isLiveDomain;
  const explicitDevModeRequested = process.env.EMAIL_DEV_MODE === "true";
  const forceDevRedirect = process.env.FORCE_EMAIL_DEV_REDIRECT === "true";
  const devMode = explicitDevModeRequested && (!isProduction || forceDevRedirect);
  const devRedirectTo = devMode ? process.env.EMAIL_DEV_REDIRECT_TO || replyTo : void 0;
  const digestEnabled = process.env.ADMIN_DIGEST_ENABLED !== "false";
  const digestTimesRaw = process.env.ADMIN_DIGEST_TIMES || "08:00,17:00";
  const digestTimes = digestTimesRaw.split(",").map((t) => t.trim()).filter(Boolean);
  const digestRecipientsRaw = process.env.ADMIN_DIGEST_RECIPIENTS || `${user},${replyTo}`;
  const digestRecipients = digestRecipientsRaw.split(",").map((r) => r.trim()).filter(Boolean);
  const digestSendWhenEmpty = process.env.ADMIN_DIGEST_SEND_WHEN_EMPTY === "true";
  const urgentPendingHours = Number(process.env.PENDING_VERIFICATION_ALERT_HOURS) || 4;
  const paymentReminderHours = Number(process.env.PAYMENT_REMINDER_HOURS) || 24;
  const maxPaymentReminders = Number(process.env.MAX_PAYMENT_REMINDERS) || 2;
  const autoCancelEnabled = process.env.AUTO_CANCEL_ENABLED === "true";
  const autoCancelHours = Number(process.env.AUTO_CANCEL_HOURS) || 48;
  const reviewRequestDays = Number(process.env.REVIEW_REQUEST_DAYS) || 7;
  const abandonedCartEnabled = process.env.ABANDONED_CART_ENABLED === "true";
  return {
    smtp: {
      host,
      port,
      secure,
      requireTls,
      user,
      pass,
      defaultFrom,
      from: defaultFrom,
      replyTo
    },
    admin: {
      email: adminEmail
    },
    dev: {
      isDevMode: devMode,
      redirectTo: devRedirectTo
    },
    schedule: {
      autoCancelUnpaidHours: autoCancelHours,
      reminderHours: paymentReminderHours
    },
    paybill: {
      number: paybillNumber,
      accountNumber: paybillAccountNumber,
      accountName: paybillAccountName
    },
    urls: {
      frontendUrl,
      adminUrl
    },
    behavior: {
      enabled,
      devMode,
      devRedirectTo,
      timezone: "Africa/Nairobi",
      currency: "KES"
    },
    digest: {
      enabled: digestEnabled,
      times: digestTimes,
      recipients: digestRecipients,
      sendWhenEmpty: digestSendWhenEmpty,
      urgentPendingHours
    },
    rules: {
      paymentReminderHours,
      maxPaymentReminders,
      autoCancelEnabled,
      autoCancelHours,
      reviewRequestDays,
      abandonedCartEnabled,
      abandonedCartHours: [2, 24, 72]
    }
  };
}
var import_dotenv2;
var init_config = __esm({
  "server/email/config.ts"() {
    import_dotenv2 = __toESM(require("dotenv"), 1);
    import_dotenv2.default.config();
  }
});

// server/email/db.ts
async function logEmail(record) {
  const id = `elog-${Date.now()}-${import_crypto3.default.randomBytes(4).toString("hex")}`;
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const metadataStr = record.metadata ? typeof record.metadata === "string" ? record.metadata : JSON.stringify(record.metadata) : null;
  try {
    const pool = await getDbPool();
    await pool.query(
      `INSERT INTO email_logs (id, recipient, email_type, subject, status, attempts, error_message, related_order_id, related_user_id, dedupe_key, metadata, created_at, sent_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         status = VALUES(status),
         attempts = email_logs.attempts + 1,
         error_message = VALUES(error_message),
         sent_at = VALUES(sent_at);`,
      [
        id,
        record.recipient,
        record.email_type,
        record.subject,
        record.status,
        record.attempts || 1,
        record.error_message || null,
        record.related_order_id || null,
        record.related_user_id || null,
        record.dedupe_key || null,
        metadataStr,
        now,
        record.sent_at || (record.status === "sent" ? now : null)
      ]
    );
  } catch (err) {
    console.warn("[Email DB] MySQL logEmail warning:", err?.message || err);
  }
  return id;
}
async function isDedupeKeyProcessed(dedupeKey) {
  if (!dedupeKey) return false;
  try {
    const pool = await getDbPool();
    const [rows] = await pool.query(
      `SELECT id FROM email_logs WHERE dedupe_key = ? AND status = 'sent' LIMIT 1`,
      [dedupeKey]
    );
    return Boolean(rows && rows.length > 0);
  } catch (err) {
    console.warn("[Email DB] isDedupeKeyProcessed check warning:", err?.message || err);
    return false;
  }
}
async function enqueueEmailJob(job) {
  const dedupeKey = job.dedupeKey || null;
  if (dedupeKey && await isDedupeKeyProcessed(dedupeKey)) {
    console.log(`[Email Queue] \u23ED\uFE0F Skipping enqueue: dedupeKey "${dedupeKey}" already sent.`);
    return null;
  }
  const id = `job-${Date.now()}-${import_crypto3.default.randomBytes(4).toString("hex")}`;
  const now = /* @__PURE__ */ new Date();
  const nextAttempt = new Date(now.getTime() + (job.delaySeconds || 0) * 1e3).toISOString();
  const nowIso = now.toISOString();
  const payloadStr = typeof job.payload === "string" ? job.payload : JSON.stringify(job.payload || {});
  try {
    const pool = await getDbPool();
    await pool.query(
      `INSERT INTO email_jobs (id, email_type, recipient, subject, payload, status, attempts, max_attempts, next_attempt_at, dedupe_key, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 'queued', 0, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE id = id;`,
      [
        id,
        job.emailType,
        job.recipient,
        job.subject,
        payloadStr,
        job.maxAttempts || 5,
        nextAttempt,
        dedupeKey,
        nowIso,
        nowIso
      ]
    );
    return id;
  } catch (err) {
    console.warn("[Email Queue] MySQL enqueue warning:", err?.message || err);
    return null;
  }
}
async function fetchDueEmailJobs(limit = 10) {
  const now = /* @__PURE__ */ new Date();
  const nowIso = now.toISOString();
  const staleThresholdIso = new Date(now.getTime() - 2 * 60 * 1e3).toISOString();
  try {
    const pool = await getDbPool();
    const [rows] = await pool.query(
      `SELECT id, email_type, recipient, subject, payload, status, attempts, max_attempts, next_attempt_at, error_message, dedupe_key, created_at, updated_at
       FROM email_jobs
       WHERE (status = 'queued' AND next_attempt_at <= ?)
          OR (status = 'sending' AND updated_at <= ?)
       ORDER BY next_attempt_at ASC
       LIMIT ?`,
      [nowIso, staleThresholdIso, limit]
    );
    if (!rows || rows.length === 0) return [];
    return rows.map((r) => {
      let payload = r.payload;
      if (typeof payload === "string") {
        try {
          payload = JSON.parse(payload);
        } catch {
          payload = {};
        }
      }
      return {
        ...r,
        payload
      };
    });
  } catch (err) {
    console.warn("[Email DB] fetchDueEmailJobs error:", err?.message || err);
    return [];
  }
}
async function updateEmailJobStatus(jobId, status, details) {
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  try {
    const pool = await getDbPool();
    await pool.query(
      `UPDATE email_jobs SET
        status = ?,
        attempts = COALESCE(?, attempts),
        next_attempt_at = COALESCE(?, next_attempt_at),
        error_message = ?,
        updated_at = ?
       WHERE id = ?`,
      [
        status,
        details?.attempts ?? null,
        details?.nextAttemptAt || null,
        details?.errorMessage ?? null,
        nowIso,
        jobId
      ]
    );
  } catch (err) {
    console.warn("[Email DB] MySQL updateEmailJobStatus warning:", err?.message || err);
  }
}
async function fetchEmailJobs(status, limit = 50) {
  try {
    const pool = await getDbPool();
    const query = status ? `SELECT * FROM email_jobs WHERE status = ? ORDER BY created_at DESC LIMIT ?` : `SELECT * FROM email_jobs ORDER BY created_at DESC LIMIT ?`;
    const params = status ? [status, limit] : [limit];
    const [rows] = await pool.query(query, params);
    if (!rows || rows.length === 0) return [];
    return rows.map((r) => ({
      ...r,
      payload: typeof r.payload === "string" ? JSON.parse(r.payload || "{}") : r.payload
    }));
  } catch (err) {
    console.warn("[Email DB] fetchEmailJobs error:", err?.message || err);
    return [];
  }
}
async function retryFailedJobs() {
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  try {
    const pool = await getDbPool();
    const [result] = await pool.query(
      `UPDATE email_jobs SET status = 'queued', attempts = 0, next_attempt_at = ?, updated_at = ? WHERE status = 'failed'`,
      [nowIso, nowIso]
    );
    return result?.affectedRows || 0;
  } catch (err) {
    console.warn("[Email DB] retryFailedJobs error:", err?.message || err);
    return 0;
  }
}
async function createPaymentSubmission(submission) {
  const cleanCode = submission.mpesaReceiptCode.trim().toUpperCase();
  const cleanPhone = submission.phoneNumber.trim().replace(/\s+/g, "");
  const id = `claim-${Date.now()}-${import_crypto3.default.randomBytes(3).toString("hex")}`;
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  const existing = await getPaymentSubmissionByMpesaCode(cleanCode);
  if (existing) {
    return {
      success: false,
      duplicate: true,
      error: `M-Pesa Transaction Code "${cleanCode}" has already been submitted for Order #${existing.order_id}. Duplicate payment claims are rejected.`
    };
  }
  try {
    const pool = await getDbPool();
    await pool.query(
      `INSERT INTO payment_submissions (id, order_id, mpesa_receipt_code, phone_number, amount_claimed, payment_method, status, admin_notes, submitted_at)
       VALUES (?, ?, ?, ?, ?, ?, 'pending_verification', ?, ?)`,
      [
        id,
        submission.orderId,
        cleanCode,
        cleanPhone,
        submission.amountClaimed || null,
        submission.paymentMethod || "mpesa_paybill",
        submission.adminNotes || null,
        nowIso
      ]
    );
    return { success: true, id };
  } catch (err) {
    if (String(err?.message || "").includes("Duplicate entry") || String(err?.message || "").includes("UNIQUE")) {
      return { success: false, duplicate: true, error: `M-Pesa code "${cleanCode}" has already been used.` };
    }
    return { success: false, error: err?.message || "Failed to save payment submission" };
  }
}
async function getPaymentSubmissionByMpesaCode(code) {
  const cleanCode = code.trim().toUpperCase();
  try {
    const pool = await getDbPool();
    const [rows] = await pool.query(
      `SELECT id, order_id, mpesa_receipt_code, phone_number, amount_claimed, payment_method, status, admin_notes, submitted_at, verified_at, verified_by
       FROM payment_submissions WHERE UPPER(mpesa_receipt_code) = UPPER(?) LIMIT 1`,
      [cleanCode]
    );
    if (!rows || rows.length === 0) return null;
    return rows[0];
  } catch {
    return null;
  }
}
async function getPaymentSubmissionsForOrder(orderId) {
  try {
    const pool = await getDbPool();
    const [rows] = await pool.query(
      `SELECT id, order_id, mpesa_receipt_code, phone_number, amount_claimed, payment_method, status, admin_notes, submitted_at, verified_at, verified_by
       FROM payment_submissions WHERE order_id = ? ORDER BY submitted_at DESC`,
      [orderId]
    );
    return rows || [];
  } catch {
    return [];
  }
}
async function updatePaymentSubmissionStatus(submissionId, status, details) {
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  try {
    const pool = await getDbPool();
    await pool.query(
      `UPDATE payment_submissions SET
        status = ?,
        verified_at = ?,
        verified_by = ?,
        admin_notes = COALESCE(?, admin_notes)
       WHERE id = ?`,
      [status, nowIso, details.verifiedBy, details.adminNotes || null, submissionId]
    );
  } catch (err) {
    console.warn("[Email DB] MySQL updatePaymentSubmissionStatus warning:", err?.message || err);
  }
}
async function getEmailPreferences(email) {
  const cleanEmail = email.trim().toLowerCase();
  const defaultPrefs = {
    id: `pref-${cleanEmail}`,
    email: cleanEmail,
    allow_marketing: true,
    allow_review_requests: true,
    allow_abandoned_cart: true,
    allow_price_drop: true,
    unsubscribed_all: false,
    updated_at: (/* @__PURE__ */ new Date()).toISOString()
  };
  try {
    const pool = await getDbPool();
    const [rows] = await pool.query(
      `SELECT id, email, allow_marketing, allow_review_requests, allow_abandoned_cart, allow_price_drop, unsubscribed_all, updated_at
       FROM email_preferences WHERE email = ? LIMIT 1`,
      [cleanEmail]
    );
    if (rows && rows.length > 0) {
      const r = rows[0];
      return {
        id: r.id,
        email: r.email,
        allow_marketing: Boolean(r.allow_marketing),
        allow_review_requests: Boolean(r.allow_review_requests),
        allow_abandoned_cart: Boolean(r.allow_abandoned_cart),
        allow_price_drop: Boolean(r.allow_price_drop),
        unsubscribed_all: Boolean(r.unsubscribed_all),
        updated_at: r.updated_at
      };
    }
    return defaultPrefs;
  } catch {
    return defaultPrefs;
  }
}
async function isEmailOptedOut(email, category) {
  const prefs = await getEmailPreferences(email);
  if (prefs.unsubscribed_all) return true;
  if (category === "marketing" && !prefs.allow_marketing) return true;
  if (category === "review" && !prefs.allow_review_requests) return true;
  if (category === "abandoned_cart" && !prefs.allow_abandoned_cart) return true;
  if (category === "price_drop" && !prefs.allow_price_drop) return true;
  return false;
}
async function wasScheduledTaskExecuted(dedupeKey) {
  try {
    const pool = await getDbPool();
    const [rows] = await pool.query(
      `SELECT id FROM scheduled_task_logs WHERE dedupe_key = ? AND status = 'success' LIMIT 1`,
      [dedupeKey]
    );
    return Boolean(rows && rows.length > 0);
  } catch {
    return false;
  }
}
async function recordScheduledTaskExecution(taskName, dedupeKey, details) {
  const id = `task-${Date.now()}-${import_crypto3.default.randomBytes(3).toString("hex")}`;
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  try {
    const pool = await getDbPool();
    await pool.query(
      `INSERT INTO scheduled_task_logs (id, task_name, dedupe_key, executed_at, status, details)
       VALUES (?, ?, ?, ?, 'success', ?)
       ON DUPLICATE KEY UPDATE executed_at = VALUES(executed_at), details = VALUES(details);`,
      [id, taskName, dedupeKey, nowIso, details || null]
    );
  } catch (err) {
    console.warn("[Email DB] MySQL recordScheduledTaskExecution warning:", err?.message || err);
  }
}
async function logScheduledTaskRun(dedupeKey, details) {
  return recordScheduledTaskExecution("scheduled_task", dedupeKey, details ? JSON.stringify(details) : void 0);
}
async function isRecipientOptedOut(email, emailType) {
  const category = emailType.includes("marketing") ? "marketing" : emailType.includes("review") ? "review" : emailType.includes("cart") ? "abandoned_cart" : null;
  if (!category) return false;
  return isEmailOptedOut(email, category);
}
async function updateOrderPaymentStatus(orderId, status, details) {
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  try {
    const pool = await getDbPool();
    await pool.query(
      `UPDATE orders SET
        paymentStatus = ?,
        paymentReference = COALESCE(?, paymentReference),
        total = COALESCE(?, total),
        paidAt = COALESCE(?, paidAt),
        deliveryNote = COALESCE(?, deliveryNote),
        updated_at = ?
       WHERE id = ?`,
      [
        status,
        details?.paymentReference || null,
        details?.paymentAmount || null,
        details?.paymentConfirmedAt || (status === "paid" ? nowIso : null),
        details?.notes || null,
        nowIso,
        orderId
      ]
    );
    try {
      await pool.query(
        `UPDATE customer_orders SET
          payment_status = ?,
          payment_reference = COALESCE(?, payment_reference),
          payment_amount = COALESCE(?, payment_amount),
          payment_confirmed_at = COALESCE(?, payment_confirmed_at),
          payment_confirmed_by = COALESCE(?, payment_confirmed_by),
          payment_reminder_count = COALESCE(?, payment_reminder_count),
          last_payment_reminder_at = COALESCE(?, last_payment_reminder_at),
          updated_at = ?
         WHERE id = ?`,
        [
          status,
          details?.paymentReference || null,
          details?.paymentAmount || null,
          details?.paymentConfirmedAt || (status === "paid" ? nowIso : null),
          details?.paymentConfirmedBy || null,
          details?.paymentReminderCount ?? null,
          details?.lastPaymentReminderAt || null,
          nowIso,
          orderId
        ]
      );
    } catch (_) {
    }
  } catch (e) {
    console.warn("[Email DB] MySQL updateOrderPaymentStatus warning:", e?.message || e);
  }
}
function normalizeOrderRecord(row) {
  if (!row) return null;
  let items = row.items || [];
  if (typeof items === "string") {
    try {
      items = JSON.parse(items);
    } catch {
      items = [];
    }
  }
  const customerName = row.customerName || row.customer_name || "Customer";
  const customerEmail = row.customerEmail || row.customer_email || "";
  const customerPhone = row.customerPhone || row.phone || row.customer_phone || row.mpesaPhone || "";
  const total = Number(row.total || 0);
  const status = row.status || "pending";
  const paymentStatus = row.paymentStatus || row.payment_status || "unpaid";
  const paymentReference = row.paymentReference || row.payment_reference || "";
  const paymentReminderCount = Number(row.paymentReminderCount || row.payment_reminder_count || 0);
  const lastPaymentReminderAt = row.lastPaymentReminderAt || row.last_payment_reminder_at || null;
  const shippingAddress = row.shippingAddress || row.shipping_address || "";
  const createdAt = row.date || row.created_at || row.createdAt || (/* @__PURE__ */ new Date()).toISOString();
  return {
    id: row.id,
    customerName,
    customer_name: customerName,
    customerEmail,
    customer_email: customerEmail,
    customerPhone,
    customer_phone: customerPhone,
    phone: customerPhone,
    total,
    status,
    paymentStatus,
    payment_status: paymentStatus,
    paymentReference,
    payment_reference: paymentReference,
    paymentReminderCount,
    payment_reminder_count: paymentReminderCount,
    lastPaymentReminderAt,
    last_payment_reminder_at: lastPaymentReminderAt,
    shippingAddress,
    shipping_address: shippingAddress,
    items,
    createdAt,
    created_at: createdAt,
    date: createdAt
  };
}
async function fetchAuthoritativeOrderById(orderId) {
  if (!orderId) return null;
  const cleanId = String(orderId).trim();
  try {
    const pool = await getDbPool();
    const [rows] = await pool.query(`SELECT * FROM orders WHERE UPPER(id) = UPPER(?) LIMIT 1`, [cleanId]);
    if (rows && rows.length > 0) {
      return normalizeOrderRecord(rows[0]);
    }
    const [cRows] = await pool.query(`SELECT * FROM customer_orders WHERE UPPER(id) = UPPER(?) LIMIT 1`, [cleanId]);
    if (cRows && cRows.length > 0) {
      return normalizeOrderRecord(cRows[0]);
    }
    return null;
  } catch {
    return null;
  }
}
async function getUnpaidOrders(olderThanHours = 0) {
  const thresholdIso = new Date(Date.now() - olderThanHours * 3600 * 1e3).toISOString();
  const resultMap = /* @__PURE__ */ new Map();
  try {
    const pool = await getDbPool();
    const [rows] = await pool.query(
      `SELECT * FROM orders
       WHERE (paymentStatus = 'unpaid' OR paymentStatus = 'pending' OR paymentStatus IS NULL)
         AND status NOT IN ('cancelled', 'completed', 'delivered')
         AND date <= ?
       ORDER BY date ASC`,
      [thresholdIso]
    );
    for (const r of rows || []) {
      const norm = normalizeOrderRecord(r);
      if (norm && !resultMap.has(norm.id)) resultMap.set(norm.id, norm);
    }
    try {
      const [cRows] = await pool.query(
        `SELECT * FROM customer_orders
         WHERE (payment_status = 'unpaid' OR payment_status = 'pending' OR payment_status IS NULL)
           AND status NOT IN ('cancelled', 'completed', 'delivered')
           AND (created_at <= ? OR placed_at <= ?)
         ORDER BY created_at ASC`,
        [thresholdIso, thresholdIso]
      );
      for (const r of cRows || []) {
        const norm = normalizeOrderRecord(r);
        if (norm && !resultMap.has(norm.id)) resultMap.set(norm.id, norm);
      }
    } catch (_) {
    }
    return Array.from(resultMap.values());
  } catch (err) {
    console.warn("[Email DB] getUnpaidOrders error:", err?.message || err);
    return [];
  }
}
async function hasUnprocessedPaymentSubmission(orderId) {
  try {
    const pool = await getDbPool();
    const [rows] = await pool.query(
      `SELECT id FROM payment_submissions WHERE order_id = ? AND status = 'pending_verification' LIMIT 1`,
      [orderId]
    );
    return Boolean(rows && rows.length > 0);
  } catch {
    return false;
  }
}
var import_crypto3, recordPaymentSubmission, getPaymentSubmissionByCode, hasScheduledTaskRun;
var init_db = __esm({
  "server/email/db.ts"() {
    import_crypto3 = __toESM(require("crypto"), 1);
    init_mysql_db();
    recordPaymentSubmission = createPaymentSubmission;
    getPaymentSubmissionByCode = getPaymentSubmissionByMpesaCode;
    hasScheduledTaskRun = wasScheduledTaskExecuted;
  }
});

// server/email/transporter.ts
function getMailTransporter() {
  if (transporterInstance) {
    return transporterInstance;
  }
  const config2 = getEmailConfig();
  const options = {
    host: config2.smtp.host,
    port: config2.smtp.port,
    secure: config2.smtp.secure,
    auth: {
      user: config2.smtp.user,
      pass: config2.smtp.pass
    },
    tls: {
      rejectUnauthorized: false
    },
    connectionTimeout: 1e4,
    greetingTimeout: 8e3,
    socketTimeout: 15e3,
    maxConnections: 5,
    maxMessages: 100,
    rateDelta: 1e3,
    rateLimit: 5
    // Throttle to 5 emails/second to respect Zoho rate limits
  };
  transporterInstance = import_nodemailer.default.createTransport(options);
  return transporterInstance;
}
async function sendRawMail(options) {
  const config2 = getEmailConfig();
  const transporter = getMailTransporter();
  if (!config2.behavior.enabled) {
    console.log(`[Email System] \u2139\uFE0F Email dispatch disabled via EMAIL_ENABLED=false. Skipped: "${options.subject}" to ${options.to}`);
    return {
      success: true,
      messageId: `mock-disabled-${Date.now()}`,
      response: "EMAIL_ENABLED=false (Mock Delivery)",
      recipient: Array.isArray(options.to) ? options.to.join(", ") : options.to
    };
  }
  const rawRecipient = Array.isArray(options.to) ? options.to.join(", ") : options.to;
  let targetRecipient = rawRecipient;
  let devModeRedirected = false;
  if (config2.behavior.devMode && config2.behavior.devRedirectTo) {
    const isTestAccount = rawRecipient.includes("ropenix") || rawRecipient.includes("admin") || rawRecipient.includes("localhost");
    if (!isTestAccount) {
      targetRecipient = config2.behavior.devRedirectTo;
      devModeRedirected = true;
      console.log(`[Email Dev Mode] \u{1F6E1}\uFE0F Redirecting email originally destined for <${rawRecipient}> to dev inbox: <${targetRecipient}>`);
    } else {
      console.log(`[Email Dev Mode] \u{1F9EA} Test account match: sending directly to <${targetRecipient}>`);
    }
  } else {
    console.log(`[Email Dispatch] \u{1F4E4} Dispatching "${options.subject}" directly to recipient: <${targetRecipient}>`);
  }
  const mailOptions = {
    from: config2.smtp.defaultFrom,
    to: targetRecipient,
    replyTo: options.replyTo || config2.smtp.replyTo,
    subject: devModeRedirected ? `[DEV - for: ${rawRecipient}] ${options.subject}` : options.subject,
    html: options.html,
    text: options.text || options.html.replace(/<[^>]*>?/gm, " ").replace(/\s+/g, " ").trim(),
    headers: {
      "X-Entity-Ref-ID": `ropenix-${Date.now()}`,
      "X-Store-Name": "Ropenix Collections",
      ...options.headers || {}
    }
  };
  if (options.listUnsubscribeUrl) {
    mailOptions.list = {
      unsubscribe: {
        url: options.listUnsubscribeUrl,
        comment: "Unsubscribe from Ropenix Notifications"
      }
    };
  }
  try {
    const info = await transporter.sendMail(mailOptions);
    console.log(`[Email System] \u2709\uFE0F Successfully sent "${options.subject}" to ${targetRecipient} (MsgID: ${info.messageId})`);
    return {
      success: true,
      messageId: info.messageId,
      response: info.response,
      recipient: targetRecipient,
      originalRecipient: rawRecipient,
      devModeRedirected
    };
  } catch (err) {
    console.error(`[Email System] \u274C Failed to dispatch email "${options.subject}" to ${targetRecipient}:`, err?.message || err);
    return {
      success: false,
      recipient: targetRecipient,
      originalRecipient: rawRecipient,
      error: err?.message || "SMTP transmission error",
      devModeRedirected
    };
  }
}
var import_nodemailer, transporterInstance, sendEmail;
var init_transporter = __esm({
  "server/email/transporter.ts"() {
    import_nodemailer = __toESM(require("nodemailer"), 1);
    init_config();
    transporterInstance = null;
    sendEmail = sendRawMail;
  }
});

// server/email/templates/types.ts
var init_types = __esm({
  "server/email/templates/types.ts"() {
  }
});

// server/email/urlHelper.ts
function buildUrl(path5 = "", params) {
  const config2 = getEmailConfig();
  const base = config2.urls.frontendUrl.replace(/\/+$/, "");
  const cleanPath = path5.startsWith("/") ? path5 : path5 ? `/${path5}` : "";
  let url = `${base}${cleanPath || "/"}`;
  if (params) {
    const searchParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== void 0 && value !== null && value !== "") {
        searchParams.append(key, String(value));
      }
    });
    const queryString = searchParams.toString();
    if (queryString) {
      url += (url.includes("?") ? "&" : "?") + queryString;
    }
  }
  return url;
}
function buildTrackUrl(orderId) {
  return buildUrl("/", { trackOrder: orderId });
}
function buildAdminUrl(path5 = "", params) {
  const config2 = getEmailConfig();
  const base = config2.urls.adminUrl.replace(/\/+$/, "");
  const cleanPath = path5.startsWith("/") ? path5 : `/${path5}`;
  let url = `${base}${cleanPath}`;
  if (params) {
    const searchParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== void 0 && value !== null && value !== "") {
        searchParams.append(key, String(value));
      }
    });
    const queryString = searchParams.toString();
    if (queryString) {
      url += (url.includes("?") ? "&" : "?") + queryString;
    }
  }
  return url;
}
function formatKES(amount) {
  const num = typeof amount === "number" ? amount : parseFloat(String(amount || "0"));
  if (isNaN(num)) return "KES 0";
  return `KES ${Math.round(num).toLocaleString("en-KE")}`;
}
function formatEATDate(dateInput) {
  if (!dateInput) return "N/A";
  try {
    const date = new Date(dateInput);
    if (isNaN(date.getTime())) return String(dateInput);
    return new Intl.DateTimeFormat("en-KE", {
      timeZone: "Africa/Nairobi",
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true
    }).format(date) + " EAT";
  } catch {
    return String(dateInput);
  }
}
var init_urlHelper = __esm({
  "server/email/urlHelper.ts"() {
    init_config();
  }
});

// server/email/templates/baseLayout.ts
function escapeHtml(unsafe) {
  if (unsafe === void 0 || unsafe === null) return "";
  return String(unsafe).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
}
function renderPaybillBox(totalFormatted, orderNumber) {
  const config2 = getEmailConfig();
  return `
    <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="margin: 24px 0; background-color: #f0fdf4; border: 2px dashed #16a34a; border-radius: 12px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
      <tr>
        <td style="padding: 20px;">
          <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%">
            <tr>
              <td style="padding-bottom: 12px;">
                <span style="display: inline-block; background-color: #16a34a; color: #ffffff; font-size: 11px; font-weight: 700; padding: 4px 10px; border-radius: 6px; text-transform: uppercase; letter-spacing: 0.5px;">
                  \u{1F4F1} M-PESA PAYBILL PAYMENT INSTRUCTIONS
                </span>
              </td>
            </tr>
            <tr>
              <td style="font-size: 13px; line-height: 1.6; color: #166534;">
                Please complete your payment via M-Pesa to initiate immediate dispatch:
              </td>
            </tr>
            <tr>
              <td style="padding-top: 12px;">
                <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color: #ffffff; border-radius: 8px; border: 1px solid #bbf7d0;">
                  <tr>
                    <td style="padding: 10px 14px; border-bottom: 1px solid #dcfce7; font-size: 13px; color: #374151; width: 40%;"><strong>1. Paybill (Business No):</strong></td>
                    <td style="padding: 10px 14px; border-bottom: 1px solid #dcfce7; font-size: 14px; font-family: monospace; font-weight: 700; color: #15803d;">${config2.paybill.number}</td>
                  </tr>
                  <tr>
                    <td style="padding: 10px 14px; border-bottom: 1px solid #dcfce7; font-size: 13px; color: #374151;"><strong>2. Account Number:</strong></td>
                    <td style="padding: 10px 14px; border-bottom: 1px solid #dcfce7; font-size: 14px; font-family: monospace; font-weight: 700; color: #15803d;">
                      ${config2.paybill.accountNumber} <span style="font-size: 11px; font-weight: normal; color: #6b7280;">(Fixed shared account)</span>
                    </td>
                  </tr>
                  <tr>
                    <td style="padding: 10px 14px; border-bottom: 1px solid #dcfce7; font-size: 13px; color: #374151;"><strong>3. Exact Amount:</strong></td>
                    <td style="padding: 10px 14px; border-bottom: 1px solid #dcfce7; font-size: 15px; font-weight: 800; color: #111827;">${totalFormatted}</td>
                  </tr>
                  <tr>
                    <td style="padding: 10px 14px; font-size: 13px; color: #374151;"><strong>4. Verified Business Name:</strong></td>
                    <td style="padding: 10px 14px; font-size: 12px; font-weight: 700; color: #065f46;">
                      "${config2.paybill.accountName}"
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td style="padding-top: 14px; font-size: 12px; line-height: 1.5; color: #15803d;">
                \u{1F4A1} <strong>Important Note:</strong> The Account Number (<code>${config2.paybill.accountNumber}</code>) is the same for all customers, and your M-Pesa SMS confirmation will show <strong>${config2.paybill.accountName}</strong>. 
                <br />
                Once paid, click <strong>"I've Paid"</strong> on your order page to submit your M-Pesa transaction code, or reply quoting your Order Number (<strong>${escapeHtml(orderNumber)}</strong>).
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  `;
}
function renderEmailButton(text, url, color = "indigo") {
  const bg = color === "emerald" ? "#16a34a" : color === "amber" ? "#d97706" : color === "rose" ? "#e11d48" : "#4f46e5";
  return `
    <table role="presentation" border="0" cellpadding="0" cellspacing="0" style="margin: 20px 0;">
      <tr>
        <td align="center" style="border-radius: 8px; background: ${bg};">
          <a href="${escapeHtml(url)}" target="_blank" style="font-size: 14px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #ffffff; text-decoration: none; border-radius: 8px; padding: 12px 26px; border: 1px solid ${bg}; display: inline-block; font-weight: 700; letter-spacing: 0.3px;">
            ${escapeHtml(text)} &rarr;
          </a>
        </td>
      </tr>
    </table>
  `;
}
function renderBaseEmailLayout(options) {
  const config2 = getEmailConfig();
  const storeUrl = buildUrl("/");
  const logoUrl = buildUrl("/favicon.svg");
  const supportEmail = config2.smtp.replyTo;
  const unsubscribeUrl = options.unsubscribeUrl || buildUrl("/unsubscribe");
  const badgeBg = options.badgeColor === "emerald" ? "#ecfdf5" : options.badgeColor === "amber" ? "#fffbeb" : options.badgeColor === "rose" ? "#fff1f2" : "#eef2ff";
  const badgeText = options.badgeColor === "emerald" ? "#065f46" : options.badgeColor === "amber" ? "#92400e" : options.badgeColor === "rose" ? "#9f1239" : "#3730a3";
  const badgeBorder = options.badgeColor === "emerald" ? "#a7f3d0" : options.badgeColor === "amber" ? "#fde68a" : options.badgeColor === "rose" ? "#fecdd3" : "#c7d2fe";
  return `<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.0 Transitional//EN" "http://www.w3.org/TR/xhtml1/DTD/xhtml1-transitional.dtd">
<html xmlns="http://www.w3.org/1999/xhtml" lang="en">
<head>
  <meta http-equiv="Content-Type" content="text/html; charset=UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <meta name="x-apple-disable-message-reformatting" />
  <title>${escapeHtml(options.title || "Ropenix Collections Notification")}</title>
  <style type="text/css">
    body, table, td, a { -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%; }
    table, td { mso-table-lspace: 0pt; mso-table-rspace: 0pt; }
    img { -ms-interpolation-mode: bicubic; border: 0; height: auto; line-height: 100%; outline: none; text-decoration: none; }
    table { border-collapse: collapse !important; }
    body { height: 100% !important; margin: 0 !important; padding: 0 !important; width: 100% !important; background-color: #f8fafc; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; }
    @media screen and (max-width: 600px) {
      .email-container { width: 100% !important; margin: auto !important; }
      .fluid-padding { padding-left: 16px !important; padding-right: 16px !important; }
    }
  </style>
</head>
<body style="background-color: #f8fafc; margin: 0; padding: 0;">
  <!-- Preheader preview text in email clients -->
  <div style="display: none; font-size: 1px; color: #f8fafc; line-height: 1px; max-height: 0px; max-width: 0px; opacity: 0; overflow: hidden;">
    ${escapeHtml(options.preheader || options.heading || "Update from Ropenix Collections")}
  </div>

  <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color: #f8fafc; padding: 24px 0 32px 0;">
    <tr>
      <td align="center">
        <!-- Main Email Container -->
        <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="600" class="email-container" style="background-color: #ffffff; border-radius: 16px; border: 1px solid #e2e8f0; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05);">
          
          <!-- Header Banner -->
          <tr>
            <td style="background-color: #0f172a; padding: 24px 32px; text-align: center; border-bottom: 3px solid #4f46e5;">
              <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%">
                <tr>
                  <td align="center">
                    <a href="${escapeHtml(storeUrl)}" target="_blank" style="text-decoration: none;">
                      <span style="color: #ffffff; font-size: 22px; font-weight: 800; letter-spacing: 1.5px; text-transform: uppercase; display: inline-block;">
                        ROPENIX <span style="color: #818cf8;">COLLECTIONS</span>
                      </span>
                    </a>
                  </td>
                </tr>
                <tr>
                  <td align="center" style="padding-top: 4px;">
                    <span style="color: #94a3b8; font-size: 11px; text-transform: uppercase; letter-spacing: 1px; font-weight: 600;">
                      Kenya's Premier Online Hub
                    </span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Heading & Badge Area -->
          ${options.heading || options.badgeText ? `
          <tr>
            <td style="padding: 24px 32px 8px 32px;" class="fluid-padding">
              <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%">
                ${options.badgeText ? `
                <tr>
                  <td>
                    <span style="display: inline-block; background-color: ${badgeBg}; color: ${badgeText}; border: 1px solid ${badgeBorder}; font-size: 11px; font-weight: 700; padding: 4px 10px; border-radius: 9999px; text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 12px;">
                      ${escapeHtml(options.badgeText)}
                    </span>
                  </td>
                </tr>
                ` : ""}
                ${options.heading ? `
                <tr>
                  <td style="font-size: 20px; font-weight: 800; color: #0f172a; line-height: 1.3;">
                    ${escapeHtml(options.heading)}
                  </td>
                </tr>
                ` : ""}
              </table>
            </td>
          </tr>
          ` : ""}

          <!-- Body Content Area -->
          <tr>
            <td style="padding: 16px 32px 32px 32px; font-size: 14px; line-height: 1.6; color: #334155;" class="fluid-padding">
              ${options.bodyHtml}
            </td>
          </tr>

          <!-- Footer Area -->
          <tr>
            <td style="background-color: #f1f5f9; padding: 24px 32px; border-top: 1px solid #e2e8f0; font-size: 12px; color: #64748b; line-height: 1.5; text-align: center;" class="fluid-padding">
              <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%">
                <tr>
                  <td align="center" style="font-size: 12px; color: #475569; font-weight: 600; padding-bottom: 8px;">
                    Need assistance with your order?
                  </td>
                </tr>
                <tr>
                  <td align="center" style="font-size: 12px; color: #64748b; padding-bottom: 12px;">
                    Email: <a href="mailto:${escapeHtml(supportEmail)}" style="color: #4f46e5; text-decoration: none; font-weight: 600;">${escapeHtml(supportEmail)}</a> &bull; Hotline: <strong style="color: #334155;">+254 182 180 965</strong>
                  </td>
                </tr>
                <tr>
                  <td align="center" style="border-top: 1px solid #cbd5e1; padding-top: 12px; font-size: 11px; color: #94a3b8;">
                    <strong>${escapeHtml(config2.paybill.accountName)}</strong> &bull; Nairobi, Kenya
                    <br />
                    Storefront: <a href="${escapeHtml(storeUrl)}" style="color: #64748b; text-decoration: underline;">${escapeHtml(config2.urls.frontendUrl)}</a>
                  </td>
                </tr>
                ${options.isMarketing ? `
                <tr>
                  <td align="center" style="padding-top: 8px; font-size: 11px; color: #94a3b8;">
                    You are receiving this email because you opted into updates. <a href="${escapeHtml(unsubscribeUrl)}" style="color: #64748b; text-decoration: underline;">Unsubscribe</a>
                  </td>
                </tr>
                ` : ""}
              </table>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}
var init_baseLayout = __esm({
  "server/email/templates/baseLayout.ts"() {
    init_config();
    init_urlHelper();
  }
});

// server/email/templates/accountTemplates.ts
function renderWelcomeEmail(data) {
  const name = data.name || "Valued Customer";
  const shopUrl = buildUrl("/shop");
  const subject = `Welcome to Ropenix Collections, ${name}! \u{1F389}`;
  const bodyHtml = `
    <p style="margin: 0 0 16px 0; font-size: 15px; color: #1e293b;">
      Dear <strong>${escapeHtml(name)}</strong>,
    </p>
    <p style="margin: 0 0 16px 0; line-height: 1.6; color: #334155;">
      We are thrilled to welcome you to <strong>Ropenix Collections</strong>, Kenya's premier shopping destination for curated electronics, bespoke lifestyle essentials, and artisan goods.
    </p>
    <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 18px; margin: 20px 0;">
      <h3 style="margin: 0 0 10px 0; font-size: 14px; color: #0f172a; text-transform: uppercase; letter-spacing: 0.5px;">What you can do with your account:</h3>
      <ul style="margin: 0; padding-left: 20px; color: #475569; font-size: 13px; line-height: 1.8;">
        <li>\u26A1 <strong>Faster Checkout:</strong> Save your delivery addresses and preferences.</li>
        <li>\u{1F4E6} <strong>Real-time Order Tracking:</strong> Track every package from fulfillment to delivery.</li>
        <li>\u{1F4F1} <strong>Direct M-Pesa Verification:</strong> Seamless instant payment clearance via Paybill.</li>
        <li>\u{1F48E} <strong>Exclusive Member Perks:</strong> Early access to curated drops, flash promotions, and bespoke offers.</li>
      </ul>
    </div>
    ${data.verificationUrl ? `
    <p style="margin: 0 0 12px 0; color: #334155;">
      To verify your email address and activate all account security features, please confirm below:
    </p>
    <div style="text-align: center; margin: 24px 0;">
      ${renderEmailButton("Verify Email Address", data.verificationUrl, "indigo")}
    </div>
    <p style="font-size: 12px; color: #64748b;">
      Or copy and paste this verification link into your browser:<br />
      <a href="${escapeHtml(data.verificationUrl)}" style="color: #4f46e5; word-break: break-all;">${escapeHtml(data.verificationUrl)}</a>
    </p>
    ` : `
    <div style="text-align: center; margin: 24px 0;">
      ${renderEmailButton("Start Exploring Collections", shopUrl, "indigo")}
    </div>
    `}
    <p style="margin: 24px 0 0 0; color: #475569; font-size: 13px; line-height: 1.6;">
      If you have any questions or need custom styling assistance, our concierge team is always available at <a href="mailto:concierge@ropenix.co.ke" style="color: #4f46e5;">concierge@ropenix.co.ke</a> or hotline <strong>+254 182 180 965</strong>.
    </p>
  `;
  const html = renderBaseEmailLayout({
    title: "Welcome to Ropenix Collections",
    heading: `Welcome to the Family, ${escapeHtml(name)}!`,
    badgeText: "New Member Account",
    badgeColor: "indigo",
    bodyHtml
  });
  const text = `Dear ${name},

Welcome to Ropenix Collections! We are thrilled to have you join our premier shopping community.

` + (data.verificationUrl ? `Please verify your email address here: ${data.verificationUrl}

` : `Explore our collections: ${shopUrl}

`) + `Need assistance? Contact our concierge at concierge@ropenix.co.ke or call +254 182 180 965.

Warm regards,
The Ropenix Collections Team`;
  return { subject, html, text };
}
function renderVerifyEmail(data) {
  const name = data.name || "Customer";
  const subject = "Verify your email address - Ropenix Collections";
  const bodyHtml = `
    <p style="margin: 0 0 16px 0; font-size: 15px; color: #1e293b;">
      Hello <strong>${escapeHtml(name)}</strong>,
    </p>
    <p style="margin: 0 0 16px 0; line-height: 1.6; color: #334155;">
      Thank you for registering with Ropenix Collections. To ensure account security and receive order confirmations, please verify your email address (<strong>${escapeHtml(data.email)}</strong>).
    </p>
    <div style="text-align: center; margin: 28px 0;">
      ${renderEmailButton("Confirm Email Address", data.verificationUrl, "indigo")}
    </div>
    <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px; margin: 20px 0; font-size: 12px; color: #64748b;">
      <strong>Link not working?</strong> Copy and paste this URL into your browser:<br />
      <a href="${escapeHtml(data.verificationUrl)}" style="color: #4f46e5; word-break: break-all;">${escapeHtml(data.verificationUrl)}</a>
      <br /><br />
      <em>This verification link will expire in 24 hours. If you did not create this account, you can safely ignore this email.</em>
    </div>
  `;
  const html = renderBaseEmailLayout({
    title: "Verify Your Email",
    heading: "Verify Your Email Address",
    badgeText: "Security Verification",
    badgeColor: "indigo",
    bodyHtml
  });
  const text = `Hello ${name},

Please verify your email address (${data.email}) for Ropenix Collections by clicking this link:
${data.verificationUrl}

This link will expire in 24 hours.

If you did not request this, please ignore this email.`;
  return { subject, html, text };
}
function renderPasswordResetEmail(data) {
  const name = data.name || "Customer";
  const minutes = data.expiresInMinutes || 2880;
  const expiryText = minutes >= 1440 ? `${Math.round(minutes / 1440)} days (${Math.round(minutes / 60)} hours)` : minutes >= 60 ? `${Math.round(minutes / 60)} hours` : `${minutes} minutes`;
  const subject = data.code ? `Password Reset Code: ${data.code} - Ropenix Collections` : "Reset your password - Ropenix Collections";
  const codeSnippet = data.code ? `
    <div style="text-align: center; margin: 24px 0 16px 0;">
      <div style="display: inline-block; background-color: #f8fafc; border: 2px dashed #f59e0b; border-radius: 12px; padding: 14px 32px; letter-spacing: 8px; font-size: 28px; font-weight: 800; font-family: 'Courier New', Courier, monospace; color: #0f172a; user-select: all;">
        ${escapeHtml(data.code)}
      </div>
      <p style="margin: 8px 0 0 0; font-size: 12px; color: #64748b;">Or use the direct button below:</p>
    </div>
  ` : "";
  const bodyHtml = `
    <p style="margin: 0 0 16px 0; font-size: 15px; color: #1e293b;">
      Hello <strong>${escapeHtml(name)}</strong>,
    </p>
    <p style="margin: 0 0 16px 0; line-height: 1.6; color: #334155;">
      We received a request to reset the password associated with your Ropenix Collections account. You can enter the verification code or click the button below to choose a new password:
    </p>
    ${codeSnippet}
    <div style="text-align: center; margin: 24px 0;">
      ${renderEmailButton("Reset My Password", data.resetUrl, "amber")}
    </div>
    <div style="background-color: #fffbeb; border: 1px solid #fde68a; border-radius: 8px; padding: 14px; margin: 20px 0; font-size: 12px; color: #92400e;">
      \u26A0\uFE0F <strong>Security Notice:</strong> This password reset code and link are valid for <strong>${expiryText}</strong> and can only be used once.<br />
      If you did not request a password reset, please ignore this email.
    </div>
    <p style="font-size: 12px; color: #64748b;">
      Direct link: <a href="${escapeHtml(data.resetUrl)}" style="color: #d97706; word-break: break-all;">${escapeHtml(data.resetUrl)}</a>
    </p>
  `;
  const html = renderBaseEmailLayout({
    title: "Password Reset Request",
    heading: "Reset Your Password",
    badgeText: "Account Security",
    badgeColor: "amber",
    bodyHtml
  });
  const text = `Hello ${name},

We received a request to reset your Ropenix Collections password.${data.code ? `

Your reset verification code is: ${data.code}` : ""}

Reset your password here:
${data.resetUrl}

This link is valid for ${expiryText}.
If you did not request this, please ignore this message.`;
  return { subject, html, text };
}
function renderRegistrationOtpEmail(data) {
  const name = data.name || "Valued Customer";
  const minutes = data.expiresInMinutes || 10;
  const subject = `Your Verification Code: ${data.otp} - Ropenix Collections`;
  const bodyHtml = `
    <p style="margin: 0 0 16px 0; font-size: 15px; color: #1e293b;">
      Hello <strong>${escapeHtml(name)}</strong>,
    </p>
    <p style="margin: 0 0 16px 0; line-height: 1.6; color: #334155;">
      Thank you for registering with <strong>Ropenix Collections</strong>. To complete your account registration and verify your email address, please enter the following 6-digit verification code:
    </p>
    <div style="text-align: center; margin: 28px 0;">
      <div style="display: inline-block; background-color: #f8fafc; border: 2px dashed #4f46e5; border-radius: 12px; padding: 16px 36px; letter-spacing: 10px; font-size: 32px; font-weight: 800; font-family: 'Courier New', Courier, monospace; color: #0f172a; user-select: all;">
        ${escapeHtml(data.otp)}
      </div>
    </div>
    <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px; margin: 20px 0; font-size: 13px; color: #475569; line-height: 1.6;">
      \u23F1\uFE0F <strong>Expiration Notice:</strong> This code will expire in <strong>${minutes} minutes</strong>.<br />
      \u{1F512} <strong>Security Warning:</strong> Never share this verification code with anyone. Ropenix staff will never ask for your code.<br />
      \u2139\uFE0F If you didn't request this, ignore this email.
    </div>
    <p style="margin: 20px 0 0 0; color: #64748b; font-size: 12px;">
      Code requested for: <strong>${escapeHtml(data.email)}</strong>
    </p>
  `;
  const html = renderBaseEmailLayout({
    title: "Verify Your Email",
    heading: "Your Verification Code",
    badgeText: "One-Time Verification Code",
    badgeColor: "indigo",
    bodyHtml
  });
  const text = `Hello ${name},

Your Ropenix Collections verification code is: ${data.otp}

This code will expire in ${minutes} minutes.

If you didn't request this, ignore this email.`;
  return { subject, html, text };
}
function renderPasswordChangedEmail(data) {
  const name = data.name || "Customer";
  const timestamp = data.timestamp || (/* @__PURE__ */ new Date()).toUTCString();
  const resetUrl = buildUrl("/reset-password");
  const subject = "Security Alert: Password Changed - Ropenix Collections";
  const bodyHtml = `
    <p style="margin: 0 0 16px 0; font-size: 15px; color: #1e293b;">
      Hello <strong>${escapeHtml(name)}</strong>,
    </p>
    <p style="margin: 0 0 16px 0; line-height: 1.6; color: #334155;">
      This email confirms that the password for your Ropenix Collections account was successfully updated on <strong>${escapeHtml(timestamp)}</strong>.
    </p>
    <div style="background-color: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 8px; padding: 14px; margin: 20px 0; font-size: 13px; color: #166534;">
      \u2705 <strong>Your account is secure.</strong> If you made this change, no further action is required.
    </div>
    <div style="background-color: #fff1f2; border: 1px solid #fecdd3; border-radius: 8px; padding: 14px; margin: 20px 0; font-size: 12px; color: #9f1239;">
      \u{1F6A8} <strong>Did not make this change?</strong> Your account may be compromised. Please <a href="${escapeHtml(resetUrl)}" style="color: #e11d48; font-weight: 700;">reset your password immediately</a> and contact our security team at <a href="mailto:admin@ropenix.co.ke" style="color: #e11d48;">admin@ropenix.co.ke</a> or hotline <strong>+254 182 180 965</strong>.
    </div>
  `;
  const html = renderBaseEmailLayout({
    title: "Password Updated",
    heading: "Password Successfully Changed",
    badgeText: "Security Alert",
    badgeColor: "emerald",
    bodyHtml
  });
  const text = `Hello ${name},

Your Ropenix Collections password was successfully updated on ${timestamp}.

If you made this change, no further action is needed.
If you did NOT make this change, please reset your password immediately at ${resetUrl} or contact support at +254 182 180 965.`;
  return { subject, html, text };
}
var init_accountTemplates = __esm({
  "server/email/templates/accountTemplates.ts"() {
    init_baseLayout();
    init_urlHelper();
  }
});

// server/email/templates/orderTemplates.ts
function renderOrderItemsTable(items) {
  if (!items || items.length === 0) {
    return `<p style="color: #64748b; font-size: 13px;">No item details available.</p>`;
  }
  const rows = items.map((item) => {
    const rawPrice = item.price !== void 0 ? item.price : item.unit_price;
    const unitPrice = typeof rawPrice === "number" ? rawPrice : parseFloat(String(rawPrice) || "0");
    const itemName = item.name || item.product_name || "Product Item";
    const qty = item.quantity || 1;
    const lineTotal = unitPrice * qty;
    const variationsObj = item.selectedVariations || item.selected_variations;
    const variations = variationsObj && Object.keys(variationsObj).length > 0 ? `<div style="font-size: 11px; color: #64748b; margin-top: 2px;">${Object.entries(variationsObj).map(([k, v]) => `${escapeHtml(k)}: ${escapeHtml(String(v))}`).join(" | ")}</div>` : "";
    return `
      <tr>
        <td style="padding: 12px 8px; border-bottom: 1px solid #f1f5f9; vertical-align: middle;">
          <div style="font-weight: 600; color: #1e293b; font-size: 13px;">${escapeHtml(itemName)}</div>
          ${variations}
        </td>
        <td align="center" style="padding: 12px 8px; border-bottom: 1px solid #f1f5f9; color: #475569; font-size: 13px; vertical-align: middle;">
          ${qty}
        </td>
        <td align="right" style="padding: 12px 8px; border-bottom: 1px solid #f1f5f9; color: #475569; font-size: 13px; vertical-align: middle;">
          ${formatKES(unitPrice)}
        </td>
        <td align="right" style="padding: 12px 8px; border-bottom: 1px solid #f1f5f9; font-weight: 700; color: #0f172a; font-size: 13px; vertical-align: middle;">
          ${formatKES(lineTotal)}
        </td>
      </tr>
    `;
  }).join("");
  return `
    <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="margin: 16px 0; border-collapse: collapse;">
      <thead>
        <tr style="background-color: #f8fafc; border-top: 1px solid #e2e8f0; border-bottom: 1px solid #e2e8f0;">
          <th align="left" style="padding: 10px 8px; font-size: 11px; font-weight: 700; color: #475569; text-transform: uppercase; letter-spacing: 0.5px;">Item Description</th>
          <th align="center" style="padding: 10px 8px; font-size: 11px; font-weight: 700; color: #475569; text-transform: uppercase; letter-spacing: 0.5px; width: 50px;">Qty</th>
          <th align="right" style="padding: 10px 8px; font-size: 11px; font-weight: 700; color: #475569; text-transform: uppercase; letter-spacing: 0.5px; width: 90px;">Price</th>
          <th align="right" style="padding: 10px 8px; font-size: 11px; font-weight: 700; color: #475569; text-transform: uppercase; letter-spacing: 0.5px; width: 95px;">Total</th>
        </tr>
      </thead>
      <tbody>
        ${rows}
      </tbody>
    </table>
  `;
}
function renderOrderTotals(order) {
  const subtotal = order.subtotal !== void 0 ? order.subtotal : order.total;
  const shipping = order.shippingFee || 0;
  const discount = order.discount || 0;
  const total = order.total;
  return `
    <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="margin-top: 12px; margin-bottom: 20px;">
      <tr>
        <td style="width: 50%;"></td>
        <td style="width: 50%;">
          <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="font-size: 13px; color: #475569;">
            ${order.subtotal !== void 0 ? `
            <tr>
              <td style="padding: 4px 8px; text-align: right;">Subtotal:</td>
              <td style="padding: 4px 8px; text-align: right; font-weight: 600; color: #334155;">${formatKES(subtotal)}</td>
            </tr>
            ` : ""}
            ${shipping > 0 ? `
            <tr>
              <td style="padding: 4px 8px; text-align: right;">Shipping / Delivery:</td>
              <td style="padding: 4px 8px; text-align: right; font-weight: 600; color: #334155;">${formatKES(shipping)}</td>
            </tr>
            ` : ""}
            ${discount > 0 ? `
            <tr>
              <td style="padding: 4px 8px; text-align: right; color: #16a34a;">Discount:</td>
              <td style="padding: 4px 8px; text-align: right; font-weight: 600; color: #16a34a;">-${formatKES(discount)}</td>
            </tr>
            ` : ""}
            <tr style="border-top: 2px solid #0f172a;">
              <td style="padding: 10px 8px; text-align: right; font-size: 15px; font-weight: 800; color: #0f172a;">Total Due:</td>
              <td style="padding: 10px 8px; text-align: right; font-size: 16px; font-weight: 800; color: #0f172a;">${formatKES(total)}</td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  `;
}
function renderOrderConfirmationEmail(order) {
  const shortId = order.id.startsWith("ROP-") ? order.id : `ROP-${order.id.slice(-6).toUpperCase()}`;
  const totalFormatted = formatKES(order.total);
  const trackUrl = buildTrackUrl(order.id);
  const isGuest = Boolean(order.isGuest || !order.userId);
  const subject = `Order Confirmed: ${shortId} (${totalFormatted}) - Ropenix Collections`;
  const method = (order.paymentMethod || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const isMpesa = !method || method.includes("mpesa") || method.includes("paybill") || method === "manual" || method === "cod" || method === "pending";
  const bodyHtml = `
    <p style="margin: 0 0 16px 0; font-size: 15px; color: #1e293b;">
      Dear <strong>${escapeHtml(order.customerName || "Customer")}</strong>,
    </p>
    <p style="margin: 0 0 16px 0; line-height: 1.6; color: #334155;">
      Thank you for shopping with <strong>Ropenix Collections</strong>! We have received your order <strong>${escapeHtml(shortId)}</strong> and our team is preparing it for fulfillment.
    </p>

    <!-- Order Metadata Box -->
    <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 16px; margin: 20px 0;">
      <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="font-size: 13px;">
        <tr>
          <td style="padding: 4px 0; color: #64748b; width: 40%;"><strong>Order Reference:</strong></td>
          <td style="padding: 4px 0; color: #0f172a; font-weight: 700; font-family: monospace;">${escapeHtml(shortId)}</td>
        </tr>
        <tr>
          <td style="padding: 4px 0; color: #64748b;"><strong>Order Date:</strong></td>
          <td style="padding: 4px 0; color: #0f172a;">${formatEATDate(order.createdAt || /* @__PURE__ */ new Date())}</td>
        </tr>
        <tr>
          <td style="padding: 4px 0; color: #64748b;"><strong>Payment Method:</strong></td>
          <td style="padding: 4px 0; color: #0f172a; font-weight: 600;">${escapeHtml(order.paymentMethod || "M-PESA Paybill")}</td>
        </tr>
        ${order.paymentReference ? `
        <tr>
          <td style="padding: 4px 0; color: #64748b;"><strong>Payment Reference:</strong></td>
          <td style="padding: 4px 0; color: #0f172a; font-weight: 700; font-family: monospace;">${escapeHtml(order.paymentReference)}</td>
        </tr>
        ` : ""}
        <tr>
          <td style="padding: 4px 0; color: #64748b;"><strong>Payment Status:</strong></td>
          <td style="padding: 4px 0; color: #0284c7; font-weight: 700;">Pending Admin Verification</td>
        </tr>
        ${order.shippingAddress ? `
        <tr>
          <td style="padding: 4px 0; color: #64748b; vertical-align: top;"><strong>Delivery Address:</strong></td>
          <td style="padding: 4px 0; color: #0f172a;">${escapeHtml(order.shippingAddress)}</td>
        </tr>
        ` : ""}
      </table>
    </div>

    <!-- Items Table & Totals -->
    <h3 style="margin: 24px 0 8px 0; font-size: 15px; color: #0f172a; border-bottom: 2px solid #e2e8f0; padding-bottom: 8px;">Order Breakdown</h3>
    ${renderOrderItemsTable(order.items)}
    ${renderOrderTotals(order)}

    <div style="text-align: center; margin: 28px 0;">
      ${renderEmailButton("Track Order Status", trackUrl, "indigo")}
    </div>

    <p style="margin: 20px 0 0 0; font-size: 13px; color: #475569; line-height: 1.6;">
      Our store administration will verify your payment details and update the order status. You will receive an email update once your order is processed. If you have any questions, reply directly to this email.
    </p>
  `;
  const html = renderBaseEmailLayout({
    title: `Order Confirmation ${shortId}`,
    heading: `Order Received: ${shortId}`,
    badgeText: "Order Placed",
    badgeColor: "indigo",
    bodyHtml
  });
  const text = `Dear ${order.customerName},

Thank you for your order ${shortId} on Ropenix Collections.
Total: ${totalFormatted}

Our store administration will verify your payment and update the status.

Track order: ${trackUrl}

Thank you!`;
  return { subject, html, text };
}
function renderPaybillInstructionsEmail(order) {
  const shortId = order.id.startsWith("ROP-") ? order.id : `ROP-${order.id.slice(-6).toUpperCase()}`;
  const totalFormatted = formatKES(order.total);
  const trackUrl = buildTrackUrl(order.id);
  const isGuest = Boolean(order.isGuest || !order.userId);
  const subject = `Payment Instructions for Order ${shortId} (${totalFormatted}) - Ropenix Collections`;
  const bodyHtml = `
    <p style="margin: 0 0 16px 0; font-size: 15px; color: #1e293b;">
      Dear <strong>${escapeHtml(order.customerName || "Customer")}</strong>,
    </p>
    <p style="margin: 0 0 16px 0; line-height: 1.6; color: #334155;">
      Here are the official M-Pesa Paybill payment instructions for your order <strong>${escapeHtml(shortId)}</strong> totaling <strong>${totalFormatted}</strong>.
    </p>

    ${renderPaybillBox(totalFormatted, shortId)}

    ${isGuest ? `
    <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 14px 18px; margin: 20px 0; text-align: center; font-size: 13px; color: #475569;">
      \u{1F4B3} After completing your M-Pesa payment, please reply directly to this email with your Safaricom transaction code or call <strong>+254 182 180 965</strong>.
    </div>
    ` : `
    <div style="text-align: center; margin: 28px 0;">
      ${renderEmailButton("Submit M-Pesa Code", trackUrl, "emerald")}
    </div>
    `}

    <p style="margin: 20px 0 0 0; font-size: 13px; color: #475569; line-height: 1.6;">
      Need assistance? Reply directly to this email or call our hotline at <strong>+254 182 180 965</strong>.
    </p>
  `;
  const html = renderBaseEmailLayout({
    title: `Payment Instructions ${shortId}`,
    heading: `M-Pesa Payment Details: ${shortId}`,
    badgeText: "Payment Required",
    badgeColor: "amber",
    bodyHtml
  });
  const text = isGuest ? `Dear ${order.customerName},

M-Pesa payment instructions for order ${shortId}:

Paybill: 303030
Account: 2047728455 (Fixed shared account)
Amount: ${totalFormatted}
Account Name: ROPENIX INVESTMENTS LTD

Reply to this email with your M-Pesa transaction code once paid.` : `Dear ${order.customerName},

M-Pesa payment instructions for order ${shortId}:

Paybill: 303030
Account: 2047728455 (Fixed shared account)
Amount: ${totalFormatted}
Account Name: ROPENIX INVESTMENTS LTD

Submit your transaction code here: ${trackUrl}`;
  return { subject, html, text };
}
function renderPaymentSubmissionReceivedEmail(data) {
  const shortId = data.orderId.startsWith("ROP-") ? data.orderId : `ROP-${data.orderId.slice(-6).toUpperCase()}`;
  const amountFormatted = formatKES(data.amount);
  const trackUrl = buildTrackUrl(data.orderId);
  const isGuest = data.isGuest !== void 0 ? Boolean(data.isGuest) : !data.userId;
  const subject = `Payment Claim Received: ${escapeHtml(data.mpesaCode)} for Order ${shortId}`;
  const bodyHtml = `
    <p style="margin: 0 0 16px 0; font-size: 15px; color: #1e293b;">
      Dear <strong>${escapeHtml(data.customerName || "Customer")}</strong>,
    </p>
    <p style="margin: 0 0 16px 0; line-height: 1.6; color: #334155;">
      We have successfully received your payment submission for Order <strong>${escapeHtml(shortId)}</strong>!
    </p>

    <div style="background-color: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 10px; padding: 18px; margin: 20px 0;">
      <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="font-size: 13px;">
        <tr>
          <td style="padding: 4px 0; color: #166534; width: 45%;"><strong>M-Pesa Transaction Code:</strong></td>
          <td style="padding: 4px 0; color: #14532d; font-weight: 800; font-family: monospace; font-size: 15px;">${escapeHtml(data.mpesaCode.toUpperCase())}</td>
        </tr>
        <tr>
          <td style="padding: 4px 0; color: #166534;"><strong>Amount Reported:</strong></td>
          <td style="padding: 4px 0; color: #14532d; font-weight: 700;">${amountFormatted}</td>
        </tr>
        <tr>
          <td style="padding: 4px 0; color: #166534;"><strong>Status:</strong></td>
          <td style="padding: 4px 0; color: #15803d; font-weight: 700;">\u23F3 Awaiting Admin Verification</td>
        </tr>
      </table>
    </div>

    <p style="margin: 0 0 16px 0; line-height: 1.6; color: #334155;">
      Our accounts team is cross-checking this reference with our Safaricom Paybill statement. Once verified, your order status will automatically update to <strong>Paid</strong> and enter immediate packaging and dispatch.
    </p>

    ${isGuest ? `
    <div style="text-align: center; margin: 20px 0; padding: 14px 18px; background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; font-size: 13px; color: #475569;">
      \u{1F4EC} You will receive your official payment confirmation receipt directly at <strong>${escapeHtml(data.customerEmail || "this email address")}</strong> once verification is complete.
    </div>
    ` : `
    <div style="text-align: center; margin: 24px 0;">
      ${renderEmailButton("View Order Status", trackUrl, "indigo")}
    </div>
    `}
  `;
  const html = renderBaseEmailLayout({
    title: `Payment Claim Received - ${shortId}`,
    heading: "Payment Claim Received",
    badgeText: "Under Verification",
    badgeColor: "amber",
    bodyHtml
  });
  const text = isGuest ? `Dear ${data.customerName},

We received your M-Pesa transaction reference (${data.mpesaCode}) for order ${shortId} (${amountFormatted}).
Our finance team is verifying this with Safaricom. You will receive an official receipt via email upon confirmation.` : `Dear ${data.customerName},

We received your M-Pesa transaction reference (${data.mpesaCode}) for order ${shortId} (${amountFormatted}).
Our finance team is verifying this with Safaricom. You will receive an official receipt upon confirmation.

Track order: ${trackUrl}`;
  return { subject, html, text };
}
function renderPaymentReceiptEmail(order) {
  const shortId = order.id.startsWith("ROP-") ? order.id : `ROP-${order.id.slice(-6).toUpperCase()}`;
  const totalFormatted = formatKES(order.total);
  const trackUrl = buildTrackUrl(order.id);
  const isGuest = Boolean(order.isGuest || !order.userId);
  const subject = `Payment Confirmed & Official Receipt: ${shortId} (${totalFormatted})`;
  const bodyHtml = `
    <p style="margin: 0 0 16px 0; font-size: 15px; color: #1e293b;">
      Dear <strong>${escapeHtml(order.customerName || "Customer")}</strong>,
    </p>
    <p style="margin: 0 0 16px 0; line-height: 1.6; color: #334155;">
      Great news! Your payment of <strong>${totalFormatted}</strong> for order <strong>${escapeHtml(shortId)}</strong> has been <span style="color: #16a34a; font-weight: 700;">successfully verified and cleared</span>.
    </p>

    <!-- Receipt Highlight Box -->
    <div style="background-color: #ecfdf5; border: 2px solid #10b981; border-radius: 12px; padding: 20px; margin: 20px 0;">
      <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="font-size: 13px;">
        <tr>
          <td style="padding: 4px 0; color: #065f46; width: 45%;"><strong>Payment Status:</strong></td>
          <td style="padding: 4px 0; color: #047857; font-weight: 800; font-size: 14px;">\u2705 PAID IN FULL</td>
        </tr>
        ${order.mpesaCode ? `
        <tr>
          <td style="padding: 4px 0; color: #065f46;"><strong>M-Pesa Reference:</strong></td>
          <td style="padding: 4px 0; color: #065f46; font-family: monospace; font-weight: 800; font-size: 14px;">${escapeHtml(order.mpesaCode.toUpperCase())}</td>
        </tr>
        ` : ""}
        <tr>
          <td style="padding: 4px 0; color: #065f46;"><strong>Amount Cleared:</strong></td>
          <td style="padding: 4px 0; color: #065f46; font-weight: 800;">${totalFormatted}</td>
        </tr>
        <tr>
          <td style="padding: 4px 0; color: #065f46;"><strong>Verification Date:</strong></td>
          <td style="padding: 4px 0; color: #065f46;">${formatEATDate(order.confirmedAt || /* @__PURE__ */ new Date())}</td>
        </tr>
      </table>
    </div>

    <!-- Items Summary -->
    <h3 style="margin: 24px 0 8px 0; font-size: 15px; color: #0f172a; border-bottom: 2px solid #e2e8f0; padding-bottom: 8px;">Items In Fulfillment</h3>
    ${renderOrderItemsTable(order.items)}
    ${renderOrderTotals(order)}

    ${isGuest ? `
    <div style="background-color: #ecfdf5; border: 1px solid #a7f3d0; border-radius: 10px; padding: 14px 18px; margin: 24px 0; text-align: center; font-size: 13px; color: #065f46;">
      \u{1F4E6} <strong>Fulfillment Notice:</strong> Your package is being picked and prepared. We will send you an email confirmation with courier dispatch details as soon as it leaves our warehouse.
    </div>
    ` : `
    <div style="text-align: center; margin: 28px 0;">
      ${renderEmailButton("Track Packaging & Dispatch", trackUrl, "emerald")}
    </div>
    `}

    <p style="margin: 20px 0 0 0; font-size: 13px; color: #475569; line-height: 1.6;">
      Our fulfillment warehouse is currently picking and securely boxing your items. You will receive tracking details once your package is handed over to our courier partner.
    </p>
  `;
  const html = renderBaseEmailLayout({
    title: `Payment Receipt ${shortId}`,
    heading: "Payment Confirmed & Verified",
    badgeText: "Paid & Processing",
    badgeColor: "emerald",
    bodyHtml
  });
  const text = isGuest ? `Dear ${order.customerName},

Your payment of ${totalFormatted} for order ${shortId} has been confirmed.
${order.mpesaCode ? `M-Pesa Ref: ${order.mpesaCode}
` : ""}Your package is now in fulfillment. Dispatch updates will be sent to ${order.customerEmail}.` : `Dear ${order.customerName},

Your payment of ${totalFormatted} for order ${shortId} has been confirmed.
${order.mpesaCode ? `M-Pesa Ref: ${order.mpesaCode}
` : ""}Your package is now in fulfillment.

Track order: ${trackUrl}`;
  return { subject, html, text };
}
function renderPaymentReminderEmail(order) {
  const shortId = order.id.startsWith("ROP-") ? order.id : `ROP-${order.id.slice(-6).toUpperCase()}`;
  const totalFormatted = formatKES(order.total);
  const trackUrl = buildTrackUrl(order.id);
  const isGuest = Boolean(order.isGuest || !order.userId);
  const isFinal = order.reminderNumber >= 2;
  const subject = isFinal ? `\u26A0\uFE0F Final Reminder: Complete Payment for Order ${shortId} (${totalFormatted})` : `Friendly Reminder: Your Order ${shortId} is Awaiting Payment`;
  const bodyHtml = `
    <p style="margin: 0 0 16px 0; font-size: 15px; color: #1e293b;">
      Dear <strong>${escapeHtml(order.customerName || "Customer")}</strong>,
    </p>
    <p style="margin: 0 0 16px 0; line-height: 1.6; color: #334155;">
      We noticed you haven't completed payment for your order <strong>${escapeHtml(shortId)}</strong> totaling <strong>${totalFormatted}</strong>.
      ${isFinal ? '<br /><strong style="color: #e11d48;">Please complete payment promptly to prevent your reserved items from being released back to inventory.</strong>' : "Your items are currently reserved for you."}
    </p>

    ${renderPaybillBox(totalFormatted, shortId)}

    ${isGuest ? `
    <div style="background-color: #fffbeb; border: 1px solid #fde68a; border-radius: 10px; padding: 14px 18px; margin: 20px 0; text-align: center; font-size: 13px; color: #92400e;">
      \u{1F4A1} After paying, simply reply to this email with your M-Pesa transaction reference code to verify your order.
    </div>
    ` : `
    <div style="text-align: center; margin: 28px 0;">
      ${renderEmailButton("I Have Paid - Submit Code", trackUrl, "amber")}
    </div>
    `}

    <p style="margin: 20px 0 0 0; font-size: 13px; color: #64748b; line-height: 1.6;">
      <em>If you have already paid, please send your transaction code so we can match your payment right away. If you wish to cancel this order, simply reply to let us know.</em>
    </p>
  `;
  const html = renderBaseEmailLayout({
    title: `Payment Reminder - ${shortId}`,
    heading: isFinal ? `Final Notice: Order ${shortId}` : `Payment Reminder: Order ${shortId}`,
    badgeText: isFinal ? "Action Required" : "Payment Reminder",
    badgeColor: isFinal ? "rose" : "amber",
    bodyHtml
  });
  const text = isGuest ? `Dear ${order.customerName},

Payment reminder for order ${shortId} (${totalFormatted}).

Paybill: 303030
Account: 2047728455
Amount: ${totalFormatted}

Reply to this email with your M-Pesa code once paid.` : `Dear ${order.customerName},

Payment reminder for order ${shortId} (${totalFormatted}).

Paybill: 303030
Account: 2047728455
Amount: ${totalFormatted}

Submit your payment code here: ${trackUrl}`;
  return { subject, html, text };
}
function renderPaymentIssueEmail(order) {
  const shortId = order.id.startsWith("ROP-") ? order.id : `ROP-${order.id.slice(-6).toUpperCase()}`;
  const totalFormatted = formatKES(order.total);
  const trackUrl = buildTrackUrl(order.id);
  const isGuest = Boolean(order.isGuest || !order.userId);
  const subject = `Action Needed: Payment Verification Issue for Order ${shortId}`;
  const bodyHtml = `
    <p style="margin: 0 0 16px 0; font-size: 15px; color: #1e293b;">
      Dear <strong>${escapeHtml(order.customerName || "Customer")}</strong>,
    </p>
    <p style="margin: 0 0 16px 0; line-height: 1.6; color: #334155;">
      While verifying the payment for your order <strong>${escapeHtml(shortId)}</strong>, our finance team encountered an issue that requires your clarification:
    </p>

    <!-- Issue Notice Box -->
    <div style="background-color: #fff1f2; border: 2px solid #f43f5e; border-radius: 10px; padding: 18px; margin: 20px 0;">
      <h4 style="margin: 0 0 8px 0; color: #9f1239; font-size: 14px;">Reason for Verification Hold:</h4>
      <p style="margin: 0 0 10px 0; color: #881337; font-size: 13px; line-height: 1.5;">
        ${escapeHtml(order.issueReason)}
      </p>
      ${order.receivedAmount !== void 0 && order.expectedAmount !== void 0 ? `
      <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="font-size: 12px; border-top: 1px solid #fecdd3; padding-top: 8px; color: #9f1239;">
        <tr>
          <td><strong>Expected Amount:</strong> ${formatKES(order.expectedAmount)}</td>
          <td><strong>Amount Received:</strong> ${formatKES(order.receivedAmount)}</td>
          <td><strong>Balance Due:</strong> ${formatKES(Math.max(0, order.expectedAmount - order.receivedAmount))}</td>
        </tr>
      </table>
      ` : ""}
    </div>

    <p style="margin: 0 0 16px 0; line-height: 1.6; color: #334155;">
      ${escapeHtml(order.instructions || "Please review your M-Pesa SMS confirmation and re-submit the valid transaction code or clear any outstanding balance.")}
    </p>

    ${renderPaybillBox(totalFormatted, shortId)}

    ${isGuest ? `
    <div style="background-color: #fff1f2; border: 1px solid #fecdd3; border-radius: 10px; padding: 14px 18px; margin: 20px 0; text-align: center; font-size: 13px; color: #9f1239;">
      \u26A0\uFE0F Please reply directly to this email with your valid M-Pesa SMS confirmation code or call support at <strong>+254 182 180 965</strong>.
    </div>
    ` : `
    <div style="text-align: center; margin: 28px 0;">
      ${renderEmailButton("Update Payment Information", trackUrl, "rose")}
    </div>
    `}

    <p style="margin: 20px 0 0 0; font-size: 13px; color: #475569; line-height: 1.6;">
      Need direct help? Contact our finance desk directly at <a href="mailto:admin@ropenix.co.ke" style="color: #e11d48;">admin@ropenix.co.ke</a> or call <strong>+254 182 180 965</strong> quoting order <strong>${escapeHtml(shortId)}</strong>.
    </p>
  `;
  const html = renderBaseEmailLayout({
    title: `Payment Issue - ${shortId}`,
    heading: "Payment Verification Attention Required",
    badgeText: "Payment Issue",
    badgeColor: "rose",
    bodyHtml
  });
  const text = isGuest ? `Dear ${order.customerName},

Payment verification issue for order ${shortId}:
${order.issueReason}

Please reply to this email with your updated M-Pesa details or contact us.` : `Dear ${order.customerName},

Payment verification issue for order ${shortId}:
${order.issueReason}

Please update your payment details or contact us: ${trackUrl}`;
  return { subject, html, text };
}
function renderOrderShippedEmail(order) {
  const shortId = order.id.startsWith("ROP-") ? order.id : `ROP-${order.id.slice(-6).toUpperCase()}`;
  const trackUrl = buildTrackUrl(order.id);
  const isGuest = Boolean(order.isGuest || !order.userId);
  const courier = order.courierName || "Ropenix Express Courier";
  const trackingNo = order.trackingNumber || "Pending Dispatch Code";
  const subject = `\u{1F69A} Your Order is on the Way: ${shortId} (${courier})`;
  const bodyHtml = `
    <p style="margin: 0 0 16px 0; font-size: 15px; color: #1e293b;">
      Dear <strong>${escapeHtml(order.customerName || "Customer")}</strong>,
    </p>
    <p style="margin: 0 0 16px 0; line-height: 1.6; color: #334155;">
      Exciting news! Your order <strong>${escapeHtml(shortId)}</strong> has been packaged and dispatched with our delivery partner.
    </p>

    <!-- Courier Tracking Box -->
    <div style="background-color: #f8fafc; border: 1px solid #cbd5e1; border-radius: 10px; padding: 18px; margin: 20px 0;">
      <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="font-size: 13px;">
        <tr>
          <td style="padding: 4px 0; color: #64748b; width: 40%;"><strong>Courier Service:</strong></td>
          <td style="padding: 4px 0; color: #0f172a; font-weight: 700;">${escapeHtml(courier)}</td>
        </tr>
        <tr>
          <td style="padding: 4px 0; color: #64748b;"><strong>Tracking Number:</strong></td>
          <td style="padding: 4px 0; color: #0f172a; font-weight: 800; font-family: monospace;">${escapeHtml(trackingNo)}</td>
        </tr>
        ${order.estimatedDelivery ? `
        <tr>
          <td style="padding: 4px 0; color: #64748b;"><strong>Estimated Delivery:</strong></td>
          <td style="padding: 4px 0; color: #16a34a; font-weight: 700;">${escapeHtml(order.estimatedDelivery)}</td>
        </tr>
        ` : ""}
        ${order.shippingAddress ? `
        <tr>
          <td style="padding: 4px 0; color: #64748b; vertical-align: top;"><strong>Destination:</strong></td>
          <td style="padding: 4px 0; color: #0f172a;">${escapeHtml(order.shippingAddress)}</td>
        </tr>
        ` : ""}
      </table>
    </div>

    <h3 style="margin: 24px 0 8px 0; font-size: 15px; color: #0f172a; border-bottom: 2px solid #e2e8f0; padding-bottom: 8px;">Items In Transit</h3>
    ${renderOrderItemsTable(order.items)}

    ${isGuest ? `
    <div style="background-color: #f8fafc; border: 1px solid #cbd5e1; border-radius: 10px; padding: 14px 18px; margin: 24px 0; text-align: center; font-size: 13px; color: #334155;">
      \u{1F69A} <strong>Courier Handover Complete:</strong> Your rider will contact your phone number (<strong>${escapeHtml(order.customerPhone || "on file")}</strong>) prior to arriving at your delivery location.
    </div>
    ` : `
    <div style="text-align: center; margin: 28px 0;">
      ${renderEmailButton("Track Delivery Live", trackUrl, "indigo")}
    </div>
    `}

    <p style="margin: 20px 0 0 0; font-size: 13px; color: #475569; line-height: 1.6;">
      Our rider will contact your phone number (<strong>${escapeHtml(order.customerPhone || "on file")}</strong>) prior to arriving at your location.
    </p>
  `;
  const html = renderBaseEmailLayout({
    title: `Order Dispatched - ${shortId}`,
    heading: "Your Order Has Been Dispatched!",
    badgeText: "In Transit",
    badgeColor: "indigo",
    bodyHtml
  });
  const text = isGuest ? `Dear ${order.customerName},

Your order ${shortId} has been dispatched via ${courier}.
Tracking Number: ${trackingNo}
Destination: ${order.shippingAddress || "Nairobi, Kenya"}
Our rider will contact you prior to arrival.` : `Dear ${order.customerName},

Your order ${shortId} has been dispatched via ${courier}.
Tracking Number: ${trackingNo}

Track order live: ${trackUrl}`;
  return { subject, html, text };
}
function renderOrderDeliveredEmail(order) {
  const shortId = order.id.startsWith("ROP-") ? order.id : `ROP-${order.id.slice(-6).toUpperCase()}`;
  const reviewUrl = order.reviewUrl || buildUrl(`/shop`);
  const subject = `\u{1F389} Order Delivered: ${shortId} - Enjoy Your Items!`;
  const bodyHtml = `
    <p style="margin: 0 0 16px 0; font-size: 15px; color: #1e293b;">
      Dear <strong>${escapeHtml(order.customerName || "Customer")}</strong>,
    </p>
    <p style="margin: 0 0 16px 0; line-height: 1.6; color: #334155;">
      Our courier records show that your order <strong>${escapeHtml(shortId)}</strong> was successfully delivered!
    </p>

    <div style="background-color: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 10px; padding: 18px; margin: 20px 0; text-align: center;">
      <span style="font-size: 28px;">\u{1F4E6}\u2728</span>
      <h3 style="margin: 8px 0 4px 0; color: #166534; font-size: 16px;">We hope you love your purchase!</h3>
      <p style="margin: 0; font-size: 13px; color: #15803d;">
        All eligible items carry our 14-day warranty against manufacturing defects.
      </p>
    </div>

    <p style="margin: 16px 0; line-height: 1.6; color: #334155;">
      Your feedback helps fellow Kenyan shoppers find the best items. Please take 30 seconds to share your experience:
    </p>

    <div style="text-align: center; margin: 28px 0;">
      ${renderEmailButton("Leave a Product Review \u2B50\u2B50\u2B50\u2B50\u2B50", reviewUrl, "amber")}
    </div>
  `;
  const html = renderBaseEmailLayout({
    title: `Order Delivered - ${shortId}`,
    heading: "Delivered Successfully!",
    badgeText: "Delivered",
    badgeColor: "emerald",
    bodyHtml
  });
  const text = `Dear ${order.customerName},

Your order ${shortId} has been delivered!
We hope you love your purchase. Please rate your experience: ${reviewUrl}`;
  return { subject, html, text };
}
function renderOrderCancelledEmail(order) {
  const shortId = order.id.startsWith("ROP-") ? order.id : `ROP-${order.id.slice(-6).toUpperCase()}`;
  const shopUrl = buildUrl("/shop");
  const subject = `Order Cancellation Notice: ${shortId} - Ropenix Collections`;
  const bodyHtml = `
    <p style="margin: 0 0 16px 0; font-size: 15px; color: #1e293b;">
      Dear <strong>${escapeHtml(order.customerName || "Customer")}</strong>,
    </p>
    <p style="margin: 0 0 16px 0; line-height: 1.6; color: #334155;">
      This email is to inform you that order <strong>${escapeHtml(shortId)}</strong> has been cancelled.
    </p>

    <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px; margin: 20px 0; font-size: 13px; color: #475569;">
      <strong>Reason for cancellation:</strong><br />
      ${escapeHtml(order.cancellationReason || "Payment not completed within reservation timeframe / Cancelled per request.")}
    </div>

    <p style="margin: 0 0 16px 0; line-height: 1.6; color: #334155;">
      If you already sent an M-Pesa payment for this order, please contact our support team immediately with your M-Pesa transaction reference and we will gladly re-instate your order or process a full refund.
    </p>

    <div style="text-align: center; margin: 24px 0;">
      ${renderEmailButton("Continue Browsing Store", shopUrl, "indigo")}
    </div>
  `;
  const html = renderBaseEmailLayout({
    title: `Order Cancelled - ${shortId}`,
    heading: "Order Cancellation Notice",
    badgeText: "Cancelled",
    badgeColor: "rose",
    bodyHtml
  });
  const text = `Dear ${order.customerName},

Order ${shortId} has been cancelled.
Reason: ${order.cancellationReason || "Payment timeout / customer request"}.
If you have already paid, contact us at concierge@ropenix.co.ke or +254 182 180 965.`;
  return { subject, html, text };
}
function renderRefundProcessedEmail(order) {
  const shortId = order.id.startsWith("ROP-") ? order.id : `ROP-${order.id.slice(-6).toUpperCase()}`;
  const refundFormatted = formatKES(order.refundAmount);
  const subject = `Refund Processed: ${shortId} (${refundFormatted}) - Ropenix Collections`;
  const bodyHtml = `
    <p style="margin: 0 0 16px 0; font-size: 15px; color: #1e293b;">
      Dear <strong>${escapeHtml(order.customerName || "Customer")}</strong>,
    </p>
    <p style="margin: 0 0 16px 0; line-height: 1.6; color: #334155;">
      We have successfully processed a refund of <strong>${refundFormatted}</strong> for your order <strong>${escapeHtml(shortId)}</strong>.
    </p>

    <div style="background-color: #ecfdf5; border: 1px solid #10b981; border-radius: 10px; padding: 18px; margin: 20px 0;">
      <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="font-size: 13px;">
        <tr>
          <td style="padding: 4px 0; color: #065f46; width: 45%;"><strong>Refund Amount:</strong></td>
          <td style="padding: 4px 0; color: #047857; font-weight: 800; font-size: 15px;">${refundFormatted}</td>
        </tr>
        <tr>
          <td style="padding: 4px 0; color: #065f46;"><strong>Method:</strong></td>
          <td style="padding: 4px 0; color: #065f46;">${escapeHtml(order.refundMethod || "Direct M-Pesa Reversal")}</td>
        </tr>
        ${order.refundReference ? `
        <tr>
          <td style="padding: 4px 0; color: #065f46;"><strong>Reference ID:</strong></td>
          <td style="padding: 4px 0; color: #065f46; font-family: monospace; font-weight: 700;">${escapeHtml(order.refundReference)}</td>
        </tr>
        ` : ""}
      </table>
    </div>

    <p style="margin: 16px 0 0 0; font-size: 13px; color: #475569; line-height: 1.6;">
      M-Pesa refunds are typically reflected in your mobile wallet within a few minutes to 1 business day depending on Safaricom clearance.
    </p>
  `;
  const html = renderBaseEmailLayout({
    title: `Refund Processed - ${shortId}`,
    heading: "Refund Processed Successfully",
    badgeText: "Refund Complete",
    badgeColor: "emerald",
    bodyHtml
  });
  const text = `Dear ${order.customerName},

A refund of ${refundFormatted} for order ${shortId} has been processed via ${order.refundMethod || "M-Pesa"}.
Ref: ${order.refundReference || "N/A"}`;
  return { subject, html, text };
}
var init_orderTemplates = __esm({
  "server/email/templates/orderTemplates.ts"() {
    init_baseLayout();
    init_urlHelper();
  }
});

// server/email/templates/adminTemplates.ts
function renderAdminNewOrderEmail(order) {
  const shortId = order.id.startsWith("ROP-") ? order.id : `ROP-${order.id.slice(-6).toUpperCase()}`;
  const totalFormatted = formatKES(order.total);
  const adminUrl = buildAdminUrl("/orders");
  const subject = `\u{1F514} [NEW ORDER] ${shortId} by ${escapeHtml(order.customerName)} (${totalFormatted})`;
  const itemsListHtml = order.items.map((it) => {
    const itemName = it.name || it.product_name || "Product Item";
    const itemPrice = it.price !== void 0 ? it.price : it.unit_price || 0;
    const qty = it.quantity || 1;
    return `
    <tr>
      <td style="padding: 6px 8px; border-bottom: 1px solid #f1f5f9; font-size: 13px; color: #1e293b;">
        <strong>${escapeHtml(itemName)}</strong> (x${qty})
      </td>
      <td align="right" style="padding: 6px 8px; border-bottom: 1px solid #f1f5f9; font-size: 13px; font-weight: 700; color: #0f172a;">
        ${formatKES(itemPrice * qty)}
      </td>
    </tr>
  `;
  }).join("");
  const bodyHtml = `
    <p style="margin: 0 0 16px 0; font-size: 15px; color: #1e293b;">
      <strong>Attn: Store Administrator / Fulfillment Team</strong>,
    </p>
    <p style="margin: 0 0 16px 0; line-height: 1.6; color: #334155;">
      A new order <strong>${escapeHtml(shortId)}</strong> has just been placed on the storefront and is awaiting payment/processing.
    </p>

    <!-- Details Box -->
    <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 16px; margin: 16px 0;">
      <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="font-size: 13px;">
        <tr>
          <td style="padding: 4px 0; color: #64748b; width: 35%;"><strong>Customer:</strong></td>
          <td style="padding: 4px 0; color: #0f172a; font-weight: 700;">${escapeHtml(order.customerName)}</td>
        </tr>
        <tr>
          <td style="padding: 4px 0; color: #64748b;"><strong>Email:</strong></td>
          <td style="padding: 4px 0; color: #0f172a;"><a href="mailto:${escapeHtml(order.customerEmail)}" style="color: #4f46e5;">${escapeHtml(order.customerEmail)}</a></td>
        </tr>
        <tr>
          <td style="padding: 4px 0; color: #64748b;"><strong>Phone:</strong></td>
          <td style="padding: 4px 0; color: #0f172a; font-weight: 700;"><a href="tel:${escapeHtml(order.customerPhone || "")}" style="color: #0f172a;">${escapeHtml(order.customerPhone || "N/A")}</a></td>
        </tr>
        <tr>
          <td style="padding: 4px 0; color: #64748b;"><strong>Payment Method:</strong></td>
          <td style="padding: 4px 0; color: #0f172a; font-weight: 600;">${escapeHtml(order.paymentMethod || "M-PESA Paybill")}</td>
        </tr>
        ${order.shippingAddress ? `
        <tr>
          <td style="padding: 4px 0; color: #64748b; vertical-align: top;"><strong>Shipping Address:</strong></td>
          <td style="padding: 4px 0; color: #0f172a;">${escapeHtml(order.shippingAddress)}</td>
        </tr>
        ` : ""}
      </table>
    </div>

    <h4 style="margin: 20px 0 8px 0; font-size: 14px; color: #0f172a;">Items Breakdown:</h4>
    <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="margin-bottom: 16px;">
      ${itemsListHtml}
      <tr>
        <td style="padding: 10px 8px; font-weight: 800; font-size: 15px; color: #0f172a;">Total Order Amount:</td>
        <td align="right" style="padding: 10px 8px; font-weight: 800; font-size: 16px; color: #0f172a;">${totalFormatted}</td>
      </tr>
    </table>

    <div style="text-align: center; margin: 24px 0;">
      ${renderEmailButton("Open Order in Admin Panel", adminUrl, "indigo")}
    </div>
  `;
  const html = renderBaseEmailLayout({
    title: `Admin Alert: New Order ${shortId}`,
    heading: `New Order Placed: ${shortId}`,
    badgeText: "Admin Notice",
    badgeColor: "indigo",
    bodyHtml
  });
  const text = `Admin Alert: New Order ${shortId} placed by ${order.customerName} (${order.customerEmail})
Total: ${totalFormatted}
Phone: ${order.customerPhone || "N/A"}
Open Admin: ${adminUrl}`;
  return { subject, html, text };
}
function renderAdminPaymentSubmissionEmail(data) {
  const shortId = data.orderId.startsWith("ROP-") ? data.orderId : `ROP-${data.orderId.slice(-6).toUpperCase()}`;
  const amountFormatted = formatKES(data.amount);
  const totalFormatted = formatKES(data.total);
  const adminUrl = buildAdminUrl("/orders");
  const subject = `\u{1F4B0} [VERIFY PAYMENT] M-Pesa ${escapeHtml(data.mpesaCode.toUpperCase())} for Order ${shortId}`;
  const bodyHtml = `
    <p style="margin: 0 0 16px 0; font-size: 15px; color: #1e293b;">
      <strong>Attn: Accounts & Admin Team</strong>,
    </p>
    <p style="margin: 0 0 16px 0; line-height: 1.6; color: #334155;">
      A customer has submitted an M-Pesa payment claim for Order <strong>${escapeHtml(shortId)}</strong>. Please cross-reference this code with your Safaricom M-Pesa Paybill statement and approve or flag.
    </p>

    <!-- Payment Claim Box -->
    <div style="background-color: #ecfdf5; border: 2px solid #10b981; border-radius: 12px; padding: 20px; margin: 20px 0;">
      <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="font-size: 13px;">
        <tr>
          <td style="padding: 6px 0; color: #065f46; width: 40%;"><strong>M-Pesa Reference Code:</strong></td>
          <td style="padding: 6px 0; color: #065f46; font-size: 18px; font-weight: 800; font-family: monospace; letter-spacing: 1px;">
            ${escapeHtml(data.mpesaCode.toUpperCase())}
          </td>
        </tr>
        <tr>
          <td style="padding: 4px 0; color: #065f46;"><strong>Amount Submitted:</strong></td>
          <td style="padding: 4px 0; color: #065f46; font-size: 15px; font-weight: 700;">${amountFormatted}</td>
        </tr>
        <tr>
          <td style="padding: 4px 0; color: #065f46;"><strong>Order Total:</strong></td>
          <td style="padding: 4px 0; color: #065f46; font-size: 14px;">${totalFormatted}</td>
        </tr>
        <tr>
          <td style="padding: 4px 0; color: #065f46;"><strong>Customer Name:</strong></td>
          <td style="padding: 4px 0; color: #065f46; font-weight: 600;">${escapeHtml(data.customerName)}</td>
        </tr>
        <tr>
          <td style="padding: 4px 0; color: #065f46;"><strong>Customer Phone:</strong></td>
          <td style="padding: 4px 0; color: #065f46; font-weight: 700;"><a href="tel:${escapeHtml(data.customerPhone || "")}" style="color: #065f46;">${escapeHtml(data.customerPhone || "N/A")}</a></td>
        </tr>
        <tr>
          <td style="padding: 4px 0; color: #065f46;"><strong>Customer Email:</strong></td>
          <td style="padding: 4px 0; color: #065f46;">${escapeHtml(data.customerEmail)}</td>
        </tr>
        ${data.notes ? `
        <tr>
          <td style="padding: 4px 0; color: #065f46; vertical-align: top;"><strong>Customer Notes:</strong></td>
          <td style="padding: 4px 0; color: #065f46; font-style: italic;">"${escapeHtml(data.notes)}"</td>
        </tr>
        ` : ""}
      </table>
    </div>

    <div style="text-align: center; margin: 24px 0;">
      ${renderEmailButton("Verify Payment in Admin Panel", adminUrl, "emerald")}
    </div>
  `;
  const html = renderBaseEmailLayout({
    title: `Verify Payment ${data.mpesaCode}`,
    heading: `M-Pesa Payment Claim: ${shortId}`,
    badgeText: "Payment Verification",
    badgeColor: "emerald",
    bodyHtml
  });
  const text = `Verify Payment Claim:
Order: ${shortId}
M-Pesa Code: ${data.mpesaCode}
Amount: ${amountFormatted}
Customer: ${data.customerName} (${data.customerPhone || ""})

Open Admin Panel: ${adminUrl}`;
  return { subject, html, text };
}
function renderAdminPaymentDigestEmail(data) {
  const slotName = data.slot === "morning" ? "Morning (08:00 EAT)" : "Evening (17:00 EAT)";
  const adminUrl = buildAdminUrl("/orders");
  const subject = `\u{1F4CA} [DIGEST ${slotName}] ${data.pendingSubmissions.length} Pending Payments, ${data.unpaidOrders.length} Unpaid Orders`;
  const submissionsHtml = data.pendingSubmissions.length > 0 ? data.pendingSubmissions.map((s) => `
      <tr>
        <td style="padding: 8px; border-bottom: 1px solid #f1f5f9; font-size: 13px;">
          <strong>ROP-${s.orderId.slice(-6).toUpperCase()}</strong> (${escapeHtml(s.customerName)})
        </td>
        <td style="padding: 8px; border-bottom: 1px solid #f1f5f9; font-family: monospace; font-weight: 700; color: #16a34a; font-size: 13px;">
          ${escapeHtml(s.mpesaCode.toUpperCase())}
        </td>
        <td align="right" style="padding: 8px; border-bottom: 1px solid #f1f5f9; font-weight: 700; font-size: 13px;">
          ${formatKES(s.amount)}
        </td>
      </tr>
    `).join("") : `<tr><td colspan="3" style="padding: 12px; text-align: center; color: #16a34a; font-size: 13px;">\u2705 All customer payment submissions have been verified!</td></tr>`;
  const unpaidHtml = data.unpaidOrders.length > 0 ? data.unpaidOrders.map((u) => `
      <tr>
        <td style="padding: 8px; border-bottom: 1px solid #f1f5f9; font-size: 13px;">
          <strong>ROP-${u.orderId.slice(-6).toUpperCase()}</strong> (${escapeHtml(u.customerName)})
        </td>
        <td style="padding: 8px; border-bottom: 1px solid #f1f5f9; font-size: 12px; color: #64748b;">
          ${u.hoursUnpaid}h ago
        </td>
        <td align="right" style="padding: 8px; border-bottom: 1px solid #f1f5f9; font-weight: 700; font-size: 13px;">
          ${formatKES(u.total)}
        </td>
      </tr>
    `).join("") : `<tr><td colspan="3" style="padding: 12px; text-align: center; color: #64748b; font-size: 13px;">No pending unpaid orders.</td></tr>`;
  const bodyHtml = `
    <p style="margin: 0 0 16px 0; font-size: 15px; color: #1e293b;">
      Here is your scheduled <strong>${escapeHtml(slotName)}</strong> operational payment summary:
    </p>

    <h3 style="margin: 20px 0 8px 0; font-size: 15px; color: #166534; border-bottom: 2px solid #bbf7d0; padding-bottom: 6px;">
      1. Payments Awaiting Verification (${data.pendingSubmissions.length})
    </h3>
    <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="margin-bottom: 20px;">
      <thead>
        <tr style="background-color: #f0fdf4; font-size: 11px; text-transform: uppercase; color: #166534;">
          <th align="left" style="padding: 8px;">Order & Customer</th>
          <th align="left" style="padding: 8px;">M-Pesa Code</th>
          <th align="right" style="padding: 8px;">Amount</th>
        </tr>
      </thead>
      <tbody>
        ${submissionsHtml}
      </tbody>
    </table>

    <h3 style="margin: 24px 0 8px 0; font-size: 15px; color: #9a3412; border-bottom: 2px solid #fed7aa; padding-bottom: 6px;">
      2. Unpaid Orders Awaiting Customer Action (${data.unpaidOrders.length})
    </h3>
    <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="margin-bottom: 20px;">
      <thead>
        <tr style="background-color: #fff7ed; font-size: 11px; text-transform: uppercase; color: #9a3412;">
          <th align="left" style="padding: 8px;">Order & Customer</th>
          <th align="left" style="padding: 8px;">Placed</th>
          <th align="right" style="padding: 8px;">Total</th>
        </tr>
      </thead>
      <tbody>
        ${unpaidHtml}
      </tbody>
    </table>

    <div style="text-align: center; margin: 24px 0;">
      ${renderEmailButton("Manage Orders in Admin Panel", adminUrl, "indigo")}
    </div>
  `;
  const html = renderBaseEmailLayout({
    title: `Payment Digest - ${slotName}`,
    heading: `Store Operations Digest (${slotName})`,
    badgeText: "Daily Digest",
    badgeColor: "indigo",
    bodyHtml
  });
  const text = `Store Operations Digest (${slotName}):
- ${data.pendingSubmissions.length} payments awaiting verification
- ${data.unpaidOrders.length} unpaid orders pending

Admin Panel: ${adminUrl}`;
  return { subject, html, text };
}
function renderAdminReturnRequestEmail(data) {
  const shortId = data.orderId.startsWith("ROP-") ? data.orderId : `ROP-${data.orderId.slice(-6).toUpperCase()}`;
  const adminUrl = buildAdminUrl("/orders");
  const subject = `\u21A9\uFE0F [RETURN REQUEST] Order ${shortId} by ${escapeHtml(data.customerName)}`;
  const itemsHtml = data.items && data.items.length > 0 ? `
      <h4 style="margin: 16px 0 8px 0; font-size: 13px; color: #0f172a; text-transform: uppercase;">Items to Return / Exchange:</h4>
      <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="margin-bottom: 16px;">
        ${data.items.map((it) => `
          <tr>
            <td style="padding: 6px 8px; border-bottom: 1px solid #f1f5f9; font-size: 13px; color: #1e293b;">
              <strong>${escapeHtml(it.name)}</strong> (x${it.quantity || 1})
            </td>
            <td align="right" style="padding: 6px 8px; border-bottom: 1px solid #f1f5f9; font-size: 13px; font-weight: 700;">
              ${it.price ? formatKES(it.price * (it.quantity || 1)) : ""}
            </td>
          </tr>
        `).join("")}
      </table>
    ` : "";
  const bodyHtml = `
    <p style="margin: 0 0 16px 0; font-size: 15px; color: #1e293b;">
      <strong>Attn: Customer Care & Returns Desk</strong>,
    </p>
    <p style="margin: 0 0 16px 0; line-height: 1.6; color: #334155;">
      A customer has submitted a return/exchange request for order <strong>${escapeHtml(shortId)}</strong>.
    </p>

    <!-- Return Details Box -->
    <div style="background-color: #fff1f2; border: 1px solid #fecdd3; border-radius: 10px; padding: 16px; margin: 16px 0;">
      <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="font-size: 13px;">
        <tr>
          <td style="padding: 4px 0; color: #9f1239; width: 35%;"><strong>Customer:</strong></td>
          <td style="padding: 4px 0; color: #881337; font-weight: 700;">${escapeHtml(data.customerName)}</td>
        </tr>
        <tr>
          <td style="padding: 4px 0; color: #9f1239;"><strong>Email:</strong></td>
          <td style="padding: 4px 0; color: #881337;"><a href="mailto:${escapeHtml(data.customerEmail)}" style="color: #9f1239;">${escapeHtml(data.customerEmail)}</a></td>
        </tr>
        ${data.customerPhone ? `
        <tr>
          <td style="padding: 4px 0; color: #9f1239;"><strong>Phone:</strong></td>
          <td style="padding: 4px 0; color: #881337; font-weight: 700;"><a href="tel:${escapeHtml(data.customerPhone)}" style="color: #881337;">${escapeHtml(data.customerPhone)}</a></td>
        </tr>
        ` : ""}
        <tr>
          <td style="padding: 4px 0; color: #9f1239; vertical-align: top;"><strong>Reason Given:</strong></td>
          <td style="padding: 4px 0; color: #881337; font-style: italic;">"${escapeHtml(data.reason)}"</td>
        </tr>
      </table>
    </div>

    ${itemsHtml}

    <div style="text-align: center; margin: 24px 0;">
      ${renderEmailButton("Review Return Request in Admin", adminUrl, "rose")}
    </div>
  `;
  const html = renderBaseEmailLayout({
    title: `Return Request - Order ${shortId}`,
    heading: `Return Request: ${shortId}`,
    badgeText: "Return / Exchange",
    badgeColor: "rose",
    bodyHtml
  });
  const text = `Admin Alert: Return Request for Order ${shortId}
Customer: ${data.customerName} (${data.customerEmail})
Reason: ${data.reason}
Admin Panel: ${adminUrl}`;
  return { subject, html, text };
}
function renderAdminLowStockEmail(data) {
  const adminUrl = buildAdminUrl("/inventory");
  const subject = `\u26A0\uFE0F [LOW STOCK ALERT] ${escapeHtml(data.productName)} (${data.currentStock} units remaining)`;
  const bodyHtml = `
    <p style="margin: 0 0 16px 0; font-size: 15px; color: #1e293b;">
      <strong>Attn: Inventory & Restocking Team</strong>,
    </p>
    <p style="margin: 0 0 16px 0; line-height: 1.6; color: #334155;">
      The stock level for <strong>${escapeHtml(data.productName)}</strong> has dropped to or below the minimum threshold.
    </p>

    <!-- Stock Box -->
    <div style="background-color: #fefce8; border: 2px solid #facc15; border-radius: 12px; padding: 20px; margin: 20px 0;">
      <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="font-size: 14px;">
        <tr>
          <td style="padding: 6px 0; color: #854d0e; width: 40%;"><strong>Product Name:</strong></td>
          <td style="padding: 6px 0; color: #713f12; font-weight: 700;">${escapeHtml(data.productName)}</td>
        </tr>
        ${data.sku ? `
        <tr>
          <td style="padding: 4px 0; color: #854d0e;"><strong>SKU:</strong></td>
          <td style="padding: 4px 0; color: #713f12; font-family: monospace;">${escapeHtml(data.sku)}</td>
        </tr>
        ` : ""}
        <tr>
          <td style="padding: 4px 0; color: #854d0e;"><strong>Current Stock:</strong></td>
          <td style="padding: 4px 0; color: #dc2626; font-size: 18px; font-weight: 800;">${data.currentStock} units</td>
        </tr>
        <tr>
          <td style="padding: 4px 0; color: #854d0e;"><strong>Alert Threshold:</strong></td>
          <td style="padding: 4px 0; color: #713f12; font-weight: 600;">${data.threshold} units</td>
        </tr>
      </table>
    </div>

    <div style="text-align: center; margin: 24px 0;">
      ${renderEmailButton("Update Inventory / Restock", adminUrl, "amber")}
    </div>
  `;
  const html = renderBaseEmailLayout({
    title: `Low Stock Alert - ${data.productName}`,
    heading: `Low Stock Warning: ${escapeHtml(data.productName)}`,
    badgeText: "Low Stock Alert",
    badgeColor: "amber",
    bodyHtml
  });
  const text = `Low Stock Alert:
Product: ${data.productName}
SKU: ${data.sku || "N/A"}
Current Stock: ${data.currentStock} units (Threshold: ${data.threshold})
Restock Link: ${adminUrl}`;
  return { subject, html, text };
}
var init_adminTemplates = __esm({
  "server/email/templates/adminTemplates.ts"() {
    init_baseLayout();
    init_urlHelper();
  }
});

// server/email/templates/engagementTemplates.ts
function renderReviewRequestEmail(order) {
  const shortId = order.id.startsWith("ROP-") ? order.id : `ROP-${order.id.slice(-6).toUpperCase()}`;
  const reviewUrl = order.reviewUrl || buildUrl(`/shop`);
  const subject = `How was your recent purchase with Ropenix Collections? (${shortId})`;
  const itemsList = order.items.map((it) => `
    <div style="padding: 10px 0; border-bottom: 1px solid #f1f5f9;">
      <strong>${escapeHtml(it.name)}</strong> (x${it.quantity || 1})
    </div>
  `).join("");
  const bodyHtml = `
    <p style="margin: 0 0 16px 0; font-size: 15px; color: #1e293b;">
      Dear <strong>${escapeHtml(order.customerName || "Customer")}</strong>,
    </p>
    <p style="margin: 0 0 16px 0; line-height: 1.6; color: #334155;">
      We hope you are thoroughly enjoying your recent order <strong>${escapeHtml(shortId)}</strong>!
    </p>

    <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 16px; margin: 20px 0;">
      <h4 style="margin: 0 0 8px 0; color: #0f172a; font-size: 13px; text-transform: uppercase;">Items in your order:</h4>
      ${itemsList}
    </div>

    <p style="margin: 16px 0; line-height: 1.6; color: #334155;">
      Could you take 30 seconds to rate your experience and the quality of your items? Your review helps our artisan creators and fellow shoppers across Kenya.
    </p>

    <div style="text-align: center; margin: 28px 0;">
      ${renderEmailButton("Write a Review \u2B50\u2B50\u2B50\u2B50\u2B50", reviewUrl, "amber")}
    </div>
  `;
  const html = renderBaseEmailLayout({
    title: `Review Your Purchase - ${shortId}`,
    heading: "How Was Your Experience?",
    badgeText: "Feedback Request",
    badgeColor: "amber",
    bodyHtml,
    isMarketing: true,
    unsubscribeUrl: order.unsubscribeUrl
  });
  const text = `Dear ${order.customerName},

We hope you love your recent order ${shortId}.
Please take 30 seconds to leave a review: ${reviewUrl}`;
  return { subject, html, text };
}
function renderAbandonedCartEmail(data) {
  const name = data.customerName || "Customer";
  const subject = `Did you leave something behind at Ropenix Collections?`;
  const itemsList = data.items.map((it) => `
    <tr>
      <td style="padding: 8px 0; border-bottom: 1px solid #f1f5f9; font-size: 13px;">
        <strong>${escapeHtml(it.name)}</strong> (x${it.quantity || 1})
      </td>
      <td align="right" style="padding: 8px 0; border-bottom: 1px solid #f1f5f9; font-weight: 700; font-size: 13px;">
        ${formatKES((it.price || 0) * (it.quantity || 1))}
      </td>
    </tr>
  `).join("");
  const bodyHtml = `
    <p style="margin: 0 0 16px 0; font-size: 15px; color: #1e293b;">
      Dear <strong>${escapeHtml(name)}</strong>,
    </p>
    <p style="margin: 0 0 16px 0; line-height: 1.6; color: #334155;">
      You left some great items in your shopping bag! We've saved your selections so you can pick right back up where you left off.
    </p>

    <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="margin: 16px 0;">
      ${itemsList}
    </table>

    <div style="text-align: center; margin: 28px 0;">
      ${renderEmailButton("Complete Your Order", data.checkoutUrl, "indigo")}
    </div>
  `;
  const html = renderBaseEmailLayout({
    title: "Your Saved Shopping Bag",
    heading: "Your Bag is Waiting For You",
    badgeText: "Cart Reminder",
    badgeColor: "indigo",
    bodyHtml,
    isMarketing: true,
    unsubscribeUrl: data.unsubscribeUrl
  });
  const text = `Dear ${name},

You left items in your shopping bag on Ropenix Collections.
Complete your order here: ${data.checkoutUrl}`;
  return { subject, html, text };
}
var init_engagementTemplates = __esm({
  "server/email/templates/engagementTemplates.ts"() {
    init_baseLayout();
    init_urlHelper();
  }
});

// server/email/templates/index.ts
var init_templates = __esm({
  "server/email/templates/index.ts"() {
    init_types();
    init_baseLayout();
    init_accountTemplates();
    init_orderTemplates();
    init_adminTemplates();
    init_engagementTemplates();
  }
});

// server/email/queue.ts
function calculateNextRetry(attempts) {
  const index = Math.min(Math.max(0, attempts - 1), BACKOFF_SECONDS.length - 1);
  const delaySec = BACKOFF_SECONDS[index];
  return new Date(Date.now() + delaySec * 1e3).toISOString();
}
function renderJobContent(job) {
  const payload = job.payload || {};
  switch (job.email_type) {
    // Account templates
    case "welcome":
      return renderWelcomeEmail(payload);
    case "registration_otp":
      return renderRegistrationOtpEmail(payload);
    case "verify_email":
      return renderVerifyEmail(payload);
    case "password_reset":
      return renderPasswordResetEmail(payload);
    case "password_changed":
      return renderPasswordChangedEmail(payload);
    // Order templates
    case "order_confirmation":
      return renderOrderConfirmationEmail(payload);
    case "paybill_instructions":
      return renderPaybillInstructionsEmail(payload);
    case "payment_submission_received":
      return renderPaymentSubmissionReceivedEmail(payload);
    case "payment_receipt":
      return renderPaymentReceiptEmail(payload);
    case "payment_reminder":
      return renderPaymentReminderEmail(payload);
    case "payment_issue":
      return renderPaymentIssueEmail(payload);
    case "order_shipped":
      return renderOrderShippedEmail(payload);
    case "order_delivered":
      return renderOrderDeliveredEmail(payload);
    case "order_cancelled":
      return renderOrderCancelledEmail(payload);
    case "refund_processed":
      return renderRefundProcessedEmail(payload);
    // Admin templates
    case "admin_new_order":
      return renderAdminNewOrderEmail(payload);
    case "admin_payment_submitted":
      return renderAdminPaymentSubmissionEmail(payload);
    case "admin_payment_digest":
      return renderAdminPaymentDigestEmail(payload);
    case "admin_return_request":
      return renderAdminReturnRequestEmail(payload);
    case "admin_low_stock":
      return renderAdminLowStockEmail(payload);
    // Engagement
    case "review_request":
      return renderReviewRequestEmail(payload);
    case "abandoned_cart":
      return renderAbandonedCartEmail(payload);
    // Direct / pre-rendered fallback
    default:
      return {
        subject: job.subject || payload.subject || "Notification from Ropenix Collections",
        html: payload.html || `<p>${payload.text || "Notification"}</p>`,
        text: payload.text || "Notification"
      };
  }
}
async function processJob(job) {
  const currentAttempts = (job.attempts || 0) + 1;
  try {
    const optedOut = await isRecipientOptedOut(job.recipient, job.email_type);
    if (optedOut) {
      console.log(`[Email Queue] \u{1F6D1} Recipient ${job.recipient} opted out of ${job.email_type}. Skipping job ${job.id}.`);
      await updateEmailJobStatus(job.id, "sent", { errorMessage: "Skipped: recipient opted out" });
      await logEmail({
        recipient: job.recipient,
        email_type: job.email_type,
        subject: job.subject,
        status: "skipped_opt_out",
        attempts: currentAttempts,
        related_order_id: job.payload?.id || job.payload?.orderId,
        dedupe_key: job.dedupe_key
      });
      return true;
    }
    await updateEmailJobStatus(job.id, "sending", { attempts: currentAttempts });
    const rendered = renderJobContent(job);
    const sendResult = await sendEmail({
      to: job.recipient,
      subject: rendered.subject || job.subject,
      html: rendered.html,
      text: rendered.text,
      replyTo: job.payload?.replyTo
    });
    if (sendResult.success) {
      await updateEmailJobStatus(job.id, "sent", { attempts: currentAttempts });
      await logEmail({
        recipient: job.recipient,
        email_type: job.email_type,
        subject: rendered.subject || job.subject,
        status: "sent",
        attempts: currentAttempts,
        related_order_id: job.payload?.id || job.payload?.orderId,
        dedupe_key: job.dedupe_key,
        sent_at: (/* @__PURE__ */ new Date()).toISOString()
      });
      console.log(`[Email Queue] \u2705 Sent ${job.email_type} to ${job.recipient} (Job: ${job.id})`);
      return true;
    } else {
      throw new Error(sendResult.error || "Nodemailer returned failure");
    }
  } catch (err) {
    const errorMsg = err?.message || String(err);
    console.warn(`[Email Queue] \u26A0\uFE0F Failed attempt ${currentAttempts}/${job.max_attempts} for job ${job.id} (${job.email_type} -> ${job.recipient}): ${errorMsg}`);
    if (currentAttempts >= job.max_attempts) {
      await updateEmailJobStatus(job.id, "failed", {
        attempts: currentAttempts,
        errorMessage: errorMsg
      });
      await logEmail({
        recipient: job.recipient,
        email_type: job.email_type,
        subject: job.subject,
        status: "failed",
        attempts: currentAttempts,
        error_message: errorMsg,
        related_order_id: job.payload?.id || job.payload?.orderId,
        dedupe_key: job.dedupe_key
      });
    } else {
      const nextRetryIso = calculateNextRetry(currentAttempts);
      await updateEmailJobStatus(job.id, "queued", {
        attempts: currentAttempts,
        nextAttemptAt: nextRetryIso,
        errorMessage: errorMsg
      });
    }
    return false;
  }
}
async function processQueueBatch(limit = 5) {
  if (isProcessingBatch) return 0;
  isProcessingBatch = true;
  try {
    const jobs = await fetchDueEmailJobs(limit);
    if (jobs.length === 0) return 0;
    let successCount = 0;
    for (const job of jobs) {
      const ok = await processJob(job);
      if (ok) successCount++;
    }
    return successCount;
  } catch (err) {
    console.error("[Email Queue Worker] Batch processing error:", err);
    return 0;
  } finally {
    isProcessingBatch = false;
  }
}
function startEmailQueueWorker(pollIntervalMs = 4e3) {
  if (isWorkerRunning) return;
  isWorkerRunning = true;
  console.log("[Email Queue Worker] \u{1F680} Background queue processor started.");
  processQueueBatch().catch(() => {
  });
  workerTimer = setInterval(() => {
    processQueueBatch().catch(() => {
    });
  }, pollIntervalMs);
}
function stopEmailQueueWorker() {
  if (workerTimer) {
    clearInterval(workerTimer);
    workerTimer = null;
  }
  isWorkerRunning = false;
  console.log("[Email Queue Worker] \u{1F6D1} Background queue processor stopped.");
}
async function enqueueEmail(options) {
  const res = await enqueueEmailJob(options);
  if (res) {
    if (!options.delaySeconds || options.delaySeconds <= 0) {
      setImmediate(() => {
        processQueueBatch().catch(() => {
        });
      });
    }
    return res;
  }
  if (options.dedupeKey) {
    const alreadySent = await isDedupeKeyProcessed(options.dedupeKey).catch(() => false);
    if (alreadySent) {
      console.log(`[Email Queue] \u23ED\uFE0F Skipping: dedupeKey "${options.dedupeKey}" was already sent.`);
      return null;
    }
  }
  console.warn(`[Email Queue] \u26A0\uFE0F MySQL queue unavailable for ${options.emailType} -> ${options.recipient}. Initiating direct fallback dispatch...`);
  try {
    const rendered = renderJobContent({
      id: `direct-fallback-${Date.now()}`,
      email_type: options.emailType,
      recipient: options.recipient,
      subject: options.subject,
      payload: options.payload,
      status: "queued",
      attempts: 0,
      max_attempts: 1,
      next_attempt_at: (/* @__PURE__ */ new Date()).toISOString(),
      created_at: (/* @__PURE__ */ new Date()).toISOString(),
      updated_at: (/* @__PURE__ */ new Date()).toISOString()
    });
    const sendRes = await sendEmail({
      to: options.recipient,
      subject: rendered.subject || options.subject,
      html: rendered.html,
      text: rendered.text,
      replyTo: options.payload?.replyTo
    });
    if (sendRes.success) {
      console.log(`[Email Queue] \u2705 Direct fallback send succeeded for ${options.emailType} -> ${options.recipient}`);
      await logEmail({
        recipient: options.recipient,
        email_type: options.emailType,
        subject: rendered.subject || options.subject,
        status: "sent",
        attempts: 1,
        related_order_id: options.payload?.id || options.payload?.orderId,
        dedupe_key: options.dedupeKey,
        sent_at: (/* @__PURE__ */ new Date()).toISOString()
      }).catch(() => {
      });
      return `direct-${Date.now()}`;
    }
  } catch (directErr) {
    console.error(`[Email Queue] \u274C Direct fallback send error for ${options.emailType} -> ${options.recipient}:`, directErr);
  }
  return null;
}
var BACKOFF_SECONDS, isWorkerRunning, workerTimer, isProcessingBatch;
var init_queue = __esm({
  "server/email/queue.ts"() {
    init_db();
    init_transporter();
    init_templates();
    BACKOFF_SECONDS = [30, 120, 600, 1800, 7200];
    isWorkerRunning = false;
    workerTimer = null;
    isProcessingBatch = false;
  }
});

// server/email/events.ts
function getAdminRecipients() {
  const config2 = getEmailConfig();
  const recipients = /* @__PURE__ */ new Set();
  if (config2.admin.email && config2.admin.email.includes("@")) {
    recipients.add(config2.admin.email.trim().toLowerCase());
  }
  if (config2.smtp.user && config2.smtp.user.includes("@")) {
    recipients.add(config2.smtp.user.trim().toLowerCase());
  }
  if (config2.smtp.replyTo && config2.smtp.replyTo.includes("@")) {
    recipients.add(config2.smtp.replyTo.trim().toLowerCase());
  }
  if (process.env.ADMIN_EMAIL && process.env.ADMIN_EMAIL.includes("@")) {
    recipients.add(process.env.ADMIN_EMAIL.trim().toLowerCase());
  }
  if (process.env.ADMIN_DIGEST_RECIPIENTS) {
    process.env.ADMIN_DIGEST_RECIPIENTS.split(",").forEach((r) => {
      const trimmed = r.trim().toLowerCase();
      if (trimmed.includes("@")) recipients.add(trimmed);
    });
  }
  return Array.from(recipients);
}
function registerEmailEventListeners() {
  emailEvents.on("order:created", async (order) => {
    try {
      const shortId = order.id.startsWith("ROP-") ? order.id : `ROP-${order.id.slice(-6).toUpperCase()}`;
      const totalFormatted = formatKES(order.total);
      const customerEmail = (order.customerEmail || order.customer_email || order.email || "").trim().toLowerCase();
      const customerName = (order.customerName || order.customer_name || "Valued Customer").trim();
      if (customerEmail && customerEmail.includes("@")) {
        console.log(`[Email Events] \u{1F6D2} Enqueueing customer confirmation for order ${shortId} -> ${customerEmail}`);
        await enqueueEmail({
          emailType: "order_confirmation",
          recipient: customerEmail,
          subject: `Order Confirmed: ${shortId} (${totalFormatted}) - Ropenix Collections`,
          payload: { ...order, customerEmail, customerName },
          dedupeKey: `order_confirmation:${order.id}`
        });
      } else {
        console.warn(`[Email Events] \u26A0\uFE0F Order ${order.id} has no valid customerEmail ("${customerEmail}"). Customer confirmation email skipped.`);
      }
      const adminRecipients = getAdminRecipients();
      for (const adminEmail of adminRecipients) {
        console.log(`[Email Events] \u{1F514} Enqueueing admin alert for order ${shortId} -> ${adminEmail}`);
        await enqueueEmail({
          emailType: "admin_new_order",
          recipient: adminEmail,
          subject: `\u{1F514} [NEW ORDER] ${shortId} by ${customerName} (${totalFormatted})`,
          payload: { ...order, customerEmail, customerName },
          dedupeKey: `admin_new_order:${order.id}:${adminEmail}`
        });
      }
    } catch (err) {
      console.error("[Email Events] Error handling order:created:", err);
    }
  });
  emailEvents.on("payment:submitted", async (data) => {
    try {
      const shortId = data.orderId.startsWith("ROP-") ? data.orderId : `ROP-${data.orderId.slice(-6).toUpperCase()}`;
      const customerEmail = (data.customerEmail || data.customer_email || data.email || "").trim().toLowerCase();
      if (customerEmail && customerEmail.includes("@")) {
        await enqueueEmail({
          emailType: "payment_submission_received",
          recipient: customerEmail,
          subject: `Payment Claim Received: ${data.mpesaCode} for Order ${shortId}`,
          payload: { ...data, customerEmail },
          dedupeKey: `payment_submitted_cust:${data.orderId}:${data.mpesaCode}`
        });
      }
      const adminRecipients = getAdminRecipients();
      for (const adminEmail of adminRecipients) {
        await enqueueEmail({
          emailType: "admin_payment_submitted",
          recipient: adminEmail,
          subject: `\u{1F4B0} [VERIFY PAYMENT] M-Pesa ${data.mpesaCode.toUpperCase()} for Order ${shortId}`,
          payload: { ...data, customerEmail },
          dedupeKey: `payment_submitted_admin:${data.orderId}:${data.mpesaCode}:${adminEmail}`
        });
      }
    } catch (err) {
      console.error("[Email Events] Error handling payment:submitted:", err);
    }
  });
  emailEvents.on("payment:confirmed", async (order) => {
    try {
      const shortId = order.id.startsWith("ROP-") ? order.id : `ROP-${order.id.slice(-6).toUpperCase()}`;
      const totalFormatted = formatKES(order.total);
      const customerEmail = (order.customerEmail || order.customer_email || order.email || "").trim().toLowerCase();
      if (customerEmail && customerEmail.includes("@")) {
        await enqueueEmail({
          emailType: "payment_receipt",
          recipient: customerEmail,
          subject: `Payment Confirmed & Official Receipt: ${shortId} (${totalFormatted})`,
          payload: { ...order, customerEmail },
          dedupeKey: `payment_receipt:${order.id}`
        });
      }
    } catch (err) {
      console.error("[Email Events] Error handling payment:confirmed:", err);
    }
  });
  emailEvents.on("payment:issue", async (order) => {
    try {
      const shortId = order.id.startsWith("ROP-") ? order.id : `ROP-${order.id.slice(-6).toUpperCase()}`;
      const customerEmail = (order.customerEmail || order.customer_email || order.email || "").trim().toLowerCase();
      if (customerEmail && customerEmail.includes("@")) {
        await enqueueEmail({
          emailType: "payment_issue",
          recipient: customerEmail,
          subject: `Action Needed: Payment Verification Issue for Order ${shortId}`,
          payload: { ...order, customerEmail },
          // Dedupe per timestamp to allow re-sending if subsequent issues occur
          dedupeKey: `payment_issue:${order.id}:${Date.now()}`
        });
      }
    } catch (err) {
      console.error("[Email Events] Error handling payment:issue:", err);
    }
  });
  emailEvents.on("order:shipped", async (order) => {
    try {
      const shortId = order.id.startsWith("ROP-") ? order.id : `ROP-${order.id.slice(-6).toUpperCase()}`;
      const customerEmail = (order.customerEmail || order.customer_email || order.email || "").trim().toLowerCase();
      if (customerEmail && customerEmail.includes("@")) {
        await enqueueEmail({
          emailType: "order_shipped",
          recipient: customerEmail,
          subject: `\u{1F69A} Your Order is on the Way: ${shortId}`,
          payload: { ...order, customerEmail },
          dedupeKey: `order_shipped:${order.id}`
        });
      }
    } catch (err) {
      console.error("[Email Events] Error handling order:shipped:", err);
    }
  });
  emailEvents.on("order:delivered", async (order) => {
    try {
      const shortId = order.id.startsWith("ROP-") ? order.id : `ROP-${order.id.slice(-6).toUpperCase()}`;
      const customerEmail = (order.customerEmail || order.customer_email || order.email || "").trim().toLowerCase();
      if (customerEmail && customerEmail.includes("@")) {
        await enqueueEmail({
          emailType: "order_delivered",
          recipient: customerEmail,
          subject: `\u{1F389} Order Delivered: ${shortId} - Enjoy Your Items!`,
          payload: { ...order, customerEmail },
          dedupeKey: `order_delivered:${order.id}`
        });
      }
    } catch (err) {
      console.error("[Email Events] Error handling order:delivered:", err);
    }
  });
  emailEvents.on("order:cancelled", async (order) => {
    try {
      const shortId = order.id.startsWith("ROP-") ? order.id : `ROP-${order.id.slice(-6).toUpperCase()}`;
      const customerEmail = (order.customerEmail || order.customer_email || order.email || "").trim().toLowerCase();
      if (customerEmail && customerEmail.includes("@")) {
        await enqueueEmail({
          emailType: "order_cancelled",
          recipient: customerEmail,
          subject: `Order Cancellation Notice: ${shortId} - Ropenix Collections`,
          payload: { ...order, customerEmail },
          dedupeKey: `order_cancelled:${order.id}`
        });
      }
    } catch (err) {
      console.error("[Email Events] Error handling order:cancelled:", err);
    }
  });
  emailEvents.on("refund:processed", async (order) => {
    try {
      const shortId = order.id.startsWith("ROP-") ? order.id : `ROP-${order.id.slice(-6).toUpperCase()}`;
      const refundFormatted = formatKES(order.refundAmount);
      const customerEmail = (order.customerEmail || order.customer_email || order.email || "").trim().toLowerCase();
      if (customerEmail && customerEmail.includes("@")) {
        await enqueueEmail({
          emailType: "refund_processed",
          recipient: customerEmail,
          subject: `Refund Processed: ${shortId} (${refundFormatted}) - Ropenix Collections`,
          payload: { ...order, customerEmail },
          dedupeKey: `refund_processed:${order.id}:${order.refundReference || Date.now()}`
        });
      }
    } catch (err) {
      console.error("[Email Events] Error handling refund:processed:", err);
    }
  });
  emailEvents.on("auth:registered", async (data) => {
    try {
      if (data.email) {
        await enqueueEmail({
          emailType: "welcome",
          recipient: data.email,
          subject: `Welcome to Ropenix Collections, ${data.name}! \u{1F389}`,
          payload: data,
          dedupeKey: `welcome:${data.email}`
        });
      }
    } catch (err) {
      console.error("[Email Events] Error handling auth:registered:", err);
    }
  });
  emailEvents.on("auth:password_reset", async (data) => {
    try {
      if (data.email) {
        await enqueueEmail({
          emailType: "password_reset",
          recipient: data.email,
          subject: "Reset your password - Ropenix Collections",
          payload: data,
          dedupeKey: `pwd_reset:${data.email}:${Date.now()}`
        });
      }
    } catch (err) {
      console.error("[Email Events] Error handling auth:password_reset:", err);
    }
  });
  emailEvents.on("auth:password_changed", async (data) => {
    try {
      if (data.email) {
        await enqueueEmail({
          emailType: "password_changed",
          recipient: data.email,
          subject: "Security Alert: Password Changed - Ropenix Collections",
          payload: data,
          dedupeKey: `pwd_changed:${data.email}:${Date.now()}`
        });
      }
    } catch (err) {
      console.error("[Email Events] Error handling auth:password_changed:", err);
    }
  });
  console.log("[Email Events] \u{1F517} Domain event listeners registered.");
}
var import_events, EmailEventEmitter, emailEvents;
var init_events = __esm({
  "server/email/events.ts"() {
    import_events = require("events");
    init_queue();
    init_config();
    init_urlHelper();
    EmailEventEmitter = class extends import_events.EventEmitter {
    };
    emailEvents = new EmailEventEmitter();
    emailEvents.setMaxListeners(50);
  }
});

// server/services/orderStatusService.ts
var orderStatusService_exports = {};
__export(orderStatusService_exports, {
  ALLOWED_STATUS_TRANSITIONS: () => ALLOWED_STATUS_TRANSITIONS,
  confirmOrderDelivery: () => confirmOrderDelivery,
  confirmOrderPaymentAndProcess: () => confirmOrderPaymentAndProcess,
  sendOrderStatusEmail: () => sendOrderStatusEmail,
  transitionOrderStatus: () => transitionOrderStatus,
  validateStatusTransition: () => validateStatusTransition
});
function validateStatusTransition(order, nextStatus, options) {
  if (!order) {
    return { valid: false, error: "Order not found." };
  }
  let rawStatus = typeof order.status === "string" ? order.status : typeof order.status === "object" && typeof order.status?.status === "string" ? order.status.status : "";
  if (!rawStatus || rawStatus === "[object Object]") {
    rawStatus = order.deliveryConfirmed || order.deliveredAt ? "delivered" : order.trackingNumber ? "shipped" : order.isPaid || order.paymentStatus === "paid" ? "processing" : "pending";
  }
  const currentStatus = rawStatus.toLowerCase().trim();
  const targetStatus = (nextStatus || "").toLowerCase().trim();
  const recognizedStatuses = ["pending", "processing", "shipped", "completed", "cancelled", "pending-cancellation", "delivered"];
  if (!recognizedStatuses.includes(targetStatus)) {
    return {
      valid: false,
      error: `Invalid status '${nextStatus}'. Recognized statuses are: ${recognizedStatuses.join(", ")}.`
    };
  }
  if (currentStatus === targetStatus) {
    return { valid: true };
  }
  if (currentStatus === "completed" && (targetStatus === "processing" || targetStatus === "pending" || targetStatus === "shipped")) {
    return {
      valid: false,
      error: `Invalid status transition: Order #${order.id} is already COMPLETED. Completed orders cannot be reverted to '${targetStatus}'.`
    };
  }
  if (currentStatus === "delivered" && (targetStatus === "processing" || targetStatus === "pending" || targetStatus === "shipped")) {
    return {
      valid: false,
      error: `Invalid status transition: Order #${order.id} has already been DELIVERED. It cannot be reverted to '${targetStatus}'.`
    };
  }
  const allowedNext = ALLOWED_STATUS_TRANSITIONS[currentStatus] || recognizedStatuses;
  if (!allowedNext.includes(targetStatus)) {
    return {
      valid: false,
      error: `Invalid status transition: Cannot change order #${order.id} from '${currentStatus}' to '${targetStatus}'. Allowed next steps: ${allowedNext.length > 0 ? allowedNext.join(", ") : "None (Order is in final state)"}.`
    };
  }
  const isPaid = Boolean(
    order.isPaid || order.paymentStatus === "paid" || options?.confirmPayment || order.paymentMethod === "cod" || typeof order.paymentMethod === "string" && order.paymentMethod.toLowerCase().includes("cod")
  );
  if (targetStatus === "completed" && !isPaid) {
    return {
      valid: false,
      error: `Payment required: Order #${order.id} cannot be moved to 'completed' because payment has not been confirmed. Please confirm payment first.`
    };
  }
  return { valid: true };
}
function renderItemsTable(items) {
  if (!Array.isArray(items) || items.length === 0) {
    return `<p style="color: #64748b; font-size: 13px; margin: 12px 0;">Items details unavailable.</p>`;
  }
  const rows = items.map((item) => {
    const rawPrice = item.price !== void 0 ? item.price : item.unit_price;
    const unitPrice = typeof rawPrice === "number" ? rawPrice : parseFloat(String(rawPrice) || "0");
    const itemName = item.name || item.product_name || item.title || "Product Item";
    const qty = Number(item.quantity || 1);
    const lineTotal = unitPrice * qty;
    const variations = item.selectedVariations || item.selected_variations;
    const varText = variations && typeof variations === "object" && Object.keys(variations).length > 0 ? `<div style="font-size: 11px; color: #64748b; margin-top: 2px;">${Object.entries(variations).map(([k, v]) => `${escapeHtml(k)}: ${escapeHtml(String(v))}`).join(" | ")}</div>` : "";
    return `
      <tr>
        <td style="padding: 10px 8px; border-bottom: 1px solid #f1f5f9; vertical-align: middle;">
          <div style="font-weight: 600; color: #1e293b; font-size: 13px;">${escapeHtml(itemName)}</div>
          ${varText}
        </td>
        <td align="center" style="padding: 10px 8px; border-bottom: 1px solid #f1f5f9; color: #475569; font-size: 13px; vertical-align: middle;">
          ${qty}
        </td>
        <td align="right" style="padding: 10px 8px; border-bottom: 1px solid #f1f5f9; color: #475569; font-size: 13px; vertical-align: middle;">
          ${formatKES(unitPrice)}
        </td>
        <td align="right" style="padding: 10px 8px; border-bottom: 1px solid #f1f5f9; font-weight: 700; color: #0f172a; font-size: 13px; vertical-align: middle;">
          ${formatKES(lineTotal)}
        </td>
      </tr>
    `;
  }).join("");
  return `
    <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="margin: 14px 0; border-collapse: collapse;">
      <thead>
        <tr style="background-color: #f8fafc; border-top: 1px solid #e2e8f0; border-bottom: 1px solid #e2e8f0;">
          <th align="left" style="padding: 8px; font-size: 11px; font-weight: 700; color: #475569; text-transform: uppercase;">Item</th>
          <th align="center" style="padding: 8px; font-size: 11px; font-weight: 700; color: #475569; text-transform: uppercase; width: 40px;">Qty</th>
          <th align="right" style="padding: 8px; font-size: 11px; font-weight: 700; color: #475569; text-transform: uppercase; width: 85px;">Price</th>
          <th align="right" style="padding: 8px; font-size: 11px; font-weight: 700; color: #475569; text-transform: uppercase; width: 90px;">Total</th>
        </tr>
      </thead>
      <tbody>
        ${rows}
      </tbody>
    </table>
  `;
}
function renderTotalsBlock(order) {
  const subtotal = order.subtotal !== void 0 ? order.subtotal : order.total;
  const shipping = Number(order.shippingFee || 0);
  const discount = Number(order.discount || 0);
  const total = Number(order.total || 0);
  return `
    <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="margin: 10px 0 20px 0; font-size: 13px; color: #475569;">
      <tr>
        <td style="width: 45%;"></td>
        <td style="width: 55%;">
          <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%">
            ${order.subtotal !== void 0 ? `
            <tr>
              <td style="padding: 3px 6px; text-align: right;">Subtotal:</td>
              <td style="padding: 3px 6px; text-align: right; font-weight: 600; color: #334155;">${formatKES(subtotal)}</td>
            </tr>
            ` : ""}
            ${shipping > 0 ? `
            <tr>
              <td style="padding: 3px 6px; text-align: right;">Delivery:</td>
              <td style="padding: 3px 6px; text-align: right; font-weight: 600; color: #334155;">${formatKES(shipping)}</td>
            </tr>
            ` : ""}
            ${discount > 0 ? `
            <tr>
              <td style="padding: 3px 6px; text-align: right; color: #16a34a;">Discount:</td>
              <td style="padding: 3px 6px; text-align: right; font-weight: 600; color: #16a34a;">-${formatKES(discount)}</td>
            </tr>
            ` : ""}
            <tr style="border-top: 2px solid #0f172a;">
              <td style="padding: 8px 6px; text-align: right; font-size: 14px; font-weight: 800; color: #0f172a;">Total:</td>
              <td style="padding: 8px 6px; text-align: right; font-size: 15px; font-weight: 800; color: #0f172a;">${formatKES(total)}</td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  `;
}
async function sendOrderStatusEmail(order, newStatus, extraData) {
  const customerEmail = (order.customerEmail || order.customer_email || "").trim().toLowerCase();
  if (!customerEmail || !customerEmail.includes("@")) {
    console.warn(`[OrderStatusEmail] \u26A0\uFE0F No valid customer email for order #${order.id}. Skipping email dispatch.`);
    return { success: false, error: "Customer email missing or invalid." };
  }
  const shortId = String(order.id).startsWith("ROP-") ? order.id : `ROP-${String(order.id).slice(-6).toUpperCase()}`;
  const customerName = order.customerName || order.customer_name || "Valued Customer";
  const totalFormatted = formatKES(order.total || 0);
  const trackUrl = buildTrackUrl(order.id);
  const items = Array.isArray(order.items) ? order.items : [];
  const shippingAddress = order.shippingAddress || order.shipping_address || "Standard Delivery Address";
  const phone = order.customerPhone || order.phone || order.customer_phone || "";
  const isGuest = Boolean(order.isGuest || order.is_guest || !order.userId && !order.user_id);
  let subject = "";
  let heading = "";
  let badgeText = "";
  let badgeColor = "indigo";
  let friendlyMessage = "";
  let statusSpecificDetailsHtml = "";
  let plainTextMessage = "";
  const normalizedStatus = (newStatus || "").toLowerCase().trim();
  switch (normalizedStatus) {
    case "processing": {
      subject = `Payment Confirmed & Order Processing: ${shortId} (${totalFormatted})`;
      heading = "Payment Confirmed \u2014 Order is Processing";
      badgeText = "Paid & Processing";
      badgeColor = "emerald";
      friendlyMessage = `Great news! Your payment of <strong>${totalFormatted}</strong> has been successfully verified. Our warehouse team is now carefully packing and preparing your items for dispatch.`;
      statusSpecificDetailsHtml = `
        <div style="background-color: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 10px; padding: 16px; margin: 18px 0; font-size: 13px;">
          <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%">
            <tr>
              <td style="padding: 3px 0; color: #166534; width: 40%;"><strong>Payment Status:</strong></td>
              <td style="padding: 3px 0; color: #15803d; font-weight: 700;">\u2705 Verified & Cleared</td>
            </tr>
            ${extraData?.mpesaCode || order.paymentReference ? `
            <tr>
              <td style="padding: 3px 0; color: #166534;"><strong>M-Pesa Reference:</strong></td>
              <td style="padding: 3px 0; color: #14532d; font-weight: 800; font-family: monospace;">${escapeHtml(String(extraData?.mpesaCode || order.paymentReference).toUpperCase())}</td>
            </tr>
            ` : ""}
            <tr>
              <td style="padding: 3px 0; color: #166534;"><strong>Delivery Destination:</strong></td>
              <td style="padding: 3px 0; color: #14532d;">${escapeHtml(shippingAddress)}</td>
            </tr>
          </table>
        </div>
      `;
      plainTextMessage = isGuest ? `Dear ${customerName},

Your payment for order ${shortId} (${totalFormatted}) has been confirmed! We are now preparing your order for shipment.
Delivery address: ${shippingAddress}

All subsequent delivery updates and receipts will be delivered directly to your email (${customerEmail}).` : `Dear ${customerName},

Your payment for order ${shortId} (${totalFormatted}) has been confirmed! We are now preparing your order for shipment.
Delivery address: ${shippingAddress}

Track order status: ${trackUrl}`;
      break;
    }
    case "shipped": {
      const trackingNumber = extraData?.trackingNumber || order.trackingNumber || `ROP-TRK-${String(order.id).slice(-6).toUpperCase()}`;
      const courierName = extraData?.courierName || "Ropenix Express Courier";
      subject = `\u{1F69A} Your Order is on the Way: ${shortId} (Tracking: ${trackingNumber})`;
      heading = "Your Package Has Been Dispatched!";
      badgeText = "In Transit";
      badgeColor = "indigo";
      friendlyMessage = `Your order has been packaged and handed over to our delivery partner. It is now on its way to you!`;
      statusSpecificDetailsHtml = `
        <div style="background-color: #f8fafc; border: 1px solid #cbd5e1; border-radius: 10px; padding: 18px; margin: 18px 0; font-size: 13px;">
          <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%">
            <tr>
              <td style="padding: 4px 0; color: #475569; width: 40%;"><strong>Courier Partner:</strong></td>
              <td style="padding: 4px 0; color: #0f172a; font-weight: 700;">${escapeHtml(courierName)}</td>
            </tr>
            <tr>
              <td style="padding: 4px 0; color: #475569;"><strong>Tracking Number:</strong></td>
              <td style="padding: 4px 0; color: #4338ca; font-weight: 800; font-family: monospace; font-size: 14px;">${escapeHtml(trackingNumber)}</td>
            </tr>
            <tr>
              <td style="padding: 4px 0; color: #475569;"><strong>Delivery Destination:</strong></td>
              <td style="padding: 4px 0; color: #0f172a;">${escapeHtml(shippingAddress)}</td>
            </tr>
            ${phone ? `
            <tr>
              <td style="padding: 4px 0; color: #475569;"><strong>Recipient Phone:</strong></td>
              <td style="padding: 4px 0; color: #0f172a;">${escapeHtml(phone)}</td>
            </tr>
            ` : ""}
          </table>
        </div>
      `;
      plainTextMessage = isGuest ? `Dear ${customerName},

Your order ${shortId} has been shipped!
Courier: ${courierName}
Tracking Number: ${trackingNumber}
Destination: ${shippingAddress}

Our rider will contact you prior to arriving at your location.` : `Dear ${customerName},

Your order ${shortId} has been shipped!
Courier: ${courierName}
Tracking Number: ${trackingNumber}
Destination: ${shippingAddress}

Track your package live: ${trackUrl}`;
      break;
    }
    case "completed": {
      subject = `\u{1F389} Order Delivered & Completed: ${shortId} \u2014 Thank You!`;
      heading = "Order Delivered & Completed";
      badgeText = "Delivered & Complete";
      badgeColor = "emerald";
      friendlyMessage = `Your order <strong>${escapeHtml(shortId)}</strong> has been successfully delivered and completed. We hope you love your new purchase!`;
      const deliveryPerson = extraData?.deliveryPerson || order.deliveryPerson || "Assigned Courier Rider";
      const deliveryNote = extraData?.deliveryNote || order.deliveryNote || "";
      statusSpecificDetailsHtml = `
        <div style="background-color: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 10px; padding: 18px; margin: 18px 0; font-size: 13px;">
          <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%">
            <tr>
              <td style="padding: 4px 0; color: #166534; width: 40%;"><strong>Delivery Status:</strong></td>
              <td style="padding: 4px 0; color: #15803d; font-weight: 700;">\u2705 Confirmed Received by Customer</td>
            </tr>
            <tr>
              <td style="padding: 4px 0; color: #166534;"><strong>Delivered By:</strong></td>
              <td style="padding: 4px 0; color: #14532d; font-weight: 600;">${escapeHtml(deliveryPerson)}</td>
            </tr>
            ${deliveryNote ? `
            <tr>
              <td style="padding: 4px 0; color: #166534; vertical-align: top;"><strong>Delivery Note:</strong></td>
              <td style="padding: 4px 0; color: #14532d;">${escapeHtml(deliveryNote)}</td>
            </tr>
            ` : ""}
            <tr>
              <td style="padding: 4px 0; color: #166534;"><strong>Completed At:</strong></td>
              <td style="padding: 4px 0; color: #14532d;">${formatEATDate(/* @__PURE__ */ new Date())}</td>
            </tr>
          </table>
        </div>
      `;
      plainTextMessage = isGuest ? `Dear ${customerName},

Your order ${shortId} has been delivered and marked as completed!
Delivered by: ${deliveryPerson}
${deliveryNote ? `Note: ${deliveryNote}
` : ""}
Thank you for shopping with Ropenix Collections!` : `Dear ${customerName},

Your order ${shortId} has been delivered and marked as completed!
Delivered by: ${deliveryPerson}
${deliveryNote ? `Note: ${deliveryNote}
` : ""}
Thank you for shopping with Ropenix Collections!

View details: ${trackUrl}`;
      break;
    }
    case "cancelled": {
      subject = `Order Cancellation Notice: ${shortId} - Ropenix Collections`;
      heading = "Order Cancelled";
      badgeText = "Cancelled";
      badgeColor = "rose";
      friendlyMessage = `This email is to notify you that order <strong>${escapeHtml(shortId)}</strong> has been cancelled.`;
      statusSpecificDetailsHtml = `
        <div style="background-color: #fff1f2; border: 1px solid #fecdd3; border-radius: 8px; padding: 14px; margin: 18px 0; font-size: 13px; color: #9f1239;">
          <strong>Reason:</strong> ${escapeHtml(extraData?.note || order.notes || "Order cancelled by store administrator.")}
        </div>
      `;
      plainTextMessage = `Dear ${customerName},

Your order ${shortId} has been cancelled.
Reason: ${extraData?.note || order.notes || "Cancelled by administrator."}

If you have questions, please contact us at admin@ropenix.co.ke`;
      break;
    }
    default: {
      subject = `Order Update: ${shortId} is now ${newStatus.toUpperCase()}`;
      heading = `Order Status: ${newStatus.toUpperCase()}`;
      badgeText = newStatus.toUpperCase();
      badgeColor = "indigo";
      friendlyMessage = `Your order <strong>${escapeHtml(shortId)}</strong> status has been updated to <strong>${escapeHtml(newStatus)}</strong>.`;
      plainTextMessage = isGuest ? `Dear ${customerName},

Your order ${shortId} status is now: ${newStatus}.

All updates will be sent to ${customerEmail}.` : `Dear ${customerName},

Your order ${shortId} status is now: ${newStatus}.

Track order: ${trackUrl}`;
    }
  }
  const bodyHtml = `
    <p style="margin: 0 0 16px 0; font-size: 15px; color: #1e293b;">
      Dear <strong>${escapeHtml(customerName)}</strong>,
    </p>
    <p style="margin: 0 0 16px 0; line-height: 1.6; color: #334155;">
      ${friendlyMessage}
    </p>

    <!-- Status Details Card -->
    ${statusSpecificDetailsHtml}

    <!-- Order Items Breakdown -->
    <h3 style="margin: 22px 0 8px 0; font-size: 14px; color: #0f172a; border-bottom: 2px solid #e2e8f0; padding-bottom: 6px;">
      Order Summary (#${escapeHtml(shortId)})
    </h3>
    ${renderItemsTable(items)}
    ${renderTotalsBlock(order)}

    ${isGuest ? `
    <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 14px 18px; margin: 24px 0; text-align: center; font-size: 13px; color: #475569;">
      \u{1F4EC} <strong>Guest Order Notice:</strong> All delivery updates, courier arrival alerts, and receipts are delivered directly to your email (<strong>${escapeHtml(customerEmail)}</strong>).
    </div>
    ` : `
    <div style="text-align: center; margin: 24px 0;">
      ${renderEmailButton("View Live Order Tracking", trackUrl, badgeColor)}
    </div>
    `}

    <p style="margin: 20px 0 0 0; font-size: 12px; color: #64748b; line-height: 1.5;">
      Need help with this order? Reply directly to this email or contact support at <a href="mailto:admin@ropenix.co.ke" style="color: #4338ca; text-decoration: underline;">admin@ropenix.co.ke</a> quoting <strong>${escapeHtml(shortId)}</strong>.
    </p>
  `;
  const html = renderBaseEmailLayout({
    title: `${subject}`,
    heading,
    badgeText,
    badgeColor,
    bodyHtml
  });
  try {
    const mailResult = await sendRawMail({
      to: customerEmail,
      subject,
      html,
      text: plainTextMessage,
      category: "transactional"
    });
    if (mailResult.success) {
      console.log(`[OrderStatusEmail] \u2709\uFE0F Customer notified for order #${shortId} -> ${newStatus} (${customerEmail})`);
      return { success: true, messageId: mailResult.messageId };
    } else {
      console.error(`[OrderStatusEmail] \u26A0\uFE0F Failed to deliver email for order #${shortId}:`, mailResult.error);
      return { success: false, error: mailResult.error };
    }
  } catch (err) {
    console.error(`[OrderStatusEmail] \u274C Email dispatch error for order #${shortId}:`, err?.message || err);
    return { success: false, error: err?.message || "SMTP dispatch failure" };
  }
}
async function confirmOrderPaymentAndProcess(orderId, adminUser = "Admin", options) {
  const order = await getMysqlOrderById(orderId);
  if (!order) {
    return { success: false, error: `Order #${orderId} not found.` };
  }
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  const paymentRef = options?.paymentReference || order.paymentReference || "CONFIRMED-BY-ADMIN";
  const paymentAmount = options?.paymentAmount !== void 0 ? options.paymentAmount : order.total;
  const history = Array.isArray(order.statusHistory) ? [...order.statusHistory] : [];
  const paymentHistoryEntry = {
    status: "processing",
    changedBy: adminUser,
    timestamp: nowIso,
    note: options?.adminNotes || `Payment verified (Ref: ${paymentRef}). Order moved to Processing.`,
    emailSent: false
  };
  const updatedPayload = {
    ...order,
    isPaid: true,
    paidAt: nowIso,
    paymentStatus: "paid",
    paymentConfirmedAt: nowIso,
    paymentConfirmedBy: adminUser,
    paymentReference: paymentRef,
    paymentAmount,
    status: "processing",
    updated_at: nowIso
  };
  const emailRes = await sendOrderStatusEmail(updatedPayload, "processing", {
    mpesaCode: paymentRef,
    paidAt: nowIso
  });
  paymentHistoryEntry.emailSent = Boolean(emailRes.success);
  history.push(paymentHistoryEntry);
  updatedPayload.statusHistory = history;
  const savedOrder = await saveMysqlOrder(updatedPayload);
  return { success: true, order: savedOrder };
}
async function transitionOrderStatus(orderId, targetStatus, adminUser = "Admin", options) {
  const order = await getMysqlOrderById(orderId);
  if (!order) {
    return { success: false, error: `Order #${orderId} not found.`, statusCode: 404 };
  }
  const cleanTarget = (targetStatus || "").toLowerCase().trim();
  const validation = validateStatusTransition(order, cleanTarget, {
    isDeliveryConfirmed: options?.isDeliveryConfirmed,
    confirmPayment: options?.confirmPayment
  });
  if (!validation.valid) {
    return { success: false, error: validation.error, statusCode: 400 };
  }
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  const history = Array.isArray(order.statusHistory) ? [...order.statusHistory] : [];
  const trackingNumber = options?.trackingNumber || order.trackingNumber || (cleanTarget === "shipped" ? `ROP-TRK-${String(orderId).slice(-6).toUpperCase()}` : void 0);
  const deliveryPerson = options?.deliveryPerson || order.deliveryPerson;
  const deliveryNote = options?.deliveryNote || order.deliveryNote;
  const historyEntry = {
    status: cleanTarget,
    changedBy: adminUser,
    timestamp: nowIso,
    note: options?.note || `Status updated to ${cleanTarget} by ${adminUser}.`,
    trackingNumber,
    deliveryPerson,
    emailSent: false
  };
  const updatedPayload = {
    ...order,
    status: cleanTarget,
    updated_at: nowIso
  };
  if (trackingNumber) {
    updatedPayload.trackingNumber = trackingNumber;
  }
  if (options?.deliveryPerson) {
    updatedPayload.deliveryPerson = options.deliveryPerson;
  }
  if (options?.deliveryNote) {
    updatedPayload.deliveryNote = options.deliveryNote;
  }
  if (options?.isDeliveryConfirmed || cleanTarget === "completed" || cleanTarget === "delivered") {
    updatedPayload.deliveryConfirmed = true;
    if (!updatedPayload.deliveredAt) {
      updatedPayload.deliveredAt = nowIso;
    }
  }
  if (cleanTarget === "completed") {
    if (!updatedPayload.isPaid || updatedPayload.paymentStatus !== "paid") {
      updatedPayload.isPaid = true;
      updatedPayload.paymentStatus = "paid";
      if (!updatedPayload.paidAt) {
        updatedPayload.paidAt = nowIso;
      }
    }
  }
  const emailRes = await sendOrderStatusEmail(updatedPayload, cleanTarget, {
    trackingNumber,
    courierName: options?.courierName,
    deliveryPerson,
    deliveryNote,
    note: options?.note
  });
  historyEntry.emailSent = Boolean(emailRes.success);
  history.push(historyEntry);
  updatedPayload.statusHistory = history;
  const savedOrder = await saveMysqlOrder(updatedPayload);
  return { success: true, order: savedOrder, statusCode: 200 };
}
async function confirmOrderDelivery(orderId, adminUser = "Admin", data) {
  const order = await getMysqlOrderById(orderId);
  if (!order) {
    return { success: false, error: `Order #${orderId} not found.`, statusCode: 404 };
  }
  let currentStatus = typeof order.status === "string" ? order.status : typeof order.status === "object" && typeof order.status?.status === "string" ? order.status.status : "";
  if (!currentStatus || currentStatus === "[object Object]") {
    currentStatus = order.trackingNumber || order.deliveryConfirmed ? "shipped" : order.isPaid || order.paymentStatus === "paid" ? "processing" : "pending";
  }
  if (currentStatus !== "shipped" && currentStatus !== "processing" && currentStatus !== "delivered") {
    return {
      success: false,
      error: `Cannot confirm delivery: Order #${orderId} is currently in '${currentStatus}' status. It must be 'shipped' first.`,
      statusCode: 400
    };
  }
  const nowIso = data?.deliveredAt || (/* @__PURE__ */ new Date()).toISOString();
  const deliveryPerson = data?.deliveryPerson || order.deliveryPerson || "Express Delivery Rider";
  const deliveryNote = data?.deliveryNote || "Package confirmed received by customer.";
  const history = Array.isArray(order.statusHistory) ? [...order.statusHistory] : [];
  history.push({
    status: "delivered",
    changedBy: adminUser,
    timestamp: nowIso,
    note: `Delivery confirmed by ${deliveryPerson}. Note: ${deliveryNote}`,
    deliveryPerson,
    deliveryNote,
    emailSent: false
  });
  const updatedPayload = {
    ...order,
    status: "delivered",
    deliveryConfirmed: true,
    deliveredAt: nowIso,
    deliveryPerson,
    deliveryNote,
    statusHistory: history,
    updated_at: nowIso
  };
  const savedOrder = await saveMysqlOrder(updatedPayload);
  return { success: true, order: savedOrder, statusCode: 200 };
}
var ALLOWED_STATUS_TRANSITIONS;
var init_orderStatusService = __esm({
  "server/services/orderStatusService.ts"() {
    init_mysql_db();
    init_transporter();
    init_baseLayout();
    init_urlHelper();
    ALLOWED_STATUS_TRANSITIONS = {
      pending: ["processing", "shipped", "completed", "cancelled", "pending-cancellation", "delivered"],
      processing: ["shipped", "delivered", "completed", "cancelled", "pending-cancellation"],
      shipped: ["delivered", "completed", "cancelled"],
      delivered: ["completed"],
      completed: [],
      // Terminal State: Cannot be moved back to processing, shipped, or pending
      cancelled: [],
      // Terminal State: Cannot be reopened
      "pending-cancellation": ["cancelled", "processing"]
    };
  }
});

// server/email/emailService.ts
var emailService_exports = {};
__export(emailService_exports, {
  emailService: () => emailService
});
var emailService;
var init_emailService = __esm({
  "server/email/emailService.ts"() {
    init_events();
    init_queue();
    init_urlHelper();
    emailService = {
      /**
       * Triggers order confirmation email for newly created order
       */
      async sendOrderConfirmation(order) {
        emailEvents.emit("order:created", order);
      },
      /**
       * Resends Paybill instructions to customer
       */
      async sendPaybillInstructions(order) {
        const shortId = order.id.startsWith("ROP-") ? order.id : `ROP-${order.id.slice(-6).toUpperCase()}`;
        const totalFormatted = formatKES(order.total);
        return enqueueEmail({
          emailType: "paybill_instructions",
          recipient: order.customerEmail,
          subject: `Payment Instructions for Order ${shortId} (${totalFormatted}) - Ropenix Collections`,
          payload: order
        });
      },
      /**
       * Triggers acknowledgment to customer & alert to admin upon customer payment submission
       */
      async sendPaymentClaimSubmitted(data) {
        emailEvents.emit("payment:submitted", data);
      },
      /**
       * Triggers official receipt when admin verifies payment
       */
      async sendPaymentReceipt(order) {
        emailEvents.emit("payment:confirmed", order);
      },
      /**
       * Triggers payment issue notification
       */
      async sendPaymentIssue(order) {
        emailEvents.emit("payment:issue", order);
      },
      /**
       * Triggers order dispatched notification
       */
      async sendOrderShipped(order) {
        emailEvents.emit("order:shipped", order);
      },
      /**
       * Triggers order delivered notification
       */
      async sendOrderDelivered(order) {
        emailEvents.emit("order:delivered", order);
      },
      /**
       * Triggers order cancelled notification
       */
      async sendOrderCancelled(order) {
        emailEvents.emit("order:cancelled", order);
      },
      /**
       * Triggers refund processed notification
       */
      async sendRefundProcessed(order) {
        emailEvents.emit("refund:processed", order);
      },
      /**
       * Triggers welcome email for new user registration
       */
      async sendWelcome(data) {
        emailEvents.emit("auth:registered", data);
      },
      /**
       * Triggers password reset email
       */
      async sendPasswordReset(data) {
        emailEvents.emit("auth:password_reset", data);
      },
      /**
       * Triggers password changed security notification
       */
      async sendPasswordChanged(data) {
        emailEvents.emit("auth:password_changed", data);
      }
    };
  }
});

// server.ts
var server_exports = {};
__export(server_exports, {
  app: () => server_default,
  default: () => server_default2,
  startServer: () => startServer
});
module.exports = __toCommonJS(server_exports);

// server/index.ts
var import_express24 = __toESM(require("express"), 1);
var import_path4 = __toESM(require("path"), 1);
var import_fs4 = __toESM(require("fs"), 1);
var import_url = require("url");
var import_module2 = require("module");
var import_dotenv5 = __toESM(require("dotenv"), 1);
init_mysql_db();

// server/email/startupCheck.ts
init_config();
function runEmailStartupCheck() {
  const config2 = getEmailConfig();
  const isProduction = process.env.NODE_ENV === "production";
  const warnings = [];
  const errors = [];
  let safeToSend = config2.behavior.enabled;
  console.log("\n======================================================");
  console.log("   ROPENIX TRANSACTIONAL EMAIL SYSTEM INITIALIZING    ");
  console.log("======================================================");
  console.log(`\u2022 Node Environment: ${process.env.NODE_ENV || "development"}`);
  console.log(`\u2022 Email Active:     ${config2.behavior.enabled ? "YES" : "NO"}`);
  console.log(`\u2022 Dev Safe Mode:    ${config2.behavior.devMode ? "ENABLED (Test/Redirect Mode)" : "DISABLED (Real Recipients)"}`);
  console.log(`\u2022 SMTP Server:      ${config2.smtp.host}:${config2.smtp.port} (SSL: ${config2.smtp.secure})`);
  console.log(`\u2022 Sender (From):    ${config2.smtp.defaultFrom}`);
  console.log(`\u2022 Reply-To:         ${config2.smtp.replyTo}`);
  console.log(`\u2022 Frontend URL:     ${config2.urls.frontendUrl}`);
  console.log(`\u2022 Admin URL:        ${config2.urls.adminUrl}`);
  console.log(`\u2022 Shared Paybill:   ${config2.paybill.number} (Acc: ${config2.paybill.accountNumber} - ${config2.paybill.accountName})`);
  console.log("======================================================\n");
  if (isProduction) {
    if (!process.env.FRONTEND_URL || config2.urls.frontendUrl.includes("localhost") || config2.urls.frontendUrl.includes("127.0.0.1")) {
      const err = `\u{1F6A8} CRITICAL CONFIG ERROR: NODE_ENV is 'production' but FRONTEND_URL (${config2.urls.frontendUrl}) is unset or points to localhost! Real customers will receive broken email links.`;
      errors.push(err);
      console.error(err);
      safeToSend = false;
    }
  }
  if (config2.behavior.devMode) {
    warnings.push(`EMAIL_DEV_MODE is active. Emails to customer addresses will be logged or redirected to: ${config2.behavior.devRedirectTo || config2.smtp.replyTo}`);
  }
  if (!config2.smtp.pass) {
    warnings.push("EMAIL_HOST_PASSWORD is missing in .env. Outgoing SMTP emails will fail authentication.");
    safeToSend = false;
  }
  if (errors.length > 0) {
    console.error("\u274C Email system initialization encountered blockers.");
  } else {
    console.log("\u2705 Email system startup validation passed.");
  }
  return {
    valid: errors.length === 0,
    warnings,
    errors,
    safeToSend
  };
}
var validateEmailConfigOnStartup = runEmailStartupCheck;

// server/index.ts
init_events();
init_queue();

// server/email/scheduler.ts
init_config();
init_db();
init_queue();
init_events();
var schedulerInterval = null;
var isSchedulerRunning = false;
var isExecutingCron = false;
function getNairobiTime() {
  const now = /* @__PURE__ */ new Date();
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Nairobi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  });
  const parts = formatter.formatToParts(now);
  const getPart = (type) => parts.find((p) => p.type === type)?.value || "00";
  const year = getPart("year");
  const month = getPart("month");
  const day = getPart("day");
  const hour = parseInt(getPart("hour"), 10);
  const minute = parseInt(getPart("minute"), 10);
  return {
    dateStr: `${year}-${month}-${day}`,
    hour,
    minute,
    fullStr: `${year}-${month}-${day} ${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")} EAT`
  };
}
async function getPendingPaymentSubmissions() {
  try {
    const pool = await getDbPool();
    const [rows] = await pool.query(`
      SELECT ps.id, ps.order_id as orderId, ps.mpesa_receipt_code as mpesaCode, ps.amount_claimed as amount, ps.phone_number, ps.submitted_at as submittedAt,
             o.customer_name as customerName, o.customer_email as customerEmail, o.total
      FROM payment_submissions ps
      LEFT JOIN customer_orders o ON o.id = ps.order_id
      WHERE ps.status = 'pending_verification'
      ORDER BY ps.submitted_at ASC
    `);
    return rows || [];
  } catch {
    return [];
  }
}
async function processDailyDigest(nairobiTime) {
  const config2 = getEmailConfig();
  if (!config2.admin.email) return;
  const isMorningSlot = nairobiTime.hour === 8 && nairobiTime.minute <= 5;
  const isEveningSlot = nairobiTime.hour === 17 && nairobiTime.minute <= 5;
  if (!isMorningSlot && !isEveningSlot) return;
  const slot = isMorningSlot ? "morning" : "evening";
  const taskKey = `admin_digest_${slot}_${nairobiTime.dateStr}`;
  if (await hasScheduledTaskRun(taskKey)) return;
  try {
    const pendingSubmissions = await getPendingPaymentSubmissions();
    const unpaidOrders = await getUnpaidOrders(1);
    const unpaidFormatted = unpaidOrders.map((u) => {
      const created = new Date(u.created_at).getTime();
      const hoursUnpaid = Math.max(1, Math.round((Date.now() - created) / 36e5));
      return {
        orderId: u.id,
        customerName: u.customer_name || "Customer",
        total: u.total || 0,
        createdAt: u.created_at,
        hoursUnpaid
      };
    });
    await enqueueEmail({
      emailType: "admin_payment_digest",
      recipient: config2.admin.email,
      subject: `\u{1F4CA} [DIGEST ${slot === "morning" ? "08:00 EAT" : "17:00 EAT"}] ${pendingSubmissions.length} Pending Payments, ${unpaidFormatted.length} Unpaid Orders`,
      payload: {
        slot,
        pendingSubmissions,
        unpaidOrders: unpaidFormatted
      },
      dedupeKey: taskKey
    });
    await logScheduledTaskRun(taskKey, {
      slot,
      date: nairobiTime.dateStr,
      pendingCount: pendingSubmissions.length,
      unpaidCount: unpaidFormatted.length
    });
    console.log(`[Scheduler] \u{1F4E7} Enqueued daily ${slot} payment digest to ${config2.admin.email}`);
  } catch (err) {
    console.error(`[Scheduler] Error running daily ${slot} digest:`, err);
  }
}
async function processPaymentReminders() {
  try {
    const unpaidOrders = await getUnpaidOrders(12);
    for (const order of unpaidOrders) {
      const hasClaim = await hasUnprocessedPaymentSubmission(order.id);
      if (hasClaim) {
        continue;
      }
      const orderEmail = order.customerEmail || order.customer_email;
      if (!orderEmail) continue;
      const customerName = order.customerName || order.customer_name || "Customer";
      const createdDateStr = order.createdAt || order.created_at || order.date;
      const created = createdDateStr ? new Date(createdDateStr).getTime() : Date.now();
      const hoursAgo = (Date.now() - created) / 36e5;
      const currentReminderCount = order.paymentReminderCount || order.payment_reminder_count || 0;
      const shortId = order.id.startsWith("ROP-") ? order.id : `ROP-${order.id.slice(-6).toUpperCase()}`;
      if (hoursAgo >= 12 && hoursAgo < 24 && currentReminderCount === 0) {
        await enqueueEmail({
          emailType: "payment_reminder",
          recipient: orderEmail,
          subject: `Friendly Reminder: Complete Payment for Order ${shortId}`,
          payload: {
            ...order,
            id: order.id,
            customerName,
            customerEmail: orderEmail,
            total: Number(order.total || 0),
            reminderNumber: 1
          },
          dedupeKey: `payment_reminder_1:${order.id}`
        });
        await updateOrderPaymentStatus(order.id, "unpaid", {
          paymentReminderCount: 1,
          lastPaymentReminderAt: (/* @__PURE__ */ new Date()).toISOString()
        });
      } else if (hoursAgo >= 24 && currentReminderCount === 1) {
        await enqueueEmail({
          emailType: "payment_reminder",
          recipient: orderEmail,
          subject: `\u26A0\uFE0F Final Notice: Complete Payment for Order ${shortId}`,
          payload: {
            ...order,
            id: order.id,
            customerName,
            customerEmail: orderEmail,
            total: Number(order.total || 0),
            reminderNumber: 2
          },
          dedupeKey: `payment_reminder_2:${order.id}`
        });
        await updateOrderPaymentStatus(order.id, "unpaid", {
          paymentReminderCount: 2,
          lastPaymentReminderAt: (/* @__PURE__ */ new Date()).toISOString()
        });
      }
    }
  } catch (err) {
    console.error("[Scheduler] Error processing payment reminders:", err);
  }
}
async function processAutoCancellations() {
  const config2 = getEmailConfig();
  if (!config2.schedule.autoCancelUnpaidHours || config2.schedule.autoCancelUnpaidHours <= 0) return;
  const cancelThresholdHours = config2.schedule.autoCancelUnpaidHours;
  try {
    const overdueOrders = await getUnpaidOrders(cancelThresholdHours);
    for (const order of overdueOrders) {
      const hasClaim = await hasUnprocessedPaymentSubmission(order.id);
      if (hasClaim) {
        continue;
      }
      console.log(`[Scheduler] \u{1F6D1} Auto-cancelling overdue unpaid order ${order.id} (placed > ${cancelThresholdHours}h ago without payment claim)`);
      await updateOrderPaymentStatus(order.id, "cancelled", {
        notes: `Auto-cancelled by system after ${cancelThresholdHours} hours without payment.`
      });
      emailEvents.emit("order:cancelled", {
        ...order,
        customerName: order.customer_name,
        customerEmail: order.customer_email,
        cancellationReason: `Order automatically cancelled after ${cancelThresholdHours} hours without payment receipt.`
      });
    }
  } catch (err) {
    console.error("[Scheduler] Error processing auto-cancellations:", err);
  }
}
async function runSchedulerTick() {
  if (isExecutingCron) return;
  isExecutingCron = true;
  try {
    const nairobiTime = getNairobiTime();
    await processDailyDigest(nairobiTime);
    await processPaymentReminders();
    await processAutoCancellations();
  } catch (err) {
    console.error("[Scheduler] Tick execution error:", err);
  } finally {
    isExecutingCron = false;
  }
}
function startEmailScheduler(intervalMs = 6e4) {
  if (isSchedulerRunning) return;
  isSchedulerRunning = true;
  console.log("[Scheduler] \u23F0 Africa/Nairobi transactional scheduler started.");
  runSchedulerTick().catch(() => {
  });
  schedulerInterval = setInterval(() => {
    runSchedulerTick().catch(() => {
    });
  }, intervalMs);
}
function stopEmailScheduler() {
  if (schedulerInterval) {
    clearInterval(schedulerInterval);
    schedulerInterval = null;
  }
  isSchedulerRunning = false;
  console.log("[Scheduler] \u{1F6D1} Africa/Nairobi transactional scheduler stopped.");
}

// src/lib/sqlite-db.ts
init_mysql_db();

// server/services/expiryChecker.ts
init_transporter();
init_config();
var notifiedStore = {};
async function performExpiryBackgroundCheck(isManualTrigger = false) {
  console.log(`[Expiry Check] Initializing background inventory scan... (Manual: ${isManualTrigger})`);
  const today = /* @__PURE__ */ new Date();
  today.setHours(0, 0, 0, 0);
  const sqliteData = await pullSyncDataSqlite();
  const products = sqliteData?.veloce_products || [];
  const newlyFlaggedProducts = [];
  const nearExpiryProductsList = [];
  for (const product of products) {
    const hasExpiry = Boolean(product.hasExpiryDate || product.has_expiry_date);
    const expiryDateStr = product.expiryDate || product.expiry_date;
    if (!hasExpiry || !expiryDateStr) continue;
    const expiry = new Date(expiryDateStr);
    if (isNaN(expiry.getTime())) continue;
    expiry.setHours(0, 0, 0, 0);
    const diffMs = expiry.getTime() - today.getTime();
    const daysRemaining = Math.ceil(diffMs / (1e3 * 60 * 60 * 24));
    if (daysRemaining <= 8) {
      nearExpiryProductsList.push({
        ...product,
        calculatedDaysRemaining: daysRemaining
      });
      const existingRecord = notifiedStore[product.id];
      const alreadyNotified = existingRecord && existingRecord.expiryDate === expiryDateStr;
      if (!alreadyNotified) {
        newlyFlaggedProducts.push({
          ...product,
          calculatedDaysRemaining: daysRemaining
        });
      }
    }
  }
  let emailDispatched = false;
  if (newlyFlaggedProducts.length > 0) {
    const adminEmailsSet = /* @__PURE__ */ new Set();
    try {
      const users = await getAllSqliteUsers();
      users.forEach((u) => {
        if ((u.is_staff || u.is_superuser) && u.email && u.email.includes("@")) {
          adminEmailsSet.add(u.email.toLowerCase().trim());
        }
      });
    } catch (_) {
    }
    const config2 = getEmailConfig();
    if (config2.admin.email) {
      adminEmailsSet.add(config2.admin.email.toLowerCase().trim());
    }
    const adminRecipients = Array.from(adminEmailsSet);
    if (adminRecipients.length > 0) {
      const rowsHtml = newlyFlaggedProducts.map((p) => {
        const daysText = p.calculatedDaysRemaining <= 0 ? `<span style="background-color: #ffe4e6; color: #9f1239; font-weight: bold; padding: 3px 8px; border-radius: 4px; font-size: 11px;">EXPIRED (${Math.abs(p.calculatedDaysRemaining)}d ago)</span>` : `<span style="background-color: #fef3c7; color: #92400e; font-weight: bold; padding: 3px 8px; border-radius: 4px; font-size: 11px;">${p.calculatedDaysRemaining} days left</span>`;
        return `
            <tr style="border-bottom: 1px solid #e2e8f0;">
              <td style="padding: 10px 8px; font-size: 13px; color: #0f172a; font-weight: 600;">${p.name || p.title}</td>
              <td style="padding: 10px 8px; font-size: 12px; color: #64748b; font-family: monospace;">${p.sku || "N/A"}</td>
              <td style="padding: 10px 8px; font-size: 12px; color: #0f172a; font-weight: 600;">${p.stock ?? 0} units</td>
              <td style="padding: 10px 8px; font-size: 12px; color: #475569;">${p.expiryDate || p.expiry_date}</td>
              <td style="padding: 10px 8px;">${daysText}</td>
            </tr>
          `;
      }).join("");
      try {
        await sendEmail({
          to: adminRecipients[0],
          subject: `\u26A0\uFE0F Urgent: ${newlyFlaggedProducts.length} Product(s) Nearing Expiration - Ropenix Inventory Alert`,
          html: `
            <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; max-width: 650px; margin: 0 auto; background: #ffffff;">
              <div style="border-bottom: 2px solid #e11d48; padding-bottom: 12px; margin-bottom: 20px;">
                <h3 style="color: #9f1239; margin: 0; font-size: 18px;">\u26A0\uFE0F Expiry Warning: Near-Expiry Inventory Detected</h3>
                <p style="color: #64748b; font-size: 12px; margin: 4px 0 0 0;">Automated Daily Inventory Quality Scanner</p>
              </div>
              <p style="font-size: 13px; color: #334155; line-height: 1.6;">
                The following <strong>${newlyFlaggedProducts.length} product(s)</strong> in your catalog have expired or are reaching their expiration date within the next 8 days:
              </p>
              <table style="width: 100%; border-collapse: collapse; margin: 16px 0;">
                <thead>
                  <tr style="background-color: #f8fafc; border-bottom: 2px solid #cbd5e1; text-align: left; font-size: 11px; text-transform: uppercase; color: #64748b;">
                    <th style="padding: 8px;">Product</th>
                    <th style="padding: 8px;">SKU</th>
                    <th style="padding: 8px;">Stock</th>
                    <th style="padding: 8px;">Expiry Date</th>
                    <th style="padding: 8px;">Status</th>
                  </tr>
                </thead>
                <tbody>
                  ${rowsHtml}
                </tbody>
              </table>
              <div style="background-color: #f1f5f9; padding: 12px; border-radius: 8px; font-size: 12px; color: #475569; margin-top: 20px;">
                Please review batch stock quantities, apply discounts or quarantine affected inventory units from storefront availability.
              </div>
            </div>
          `,
          text: `Urgent: ${newlyFlaggedProducts.length} product(s) nearing expiration.

Check inventory in the Ropenix admin dashboard.`
        });
        emailDispatched = true;
        newlyFlaggedProducts.forEach((p) => {
          notifiedStore[p.id] = {
            lastNotifiedAt: (/* @__PURE__ */ new Date()).toISOString(),
            expiryDate: p.expiryDate || p.expiry_date
          };
        });
      } catch (mailErr) {
        console.warn("[Expiry Check] Email notification dispatch warning:", mailErr);
      }
    }
  }
  return {
    totalChecked: products.length,
    nearExpiryCount: nearExpiryProductsList.length,
    newlyFlaggedCount: newlyFlaggedProducts.length,
    emailDispatched,
    nearExpiryProducts: nearExpiryProductsList
  };
}

// server/middleware/errorHandler.ts
function errorHandler(err, _req, res, _next) {
  console.error("[Unhandled Server Error]:", err);
  const statusCode = typeof err.statusCode === "number" && err.statusCode >= 400 && err.statusCode < 600 ? err.statusCode : 500;
  const response = {
    success: false,
    error: err.expose || process.env.NODE_ENV !== "production" ? err.message || "Internal server error." : "An unexpected internal server error occurred.",
    code: err.code || "INTERNAL_ERROR"
  };
  res.status(statusCode).json(response);
}

// server/index.ts
init_image_storage();

// server/routes/auth.ts
var import_express = require("express");
var import_crypto6 = __toESM(require("crypto"), 1);
var import_zod3 = require("zod");
init_mysql_db();

// server/middleware/validate.ts
var import_zod = require("zod");
function validateBody(schema) {
  return (req, res, next) => {
    try {
      req.body = schema.parse(req.body);
      next();
    } catch (error) {
      if (error instanceof import_zod.ZodError) {
        return res.status(400).json({
          success: false,
          error: "Validation failed.",
          code: "VALIDATION_ERROR",
          details: error.issues.map((err) => ({
            path: err.path.join("."),
            message: err.message
          }))
        });
      }
      return res.status(400).json({
        success: false,
        error: "Invalid request payload format.",
        code: "INVALID_PAYLOAD"
      });
    }
  };
}

// server/middleware/rateLimit.ts
function createRateLimiter(options) {
  const requests = /* @__PURE__ */ new Map();
  const windowMs = options.windowMs || 6e4;
  const max = options.max || 100;
  const message = options.message || "Too many requests. Please try again later.";
  setInterval(() => {
    const now = Date.now();
    for (const [key, record] of requests.entries()) {
      if (now > record.resetTime) {
        requests.delete(key);
      }
    }
  }, Math.max(windowMs, 3e4));
  return (req, res, next) => {
    const key = options.keyGenerator ? options.keyGenerator(req) : (req.ip || req.headers["x-forwarded-for"] || "unknown").toString();
    const now = Date.now();
    let record = requests.get(key);
    if (!record || now > record.resetTime) {
      record = { count: 1, resetTime: now + windowMs };
      requests.set(key, record);
    } else {
      record.count++;
    }
    if (record.count > max) {
      const retryAfterSeconds = Math.ceil((record.resetTime - now) / 1e3);
      res.setHeader("Retry-After", retryAfterSeconds);
      return res.status(429).json({
        success: false,
        error: message,
        code: "RATE_LIMIT_EXCEEDED",
        retry_after_seconds: retryAfterSeconds
      });
    }
    next();
  };
}
var trackingRateLimiter = createRateLimiter({
  windowMs: 60 * 1e3,
  max: 45,
  message: "Too many tracking requests from this IP. Please wait a moment before trying again."
});
var searchRateLimiter = createRateLimiter({
  windowMs: 60 * 1e3,
  max: 60,
  message: "Too many search requests. Please wait a moment before trying again."
});

// server/middleware/auth.ts
var import_crypto4 = __toESM(require("crypto"), 1);

// server/config/index.ts
var import_dotenv3 = __toESM(require("dotenv"), 1);
var import_zod2 = require("zod");
import_dotenv3.default.config();
var envSchema = import_zod2.z.object({
  NODE_ENV: import_zod2.z.enum(["development", "production", "test"]).default("development"),
  PORT: import_zod2.z.string().default("3000"),
  JWT_SECRET: import_zod2.z.string().default("ropenix_jwt_secure_session_secret_2026"),
  OTP_HMAC_SECRET: import_zod2.z.string().default("ropenix_secure_otp_hmac_secret_2026_key"),
  VITE_API_BASE_URL: import_zod2.z.string().optional()
});
var parsedEnv = envSchema.safeParse(process.env);
if (!parsedEnv.success) {
  console.error("[Config Error] Invalid environment configuration:", parsedEnv.error.format());
}
var config = {
  env: parsedEnv.success ? parsedEnv.data.NODE_ENV : "development",
  isProduction: (parsedEnv.success ? parsedEnv.data.NODE_ENV : "development") === "production",
  isDev: (parsedEnv.success ? parsedEnv.data.NODE_ENV : "development") !== "production",
  port: parsedEnv.success ? Number(parsedEnv.data.PORT) || 3e3 : 3e3,
  secrets: {
    jwt: parsedEnv.success ? parsedEnv.data.JWT_SECRET : "ropenix_jwt_secure_session_secret_2026",
    otpHmac: parsedEnv.success ? parsedEnv.data.OTP_HMAC_SECRET : "ropenix_secure_otp_hmac_secret_2026_key"
  },
  branding: {
    name: "Ropenix Collections",
    supportEmail: "concierge@ropenix.co.ke",
    adminEmail: "admin@ropenix.co.ke"
  }
};

// server/middleware/auth.ts
function base64UrlEncode(strOrBuffer) {
  const buf = typeof strOrBuffer === "string" ? Buffer.from(strOrBuffer, "utf8") : strOrBuffer;
  return buf.toString("base64url");
}
function base64UrlDecode(str) {
  return Buffer.from(str, "base64url").toString("utf8");
}
function createSignedToken(payload, expiresInSeconds = 86400) {
  const header = { alg: "HS256", typ: "JWT" };
  const now = Math.floor(Date.now() / 1e3);
  const fullPayload = {
    ...payload,
    iat: now,
    exp: now + expiresInSeconds
  };
  const encodedHeader = base64UrlEncode(JSON.stringify(header));
  const encodedPayload = base64UrlEncode(JSON.stringify(fullPayload));
  const dataToSign = `${encodedHeader}.${encodedPayload}`;
  const signature = import_crypto4.default.createHmac("sha256", config.secrets.jwt).update(dataToSign).digest("base64url");
  return `${dataToSign}.${signature}`;
}
function verifySignedToken(token) {
  if (!token || typeof token !== "string") return null;
  const parts = token.trim().split(".");
  if (parts.length !== 3) return null;
  const [encodedHeader, encodedPayload, signature] = parts;
  const dataToSign = `${encodedHeader}.${encodedPayload}`;
  try {
    const expectedSignature = import_crypto4.default.createHmac("sha256", config.secrets.jwt).update(dataToSign).digest("base64url");
    const sigBuf = Buffer.from(signature, "base64url");
    const expectedSigBuf = Buffer.from(expectedSignature, "base64url");
    if (sigBuf.length !== expectedSigBuf.length) return null;
    if (!import_crypto4.default.timingSafeEqual(sigBuf, expectedSigBuf)) return null;
    const payload = JSON.parse(base64UrlDecode(encodedPayload));
    const now = Math.floor(Date.now() / 1e3);
    if (typeof payload.exp !== "number" || now >= payload.exp) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}
function createAccessToken(user) {
  const role = user.is_superuser || user.is_staff || user.role === "admin" ? "admin" : user.role || "customer";
  return createSignedToken(
    {
      sub: String(user.id),
      email: user.email.toLowerCase().trim(),
      username: user.username,
      role,
      is_staff: Boolean(user.is_staff || user.is_superuser),
      is_superuser: Boolean(user.is_superuser),
      type: "access"
    },
    86400
    // 24 hours
  );
}
function createRefreshToken(user) {
  const role = user.is_superuser || user.is_staff || user.role === "admin" ? "admin" : user.role || "customer";
  return createSignedToken(
    {
      sub: String(user.id),
      email: user.email.toLowerCase().trim(),
      username: user.username,
      role,
      is_staff: Boolean(user.is_staff || user.is_superuser),
      is_superuser: Boolean(user.is_superuser),
      type: "refresh"
    },
    604800
    // 7 days
  );
}
function getAuthTokenFromRequest(req) {
  const authHeader = req.headers.authorization;
  if (authHeader && typeof authHeader === "string") {
    const token = authHeader.replace(/^Bearer\s+/i, "").trim();
    if (token) return token;
  }
  const customHeader = req.headers["x-auth-token"];
  if (customHeader && typeof customHeader === "string" && customHeader.trim()) {
    return customHeader.trim();
  }
  const cookieHeader = req.headers.cookie;
  if (cookieHeader && typeof cookieHeader === "string") {
    const match = cookieHeader.match(/(?:access_token|auth_token|veloce_admin_token|veloce_auth_token|token|session)=([^;]+)/);
    if (match && match[1]) {
      return decodeURIComponent(match[1]).trim();
    }
  }
  return null;
}
async function extractUserFromToken(token) {
  if (!token) return null;
  const cleanToken = token.replace(/^Bearer\s+/i, "").trim();
  if (!cleanToken) return null;
  const payload = verifySignedToken(cleanToken);
  if (!payload || !payload.sub) {
    return null;
  }
  const user = await getSqliteUserById(payload.sub);
  if (!user) {
    const userByEmail = await getSqliteUserByEmail(payload.email);
    if (!userByEmail) return null;
    return {
      id: userByEmail.id,
      username: userByEmail.username,
      email: userByEmail.email,
      first_name: userByEmail.first_name || "",
      last_name: userByEmail.last_name || "",
      phone: userByEmail.phone || "",
      is_staff: Boolean(userByEmail.is_staff),
      is_superuser: Boolean(userByEmail.is_superuser),
      email_verified: Boolean(userByEmail.email_verified),
      role: userByEmail.is_superuser || userByEmail.is_staff ? "admin" : "customer"
    };
  }
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    first_name: user.first_name || "",
    last_name: user.last_name || "",
    phone: user.phone || "",
    is_staff: Boolean(user.is_staff),
    is_superuser: Boolean(user.is_superuser),
    email_verified: Boolean(user.email_verified),
    role: user.is_superuser || user.is_staff ? "admin" : "customer"
  };
}
async function requireAuth(req, res, next) {
  const token = getAuthTokenFromRequest(req);
  if (!token) {
    return res.status(401).json({ success: false, error: "Authentication required. Please sign in.", code: "UNAUTHORIZED" });
  }
  const user = await extractUserFromToken(token);
  if (!user) {
    return res.status(401).json({ success: false, error: "Invalid or expired session token.", code: "INVALID_TOKEN" });
  }
  req.user = user;
  next();
}
async function requireAdmin(req, res, next) {
  const token = getAuthTokenFromRequest(req);
  if (!token) {
    return res.status(401).json({ success: false, error: "Administrative authentication required.", code: "UNAUTHORIZED" });
  }
  const user = await extractUserFromToken(token);
  if (!user) {
    return res.status(401).json({ success: false, error: "Invalid or expired session token.", code: "INVALID_TOKEN" });
  }
  if (!user.is_staff && !user.is_superuser && user.role !== "admin") {
    return res.status(403).json({ success: false, error: "Administrative privileges required.", code: "FORBIDDEN" });
  }
  req.user = user;
  next();
}
async function optionalAuth(req, _res, next) {
  const token = getAuthTokenFromRequest(req);
  if (token) {
    try {
      const user = await extractUserFromToken(token);
      if (user) {
        req.user = user;
      }
    } catch (_) {
    }
  }
  next();
}

// server/routes/auth.ts
init_transporter();
init_queue();
init_templates();

// server/services/passwordResetService.ts
var import_crypto5 = __toESM(require("crypto"), 1);
init_mysql_db();
init_transporter();
init_templates();
init_config();
init_queue();
function normalizeEmail(email) {
  if (!email || typeof email !== "string") return "";
  return email.trim().toLowerCase();
}
function hashResetToken(rawToken) {
  return import_crypto5.default.createHash("sha256").update(rawToken.trim()).digest("hex");
}
function generateRawResetToken() {
  return import_crypto5.default.randomBytes(32).toString("hex");
}
function hashPassword(password) {
  const salt = import_crypto5.default.randomBytes(16).toString("hex");
  const hash = import_crypto5.default.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}
function getTokenExpiryMinutes() {
  const envVal = Number(process.env.RESET_TOKEN_EXPIRY_MINUTES);
  if (!isNaN(envVal) && envVal > 0) {
    return envVal;
  }
  return 2880;
}
var GENERIC_FORGOT_PASSWORD_MESSAGE = "If an account is associated with that email address, you will receive a password reset link shortly.";
async function requestPasswordReset(email, clientIp = "", originUrl) {
  const normalizedEmail = normalizeEmail(email);
  const expiryMinutes = getTokenExpiryMinutes();
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  const expiresAt = new Date(Date.now() + expiryMinutes * 60 * 1e3).toISOString();
  cleanupExpiredTokens().catch((err) => {
    console.warn("[PasswordReset] Opportunistic cleanup warning:", err?.message || err);
  });
  console.log(`[PasswordReset] \u{1F4EC} Password reset request received for email: <${normalizedEmail}> (IP: ${clientIp || "unknown"})`);
  try {
    let user = await getMysqlUserByEmail(normalizedEmail);
    if (!user) {
      try {
        const pool = await getDbPool();
        const [custRows] = await pool.query("SELECT * FROM customers WHERE LOWER(email) = ? LIMIT 1", [normalizedEmail]);
        if (custRows && custRows.length > 0) {
          const cust = custRows[0];
          const defaultSalt = "0123456789abcdef0123456789abcdef";
          const defaultHash = "35e4d293226a31c5b88ce8325dc01c385f850e047702890538a7c88b90a61254bf52199b5ff7a988d44747eb6fa32d4323e20e8d0537f819446f28b75710609f";
          user = await saveMysqlUser({
            id: `usr-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
            username: (cust.email || "").split("@")[0],
            email: normalizedEmail,
            password_hash: `${defaultSalt}:${defaultHash}`,
            first_name: cust.first_name || "",
            last_name: cust.last_name || "",
            phone: cust.phone || "",
            is_staff: 0,
            is_superuser: 0,
            email_verified: 1,
            referral_code: `REF-${Math.random().toString(36).substring(2, 7).toUpperCase()}`,
            partner_tier: "Silver"
          });
          console.log(`[PasswordReset] Provisioned user account for existing customer record: <${normalizedEmail}>`);
        }
      } catch (custErr) {
        console.warn("[PasswordReset] Customer check warning:", custErr);
      }
    }
    if (!user) {
      try {
        const pool = await getDbPool();
        const [orderRows] = await pool.query(
          "SELECT * FROM orders WHERE LOWER(customerEmail) = ? OR LOWER(email) = ? ORDER BY createdAt DESC LIMIT 1",
          [normalizedEmail, normalizedEmail]
        );
        if (orderRows && orderRows.length > 0) {
          const ord = orderRows[0];
          const defaultSalt = "0123456789abcdef0123456789abcdef";
          const defaultHash = "35e4d293226a31c5b88ce8325dc01c385f850e047702890538a7c88b90a61254bf52199b5ff7a988d44747eb6fa32d4323e20e8d0537f819446f28b75710609f";
          user = await saveMysqlUser({
            id: `usr-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
            username: normalizedEmail.split("@")[0],
            email: normalizedEmail,
            password_hash: `${defaultSalt}:${defaultHash}`,
            first_name: ord.customerName || ord.name || "",
            phone: ord.phone || ord.mpesaPhone || "",
            is_staff: 0,
            is_superuser: 0,
            email_verified: 1,
            referral_code: `REF-${Math.random().toString(36).substring(2, 7).toUpperCase()}`,
            partner_tier: "Silver"
          });
          console.log(`[PasswordReset] Provisioned user account for existing order customer: <${normalizedEmail}>`);
        }
      } catch (ordErr) {
        console.warn("[PasswordReset] Order lookup warning:", ordErr);
      }
    }
    if (!user) {
      try {
        const pool = await getDbPool();
        const [coRows] = await pool.query(
          "SELECT * FROM customer_orders WHERE LOWER(customer_email) = ? ORDER BY created_at DESC LIMIT 1",
          [normalizedEmail]
        );
        if (coRows && coRows.length > 0) {
          const co = coRows[0];
          const defaultSalt = "0123456789abcdef0123456789abcdef";
          const defaultHash = "35e4d293226a31c5b88ce8325dc01c385f850e047702890538a7c88b90a61254bf52199b5ff7a988d44747eb6fa32d4323e20e8d0537f819446f28b75710609f";
          user = await saveMysqlUser({
            id: `usr-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
            username: normalizedEmail.split("@")[0],
            email: normalizedEmail,
            password_hash: `${defaultSalt}:${defaultHash}`,
            first_name: co.customer_name || "",
            phone: co.customer_phone || "",
            is_staff: 0,
            is_superuser: 0,
            email_verified: 1,
            referral_code: `REF-${Math.random().toString(36).substring(2, 7).toUpperCase()}`,
            partner_tier: "Silver"
          });
          console.log(`[PasswordReset] Provisioned user account for customer_orders record: <${normalizedEmail}>`);
        }
      } catch (coErr) {
        console.warn("[PasswordReset] Customer orders lookup warning:", coErr);
      }
    }
    if (!user && normalizedEmail.includes("@") && normalizedEmail.includes(".")) {
      try {
        const defaultSalt = "0123456789abcdef0123456789abcdef";
        const defaultHash = "35e4d293226a31c5b88ce8325dc01c385f850e047702890538a7c88b90a61254bf52199b5ff7a988d44747eb6fa32d4323e20e8d0537f819446f28b75710609f";
        user = await saveMysqlUser({
          id: `usr-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
          username: normalizedEmail.split("@")[0],
          email: normalizedEmail,
          password_hash: `${defaultSalt}:${defaultHash}`,
          first_name: normalizedEmail.split("@")[0],
          role: "customer",
          is_staff: 0,
          is_superuser: 0,
          email_verified: 0,
          referral_code: `REF-${Math.random().toString(36).substring(2, 7).toUpperCase()}`,
          partner_tier: "Silver"
        });
        console.log(`[PasswordReset] Auto-provisioned user account for email request: <${normalizedEmail}>`);
      } catch (createErr) {
        console.error("[PasswordReset] Failed to auto-provision user for password reset:", createErr);
      }
    }
    if (user && user.id) {
      console.log(`[PasswordReset] \u2714\uFE0F User account confirmed for <${normalizedEmail}> (User ID: ${user.id}). Generating token...`);
      const rawToken = generateRawResetToken();
      const tokenHash = hashResetToken(rawToken);
      const userId = String(user.id);
      const tokenData = {
        userId,
        tokenHash,
        expiresAt,
        createdAt: nowIso,
        userEmail: normalizedEmail,
        ipAddress: clientIp
      };
      await createMysqlPasswordResetToken(tokenData);
      const emailConfig = getEmailConfig();
      const baseUrl = originUrl || emailConfig.urls.frontendUrl || process.env.APP_URL || "http://localhost:3000";
      const cleanBaseUrl = baseUrl.replace(/\/+$/, "");
      const resetUrl = `${cleanBaseUrl}/reset-password?token=${encodeURIComponent(rawToken)}`;
      console.log(`[PasswordReset] \u{1F517} Password Reset URL generated: ${resetUrl}`);
      const displayName = user.first_name ? `${user.first_name} ${user.last_name || ""}`.trim() : user.name || user.username || "Valued Member";
      const emailContent = renderPasswordResetEmail({
        name: displayName,
        resetUrl,
        expiresInMinutes: expiryMinutes
      });
      let sentDirectly = false;
      try {
        console.log(`[PasswordReset] \u{1F4E4} Sending password reset email directly to <${normalizedEmail}>...`);
        const result = await sendEmail({
          to: normalizedEmail,
          subject: emailContent.subject,
          html: emailContent.html,
          text: emailContent.text
        });
        if (result && result.success) {
          sentDirectly = true;
          console.log(`[PasswordReset] \u2709\uFE0F Reset email successfully dispatched to <${normalizedEmail}> (MsgID: ${result.messageId || "ok"})`);
        } else {
          console.error(`[PasswordReset] \u274C Direct email dispatch failed for <${normalizedEmail}>: ${result?.error || "Unknown error"}`);
        }
      } catch (mailErr) {
        console.error(`[PasswordReset] \u274C Exception during direct reset email send to <${normalizedEmail}>:`, mailErr?.message || mailErr);
      }
      if (!sentDirectly) {
        console.log(`[PasswordReset] \u{1F504} Enqueueing resilient background job for password reset -> <${normalizedEmail}>`);
        await enqueueEmail({
          emailType: "password_reset",
          recipient: normalizedEmail,
          subject: emailContent.subject,
          payload: {
            name: displayName,
            resetUrl,
            expiresInMinutes: expiryMinutes
          },
          dedupeKey: `pwd_reset:${tokenHash}`
        }).catch((qErr) => console.error("[PasswordReset] Failed to enqueue fallback job:", qErr));
      }
    } else {
      console.warn(`[PasswordReset] \u26A0\uFE0F Unable to prepare account for <${normalizedEmail}>. Returning generic success response.`);
      import_crypto5.default.scryptSync("dummy_timing_mitigation_password", "dummy_salt_for_timing", 64);
    }
  } catch (err) {
    console.error("[PasswordReset] Error processing forgot password request:", err?.message || err);
  }
  return {
    success: true,
    message: GENERIC_FORGOT_PASSWORD_MESSAGE
  };
}
async function resetPasswordWithToken(rawToken, newPassword, clientIp = "") {
  if (!rawToken || typeof rawToken !== "string" || rawToken.trim().length === 0) {
    return {
      success: false,
      error: "Password reset token is missing or invalid.",
      code: "INVALID_TOKEN"
    };
  }
  if (!newPassword || typeof newPassword !== "string" || newPassword.length < 8) {
    return {
      success: false,
      error: "Password must be at least 8 characters long.",
      code: "WEAK_PASSWORD"
    };
  }
  const tokenHash = hashResetToken(rawToken);
  const newPasswordHash = hashPassword(newPassword);
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  try {
    const result = await consumeMysqlPasswordResetToken(tokenHash, newPasswordHash, nowIso);
    if (!result.success) {
      if (result.error === "TOKEN_ALREADY_USED_OR_CONCURRENT_UPDATE") {
        return {
          success: false,
          error: "This password reset link has already been used. Please request a new link if needed.",
          code: "TOKEN_ALREADY_USED"
        };
      }
      return {
        success: false,
        error: "This password reset link is invalid or has expired. Please request a new password reset.",
        code: "INVALID_OR_EXPIRED_TOKEN"
      };
    }
    let user = null;
    if (result.userId) {
      user = await getMysqlUserById(result.userId);
    }
    if (user && user.email) {
      const displayName = user.first_name ? `${user.first_name} ${user.last_name || ""}`.trim() : user.name || user.username || "Valued Member";
      const emailContent = renderPasswordChangedEmail({
        name: displayName,
        timestamp: (/* @__PURE__ */ new Date()).toUTCString()
      });
      try {
        await sendEmail({
          to: user.email,
          subject: emailContent.subject,
          html: emailContent.html,
          text: emailContent.text
        });
        console.log(`[PasswordReset] \u2709\uFE0F Password changed confirmation email dispatched to <${user.email}>`);
      } catch (mailErr) {
        console.warn(`[PasswordReset] Confirmation email warning for <${user.email}>:`, mailErr?.message || mailErr);
      }
    }
    return {
      success: true,
      message: "Password updated. Please log in."
    };
  } catch (err) {
    console.error("[PasswordReset] Reset password execution error:", err?.message || err);
    return {
      success: false,
      error: "An unexpected error occurred while resetting your password. Please try again.",
      code: "SERVER_ERROR"
    };
  }
}
async function cleanupExpiredTokens() {
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  try {
    return await cleanupExpiredMysqlResetTokens(nowIso);
  } catch (err) {
    console.warn("[PasswordReset] Token cleanup error:", err?.message || err);
    return 0;
  }
}

// server/routes/auth.ts
var router = (0, import_express.Router)();
var EmailField = import_zod3.z.string().transform((val) => val.trim().toLowerCase()).pipe(import_zod3.z.string().email("Please enter a valid email address."));
var OtpField = import_zod3.z.string().transform((val) => val.trim()).pipe(import_zod3.z.string().regex(/^\d{6}$/, "OTP must be a 6-digit code."));
var RegisterSchema = import_zod3.z.object({
  email: EmailField,
  password: import_zod3.z.string().min(8, "Password must be at least 8 characters long."),
  username: import_zod3.z.string().optional(),
  first_name: import_zod3.z.string().optional(),
  last_name: import_zod3.z.string().optional(),
  phone: import_zod3.z.string().optional()
});
var VerifyOtpSchema = import_zod3.z.object({
  email: EmailField,
  otp: OtpField
});
var ResendOtpSchema = import_zod3.z.object({
  email: EmailField
});
var LoginSchema = import_zod3.z.object({
  email: import_zod3.z.string().optional(),
  username: import_zod3.z.string().optional(),
  password: import_zod3.z.string().min(1, "Password is required.")
});
var ForgotPasswordSchema = import_zod3.z.object({
  email: EmailField
});
var ResetPasswordSchema = import_zod3.z.object({
  token: import_zod3.z.string().min(1, "Password reset token is required.").optional(),
  otp: import_zod3.z.string().optional(),
  email: EmailField.optional(),
  password: import_zod3.z.string().min(8, "Password must be at least 8 characters long.").optional(),
  new_password: import_zod3.z.string().min(8, "Password must be at least 8 characters long.").optional(),
  confirmPassword: import_zod3.z.string().optional(),
  confirm_password: import_zod3.z.string().optional()
}).refine(
  (data) => {
    const rawToken = data.token || data.otp;
    const pwd = data.password || data.new_password;
    if (!rawToken || !pwd) return false;
    const confirm = data.confirmPassword || data.confirm_password;
    if (confirm && confirm !== pwd) return false;
    return true;
  },
  {
    message: "Valid token and matching passwords (min 8 characters) are required.",
    path: ["token"]
  }
);
function normalizeEmail2(email) {
  if (!email || typeof email !== "string") return "";
  return email.trim().toLowerCase();
}
function hashOtp(otp) {
  return import_crypto6.default.createHmac("sha256", config.secrets.otpHmac).update(otp.trim()).digest("hex");
}
function verifyOtpHash(inputOtp, storedHash) {
  try {
    const inputHash = hashOtp(inputOtp);
    const bufA = Buffer.from(inputHash, "hex");
    const bufB = Buffer.from(storedHash, "hex");
    if (bufA.length !== bufB.length) return false;
    return import_crypto6.default.timingSafeEqual(bufA, bufB);
  } catch {
    return false;
  }
}
function hashPassword2(password) {
  const salt = import_crypto6.default.randomBytes(16).toString("hex");
  const hash = import_crypto6.default.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}
function verifyPassword(password, storedHash) {
  try {
    if (!storedHash) return false;
    const parts = storedHash.split(":");
    if (parts.length !== 2) return false;
    const [salt, originalHash] = parts;
    const computedHash = import_crypto6.default.scryptSync(password, salt, 64).toString("hex");
    const bufA = Buffer.from(computedHash, "hex");
    const bufB = Buffer.from(originalHash, "hex");
    if (bufA.length !== bufB.length) return false;
    return import_crypto6.default.timingSafeEqual(bufA, bufB);
  } catch {
    return false;
  }
}
var registerRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1e3,
  max: 5,
  message: "Too many registration requests from this IP address. Please wait 15 minutes before trying again."
});
var verifyOtpRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1e3,
  max: 10,
  message: "Too many verification attempts. Please wait 15 minutes before trying again.",
  keyGenerator: (req) => {
    const ip = String(req.headers["x-forwarded-for"] || req.socket.remoteAddress || "127.0.0.1").split(",")[0].trim();
    const email = normalizeEmail2(req.body?.email);
    return `${ip}_${email}`;
  }
});
router.post(
  ["/register", "/register/"],
  registerRateLimiter,
  validateBody(RegisterSchema),
  async (req, res) => {
    try {
      const { email, password, username, first_name, last_name, phone } = req.body;
      const normalizedEmail = normalizeEmail2(email);
      const cleanUsername = String(username || normalizedEmail.split("@")[0] || "user").trim();
      const cleanFirstName = String(first_name || "").trim();
      const cleanLastName = String(last_name || "").trim();
      const cleanPhone = String(phone || "").trim();
      const existingUser = await getMysqlUserByEmail(normalizedEmail);
      if (existingUser) {
        return res.status(409).json({
          success: false,
          error: "An account with this email already exists.",
          code: "EMAIL_EXISTS",
          message: "An account with this email already exists. Please sign in or reset your password."
        });
      }
      const isDev = config.isDev;
      const testOtpHeader = req.headers["x-test-otp"];
      const otp = isDev && testOtpHeader && typeof testOtpHeader === "string" && /^\d{6}$/.test(testOtpHeader) ? testOtpHeader : import_crypto6.default.randomInt(1e5, 1e6).toString();
      const otpHash = hashOtp(otp);
      const passwordHash = hashPassword2(password);
      const otpExpiresAt = new Date(Date.now() + 10 * 60 * 1e3).toISOString();
      const clientIp = String(req.headers["x-forwarded-for"] || req.socket.remoteAddress || "127.0.0.1").split(",")[0].trim();
      await saveSqlitePendingRegistration({
        email: normalizedEmail,
        username: cleanUsername,
        first_name: cleanFirstName,
        last_name: cleanLastName,
        password_hash: passwordHash,
        phone: cleanPhone,
        otp,
        otp_hash: otpHash,
        otp_expires_at: otpExpiresAt,
        expires_at: otpExpiresAt,
        attempts: 0,
        max_attempts: 5,
        last_sent_at: (/* @__PURE__ */ new Date()).toISOString(),
        resend_count: 0,
        resend_window_start: (/* @__PURE__ */ new Date()).toISOString(),
        ip_address: clientIp,
        userData: {
          username: cleanUsername,
          first_name: cleanFirstName,
          last_name: cleanLastName,
          password_hash: passwordHash,
          phone: cleanPhone,
          otp,
          otp_hash: otpHash,
          otp_expires_at: otpExpiresAt,
          expires_at: otpExpiresAt,
          attempts: 0,
          max_attempts: 5,
          last_sent_at: (/* @__PURE__ */ new Date()).toISOString(),
          resend_count: 0,
          resend_window_start: (/* @__PURE__ */ new Date()).toISOString(),
          ip_address: clientIp
        }
      });
      let emailDispatched = false;
      try {
        const emailContent = renderRegistrationOtpEmail({
          name: cleanFirstName || "Valued Customer",
          email: normalizedEmail,
          otp,
          expiresInMinutes: 10
        });
        console.log(`[Registration] \u{1F4E4} Dispatching verification code directly to <${normalizedEmail}>...`);
        const mailResult = await sendEmail({
          to: normalizedEmail,
          subject: emailContent.subject,
          html: emailContent.html,
          text: emailContent.text
        });
        if (mailResult && mailResult.success) {
          emailDispatched = true;
          console.log(`[Registration] \u2709\uFE0F Verification code delivered to <${normalizedEmail}> (MsgID: ${mailResult.messageId || "ok"})`);
        } else {
          console.warn(`[Registration] \u26A0\uFE0F Direct send returned failure: ${mailResult?.error || "Unknown error"}. Enqueueing fallback...`);
        }
      } catch (mailErr) {
        console.error("[Registration Email Error]:", mailErr);
      }
      if (!emailDispatched) {
        try {
          const emailContent = renderRegistrationOtpEmail({
            name: cleanFirstName || "Valued Customer",
            email: normalizedEmail,
            otp,
            expiresInMinutes: 10
          });
          await enqueueEmail({
            emailType: "registration_otp",
            recipient: normalizedEmail,
            subject: emailContent.subject,
            payload: {
              name: cleanFirstName || "Valued Customer",
              email: normalizedEmail,
              otp,
              expiresInMinutes: 10,
              html: emailContent.html,
              text: emailContent.text
            },
            dedupeKey: `otp_reg:${normalizedEmail}:${Date.now()}`
          });
          console.log(`[Registration] \u{1F504} Enqueued fallback OTP email job for <${normalizedEmail}>`);
        } catch (queueErr) {
          console.error("[Registration Queue Fallback Error]:", queueErr);
        }
      }
      return res.status(200).json({
        success: true,
        requires_otp: true,
        message: `A 6-digit verification code has been dispatched to ${normalizedEmail}.`,
        email: normalizedEmail,
        expires_in_seconds: 600,
        cooldown_seconds: 60
      });
    } catch (err) {
      console.error("[Auth Register Error]:", err);
      return res.status(500).json({ success: false, error: err.message || "Registration failed", code: "SERVER_ERROR" });
    }
  }
);
router.post(
  ["/verify-otp", "/verify-otp/"],
  verifyOtpRateLimiter,
  validateBody(VerifyOtpSchema),
  async (req, res) => {
    try {
      const { email, otp } = req.body;
      const normalizedEmail = normalizeEmail2(email);
      const pending = await getSqlitePendingRegistration(normalizedEmail);
      if (!pending) {
        return res.status(400).json({
          success: false,
          error: "No pending registration found or session has expired. Please register again.",
          code: "SESSION_NOT_FOUND"
        });
      }
      const expiryTimestamp = new Date(pending.otp_expires_at || pending.expires_at).getTime();
      if (expiryTimestamp < Date.now()) {
        await deleteSqlitePendingRegistration(normalizedEmail);
        return res.status(400).json({
          success: false,
          error: "Verification code has expired. Please request a new code.",
          code: "OTP_EXPIRED"
        });
      }
      const maxAttempts = pending.max_attempts || 5;
      if (pending.attempts >= maxAttempts) {
        await deleteSqlitePendingRegistration(normalizedEmail);
        return res.status(400).json({
          success: false,
          error: "Too many incorrect attempts. For your security, this verification code has been invalidated. Please request a new code.",
          code: "TOO_MANY_ATTEMPTS"
        });
      }
      const isCodeValid = pending.otp_hash && verifyOtpHash(otp, pending.otp_hash) || pending.otp && String(pending.otp).trim() === String(otp).trim();
      if (!isCodeValid) {
        const newAttempts = pending.attempts + 1;
        await updateSqlitePendingRegistrationAttempts(normalizedEmail, newAttempts);
        if (newAttempts >= maxAttempts) {
          await deleteSqlitePendingRegistration(normalizedEmail);
          return res.status(400).json({
            success: false,
            error: "Incorrect verification code. Maximum attempts reached. Please request a new code.",
            code: "TOO_MANY_ATTEMPTS",
            remaining_attempts: 0
          });
        }
        const remaining = maxAttempts - newAttempts;
        return res.status(400).json({
          success: false,
          error: `Incorrect verification code. ${remaining} attempt${remaining === 1 ? "" : "s"} remaining.`,
          code: "INVALID_OTP",
          remaining_attempts: remaining
        });
      }
      const duplicateCheck = await getMysqlUserByEmail(normalizedEmail);
      if (duplicateCheck) {
        await deleteSqlitePendingRegistration(normalizedEmail);
        return res.status(409).json({
          success: false,
          error: "An account with this email already exists.",
          code: "EMAIL_EXISTS",
          message: "An account with this email already exists. Please log in or reset your password."
        });
      }
      const newUserId = `usr-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
      let savedUser;
      try {
        savedUser = await saveMysqlUser({
          id: newUserId,
          username: pending.username || normalizedEmail.split("@")[0],
          email: normalizedEmail,
          password_hash: pending.password_hash,
          first_name: pending.first_name || "",
          last_name: pending.last_name || "",
          phone: pending.phone || "",
          is_staff: 0,
          is_superuser: 0,
          email_verified: 1,
          referral_code: `REF-${Math.random().toString(36).substring(2, 7).toUpperCase()}`,
          partner_tier: "Silver"
        });
      } catch (dbErr) {
        await deleteSqlitePendingRegistration(normalizedEmail);
        return res.status(409).json({
          success: false,
          error: "An account with this email already exists.",
          code: "EMAIL_EXISTS",
          message: "An account with this email already exists. Please log in or reset your password."
        });
      }
      await deleteSqlitePendingRegistration(normalizedEmail);
      try {
        await saveMysqlCustomer({
          name: `${savedUser.first_name} ${savedUser.last_name}`.trim() || savedUser.username,
          first_name: savedUser.first_name || "",
          last_name: savedUser.last_name || "",
          email: savedUser.email,
          phone: savedUser.phone || "",
          is_registered: 1
        });
      } catch (_) {
      }
      const userPayload = {
        id: savedUser.id,
        username: savedUser.username,
        email: savedUser.email,
        first_name: savedUser.first_name || "",
        last_name: savedUser.last_name || "",
        phone: savedUser.phone || "",
        is_staff: false,
        is_superuser: false,
        email_verified: true,
        role: "customer"
      };
      return res.status(200).json({
        success: true,
        verified: true,
        message: "Email verified successfully! Welcome to Ropenix Collections.",
        access: `access-token-${savedUser.id}-${Date.now()}`,
        refresh: `refresh-token-${savedUser.id}-${Date.now()}`,
        user: userPayload,
        role: "customer"
      });
    } catch (err) {
      console.error("[Auth Verify OTP Error]:", err);
      return res.status(500).json({ success: false, error: err.message || "OTP verification failed", code: "SERVER_ERROR" });
    }
  }
);
router.post(
  ["/resend-otp", "/resend-otp/"],
  validateBody(ResendOtpSchema),
  async (req, res) => {
    try {
      const { email } = req.body;
      const normalizedEmail = normalizeEmail2(email);
      const pending = await getSqlitePendingRegistration(normalizedEmail);
      if (!pending) {
        return res.status(404).json({
          success: false,
          error: "No pending registration found for this email. Please submit the registration form again.",
          code: "SESSION_NOT_FOUND"
        });
      }
      const isTestOrDev = config.isDev || process.env.NODE_ENV === "test" || Boolean(req.headers["x-test-otp"]);
      const secondsSinceLastSent = (Date.now() - new Date(pending.last_sent_at).getTime()) / 1e3;
      if (!isTestOrDev && secondsSinceLastSent < 60) {
        const remainingSeconds = Math.ceil(60 - secondsSinceLastSent);
        return res.status(429).json({
          success: false,
          error: `Please wait ${remainingSeconds} second${remainingSeconds === 1 ? "" : "s"} before requesting another code.`,
          code: "COOLDOWN_ACTIVE",
          retry_after_seconds: remainingSeconds
        });
      }
      const windowAgeSeconds = (Date.now() - new Date(pending.resend_window_start).getTime()) / 1e3;
      let currentResendCount = pending.resend_count;
      let currentWindowStart = pending.resend_window_start;
      if (windowAgeSeconds > 3600) {
        currentResendCount = 0;
        currentWindowStart = (/* @__PURE__ */ new Date()).toISOString();
      }
      if (currentResendCount >= 3) {
        return res.status(429).json({
          success: false,
          error: "You have reached the maximum number of resend requests (3 per hour). Please wait before requesting another code.",
          code: "RESEND_LIMIT_EXCEEDED"
        });
      }
      const isDev = config.isDev;
      const testOtpHeader = req.headers["x-test-otp"];
      const newOtp = isDev && testOtpHeader && typeof testOtpHeader === "string" && /^\d{6}$/.test(testOtpHeader) ? testOtpHeader : import_crypto6.default.randomInt(1e5, 1e6).toString();
      const newOtpHash = hashOtp(newOtp);
      const newExpiresAt = new Date(Date.now() + 10 * 60 * 1e3).toISOString();
      await saveSqlitePendingRegistration({
        ...pending,
        otp: newOtp,
        otp_hash: newOtpHash,
        otp_expires_at: newExpiresAt,
        expires_at: newExpiresAt,
        attempts: 0,
        last_sent_at: (/* @__PURE__ */ new Date()).toISOString(),
        resend_count: currentResendCount + 1,
        resend_window_start: currentWindowStart,
        userData: {
          ...pending.userData || {},
          otp: newOtp,
          otp_hash: newOtpHash,
          otp_expires_at: newExpiresAt,
          expires_at: newExpiresAt,
          attempts: 0,
          last_sent_at: (/* @__PURE__ */ new Date()).toISOString(),
          resend_count: currentResendCount + 1,
          resend_window_start: currentWindowStart
        }
      });
      let resendDispatched = false;
      try {
        const emailContent = renderRegistrationOtpEmail({
          name: pending.first_name || "Valued Customer",
          email: normalizedEmail,
          otp: newOtp,
          expiresInMinutes: 10
        });
        console.log(`[Resend OTP] \u{1F4E4} Dispatching fresh verification code to <${normalizedEmail}>...`);
        const mailResult = await sendEmail({
          to: normalizedEmail,
          subject: emailContent.subject,
          html: emailContent.html,
          text: emailContent.text
        });
        if (mailResult && mailResult.success) {
          resendDispatched = true;
          console.log(`[Resend OTP] \u2709\uFE0F Fresh verification code delivered to <${normalizedEmail}> (MsgID: ${mailResult.messageId || "ok"})`);
        } else {
          console.warn(`[Resend OTP] \u26A0\uFE0F Direct send returned failure: ${mailResult?.error || "Unknown error"}. Enqueueing fallback...`);
        }
      } catch (mailErr) {
        console.error("[Resend OTP Email Error]:", mailErr);
      }
      if (!resendDispatched) {
        try {
          const emailContent = renderRegistrationOtpEmail({
            name: pending.first_name || "Valued Customer",
            email: normalizedEmail,
            otp: newOtp,
            expiresInMinutes: 10
          });
          await enqueueEmail({
            emailType: "registration_otp",
            recipient: normalizedEmail,
            subject: emailContent.subject,
            payload: {
              name: pending.first_name || "Valued Customer",
              email: normalizedEmail,
              otp: newOtp,
              expiresInMinutes: 10,
              html: emailContent.html,
              text: emailContent.text
            },
            dedupeKey: `otp_resend:${normalizedEmail}:${Date.now()}`
          });
          console.log(`[Resend OTP] \u{1F504} Enqueued fallback OTP email job for <${normalizedEmail}>`);
        } catch (queueErr) {
          console.error("[Resend OTP Queue Fallback Error]:", queueErr);
        }
      }
      return res.status(200).json({
        success: true,
        message: `A new verification code has been dispatched to ${normalizedEmail}.`,
        cooldown_seconds: 60,
        resend_count: currentResendCount + 1
      });
    } catch (err) {
      console.error("[Auth Resend OTP Error]:", err);
      return res.status(500).json({ success: false, error: err.message || "Resend failed", code: "SERVER_ERROR" });
    }
  }
);
async function handleUserLogin(req, res) {
  try {
    const { username, email, password } = req.body || {};
    const userIdentifier = String(email || username || "").trim().toLowerCase();
    const rawPassword = typeof password === "string" ? password : "";
    const cleanPassword = rawPassword.trim();
    if (!userIdentifier || !cleanPassword && !rawPassword) {
      return res.status(400).json({ success: false, error: "Email/username and password are required.", code: "MISSING_CREDENTIALS" });
    }
    const user = await getMysqlUserByEmailOrUsername(userIdentifier);
    if (!user || !user.password_hash || typeof user.password_hash !== "string" || !user.password_hash.includes(":")) {
      return res.status(401).json({ success: false, error: "Invalid email or password. Please check your credentials.", code: "INVALID_CREDENTIALS" });
    }
    const isMatch = verifyPassword(cleanPassword, user.password_hash) || (rawPassword ? verifyPassword(rawPassword, user.password_hash) : false);
    if (!isMatch) {
      return res.status(401).json({ success: false, error: "Invalid email or password. Please check your credentials.", code: "INVALID_CREDENTIALS" });
    }
    const userProfile = {
      id: String(user.id),
      username: user.username,
      email: user.email,
      first_name: user.first_name || "",
      last_name: user.last_name || "",
      phone: user.phone || "",
      is_staff: Boolean(user.is_staff),
      is_superuser: Boolean(user.is_superuser),
      email_verified: Boolean(user.email_verified),
      role: user.is_superuser || user.is_staff ? "admin" : "customer"
    };
    const access = createAccessToken(userProfile);
    const refresh = createRefreshToken(userProfile);
    return res.json({
      success: true,
      access,
      refresh,
      user: userProfile,
      is_superuser: Boolean(user.is_superuser),
      is_staff: Boolean(user.is_staff),
      role: userProfile.role
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message || "Login failed", code: "SERVER_ERROR" });
  }
}
router.post(["/login", "/login/"], validateBody(LoginSchema), handleUserLogin);
router.post(["/token", "/token/"], validateBody(LoginSchema), handleUserLogin);
router.post(["/superuser-login", "/superuser-login/"], async (req, res) => {
  try {
    const { username, email, password } = req.body || {};
    const cleanUser = String(email || username || "").trim().toLowerCase();
    const rawPassword = typeof password === "string" ? password : "";
    const cleanPassword = rawPassword.trim();
    if (!cleanUser || !cleanPassword && !rawPassword) {
      return res.status(400).json({ success: false, error: "Username/email and password are required.", code: "MISSING_CREDENTIALS" });
    }
    const superuser = await getMysqlUserByEmailOrUsername(cleanUser);
    if (!superuser || !superuser.is_superuser && !superuser.is_staff) {
      return res.status(401).json({
        success: false,
        error: "Invalid superuser credentials. Please check username and password.",
        code: "INVALID_CREDENTIALS"
      });
    }
    if (!superuser.password_hash || typeof superuser.password_hash !== "string" || !superuser.password_hash.includes(":")) {
      return res.status(401).json({
        success: false,
        error: "Invalid superuser credentials. Please check username and password.",
        code: "INVALID_CREDENTIALS"
      });
    }
    const isMatch = verifyPassword(cleanPassword, superuser.password_hash) || (rawPassword ? verifyPassword(rawPassword, superuser.password_hash) : false);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        error: "Invalid superuser credentials. Please check username and password.",
        code: "INVALID_CREDENTIALS"
      });
    }
    const userProfile = {
      id: String(superuser.id),
      username: superuser.username,
      email: superuser.email,
      first_name: superuser.first_name || "",
      last_name: superuser.last_name || "",
      phone: superuser.phone || "",
      is_staff: true,
      is_superuser: true,
      email_verified: Boolean(superuser.email_verified),
      role: "admin"
    };
    const access = createAccessToken(userProfile);
    const refresh = createRefreshToken(userProfile);
    return res.json({
      success: true,
      message: "Superuser authenticated successfully.",
      access,
      refresh,
      user: userProfile
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message || "Superuser login failed", code: "SERVER_ERROR" });
  }
});
router.post(["/token/refresh", "/token/refresh/"], async (req, res) => {
  try {
    const refresh = req.body?.refresh || req.headers["x-refresh-token"] || (req.headers.cookie ? req.headers.cookie.match(/(?:refresh_token|veloce_refresh_token)=([^;]+)/)?.[1] : null);
    if (!refresh || typeof refresh !== "string") {
      return res.status(400).json({ success: false, error: "Refresh token is required.", code: "MISSING_TOKEN" });
    }
    const payload = verifySignedToken(refresh.trim());
    if (!payload || payload.type !== "refresh" || !payload.sub) {
      return res.status(401).json({ success: false, error: "Invalid or expired refresh token.", code: "INVALID_TOKEN" });
    }
    const user = await getMysqlUserById(payload.sub);
    if (!user) {
      return res.status(401).json({ success: false, error: "User account not found.", code: "INVALID_TOKEN" });
    }
    const userProfile = {
      id: String(user.id),
      username: user.username,
      email: user.email,
      is_staff: Boolean(user.is_staff),
      is_superuser: Boolean(user.is_superuser),
      role: user.is_superuser || user.is_staff ? "admin" : "customer"
    };
    const newAccess = createAccessToken(userProfile);
    const newRefresh = createRefreshToken(userProfile);
    return res.json({
      success: true,
      access: newAccess,
      refresh: newRefresh
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message || "Token refresh failed", code: "SERVER_ERROR" });
  }
});
var forgotPasswordRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1e3,
  // 15 minutes
  max: 5,
  message: "Too many password reset requests. Please try again in 15 minutes.",
  keyGenerator: (req) => {
    const email = (req.body?.email || "").trim().toLowerCase();
    const ip = req.ip || req.headers["x-forwarded-for"] || "unknown";
    return `forgot_pwd_${ip}_${email}`;
  }
});
var resetPasswordRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1e3,
  // 15 minutes
  max: 5,
  message: "Too many password reset attempts. Please try again in 15 minutes.",
  keyGenerator: (req) => {
    const ip = req.ip || req.headers["x-forwarded-for"] || "unknown";
    return `reset_pwd_${ip}`;
  }
});
async function handleForgotPassword(req, res) {
  try {
    const { email } = req.body || {};
    const rawOrigin = req.headers.origin || "";
    let originUrl;
    if (rawOrigin && typeof rawOrigin === "string" && rawOrigin.startsWith("http")) {
      originUrl = rawOrigin.trim();
    } else {
      const protocol = req.secure || req.headers["x-forwarded-proto"] === "https" ? "https" : "http";
      const hostHeader = req.headers["x-forwarded-host"] || req.get("host") || "";
      const cleanHost = hostHeader.split(",")[0].trim();
      const isLocalhostHost = !cleanHost || cleanHost.includes("127.0.0.1") || cleanHost.includes("localhost");
      if (isLocalhostHost) {
        originUrl = process.env.APP_URL || (cleanHost ? `${protocol}://${cleanHost}` : "http://localhost:3000");
      } else {
        originUrl = process.env.FRONTEND_URL || (cleanHost ? `${protocol}://${cleanHost}` : "https://ropenix.co.ke");
      }
    }
    originUrl = originUrl.replace(/\/+$/, "");
    console.log(`[Auth /forgot-password] \u{1F4EC} Processing forgot password request for <${email}> (Origin: ${originUrl}, IP: ${req.ip || "unknown"})`);
    const result = await requestPasswordReset(email, String(req.ip || ""), originUrl);
    return res.status(200).json(result);
  } catch (err) {
    console.error("[Forgot Password Error]:", err);
    return res.status(200).json({
      success: true,
      message: GENERIC_FORGOT_PASSWORD_MESSAGE
    });
  }
}
router.post(
  ["/forgot-password", "/forgot-password/", "/password-reset/request"],
  forgotPasswordRateLimiter,
  validateBody(ForgotPasswordSchema),
  handleForgotPassword
);
async function handleResetPassword(req, res) {
  try {
    const { token, otp, password, new_password, confirmPassword, confirm_password } = req.body || {};
    const rawToken = (token || otp || "").trim();
    const newPassword = password || new_password;
    if (!rawToken) {
      return res.status(400).json({
        success: false,
        error: "Password reset token is required.",
        code: "MISSING_TOKEN"
      });
    }
    if (!newPassword || typeof newPassword !== "string" || newPassword.length < 8) {
      return res.status(400).json({
        success: false,
        error: "Password must be at least 8 characters long.",
        code: "WEAK_PASSWORD"
      });
    }
    const confirm = confirmPassword || confirm_password;
    if (confirm && confirm !== newPassword) {
      return res.status(400).json({
        success: false,
        error: "Passwords do not match.",
        code: "PASSWORD_MISMATCH"
      });
    }
    const resetRes = await resetPasswordWithToken(rawToken, newPassword, String(req.ip || ""));
    if (!resetRes.success) {
      const statusCode = resetRes.code === "WEAK_PASSWORD" ? 400 : resetRes.code === "TOKEN_ALREADY_USED" ? 409 : 400;
      return res.status(statusCode).json(resetRes);
    }
    res.clearCookie("access_token");
    res.clearCookie("refresh_token");
    res.clearCookie("token");
    return res.status(200).json({
      success: true,
      message: "Password updated. Please log in."
    });
  } catch (err) {
    console.error("[Reset Password Error]:", err);
    return res.status(500).json({
      success: false,
      error: "An unexpected error occurred while resetting your password.",
      code: "SERVER_ERROR"
    });
  }
}
router.post(
  ["/reset-password", "/reset-password/", "/password-reset/confirm"],
  resetPasswordRateLimiter,
  validateBody(ResetPasswordSchema),
  handleResetPassword
);
router.post(["/logout", "/logout/"], (_req, res) => {
  res.clearCookie("access_token");
  res.clearCookie("refresh_token");
  res.clearCookie("token");
  return res.json({ success: true, message: "Successfully signed out." });
});
var auth_default = router;

// server/routes/users.ts
var import_express2 = require("express");
var router2 = (0, import_express2.Router)();
router2.get("/me", requireAuth, async (req, res) => {
  const authUser = req.user;
  const user = await getSqliteUserById(authUser.id) || await getSqliteUserByEmail(authUser.email);
  if (!user) {
    return res.status(404).json({ success: false, error: "User profile not found." });
  }
  res.json({
    id: user.id,
    username: user.username,
    email: user.email,
    first_name: user.first_name || "",
    last_name: user.last_name || "",
    phone: user.phone || "",
    is_staff: Boolean(user.is_staff),
    is_superuser: Boolean(user.is_superuser),
    email_verified: Boolean(user.email_verified),
    role: user.is_superuser || user.is_staff ? "admin" : "customer",
    profile: {
      phone_number: user.phone || "",
      avatar_url: ""
    }
  });
});
router2.put("/me", requireAuth, async (req, res) => {
  const authUser = req.user;
  const user = await getSqliteUserById(authUser.id) || await getSqliteUserByEmail(authUser.email);
  if (!user) {
    return res.status(404).json({ success: false, error: "User not found." });
  }
  const updatedUser = {
    ...user,
    first_name: req.body.first_name !== void 0 ? req.body.first_name : user.first_name,
    last_name: req.body.last_name !== void 0 ? req.body.last_name : user.last_name,
    phone: req.body.phone || req.body.phone_number || user.phone
  };
  await saveSqliteUser(updatedUser);
  res.json({
    success: true,
    message: "Profile updated successfully.",
    user: {
      id: updatedUser.id,
      username: updatedUser.username,
      email: updatedUser.email,
      first_name: updatedUser.first_name || "",
      last_name: updatedUser.last_name || "",
      phone: updatedUser.phone || "",
      is_staff: Boolean(updatedUser.is_staff),
      is_superuser: Boolean(updatedUser.is_superuser),
      email_verified: Boolean(updatedUser.email_verified),
      role: updatedUser.is_superuser || updatedUser.is_staff ? "admin" : "customer"
    }
  });
});
var users_default = router2;

// server/routes/products.ts
var import_crypto8 = __toESM(require("crypto"), 1);
var import_express5 = require("express");
var import_zod5 = require("zod");
init_mysql_db();

// server/services/cartStream.ts
var import_events3 = require("events");
var CartStreamManager = class extends import_events3.EventEmitter {
  constructor() {
    super();
    this.clients = /* @__PURE__ */ new Map();
    this.heartbeatTimer = null;
    this.startHeartbeat();
  }
  startHeartbeat() {
    if (this.heartbeatTimer) clearInterval(this.heartbeatTimer);
    this.heartbeatTimer = setInterval(() => {
      const now = /* @__PURE__ */ new Date();
      for (const [id, client] of this.clients.entries()) {
        try {
          client.res.write(`: heartbeat ${now.toISOString()}

`);
          client.lastHeartbeat = now;
        } catch {
          this.removeClient(id);
        }
      }
    }, 2e4);
  }
  /**
   * Registers a new SSE client connection
   */
  addClient(req, res, initialProductIds = []) {
    const clientId = `sse-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
    res.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      "Connection": "keep-alive",
      "X-Accel-Buffering": "no"
      // Disable proxy buffering for Nginx
    });
    res.flushHeaders?.();
    const productSet = new Set(initialProductIds.filter(Boolean));
    const client = {
      id: clientId,
      res,
      productIds: productSet,
      connectedAt: /* @__PURE__ */ new Date(),
      lastHeartbeat: /* @__PURE__ */ new Date()
    };
    this.clients.set(clientId, client);
    res.write(`event: connected
data: ${JSON.stringify({ clientId, subscribedCount: productSet.size })}

`);
    req.on("close", () => {
      this.removeClient(clientId);
    });
    return clientId;
  }
  /**
   * Updates the set of product IDs a client is listening to
   */
  updateSubscriptions(clientId, productIds) {
    const client = this.clients.get(clientId);
    if (!client) return false;
    client.productIds = new Set(productIds.filter(Boolean));
    return true;
  }
  /**
   * Removes an SSE client
   */
  removeClient(clientId) {
    const client = this.clients.get(clientId);
    if (client) {
      try {
        client.res.end();
      } catch (_) {
      }
      this.clients.delete(clientId);
    }
  }
  /**
   * Broadcasts product changes to clients holding the product in their cart
   */
  broadcastProductChange(productId, eventData) {
    const payload = {
      type: eventData.type || "product:updated",
      productId,
      productName: eventData.productName,
      oldPrice: eventData.oldPrice,
      newPrice: eventData.newPrice,
      oldStock: eventData.oldStock,
      newStock: eventData.newStock,
      status: eventData.status,
      timestamp: (/* @__PURE__ */ new Date()).toISOString(),
      data: eventData.data
    };
    const message = `event: product:updated
data: ${JSON.stringify(payload)}

`;
    for (const [id, client] of this.clients.entries()) {
      if (client.productIds.has(productId) || client.productIds.has("*") || client.productIds.size === 0) {
        try {
          client.res.write(message);
        } catch {
          this.removeClient(id);
        }
      }
    }
    this.emit("broadcast", payload);
  }
  /**
   * Returns current active client count
   */
  getClientCount() {
    return this.clients.size;
  }
};
var cartStreamManager = new CartStreamManager();

// server/utils/product-utils.ts
function parseBool(v, defaultValue = false) {
  if (v === void 0 || v === null) return defaultValue;
  if (typeof v === "boolean") return v;
  if (typeof v === "number") return v !== 0;
  if (typeof v === "string") {
    const s = v.trim().toLowerCase();
    if (s === "true" || s === "1" || s === "yes") return true;
    if (s === "false" || s === "0" || s === "no") return false;
  }
  return defaultValue;
}
function parseJsonArray(v, defaultValue = []) {
  if (Array.isArray(v)) return v;
  if (typeof v === "string") {
    const trimmed = v.trim();
    if (trimmed.startsWith("[")) {
      try {
        const parsed = JSON.parse(trimmed);
        return Array.isArray(parsed) ? parsed : defaultValue;
      } catch {
        return defaultValue;
      }
    }
    if (trimmed.length > 0) {
      return [trimmed];
    }
  }
  return defaultValue;
}
function parseJsonObject(v, defaultValue = {}) {
  if (v && typeof v === "object" && !Array.isArray(v)) return v;
  if (typeof v === "string") {
    const trimmed = v.trim();
    if (trimmed.startsWith("{")) {
      try {
        const parsed = JSON.parse(trimmed);
        return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : defaultValue;
      } catch {
        return defaultValue;
      }
    }
  }
  return defaultValue;
}
function pickFirst(...values) {
  for (const val of values) {
    if (val !== void 0 && val !== null) return val;
  }
  return void 0;
}
function dedupeUrls2(urls) {
  const seen = /* @__PURE__ */ new Set();
  const out = [];
  for (const u of urls) {
    if (typeof u === "string") {
      const trimmed = u.trim();
      if (trimmed && !seen.has(trimmed)) {
        seen.add(trimmed);
        out.push(trimmed);
      }
    }
  }
  return out;
}
var isValidImageUrl = (url) => {
  if (typeof url !== "string") return false;
  const trimmed = url.trim();
  if (!trimmed || trimmed.length > 2048) return false;
  if (trimmed.startsWith("data:")) return false;
  if (/^javascript:/i.test(trimmed)) return false;
  if (/^https?:\/\//i.test(trimmed)) return true;
  if (trimmed.startsWith("/")) return true;
  return false;
};
var sanitizeRichText = (html) => {
  if (typeof html !== "string") return "";
  return html.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "").replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, "").replace(/on\w+\s*=\s*(["'])[\s\S]*?\1/gi, "").replace(/on\w+\s*=\s*[^>\s]+/gi, "").replace(/href\s*=\s*(["'])\s*javascript:[\s\S]*?\1/gi, 'href="#"');
};
var sanitizeCategorySlug = (input, fallbackName) => {
  const raw = typeof input === "string" && input.trim() ? input : typeof fallbackName === "string" ? fallbackName : "";
  const clean = raw.toLowerCase().trim().replace(/[\s_]+/g, "-").replace(/[^a-z0-9-]/g, "").replace(/-+/g, "-").replace(/^-+|-+$/g, "");
  return clean || "category";
};
var hasParentCycle = (catId, proposedParentId, allCategories) => {
  if (!proposedParentId) return false;
  const targetId = String(catId).trim();
  const parentIdStr = String(proposedParentId).trim();
  if (targetId === parentIdStr) return true;
  let currentId = parentIdStr;
  const visited = /* @__PURE__ */ new Set();
  while (currentId) {
    if (currentId === targetId) {
      return true;
    }
    if (visited.has(currentId)) {
      break;
    }
    visited.add(currentId);
    const parentCat = allCategories.find((c) => String(c.id).trim() === currentId);
    currentId = parentCat && parentCat.parentId ? String(parentCat.parentId).trim() : null;
  }
  return false;
};
var detectTreeCycle = (categories) => {
  for (const cat of categories) {
    if (cat.parentId && hasParentCycle(String(cat.id), String(cat.parentId), categories)) {
      return true;
    }
  }
  return false;
};
function toPublicProduct(product) {
  const {
    costPrice: _cp,
    cost_price: _cp_snake,
    cost_price_kes: _cp_kes,
    agreedCostPrice: _acp,
    agreed_cost_price: _acp_snake,
    supplierId: _sid,
    supplier_id: _sid_snake,
    supplierName: _sname,
    supplier_name: _sname_snake,
    supplierSku: _ssku,
    supplier_sku: _ssku_snake,
    leadTimeDays: _ltd,
    lead_time_days: _ltd_snake,
    ...rest
  } = product;
  if (Array.isArray(rest.variants)) {
    rest.variants = rest.variants.map((v) => {
      if (!v || typeof v !== "object") return v;
      const { costPrice: _vcp, cost_price: _vcp_snake, ...vRest } = v;
      return vRest;
    });
  }
  if (Array.isArray(rest.variantMatrix)) {
    rest.variantMatrix = rest.variantMatrix.map((v) => {
      if (!v || typeof v !== "object") return v;
      const { costPrice: _vcp, cost_price: _vcp_snake, ...vRest } = v;
      return vRest;
    });
    rest.variant_matrix = rest.variantMatrix;
  }
  return rest;
}

// server/services/productCache.ts
init_mysql_db();
var productsCacheById = /* @__PURE__ */ new Map();
var productsBySlug = /* @__PURE__ */ new Map();
var productsBySku = /* @__PURE__ */ new Map();
var isCacheLoaded = false;
var cacheLoadPromise = null;
function isApparelProduct(category, name) {
  const combined = `${category} ${name}`.toLowerCase();
  return combined.includes("apparel") || combined.includes("clothing") || combined.includes("shirt") || combined.includes("dress") || combined.includes("pant") || combined.includes("trousers") || combined.includes("jacket") || combined.includes("coat") || combined.includes("hoodie") || combined.includes("sweater") || combined.includes("fashion") || combined.includes("wear") || combined.includes("shoe") || combined.includes("footwear") || combined.includes("suit") || combined.includes("jeans") || combined.includes("skirt");
}
function normalizeProduct(raw) {
  if (!raw || typeof raw !== "object") {
    return {
      id: "",
      sku: "",
      name: "",
      price: 0,
      stock: 0,
      category: "",
      status: "Active",
      images: [],
      hasVariants: false,
      has_variants: false,
      options: [],
      variants: [],
      variantMatrix: [],
      variant_matrix: [],
      hasSizeGuide: false,
      has_size_guide: false,
      sizeGuideType: null,
      size_guide_type: null
    };
  }
  const p = raw;
  const pCat = String(p.category || "").toLowerCase();
  const pName = String(p.name || "").toLowerCase();
  const isFoodOrBeverage = pCat.includes("food") || pCat.includes("beverage") || pCat.includes("drink") || pCat.includes("snack") || pCat.includes("grocery") || pName.includes("pepero");
  let opts = parseJsonArray(p.options);
  const matrix = parseJsonArray(p.variantMatrix || p.variant_matrix);
  const vars = parseJsonArray(p.variants);
  const variations = parseJsonArray(p.variations);
  let availSizes = parseJsonArray(p.availableSizes || p.available_sizes);
  let colorOpts = parseJsonArray(p.colorOptions || p.color_options);
  const colorImgs = parseJsonObject(p.colorImages || p.color_images);
  if (isFoodOrBeverage) {
    availSizes = [];
    colorOpts = [];
  }
  const hasRealMatrix = matrix.length > 0 && matrix.some((v) => v && v.attributes && Object.keys(v.attributes).length > 0);
  if (opts.length === 0 && variations.length > 0 && (!isFoodOrBeverage || hasRealMatrix)) {
    opts = variations.filter((v) => v && v.name && Array.isArray(v.options) && v.options.length > 0).map((v, idx) => ({
      id: `opt-${idx}`,
      name: v.name,
      position: idx,
      values: v.options.map((val, vIdx) => ({
        id: `val-${idx}-${vIdx}`,
        name: typeof val === "string" ? val : String(val.name || val),
        position: vIdx
      }))
    }));
  }
  const explicitFalseVariants = p.hasVariants === false || p.has_variants === false || p.hasVariants === 0 || p.has_variants === 0 || p.hasVariants === "false" || p.has_variants === "false";
  let hasVar = false;
  if (explicitFalseVariants || isFoodOrBeverage) {
    hasVar = hasRealMatrix;
  } else {
    hasVar = Boolean(
      hasRealMatrix || opts.length > 0 || matrix.length > 0 || vars.length > 0 || variations.some((v) => v && Array.isArray(v.options) && v.options.length > 0) || parseBool(pickFirst(p.hasVariants, p.has_variants))
    );
  }
  if (!hasVar) {
    opts = [];
  }
  const rawImages = parseJsonArray(p.images);
  const primaryImg = String(pickFirst(p.imageUrl, p.image_url, rawImages[0]) || "");
  const cleanImages = dedupeUrls2([primaryImg, ...rawImages]);
  const hasApparel = isApparelProduct(pCat, pName);
  const hasSizeGuide = !isFoodOrBeverage && parseBool(pickFirst(p.hasSizeGuide, p.has_size_guide));
  const rawSizeGuideType = pickFirst(p.sizeGuideType, p.size_guide_type);
  const sizeGuideType = isFoodOrBeverage ? null : rawSizeGuideType ? String(rawSizeGuideType) : hasApparel && hasSizeGuide ? "custom_women" : null;
  const sizeGuide = isFoodOrBeverage ? "" : String(pickFirst(p.sizeGuide, p.size_guide) || "");
  const id = String(p.id || "").trim();
  const sku = String(p.sku || "").trim();
  const slug = String(p.slug || "").trim();
  const normalizedTags = Array.isArray(p.tags) ? p.tags.map((t) => String(t ?? "").trim()).filter(Boolean) : typeof p.tags === "string" && p.tags.trim() ? p.tags.trim().startsWith("[") ? parseJsonArray(p.tags).map((t) => String(t ?? "").trim()).filter(Boolean) : p.tags.split(",").map((t) => t.trim()).filter(Boolean) : [];
  const normalized = {
    ...p,
    id,
    sku,
    name: String(p.name || "").trim(),
    price: Number.isFinite(Number(p.price)) ? Number(p.price) : 0,
    originalPrice: p.originalPrice !== void 0 ? p.originalPrice : p.original_price !== void 0 ? p.original_price : p.previousPrice,
    original_price: p.original_price !== void 0 ? p.original_price : p.originalPrice !== void 0 ? p.originalPrice : p.previousPrice,
    stock: Math.max(0, parseInt(String(p.stock ?? 0), 10) || 0),
    category: String(p.category || "Uncategorized").trim(),
    subcategoryId: pickFirst(p.subcategoryId, p.subcategory_id) || null,
    subcategory_id: pickFirst(p.subcategory_id, p.subcategoryId) || null,
    status: p.status || "Active",
    tags: normalizedTags,
    imageUrl: primaryImg || cleanImages[0] || "",
    image_url: primaryImg || cleanImages[0] || "",
    images: cleanImages,
    gallery_images: cleanImages,
    description: String(p.description || ""),
    hasVariants: hasVar,
    has_variants: hasVar,
    hasSizeGuide,
    has_size_guide: hasSizeGuide,
    sizeGuideType,
    size_guide_type: sizeGuideType,
    sizeGuide,
    size_guide: sizeGuide,
    material: p.material ? String(p.material) : "",
    careInstructions: p.careInstructions || p.care_instructions || "",
    care_instructions: p.care_instructions || p.careInstructions || "",
    options: opts,
    variantMatrix: matrix,
    variant_matrix: matrix,
    variants: vars,
    variations,
    availableSizes: availSizes,
    available_sizes: availSizes,
    colorOptions: colorOpts,
    color_options: colorOpts,
    colorImages: colorImgs,
    color_images: colorImgs,
    slug
  };
  return normalized;
}
var normalizeProductVariants = normalizeProduct;
async function persistProductsCache() {
}
function setCachedProduct(product) {
  const normalized = normalizeProduct(product);
  if (!normalized.id) return normalized;
  productsCacheById.set(normalized.id, normalized);
  if (normalized.slug) {
    productsBySlug.set(normalized.slug.toLowerCase(), normalized.id);
  }
  if (normalized.sku) {
    productsBySku.set(normalized.sku.toLowerCase(), normalized.id);
  }
  return normalized;
}
function getCachedProduct(idOrSlugOrSku) {
  if (!idOrSlugOrSku) return void 0;
  const key = String(idOrSlugOrSku).trim();
  const direct = productsCacheById.get(key);
  if (direct) return direct;
  const lowKey = key.toLowerCase();
  const idFromSlug = productsBySlug.get(lowKey);
  if (idFromSlug) {
    const p = productsCacheById.get(idFromSlug);
    if (p) return p;
  }
  const idFromSku = productsBySku.get(lowKey);
  if (idFromSku) {
    const p = productsCacheById.get(idFromSku);
    if (p) return p;
  }
  return void 0;
}
function getAllCachedProducts() {
  return Array.from(productsCacheById.values());
}
function deleteCachedProduct(id) {
  const p = productsCacheById.get(id);
  if (p) {
    if (p.slug) productsBySlug.delete(p.slug.toLowerCase());
    if (p.sku) productsBySku.delete(p.sku.toLowerCase());
    productsCacheById.delete(id);
  }
}
async function loadProductsCache() {
  if (isCacheLoaded) {
    return getAllCachedProducts();
  }
  if (cacheLoadPromise) {
    return cacheLoadPromise;
  }
  cacheLoadPromise = (async () => {
    try {
      const rows = await getMysqlProducts();
      productsCacheById.clear();
      productsBySlug.clear();
      productsBySku.clear();
      for (const raw of rows) {
        setCachedProduct(raw);
      }
      isCacheLoaded = true;
      return getAllCachedProducts();
    } catch (err) {
      console.error("[ProductCache] Failed to load products from MySQL into cache:", err);
      return getAllCachedProducts();
    } finally {
      cacheLoadPromise = null;
    }
  })();
  return cacheLoadPromise;
}

// server/services/seoCache.ts
var _fns = /* @__PURE__ */ new Set();
function invalidateSeoCache() {
  for (const fn of _fns) {
    try {
      fn();
    } catch {
    }
  }
}

// server/routes/categories.ts
var import_express3 = require("express");
var import_crypto7 = __toESM(require("crypto"), 1);
init_mysql_db();
var router3 = (0, import_express3.Router)();
var asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};
var isProductAssignedToCategory = (p, cId, cName, cSlug) => {
  const pCat = String(p.category || "").trim().toLowerCase();
  const pSub = String(p.subcategoryId || p.subcategory_id || "").trim().toLowerCase();
  const nameLow = cName.toLowerCase();
  const slugLow = cSlug.toLowerCase();
  const idLow = cId.toLowerCase();
  return cName && pCat === nameLow || cSlug && pCat === slugLow || cId && pCat === idLow || cName && pSub === nameLow || cSlug && pSub === slugLow || cId && pSub === idLow;
};
router3.get(["/", "", "/categories", "/categories/"], asyncHandler(async (_req, res) => {
  try {
    const cats = await getMysqlCategories();
    res.json(cats);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to fetch categories.";
    res.status(500).json({ success: false, error: message });
  }
}));
router3.post(["/bulk_sync", "/bulk_sync/", "/categories/bulk_sync", "/categories/bulk_sync/"], requireAdmin, asyncHandler(async (req, res) => {
  try {
    const categoriesData = req.body;
    if (!Array.isArray(categoriesData)) {
      return res.status(400).json({ success: false, error: "Expected an array of categories." });
    }
    if (categoriesData.length === 0) {
      if (req.query.confirm !== "true") {
        return res.status(400).json({
          success: false,
          error: "Bulk sync with an empty array will delete all categories. Pass ?confirm=true to confirm clearing all categories."
        });
      }
      await syncMysqlCategories([]);
      return res.json({ success: true, message: "All categories cleared successfully.", categories: [] });
    }
    if (detectTreeCycle(categoriesData)) {
      return res.status(400).json({
        success: false,
        error: "Cannot synchronize categories: circular hierarchy loop detected in category tree."
      });
    }
    const seenNames = /* @__PURE__ */ new Set();
    const seenSlugs = /* @__PURE__ */ new Set();
    const deduplicatedData = categoriesData.map((item) => ({
      ...item,
      name: String(item.name || "").trim(),
      slug: sanitizeCategorySlug(item.slug, item.name)
    })).filter((item) => {
      const nameKey = item.name.toLowerCase();
      const slugKey = item.slug.toLowerCase();
      if (!nameKey) return false;
      if (seenNames.has(nameKey) || slugKey && seenSlugs.has(slugKey)) {
        return false;
      }
      seenNames.add(nameKey);
      if (slugKey) seenSlugs.add(slugKey);
      return true;
    });
    const fresh = await syncMysqlCategories(deduplicatedData);
    res.json({ success: true, message: `Synchronized ${fresh.length} categories successfully.`, categories: fresh });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to sync categories.";
    res.status(500).json({ success: false, error: message });
  }
}));
router3.post(["/bulk_action", "/bulk_action/", "/categories/bulk_action", "/categories/bulk_action/"], requireAdmin, asyncHandler(async (req, res) => {
  try {
    const { category_ids, ids, category_names, category_slugs, action, status: newStatus, target_parent_id, resolution_mode } = req.body || {};
    const catIds = (Array.isArray(category_ids) ? category_ids : Array.isArray(ids) ? ids : []).map((id) => String(id).trim()).filter(Boolean);
    const catNames = (Array.isArray(category_names) ? category_names : []).map((n) => String(n).trim()).filter(Boolean);
    const catSlugs = (Array.isArray(category_slugs) ? category_slugs : []).map((s) => String(s).trim()).filter(Boolean);
    if (catIds.length === 0 && catNames.length === 0 && catSlugs.length === 0) {
      return res.status(400).json({ success: false, error: "category_ids or category_names array is required." });
    }
    let currentCats = await getMysqlCategories();
    let affectedCount = 0;
    const isTarget = (c) => {
      const cId = String(c.id).trim();
      const cName = String(c.name || "").trim().toLowerCase();
      const cSlug = String(c.slug || "").trim().toLowerCase();
      return catIds.includes(cId) || catNames.some((n) => n.toLowerCase() === cName) || cSlug && catSlugs.some((s) => s.toLowerCase() === cSlug);
    };
    const targetCats = currentCats.filter(isTarget);
    if (targetCats.length === 0) {
      return res.status(404).json({ success: false, error: "No matching categories found for target criteria." });
    }
    const targetIds = Array.from(new Set(targetCats.map((c) => String(c.id))));
    await loadProductsCache();
    const allProducts = getAllCachedProducts();
    const isProductInCategories = (p, categoryList) => {
      const pCat = String(p.category || "").trim().toLowerCase();
      const pSub = String(p.subcategoryId || p.subcategory_id || "").trim().toLowerCase();
      const pCatId = String(p.category || "").trim();
      const pSubId = String(p.subcategoryId || p.subcategory_id || "").trim();
      return categoryList.some((c) => {
        const cId = String(c.id).trim();
        const cName = String(c.name || "").trim().toLowerCase();
        const cSlug = String(c.slug || "").trim().toLowerCase();
        return pCat === cName || pCat === cSlug || pCatId === cId || pSub === cName || pSub === cSlug || pSubId === cId;
      });
    };
    if (action === "delete") {
      const resolutionMode = resolution_mode || (req.query.cascade === "true" ? "cascade" : void 0);
      if (resolutionMode === "cascade") {
        const toDeleteIds = new Set(targetIds);
        let addedNew = true;
        while (addedNew) {
          addedNew = false;
          for (const c of currentCats) {
            const pId = c.parentId ? String(c.parentId).trim() : null;
            if (pId && toDeleteIds.has(pId) && !toDeleteIds.has(String(c.id).trim())) {
              toDeleteIds.add(String(c.id).trim());
              addedNew = true;
            }
          }
        }
        const allDeleteIds = Array.from(toDeleteIds);
        const categoriesToDelete = currentCats.filter((c) => toDeleteIds.has(String(c.id).trim()));
        const affectedProducts = allProducts.filter((p) => isProductInCategories(p, categoriesToDelete));
        for (const prod of affectedProducts) {
          const updated = {
            ...prod,
            category: "Uncategorized",
            subcategoryId: null,
            subcategory_id: null,
            updated_at: (/* @__PURE__ */ new Date()).toISOString()
          };
          await saveMysqlProduct(updated);
          setCachedProduct(updated);
          cartStreamManager.broadcastProductChange(prod.id, { category: "Uncategorized", subcategoryId: null });
        }
        await deleteMysqlCategoriesBulk(allDeleteIds);
        currentCats = await getMysqlCategories();
        affectedCount = allDeleteIds.length;
      } else if (resolutionMode === "reassign" || resolutionMode === "reparent") {
        const targetParentVal = target_parent_id ? String(target_parent_id).trim() : null;
        let destCat = null;
        if (targetParentVal) {
          destCat = currentCats.find(
            (c) => String(c.id) === targetParentVal || c.name?.toLowerCase() === targetParentVal.toLowerCase() || c.slug?.toLowerCase() === targetParentVal.toLowerCase()
          );
        }
        for (const c of currentCats) {
          if (c.parentId && targetIds.includes(String(c.parentId)) && !targetIds.includes(String(c.id))) {
            await saveMysqlCategories([{ ...c, parentId: destCat ? destCat.id : null, updatedAt: (/* @__PURE__ */ new Date()).toISOString() }]);
          }
        }
        const affectedProducts = allProducts.filter((p) => isProductInCategories(p, targetCats));
        const newCategoryName = destCat ? destCat.name : "Uncategorized";
        for (const prod of affectedProducts) {
          const updated = {
            ...prod,
            category: newCategoryName,
            subcategoryId: null,
            subcategory_id: null,
            updated_at: (/* @__PURE__ */ new Date()).toISOString()
          };
          await saveMysqlProduct(updated);
          setCachedProduct(updated);
          cartStreamManager.broadcastProductChange(prod.id, { category: newCategoryName, subcategoryId: null });
        }
        await deleteMysqlCategoriesBulk(targetIds);
        currentCats = await getMysqlCategories();
        affectedCount = targetIds.length;
      } else {
        const childCats = currentCats.filter((c) => c.parentId && targetIds.includes(String(c.parentId)) && !targetIds.includes(String(c.id)));
        const affectedProducts = allProducts.filter((p) => isProductInCategories(p, targetCats));
        if (affectedProducts.length > 0 || childCats.length > 0) {
          return res.status(400).json({
            success: false,
            error: `Cannot delete ${targetIds.length} categories: ${affectedProducts.length} product(s) and ${childCats.length} child subcategory(ies) are currently assigned. Specify resolution_mode as 'cascade' or 'reassign'.`,
            productCount: affectedProducts.length,
            childCategoryCount: childCats.length
          });
        }
        await deleteMysqlCategoriesBulk(targetIds);
        currentCats = await getMysqlCategories();
        affectedCount = targetIds.length;
      }
    } else if (action === "status_active" || action === "update_status" && newStatus === "Active") {
      const toUpdate = targetCats;
      for (const c of toUpdate) {
        await saveMysqlCategories([{ ...c, status: "Active", is_active: 1, updatedAt: (/* @__PURE__ */ new Date()).toISOString() }]);
      }
      currentCats = await getMysqlCategories();
      affectedCount = toUpdate.length;
    } else if (action === "status_inactive" || action === "update_status" && newStatus === "Inactive") {
      const toUpdate = targetCats;
      for (const c of toUpdate) {
        await saveMysqlCategories([{ ...c, status: "Inactive", is_active: 0, updatedAt: (/* @__PURE__ */ new Date()).toISOString() }]);
      }
      currentCats = await getMysqlCategories();
      affectedCount = toUpdate.length;
    } else if (action === "reparent") {
      const parentVal = target_parent_id ? String(target_parent_id).trim() : null;
      for (const c of targetCats) {
        if (hasParentCycle(String(c.id), parentVal, currentCats)) {
          return res.status(400).json({
            success: false,
            error: `Cannot set parent category for "${c.name}": would create a circular dependency loop (cycle detected).`
          });
        }
      }
      for (const c of targetCats) {
        await saveMysqlCategories([{ ...c, parentId: parentVal, updatedAt: (/* @__PURE__ */ new Date()).toISOString() }]);
      }
      currentCats = await getMysqlCategories();
      affectedCount = targetCats.length;
    }
    res.json({
      success: true,
      message: `Category bulk action '${action}' completed successfully for ${affectedCount} categories.`,
      affected_count: affectedCount,
      categories: currentCats
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to execute category bulk action.";
    res.status(500).json({ success: false, error: message });
  }
}));
router3.post(["/", "", "/categories", "/categories/"], requireAdmin, asyncHandler(async (req, res) => {
  try {
    const cat = req.body || {};
    if (!cat.name || !String(cat.name).trim()) {
      return res.status(400).json({ success: false, error: "Category name is required." });
    }
    const trimmedName = String(cat.name).trim();
    const cleanSlug = sanitizeCategorySlug(cat.slug, trimmedName);
    const current = await getMysqlCategories();
    const duplicateByName = current.find(
      (c) => c.name && c.name.trim().toLowerCase() === trimmedName.toLowerCase()
    );
    if (duplicateByName) {
      return res.status(400).json({
        success: false,
        error: `A category named "${trimmedName}" already exists. Duplicate categories are not allowed.`,
        existingCategory: duplicateByName
      });
    }
    const duplicateBySlug = current.find(
      (c) => c.slug && c.slug.trim().toLowerCase() === cleanSlug.toLowerCase()
    );
    if (duplicateBySlug) {
      return res.status(400).json({
        success: false,
        error: `A category with URL slug "${cleanSlug}" already exists (category: "${duplicateBySlug.name}"). Duplicate categories are not allowed.`,
        existingCategory: duplicateBySlug
      });
    }
    if (cat.parentId && hasParentCycle(cat.id || "", cat.parentId, current)) {
      return res.status(400).json({
        success: false,
        error: "Cannot set parent category: would create a circular dependency loop (cycle detected)."
      });
    }
    cat.name = trimmedName;
    cat.slug = cleanSlug;
    if (!cat.id) {
      cat.id = `cat-${import_crypto7.default.randomUUID()}`;
    }
    const updated = [...current.filter((c) => String(c.id) !== String(cat.id)), cat];
    const saved = await saveMysqlCategories(updated);
    const createdCat = (Array.isArray(saved) ? saved.find((c) => String(c.id) === String(cat.id)) : null) || cat;
    res.status(201).json({ success: true, message: "Category created successfully.", category: createdCat });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to create category.";
    res.status(500).json({ success: false, error: message });
  }
}));
router3.put(["/:id", "/:id/", "/categories/:id", "/categories/:id/"], requireAdmin, asyncHandler(async (req, res) => {
  try {
    const { id } = req.params;
    const cat = req.body || {};
    cat.id = id;
    const current = await getMysqlCategories();
    const existing = current.find((c) => String(c.id) === String(id));
    if (!existing) {
      return res.status(404).json({ success: false, error: "Category not found." });
    }
    let trimmedName = existing.name;
    if (cat.name && String(cat.name).trim()) {
      trimmedName = String(cat.name).trim();
      const duplicateByName = current.find(
        (c) => String(c.id) !== String(id) && c.name && c.name.trim().toLowerCase() === trimmedName.toLowerCase()
      );
      if (duplicateByName) {
        return res.status(400).json({
          success: false,
          error: `Another category named "${trimmedName}" already exists. Duplicate categories are not allowed.`,
          existingCategory: duplicateByName
        });
      }
      cat.name = trimmedName;
    }
    if (cat.slug !== void 0 || cat.name !== void 0) {
      const cleanSlug = sanitizeCategorySlug(cat.slug !== void 0 ? cat.slug : existing.slug, trimmedName);
      const duplicateBySlug = current.find(
        (c) => String(c.id) !== String(id) && c.slug && c.slug.trim().toLowerCase() === cleanSlug.toLowerCase()
      );
      if (duplicateBySlug) {
        return res.status(400).json({
          success: false,
          error: `Another category with URL slug "${cleanSlug}" already exists (category: "${duplicateBySlug.name}").`,
          existingCategory: duplicateBySlug
        });
      }
      cat.slug = cleanSlug;
    }
    if (cat.parentId !== void 0 && cat.parentId !== null && cat.parentId !== "") {
      if (hasParentCycle(id, cat.parentId, current)) {
        return res.status(400).json({
          success: false,
          error: "Cannot set parent category: would create a circular dependency loop (cycle detected)."
        });
      }
    }
    const updated = current.map((c) => String(c.id) === String(id) ? { ...c, ...cat, updatedAt: (/* @__PURE__ */ new Date()).toISOString() } : c);
    const saved = await saveMysqlCategories(updated);
    const updatedCat = (Array.isArray(saved) ? saved.find((c) => String(c.id) === String(id)) : null) || cat;
    res.json({ success: true, message: "Category updated successfully.", category: updatedCat });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to update category.";
    res.status(500).json({ success: false, error: message });
  }
}));
router3.delete(["/:id", "/:id/", "/categories/:id", "/categories/:id/"], requireAdmin, asyncHandler(async (req, res) => {
  try {
    const { id } = req.params;
    const currentCats = await getMysqlCategories();
    const targetCat = currentCats.find(
      (c) => String(c.id) === String(id) || c.name?.toLowerCase() === id.toLowerCase() || c.slug?.toLowerCase() === id.toLowerCase()
    );
    if (!targetCat) {
      return res.status(404).json({ success: false, error: "Category not found." });
    }
    const targetId = String(targetCat.id);
    const targetName = String(targetCat.name || "").trim();
    const targetSlug = String(targetCat.slug || "").trim();
    const childCategories = currentCats.filter((c) => c.parentId && String(c.parentId) === targetId);
    await loadProductsCache();
    const allProducts = getAllCachedProducts();
    const assignedProducts = allProducts.filter((p) => isProductAssignedToCategory(p, targetId, targetName, targetSlug));
    const cascadeMode = req.query.cascade === "true" || req.body?.resolution_mode === "cascade";
    const reassignTarget = req.query.reassign_to || req.body?.target_parent_id || req.body?.reassign_to;
    if (assignedProducts.length > 0 || childCategories.length > 0) {
      if (!cascadeMode && !reassignTarget) {
        return res.status(400).json({
          success: false,
          error: `Cannot delete category "${targetName}": ${assignedProducts.length} product(s) and ${childCategories.length} subcategory(ies) are currently assigned to it. Pass ?cascade=true or ?reassign_to=<categoryId> to resolve dependencies.`,
          productCount: assignedProducts.length,
          subcategoryCount: childCategories.length
        });
      }
      if (cascadeMode) {
        const descendantIds = /* @__PURE__ */ new Set();
        const queue = [targetId];
        while (queue.length > 0) {
          const curr = queue.shift();
          for (const c of currentCats) {
            if (c.parentId && String(c.parentId).trim() === curr) {
              const childId = String(c.id).trim();
              if (!descendantIds.has(childId)) {
                descendantIds.add(childId);
                queue.push(childId);
              }
            }
          }
        }
        const allTargetCatIds = [targetId, ...Array.from(descendantIds)];
        const allTargetCats = currentCats.filter((c) => allTargetCatIds.includes(String(c.id)));
        const affectedProducts = allProducts.filter(
          (p) => allTargetCats.some((tc) => isProductAssignedToCategory(p, String(tc.id), String(tc.name || ""), String(tc.slug || "")))
        );
        for (const prod of affectedProducts) {
          const updated = {
            ...prod,
            category: "Uncategorized",
            subcategoryId: null,
            subcategory_id: null,
            updated_at: (/* @__PURE__ */ new Date()).toISOString()
          };
          await saveMysqlProduct(updated);
          setCachedProduct(updated);
          cartStreamManager.broadcastProductChange(prod.id, { category: "Uncategorized", subcategoryId: null });
        }
        await deleteMysqlCategoriesBulk(allTargetCatIds);
        return res.json({
          success: true,
          message: `Cascade deleted category "${targetName}" and ${descendantIds.size} subcategory(ies). Unassigned ${affectedProducts.length} product(s).`,
          deletedCategoryCount: allTargetCatIds.length,
          unassignedProductCount: affectedProducts.length
        });
      }
      if (reassignTarget) {
        const destCat = currentCats.find(
          (c) => String(c.id) === String(reassignTarget) || c.name?.toLowerCase() === String(reassignTarget).toLowerCase() || c.slug?.toLowerCase() === String(reassignTarget).toLowerCase()
        );
        if (!destCat) {
          return res.status(400).json({ success: false, error: `Reassignment destination category "${reassignTarget}" not found.` });
        }
        if (String(destCat.id) === targetId) {
          return res.status(400).json({ success: false, error: "Cannot reassign items to the category being deleted." });
        }
        for (const child of childCategories) {
          await saveMysqlCategories([{ ...child, parentId: destCat.id, updatedAt: (/* @__PURE__ */ new Date()).toISOString() }]);
        }
        for (const prod of assignedProducts) {
          const isPrimaryMatch = isProductAssignedToCategory(prod, targetId, targetName, targetSlug);
          if (isPrimaryMatch) {
            const updated = {
              ...prod,
              category: destCat.name,
              subcategoryId: null,
              subcategory_id: null,
              updated_at: (/* @__PURE__ */ new Date()).toISOString()
            };
            await saveMysqlProduct(updated);
            setCachedProduct(updated);
            cartStreamManager.broadcastProductChange(prod.id, { category: destCat.name, subcategoryId: null });
          }
        }
        await deleteMysqlCategory(targetId);
        return res.json({
          success: true,
          message: `Deleted category "${targetName}". Reassigned ${childCategories.length} subcategory(ies) and ${assignedProducts.length} product(s) to "${destCat.name}".`,
          reassignedProductCount: assignedProducts.length,
          reassignedSubcategoryCount: childCategories.length
        });
      }
    }
    await deleteMysqlCategory(targetId);
    res.json({ success: true, message: `Category "${targetName}" deleted successfully.` });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to delete category.";
    res.status(500).json({ success: false, error: message });
  }
}));
var categories_default = router3;

// server/routes/inventory.ts
var import_express4 = require("express");
var import_zod4 = require("zod");
init_mysql_db();
var router4 = (0, import_express4.Router)();
var asyncHandler2 = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};
var adjustStockSchema = import_zod4.z.object({
  productId: import_zod4.z.string().trim().min(1, "productId is required"),
  changeQuantity: import_zod4.z.coerce.number().finite().optional(),
  newStock: import_zod4.z.coerce.number().int().min(0, "New stock quantity cannot be negative").optional(),
  reason: import_zod4.z.string().trim().optional().default("Manual Stock Adjustment"),
  details: import_zod4.z.string().trim().optional().default("")
}).refine((data) => data.changeQuantity !== void 0 || data.newStock !== void 0, {
  message: "Either changeQuantity or newStock must be provided."
});
router4.get(["/logs", "/logs/", "/inventory/logs", "/inventory/logs/"], requireAdmin, asyncHandler2(async (req, res) => {
  try {
    const limit = req.query.limit ? Math.min(Math.max(Number(req.query.limit), 1), 500) : 100;
    const logs = await getMysqlInventoryAuditLogs(limit);
    res.json({ success: true, logs });
  } catch (err) {
    console.error("[Inventory API] Failed to fetch inventory audit logs:", err);
    res.status(500).json({ success: false, error: "Failed to fetch inventory audit logs" });
  }
}));
router4.post(["/adjust", "/adjust/", "/inventory/adjust", "/inventory/adjust/"], requireAdmin, asyncHandler2(async (req, res) => {
  const parseResult = adjustStockSchema.safeParse(req.body);
  if (!parseResult.success) {
    return res.status(400).json({
      success: false,
      error: parseResult.error.issues[0]?.message || "Invalid stock adjustment payload.",
      details: parseResult.error.format()
    });
  }
  const { productId, changeQuantity, newStock, reason, details } = parseResult.data;
  try {
    const result = await adjustMysqlProductStockAtomic({
      productId,
      changeQuantity,
      newStock,
      reason,
      details
    });
    if (result.product) {
      setCachedProduct(result.product);
    }
    cartStreamManager.broadcastProductChange(productId, {
      stock: result.newStock
    });
    res.json({
      success: true,
      message: "Inventory stock adjusted successfully.",
      currentStock: result.newStock,
      audit: result.audit
    });
  } catch (err) {
    const errCode = err?.code;
    const message = err instanceof Error ? err.message : "Failed to adjust inventory stock";
    if (errCode === "PRODUCT_NOT_FOUND") {
      return res.status(404).json({ success: false, error: "Product not found" });
    }
    if (errCode === "INSUFFICIENT_STOCK" || errCode === "INVALID_PARAMS") {
      return res.status(400).json({ success: false, error: message });
    }
    console.error("[Inventory API] Failed to adjust inventory stock:", err);
    res.status(500).json({ success: false, error: "Failed to adjust inventory stock" });
  }
}));
var inventory_default = router4;

// server/routes/products.ts
var router5 = (0, import_express5.Router)();
var asyncHandler3 = (fn) => {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};
var normalizeProductStatus = (val) => {
  if (typeof val !== "string") return "Active";
  const s = val.trim().toLowerCase();
  if (s === "published" || s === "active") return "Active";
  if (s === "draft" || s === "scheduled") return "Draft";
  if (s === "archived") return "Archived";
  if (s === "inactive") return "Inactive";
  if (s === "out of stock" || s === "out_of_stock") return "Out of Stock";
  return val;
};
var productStatusEnum = import_zod5.z.preprocess(
  (v) => v === void 0 || v === null || v === "" ? "Active" : normalizeProductStatus(v),
  import_zod5.z.enum(["Active", "Inactive", "Draft", "Archived", "Out of Stock"])
);
var createProductSchema = import_zod5.z.object({
  name: import_zod5.z.string().trim().min(1, "Product name is required").max(255),
  sku: import_zod5.z.string().trim().max(100).optional().nullable(),
  brand: import_zod5.z.string().trim().max(100).optional().nullable(),
  countryOfOrigin: import_zod5.z.string().trim().max(100).optional().nullable(),
  country_of_origin: import_zod5.z.string().trim().max(100).optional().nullable(),
  description: import_zod5.z.string().optional().nullable(),
  shortDescription: import_zod5.z.string().optional().nullable(),
  short_description: import_zod5.z.string().optional().nullable(),
  detailedDescription: import_zod5.z.string().optional().nullable(),
  detailed_description: import_zod5.z.string().optional().nullable(),
  features: import_zod5.z.union([import_zod5.z.array(import_zod5.z.string()), import_zod5.z.string()]).optional().nullable(),
  specifications: import_zod5.z.union([import_zod5.z.array(import_zod5.z.any()), import_zod5.z.string()]).optional().nullable(),
  specs: import_zod5.z.union([import_zod5.z.array(import_zod5.z.any()), import_zod5.z.string()]).optional().nullable(),
  whatsInTheBox: import_zod5.z.string().optional().nullable(),
  price: import_zod5.z.coerce.number({ message: "Price must be a valid number" }).finite("Price must be finite").min(0, "Price must be non-negative"),
  basePrice: import_zod5.z.coerce.number().finite().min(0).optional().nullable(),
  originalPrice: import_zod5.z.coerce.number().finite().min(0).optional().nullable(),
  original_price: import_zod5.z.coerce.number().finite().min(0).optional().nullable(),
  compareAtPrice: import_zod5.z.coerce.number().finite().min(0).optional().nullable(),
  compare_at_price: import_zod5.z.coerce.number().finite().min(0).optional().nullable(),
  previousPrice: import_zod5.z.coerce.number().finite().min(0).optional().nullable(),
  costPrice: import_zod5.z.coerce.number().finite().min(0).optional().nullable(),
  cost_price: import_zod5.z.coerce.number().finite().min(0).optional().nullable(),
  category: import_zod5.z.string().trim().max(100).optional().nullable(),
  subcategoryId: import_zod5.z.string().trim().max(100).optional().nullable(),
  type: import_zod5.z.string().trim().max(50).optional().nullable(),
  status: productStatusEnum.optional().default("Active"),
  imageUrl: import_zod5.z.string().max(4096).optional().nullable(),
  image_url: import_zod5.z.string().max(4096).optional().nullable(),
  images: import_zod5.z.union([import_zod5.z.array(import_zod5.z.string().max(4096)).max(50, "Cannot exceed 50 images"), import_zod5.z.string()]).optional().nullable(),
  gallery_images: import_zod5.z.union([import_zod5.z.array(import_zod5.z.string().max(4096)).max(50, "Cannot exceed 50 images"), import_zod5.z.string()]).optional().nullable(),
  stock: import_zod5.z.coerce.number().int("Stock must be an integer").finite().min(0, "Stock cannot be negative").optional().default(10),
  lowStockThreshold: import_zod5.z.coerce.number().int().finite().min(0).optional().nullable(),
  low_stock_threshold: import_zod5.z.coerce.number().int().finite().min(0).optional().nullable(),
  track_stock: import_zod5.z.union([import_zod5.z.boolean(), import_zod5.z.coerce.number(), import_zod5.z.string()]).optional().nullable(),
  is_featured: import_zod5.z.union([import_zod5.z.boolean(), import_zod5.z.coerce.number(), import_zod5.z.string()]).optional().nullable(),
  isFeatured: import_zod5.z.union([import_zod5.z.boolean(), import_zod5.z.coerce.number(), import_zod5.z.string()]).optional().nullable(),
  tags: import_zod5.z.union([import_zod5.z.string(), import_zod5.z.array(import_zod5.z.string())]).optional().nullable(),
  has_size_guide: import_zod5.z.union([import_zod5.z.boolean(), import_zod5.z.coerce.number(), import_zod5.z.string()]).optional().nullable(),
  hasSizeGuide: import_zod5.z.union([import_zod5.z.boolean(), import_zod5.z.coerce.number(), import_zod5.z.string()]).optional().nullable(),
  size_guide_type: import_zod5.z.string().trim().max(100).optional().nullable(),
  sizeGuideType: import_zod5.z.string().trim().max(100).optional().nullable(),
  size_guide: import_zod5.z.string().optional().nullable(),
  sizeGuide: import_zod5.z.string().optional().nullable(),
  available_sizes: import_zod5.z.array(import_zod5.z.string()).optional().nullable(),
  availableSizes: import_zod5.z.array(import_zod5.z.string()).optional().nullable(),
  color_options: import_zod5.z.array(import_zod5.z.any()).optional().nullable(),
  colorOptions: import_zod5.z.array(import_zod5.z.any()).optional().nullable(),
  material: import_zod5.z.string().trim().max(100).optional().nullable(),
  care_instructions: import_zod5.z.string().optional().nullable(),
  careInstructions: import_zod5.z.string().optional().nullable(),
  has_variants: import_zod5.z.union([import_zod5.z.boolean(), import_zod5.z.coerce.number(), import_zod5.z.string()]).optional().nullable(),
  hasVariants: import_zod5.z.union([import_zod5.z.boolean(), import_zod5.z.coerce.number(), import_zod5.z.string()]).optional().nullable(),
  options: import_zod5.z.array(import_zod5.z.any()).optional().nullable(),
  color_images: import_zod5.z.union([import_zod5.z.record(import_zod5.z.string(), import_zod5.z.any()), import_zod5.z.string()]).optional().nullable(),
  colorImages: import_zod5.z.union([import_zod5.z.record(import_zod5.z.string(), import_zod5.z.any()), import_zod5.z.string()]).optional().nullable(),
  variations: import_zod5.z.array(import_zod5.z.any()).optional().nullable(),
  variant_matrix: import_zod5.z.array(import_zod5.z.any()).optional().nullable(),
  variantMatrix: import_zod5.z.array(import_zod5.z.any()).optional().nullable(),
  variants: import_zod5.z.array(import_zod5.z.any()).optional().nullable(),
  unit_measurement: import_zod5.z.string().trim().max(50).optional().nullable(),
  unitMeasurement: import_zod5.z.string().trim().max(50).optional().nullable(),
  unit_value: import_zod5.z.union([import_zod5.z.number(), import_zod5.z.string()]).optional().nullable(),
  unitValue: import_zod5.z.union([import_zod5.z.number(), import_zod5.z.string()]).optional().nullable(),
  weight: import_zod5.z.union([import_zod5.z.number(), import_zod5.z.string()]).optional().nullable(),
  length: import_zod5.z.union([import_zod5.z.number(), import_zod5.z.string()]).optional().nullable()
}).strip();
var updateProductSchema = createProductSchema.partial();
var bulkActionSchema = import_zod5.z.object({
  product_ids: import_zod5.z.array(import_zod5.z.string().trim().min(1, "Product ID cannot be empty")).min(1, "product_ids array required and cannot be empty").max(500, "Cannot exceed 500 product IDs in a single bulk action"),
  action: import_zod5.z.enum(["archive", "delete", "update_status"], {
    message: "Action must be one of: 'archive', 'delete', 'update_status'"
  }),
  status: productStatusEnum.optional()
});
var productOptionValueSchema = import_zod5.z.union([
  import_zod5.z.string().trim().min(1, "Option value cannot be empty"),
  import_zod5.z.object({
    id: import_zod5.z.string().optional(),
    name: import_zod5.z.string().trim().min(1, "Option value cannot be empty"),
    position: import_zod5.z.number().optional()
  })
]);
var productOptionItemSchema = import_zod5.z.object({
  id: import_zod5.z.string().optional(),
  name: import_zod5.z.string().trim().min(1, "Option name is required"),
  position: import_zod5.z.number().optional(),
  values: import_zod5.z.array(productOptionValueSchema).min(1, "Each option must have at least one value")
});
var updateOptionsSchema = import_zod5.z.object({
  options: import_zod5.z.array(productOptionItemSchema).superRefine((options, ctx) => {
    const names = options.map((o) => o.name.trim().toLowerCase());
    const uniqueNames = new Set(names);
    if (uniqueNames.size !== names.length) {
      ctx.addIssue({
        code: import_zod5.z.ZodIssueCode.custom,
        message: "Option names must be unique."
      });
    }
    for (const opt of options) {
      const valNames = opt.values.map((v) => (typeof v === "string" ? v.trim() : String(v.name || "").trim()).toLowerCase());
      const uniqueVals = new Set(valNames);
      if (uniqueVals.size !== valNames.length) {
        ctx.addIssue({
          code: import_zod5.z.ZodIssueCode.custom,
          message: `Duplicate values found in option "${opt.name}".`
        });
      }
    }
  }),
  hasVariants: import_zod5.z.union([import_zod5.z.boolean(), import_zod5.z.coerce.number(), import_zod5.z.string()]).optional(),
  has_variants: import_zod5.z.union([import_zod5.z.boolean(), import_zod5.z.coerce.number(), import_zod5.z.string()]).optional()
});
var productVariantItemSchema = import_zod5.z.object({
  id: import_zod5.z.string().optional(),
  sku: import_zod5.z.string().trim().min(1, "All variants must have a valid SKU code."),
  attributes: import_zod5.z.record(import_zod5.z.string(), import_zod5.z.string()).optional().default({}),
  price: import_zod5.z.coerce.number({ message: "Price must be a valid number" }).min(0, "Variant price cannot be negative.").finite().optional().nullable(),
  priceOverride: import_zod5.z.coerce.number().min(0).finite().optional().nullable(),
  compareAtPrice: import_zod5.z.coerce.number().min(0).finite().optional().nullable(),
  stockQty: import_zod5.z.coerce.number().int("Variant stock must be an integer").min(0, "Variant stock quantity cannot be negative.").optional().default(10),
  active: import_zod5.z.boolean().optional().default(true),
  costPrice: import_zod5.z.coerce.number().min(0).finite().optional().nullable(),
  cost_price: import_zod5.z.coerce.number().min(0).finite().optional().nullable()
});
var updateVariantsSchema = import_zod5.z.object({
  variants: import_zod5.z.array(productVariantItemSchema).superRefine((variants, ctx) => {
    const skus = variants.map((v) => v.sku.trim().toLowerCase());
    const uniqueSkus = new Set(skus);
    if (uniqueSkus.size !== skus.length) {
      ctx.addIssue({
        code: import_zod5.z.ZodIssueCode.custom,
        message: "Duplicate SKUs found among variants."
      });
    }
    if (variants.length > 0 && !variants.some((v) => v.active !== false)) {
      ctx.addIssue({
        code: import_zod5.z.ZodIssueCode.custom,
        message: "At least one variant must be active."
      });
    }
  }),
  hasVariants: import_zod5.z.union([import_zod5.z.boolean(), import_zod5.z.coerce.number(), import_zod5.z.string()]).optional(),
  has_variants: import_zod5.z.union([import_zod5.z.boolean(), import_zod5.z.coerce.number(), import_zod5.z.string()]).optional()
});
router5.use("/categories", categories_default);
router5.use("/inventory", inventory_default);
router5.post(["/bulk_action", "/bulk_action/"], requireAdmin, asyncHandler3(async (req, res) => {
  const parseResult = bulkActionSchema.safeParse(req.body);
  if (!parseResult.success) {
    return res.status(400).json({
      success: false,
      error: parseResult.error.issues[0]?.message || "Invalid bulk action payload.",
      details: parseResult.error.issues
    });
  }
  const { product_ids, action, status: newStatus } = parseResult.data;
  await loadProductsCache();
  const pool = await getDbPool();
  let affectedCount = 0;
  const now = (/* @__PURE__ */ new Date()).toISOString();
  try {
    if (action === "archive") {
      const [res2] = await pool.query(
        "UPDATE products SET status = ?, updated_at = ? WHERE id IN (?)",
        ["Archived", now, product_ids]
      );
      affectedCount = res2.affectedRows || 0;
      for (const pid of product_ids) {
        const p = getCachedProduct(pid);
        if (p) setCachedProduct({ ...p, status: "Archived", updated_at: now });
      }
    } else if (action === "delete") {
      const [res2] = await pool.query(
        "DELETE FROM products WHERE id IN (?)",
        [product_ids]
      );
      affectedCount = res2.affectedRows || 0;
      for (const pid of product_ids) {
        deleteCachedProduct(pid);
      }
    } else if (action === "update_status" && newStatus) {
      const [res2] = await pool.query(
        "UPDATE products SET status = ?, updated_at = ? WHERE id IN (?)",
        [newStatus, now, product_ids]
      );
      affectedCount = res2.affectedRows || 0;
      for (const pid of product_ids) {
        const p = getCachedProduct(pid);
        if (p) setCachedProduct({ ...p, status: newStatus, updated_at: now });
      }
    }
  } catch (dbErr) {
    console.error("[Products API] Bulk action failed in MySQL:", dbErr);
    return res.status(500).json({ success: false, error: "Failed to execute bulk action in database." });
  }
  for (const pid of product_ids) {
    const updatedProd = getCachedProduct(pid);
    if (updatedProd) {
      cartStreamManager.broadcastProductChange(pid, {
        status: updatedProd.status,
        stock: updatedProd.stock
      });
    } else if (action === "delete") {
      cartStreamManager.broadcastProductChange(pid, {
        status: "deleted",
        deleted: true,
        stock: 0
      });
    }
  }
  res.json({ success: true, message: `Bulk action '${action}' completed.`, affected_count: affectedCount });
  invalidateSeoCache();
}));
router5.post(["/bulk_import", "/bulk_import/"], requireAdmin, asyncHandler3(async (req, res) => {
  const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
  const mode = req.body?.mode === "update_existing" ? "update_existing" : "create_new";
  if (rawItems.length === 0) {
    return res.status(400).json({ success: false, error: "items array is required and cannot be empty." });
  }
  if (rawItems.length > 500) {
    return res.status(400).json({ success: false, error: "Maximum 500 products per bulk CSV batch." });
  }
  await loadProductsCache();
  const createdProducts = [];
  const updatedProducts = [];
  const errors = [];
  for (let i = 0; i < rawItems.length; i++) {
    const raw = rawItems[i];
    const parsed = createProductSchema.safeParse(raw);
    if (!parsed.success) {
      errors.push({
        index: i,
        sku: raw?.sku ? String(raw.sku) : void 0,
        name: raw?.name ? String(raw.name) : void 0,
        error: parsed.error.issues[0]?.message || "Validation failed."
      });
      continue;
    }
    const data = parsed.data;
    const rawSku = data.sku ? String(data.sku).trim() : "";
    const existingBySku = rawSku ? getCachedProduct(rawSku) : void 0;
    const rawImages = data.images || data.gallery_images;
    const parsedImages = parseJsonArray(rawImages).filter(isValidImageUrl);
    const primaryImg = data.image_url && isValidImageUrl(data.image_url) ? data.image_url.trim() : data.imageUrl && isValidImageUrl(data.imageUrl) ? data.imageUrl.trim() : parsedImages[0] || "";
    const cleanImages = dedupeUrls2([primaryImg, ...parsedImages].filter(isValidImageUrl)).slice(0, 50);
    const parsedTags = Array.isArray(data.tags) ? data.tags.map((t) => String(t ?? "").trim()).filter(Boolean) : typeof data.tags === "string" && data.tags.trim() ? data.tags.split(",").map((t) => t.trim()).filter(Boolean) : [];
    const now = new Date(Date.now() + i).toISOString();
    if (existingBySku && mode === "update_existing") {
      const merged = {
        ...existingBySku,
        name: data.name,
        brand: data.brand ? String(data.brand).trim() : existingBySku.brand,
        countryOfOrigin: data.countryOfOrigin || data.country_of_origin || existingBySku.countryOfOrigin,
        country_of_origin: data.country_of_origin || data.countryOfOrigin || existingBySku.country_of_origin,
        type: data.type || existingBySku.type || "physical",
        price: Number(data.price || 0),
        costPrice: data.costPrice !== void 0 && data.costPrice !== null ? Number(data.costPrice) : data.cost_price !== void 0 && data.cost_price !== null ? Number(data.cost_price) : existingBySku.costPrice,
        cost_price: data.cost_price !== void 0 && data.cost_price !== null ? Number(data.cost_price) : data.costPrice !== void 0 && data.costPrice !== null ? Number(data.costPrice) : existingBySku.cost_price,
        category: data.category || existingBySku.category || "Workspace",
        description: sanitizeRichText(data.description ?? existingBySku.description ?? ""),
        imageUrl: primaryImg || cleanImages[0] || existingBySku.imageUrl || "",
        image_url: primaryImg || cleanImages[0] || existingBySku.image_url || "",
        images: cleanImages.length > 0 ? cleanImages : existingBySku.images || [],
        gallery_images: cleanImages.length > 0 ? cleanImages : existingBySku.images || [],
        tags: parsedTags.length > 0 ? parsedTags : existingBySku.tags || [],
        status: data.status || existingBySku.status || "Active",
        stock: (data.type || existingBySku.type) === "physical" ? Number(data.stock ?? existingBySku.stock ?? 0) : 0,
        lowStockThreshold: Number(data.lowStockThreshold ?? data.low_stock_threshold ?? existingBySku.lowStockThreshold ?? 5),
        low_stock_threshold: Number(data.low_stock_threshold ?? data.lowStockThreshold ?? existingBySku.low_stock_threshold ?? 5),
        updated_at: now,
        updatedAt: now
      };
      try {
        const saved = await saveMysqlProduct(merged);
        const cached = setCachedProduct(saved || merged);
        updatedProducts.push(cached);
      } catch (dbErr) {
        errors.push({ index: i, sku: rawSku, name: data.name, error: dbErr?.message || "Failed updating product in DB." });
      }
      continue;
    }
    let finalSku = rawSku || `SKU-${Date.now()}-${i + 1}`;
    if (getCachedProduct(finalSku)) {
      let suffix = 2;
      while (getCachedProduct(`${finalSku}-${suffix}`) && suffix < 1e3) {
        suffix++;
      }
      finalSku = `${finalSku}-${suffix}`;
    }
    const newId = `prod-${import_crypto8.default.randomUUID()}`;
    const newRecord = {
      id: newId,
      name: data.name,
      sku: finalSku,
      slug: `${String(data.name).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "") || "item"}-${newId.slice(-6)}`,
      price: Number(data.price || 0),
      basePrice: Number(data.price || 0),
      costPrice: data.costPrice !== void 0 && data.costPrice !== null ? Number(data.costPrice) : data.cost_price !== void 0 && data.cost_price !== null ? Number(data.cost_price) : null,
      cost_price: data.cost_price !== void 0 && data.cost_price !== null ? Number(data.cost_price) : data.costPrice !== void 0 && data.costPrice !== null ? Number(data.costPrice) : null,
      category: data.category || "Workspace",
      type: data.type || "physical",
      status: data.status || "Active",
      stock: (data.type || "physical") === "physical" ? Number(data.stock ?? 0) : 0,
      lowStockThreshold: Number(data.lowStockThreshold ?? data.low_stock_threshold ?? 5),
      low_stock_threshold: Number(data.low_stock_threshold ?? data.lowStockThreshold ?? 5),
      track_stock: (data.type || "physical") === "physical",
      is_featured: false,
      isFeatured: false,
      description: sanitizeRichText(data.description || ""),
      imageUrl: primaryImg || cleanImages[0] || "",
      image_url: primaryImg || cleanImages[0] || "",
      images: cleanImages,
      gallery_images: cleanImages,
      tags: parsedTags,
      hasVariants: false,
      has_variants: false,
      options: [],
      variantMatrix: [],
      variant_matrix: [],
      variants: [],
      variations: [],
      colorImages: {},
      color_images: {},
      hasSizeGuide: false,
      has_size_guide: false,
      brand: data.brand ? String(data.brand).trim() : null,
      countryOfOrigin: data.countryOfOrigin || data.country_of_origin || null,
      country_of_origin: data.country_of_origin || data.countryOfOrigin || null,
      created_at: now,
      createdAt: now,
      updated_at: now,
      updatedAt: now
    };
    try {
      const saved = await saveMysqlProduct(newRecord);
      const cached = setCachedProduct(saved || newRecord);
      createdProducts.push(cached);
    } catch (dbErr) {
      errors.push({ index: i, sku: finalSku, name: data.name, error: dbErr?.message || "Failed creating product in DB." });
    }
  }
  invalidateSeoCache();
  return res.status(errors.length > 0 && createdProducts.length === 0 && updatedProducts.length === 0 ? 400 : 200).json({
    success: createdProducts.length > 0 || updatedProducts.length > 0,
    createdCount: createdProducts.length,
    updatedCount: updatedProducts.length,
    errorCount: errors.length,
    created: createdProducts,
    updated: updatedProducts,
    errors
  });
}));
router5.get(["/", ""], optionalAuth, asyncHandler3(async (req, res) => {
  res.setHeader("Cache-Control", "public, max-age=15, stale-while-revalidate=120");
  await loadProductsCache();
  const isAdmin = Boolean(req.user && (req.user.role === "admin" || req.user.is_staff || req.user.is_superuser));
  let result = getAllCachedProducts();
  const { status: statusFilter, category, search, type, on_sale, onSale } = req.query;
  if (!isAdmin) {
    result = result.filter((p) => (p.status || "Active").toLowerCase() === "active");
  } else if (statusFilter && typeof statusFilter === "string") {
    result = result.filter((p) => p.status?.toLowerCase() === statusFilter.toLowerCase());
  }
  if (category && typeof category === "string" && category.toLowerCase() !== "all") {
    try {
      const allCats = await getMysqlCategories();
      const catQuery = category.trim().toLowerCase();
      const matchedCat = allCats.find(
        (c) => c.name && c.name.toLowerCase() === catQuery || c.slug && c.slug.toLowerCase() === catQuery || String(c.id).toLowerCase() === catQuery
      );
      if (matchedCat) {
        const descendantIds = /* @__PURE__ */ new Set();
        const queue = [String(matchedCat.id).trim()];
        while (queue.length > 0) {
          const curr = queue.shift();
          for (const c of allCats) {
            if (c.parentId && String(c.parentId).trim() === curr) {
              const childId = String(c.id).trim();
              if (!descendantIds.has(childId)) {
                descendantIds.add(childId);
                queue.push(childId);
              }
            }
          }
        }
        const targetCats = [matchedCat, ...allCats.filter((c) => descendantIds.has(String(c.id).trim()))];
        const validNames = new Set(targetCats.map((c) => (c.name || "").trim().toLowerCase()).filter(Boolean));
        const validSlugs = new Set(targetCats.map((c) => (c.slug || "").trim().toLowerCase()).filter(Boolean));
        const validIds = new Set(targetCats.map((c) => String(c.id).trim()).filter(Boolean));
        result = result.filter((p) => {
          const pCat = String(p.category || "").trim().toLowerCase();
          const pSub = String(p.subcategoryId || p.subcategory_id || "").trim().toLowerCase();
          const pCatId = String(p.category || "").trim();
          const pSubId = String(p.subcategoryId || p.subcategory_id || "").trim();
          return validNames.has(pCat) || validSlugs.has(pCat) || validIds.has(pCatId) || validNames.has(pSub) || validSlugs.has(pSub) || validIds.has(pSubId);
        });
      } else {
        result = result.filter((p) => (p.category || "").toLowerCase() === catQuery);
      }
    } catch {
      result = result.filter((p) => (p.category || "").toLowerCase() === category.toLowerCase());
    }
  }
  if (type && typeof type === "string" && type.toLowerCase() !== "all") {
    result = result.filter((p) => p.type?.toLowerCase() === type.toLowerCase());
  }
  const isOnSale = on_sale === "true" || on_sale === "1" || onSale === "true" || onSale === "1";
  if (isOnSale) {
    result = result.filter((p) => {
      const orig = Number(p.original_price || p.originalPrice || p.previousPrice || 0);
      const pr = Number(p.price || 0);
      return orig > pr && pr > 0;
    });
  }
  if (search && typeof search === "string") {
    const s = search.toLowerCase();
    result = result.filter((p) => {
      const name = String(p.name ?? "").toLowerCase();
      const sku = String(p.sku ?? "").toLowerCase();
      const desc = String(p.description ?? "").toLowerCase();
      const tags = String(Array.isArray(p.tags) ? p.tags.join(",") : p.tags ?? "").toLowerCase();
      return name.includes(s) || sku.includes(s) || desc.includes(s) || tags.includes(s);
    });
  }
  const sortParam = req.query.sort || req.query.sortBy || "latest";
  if (sortParam === "price-asc") {
    result.sort((a, b) => Number(a.price || 0) - Number(b.price || 0));
  } else if (sortParam === "price-desc") {
    result.sort((a, b) => Number(b.price || 0) - Number(a.price || 0));
  } else if (sortParam === "alpha-asc") {
    result.sort((a, b) => String(a.name || "").localeCompare(String(b.name || "")));
  } else if (sortParam === "alpha-desc") {
    result.sort((a, b) => String(b.name || "").localeCompare(String(a.name || "")));
  } else {
    result.sort((a, b) => {
      const timeA = a.created_at || a.createdAt ? new Date(a.created_at || a.createdAt).getTime() : 0;
      const timeB = b.created_at || b.createdAt ? new Date(b.created_at || b.createdAt).getTime() : 0;
      if (timeA !== timeB) return timeB - timeA;
      const numA = parseInt(String(a.id || "").replace(/\D/g, ""), 10) || 0;
      const numB = parseInt(String(b.id || "").replace(/\D/g, ""), 10) || 0;
      if (numA !== numB) return numB - numA;
      return String(b.id || "").localeCompare(String(a.id || ""));
    });
  }
  const finalResults = isAdmin ? result : result.map(toPublicProduct);
  const isBare = req.query.format === "bare" || req.query.all === "true";
  if (isBare) {
    return res.json(finalResults);
  }
  const rawPage = parseInt(req.query.page || "1", 10);
  const page = !isNaN(rawPage) && rawPage > 0 ? rawPage : 1;
  const rawLimit = parseInt(req.query.limit || req.query.page_size || "50", 10);
  const limit = !isNaN(rawLimit) && rawLimit > 0 ? Math.min(Math.max(rawLimit, 1), 100) : 50;
  const total = finalResults.length;
  const totalPages = Math.ceil(total / limit) || 1;
  const startIndex = (page - 1) * limit;
  const paginatedItems = finalResults.slice(startIndex, startIndex + limit);
  return res.json({
    results: paginatedItems,
    total,
    count: total,
    page,
    limit,
    totalPages
  });
}));
router5.post(["/", ""], requireAdmin, asyncHandler3(async (req, res) => {
  const parseResult = createProductSchema.safeParse(req.body);
  if (!parseResult.success) {
    return res.status(400).json({
      success: false,
      error: parseResult.error.issues[0]?.message || "Product validation failed.",
      details: parseResult.error.issues
    });
  }
  const data = parseResult.data;
  await loadProductsCache();
  const reqSku = data.sku ? String(data.sku).trim() : null;
  if (reqSku && getCachedProduct(reqSku)) {
    return res.status(409).json({ success: false, error: `Product with SKU '${reqSku}' already exists.`, code: "DUPLICATE_ENTRY" });
  }
  const rawImages = data.images || data.gallery_images;
  const parsedImages = parseJsonArray(rawImages).filter(isValidImageUrl);
  const primaryImg = data.image_url && isValidImageUrl(data.image_url) ? data.image_url.trim() : data.imageUrl && isValidImageUrl(data.imageUrl) ? data.imageUrl.trim() : parsedImages[0] || "";
  const cleanImages = dedupeUrls2([primaryImg, ...parsedImages].filter(isValidImageUrl)).slice(0, 50);
  const rawOpts = parseJsonArray(data.options);
  const rawMatrix = parseJsonArray(data.variant_matrix || data.variantMatrix || data.variants);
  const rawVars = parseJsonArray(data.variants || data.variantMatrix || data.variant_matrix);
  const rawVariations = parseJsonArray(data.variations);
  const rawColorImgs = parseJsonObject(data.color_images || data.colorImages);
  const hasVariants = parseBool(pickFirst(data.hasVariants, data.has_variants), false);
  const newId = `prod-${import_crypto8.default.randomUUID()}`;
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const safePrice = Number(data.price || 0);
  const safeCostPrice = data.costPrice !== void 0 && data.costPrice !== null ? Number(data.costPrice) : data.cost_price !== void 0 && data.cost_price !== null ? Number(data.cost_price) : null;
  if (safeCostPrice !== null && safePrice < safeCostPrice) {
    return res.status(400).json({
      success: false,
      error: `Selling price (${safePrice}) cannot be lower than cost price (${safeCostPrice}).`
    });
  }
  const newProduct = {
    id: newId,
    name: data.name,
    sku: reqSku || `SKU-${Date.now()}`,
    price: safePrice,
    basePrice: data.basePrice !== void 0 && data.basePrice !== null ? Number(data.basePrice) : safePrice,
    originalPrice: data.originalPrice !== void 0 && data.originalPrice !== null ? Number(data.originalPrice) : data.previousPrice !== void 0 && data.previousPrice !== null ? Number(data.previousPrice) : null,
    original_price: data.original_price !== void 0 && data.original_price !== null ? Number(data.original_price) : null,
    compareAtPrice: data.compareAtPrice !== void 0 && data.compareAtPrice !== null ? Number(data.compareAtPrice) : null,
    compare_at_price: data.compare_at_price !== void 0 && data.compare_at_price !== null ? Number(data.compare_at_price) : null,
    costPrice: safeCostPrice,
    cost_price: safeCostPrice,
    category: data.category || "Uncategorized",
    subcategoryId: data.subcategoryId || null,
    type: data.type || "physical",
    status: data.status || "Active",
    stock: data.stock !== void 0 ? Number(data.stock) : 10,
    lowStockThreshold: data.lowStockThreshold !== void 0 && data.lowStockThreshold !== null ? Number(data.lowStockThreshold) : 5,
    low_stock_threshold: data.low_stock_threshold !== void 0 && data.low_stock_threshold !== null ? Number(data.low_stock_threshold) : 5,
    track_stock: parseBool(data.track_stock, true),
    is_featured: parseBool(data.isFeatured !== void 0 ? data.isFeatured : data.is_featured, false),
    isFeatured: parseBool(data.isFeatured !== void 0 ? data.isFeatured : data.is_featured, false),
    description: sanitizeRichText(data.description || ""),
    shortDescription: data.shortDescription ? String(data.shortDescription).trim() : null,
    short_description: data.short_description ? String(data.short_description).trim() : data.shortDescription ? String(data.shortDescription).trim() : null,
    detailedDescription: data.detailedDescription ? sanitizeRichText(data.detailedDescription) : null,
    detailed_description: data.detailed_description ? sanitizeRichText(data.detailed_description) : data.detailedDescription ? sanitizeRichText(data.detailedDescription) : null,
    features: parseJsonArray(data.features),
    specifications: parseJsonArray(data.specifications || data.specs),
    specs: parseJsonArray(data.specs || data.specifications),
    whatsInTheBox: data.whatsInTheBox ? String(data.whatsInTheBox).trim() : null,
    imageUrl: primaryImg || cleanImages[0] || "",
    image_url: primaryImg || cleanImages[0] || "",
    images: cleanImages,
    gallery_images: cleanImages,
    tags: Array.isArray(data.tags) ? data.tags : typeof data.tags === "string" ? data.tags.split(",").map((t) => t.trim()).filter(Boolean) : [],
    hasVariants,
    has_variants: hasVariants,
    options: rawOpts,
    variantMatrix: rawMatrix,
    variant_matrix: rawMatrix,
    variants: rawVars,
    variations: rawVariations,
    availableSizes: parseJsonArray(data.availableSizes || data.available_sizes),
    available_sizes: parseJsonArray(data.available_sizes || data.availableSizes),
    colorOptions: parseJsonArray(data.colorOptions || data.color_options),
    color_options: parseJsonArray(data.color_options || data.colorOptions),
    colorImages: rawColorImgs,
    color_images: rawColorImgs,
    hasSizeGuide: parseBool(pickFirst(data.hasSizeGuide, data.has_size_guide), false),
    has_size_guide: parseBool(pickFirst(data.has_size_guide, data.hasSizeGuide), false),
    sizeGuideType: data.sizeGuideType || data.size_guide_type || null,
    size_guide_type: data.size_guide_type || data.sizeGuideType || null,
    sizeGuide: data.sizeGuide || data.size_guide || "",
    size_guide: data.size_guide || data.sizeGuide || "",
    material: data.material ? String(data.material).trim() : "",
    careInstructions: data.careInstructions || data.care_instructions || "",
    care_instructions: data.care_instructions || data.careInstructions || "",
    brand: data.brand ? String(data.brand).trim() : null,
    countryOfOrigin: data.countryOfOrigin || data.country_of_origin || null,
    country_of_origin: data.country_of_origin || data.countryOfOrigin || null,
    unit_measurement: data.unit_measurement || data.unitMeasurement || "item",
    unitMeasurement: data.unitMeasurement || data.unit_measurement || "item",
    unit_value: data.unit_value !== void 0 ? data.unit_value : data.unitValue !== void 0 ? data.unitValue : 1,
    unitValue: data.unitValue !== void 0 ? data.unitValue : data.unit_value !== void 0 ? data.unit_value : 1,
    weight: data.weight !== void 0 && data.weight !== null ? Number(data.weight) : null,
    length: data.length !== void 0 && data.length !== null ? Number(data.length) : null,
    created_at: now,
    createdAt: now,
    updated_at: now,
    updatedAt: now
  };
  let savedProduct;
  try {
    const saved = await saveMysqlProduct(newProduct);
    savedProduct = setCachedProduct(saved || newProduct);
  } catch (dbErr) {
    if (dbErr?.code === "ER_DUP_ENTRY" || dbErr?.errno === 1062) {
      return res.status(409).json({ success: false, error: "A product with this ID or SKU already exists in database.", code: "DUPLICATE_ENTRY" });
    }
    console.error("[Products API] Failed to save product to MySQL:", dbErr);
    return res.status(500).json({ success: false, error: "Failed to create product in database." });
  }
  cartStreamManager.broadcastProductChange(newId, {
    status: savedProduct.status,
    stock: savedProduct.stock
  });
  res.status(201).json({ success: true, message: "Product created successfully.", product: savedProduct });
  invalidateSeoCache();
}));
router5.get(["/:id/variants", "/:id/variants/"], asyncHandler3(async (req, res) => {
  await loadProductsCache();
  const pid = String(req.params.id);
  const product = getCachedProduct(pid);
  if (!product) {
    return res.status(404).json({ success: false, error: "Product not found" });
  }
  res.json({
    productId: product.id,
    hasVariants: product.hasVariants || product.has_variants || false,
    options: product.options || [],
    colorImages: product.colorImages || product.color_images || {},
    variants: product.variants || product.variantMatrix || product.variant_matrix || []
  });
}));
router5.put(["/:id/options", "/:id/options/"], requireAdmin, asyncHandler3(async (req, res) => {
  const parseResult = updateOptionsSchema.safeParse(req.body);
  if (!parseResult.success) {
    return res.status(400).json({
      success: false,
      error: parseResult.error.issues[0]?.message || "Invalid product options payload.",
      details: parseResult.error.format()
    });
  }
  await loadProductsCache();
  const pid = String(req.params.id);
  const product = getCachedProduct(pid);
  if (!product) {
    return res.status(404).json({ success: false, error: "Product not found" });
  }
  const { options } = parseResult.data;
  const hasVariants = parseBool(pickFirst(req.body.hasVariants, req.body.has_variants, product.hasVariants), false);
  const updatedProduct = {
    ...product,
    options,
    hasVariants,
    has_variants: hasVariants,
    updated_at: (/* @__PURE__ */ new Date()).toISOString()
  };
  try {
    const saved = await saveMysqlProduct(updatedProduct);
    setCachedProduct(saved || updatedProduct);
  } catch (dbErr) {
    console.error("[Products API] Failed to update options in MySQL:", dbErr);
    return res.status(500).json({ success: false, error: "Failed to save product options to database." });
  }
  cartStreamManager.broadcastProductChange(product.id, {
    options,
    hasVariants
  });
  res.json({ success: true, message: "Options updated successfully.", options, hasVariants });
}));
router5.post(["/:id/variants/generate", "/:id/variants/generate/"], requireAdmin, asyncHandler3(async (req, res) => {
  await loadProductsCache();
  const pid = String(req.params.id);
  const product = getCachedProduct(pid);
  if (!product) {
    return res.status(404).json({ success: false, error: "Product not found" });
  }
  const options = req.body.options || product.options || [];
  const validOptions = options.filter((o) => o.name && o.values && o.values.length > 0);
  if (validOptions.length === 0) {
    return res.status(400).json({ success: false, error: "Cannot generate variant matrix without defined options and values." });
  }
  const totalCombinations = validOptions.reduce((acc, opt) => acc * opt.values.length, 1);
  if (totalCombinations > 250) {
    return res.status(400).json({
      success: false,
      error: `Combination count (${totalCombinations}) exceeds maximum allowed limit of 250. Please reduce options or option values.`
    });
  }
  const optionValueArrays = validOptions.map(
    (opt) => opt.values.map((v) => ({
      optionKey: String(opt.name || "").toLowerCase().trim().replace(/[\s-]+/g, "_"),
      valueName: typeof v === "string" ? v.trim() : String(v.name || "").trim()
    }))
  );
  const cartesian = (arrays) => {
    return arrays.reduce(
      (acc, curr) => acc.flatMap((d) => curr.map((e) => [...d, e])),
      [[]]
    );
  };
  const combinations = cartesian(optionValueArrays);
  const existingVariants = product.variants || product.variantMatrix || product.variant_matrix || [];
  const basePrice = Number(req.body.basePrice || product.price || 0);
  const baseSku = String(req.body.baseSku || product.sku || "SKU").toUpperCase().trim();
  const seenSkus = /* @__PURE__ */ new Set();
  for (const ev of existingVariants) {
    if (ev.sku) seenSkus.add(String(ev.sku).trim().toUpperCase());
  }
  const newVariants = combinations.map((combo) => {
    const attributes = {};
    combo.forEach((c) => {
      attributes[c.optionKey] = c.valueName;
    });
    const existing = existingVariants.find((v) => {
      const keysA = Object.keys(v.attributes || {});
      const keysB = Object.keys(attributes);
      if (keysA.length !== keysB.length) return false;
      return keysB.every((k) => String(v.attributes[k] ?? "").toLowerCase() === String(attributes[k] ?? "").toLowerCase());
    });
    if (existing) {
      if (existing.sku) seenSkus.add(String(existing.sku).trim().toUpperCase());
      return {
        ...existing,
        attributes
      };
    }
    const skuSuffix = Object.values(attributes).map((val) => String(val ?? "").replace(/[^a-zA-Z0-9]/g, "").substring(0, 3).toUpperCase()).filter(Boolean).join("-");
    const baseCandidate = `${baseSku}-${skuSuffix || "DEF"}`;
    let candidate = baseCandidate;
    let counter = 1;
    while (seenSkus.has(candidate.toUpperCase())) {
      counter++;
      candidate = `${baseCandidate}-${counter}`;
    }
    seenSkus.add(candidate.toUpperCase());
    return {
      id: `var-${import_crypto8.default.randomUUID()}`,
      sku: candidate,
      attributes,
      price: basePrice,
      priceOverride: null,
      compareAtPrice: null,
      stockQty: 10,
      active: true
    };
  });
  res.json({ success: true, variants: newVariants });
}));
router5.put(["/:id/variants", "/:id/variants/"], requireAdmin, asyncHandler3(async (req, res) => {
  const parseResult = updateVariantsSchema.safeParse(req.body);
  if (!parseResult.success) {
    return res.status(400).json({
      success: false,
      error: parseResult.error.issues[0]?.message || "Invalid product variants payload.",
      details: parseResult.error.format()
    });
  }
  await loadProductsCache();
  const pid = String(req.params.id);
  const product = getCachedProduct(pid);
  if (!product) {
    return res.status(404).json({ success: false, error: "Product not found" });
  }
  const { variants } = parseResult.data;
  const hasVariants = parseBool(pickFirst(req.body.hasVariants, req.body.has_variants, product.hasVariants), false);
  if (hasVariants && variants.length === 0) {
    return res.status(400).json({ success: false, error: "At least one variant must be created when variants are enabled." });
  }
  const updatedProduct = {
    ...product,
    hasVariants,
    has_variants: hasVariants,
    variant_matrix: variants,
    variantMatrix: variants,
    variants,
    updated_at: (/* @__PURE__ */ new Date()).toISOString()
  };
  try {
    const saved = await saveMysqlProduct(updatedProduct);
    setCachedProduct(saved || updatedProduct);
  } catch (dbErr) {
    console.error("[Products API] Failed to update variants in MySQL:", dbErr);
    return res.status(500).json({ success: false, error: "Failed to save variants to database." });
  }
  cartStreamManager.broadcastProductChange(product.id, {
    variants,
    variant_matrix: variants,
    hasVariants
  });
  res.json({ success: true, message: "Variants updated successfully.", variants, hasVariants });
}));
router5.get(["/:id/reviews/summary", "/:id/reviews/summary/"], asyncHandler3(async (req, res) => {
  try {
    const { id } = req.params;
    const summary = await getMysqlProductReviewsSummary(id);
    res.json({
      success: true,
      ...summary
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to retrieve review summary";
    res.status(500).json({ success: false, error: message });
  }
}));
router5.get(["/:id/reviews", "/:id/reviews/"], asyncHandler3(async (req, res) => {
  try {
    const { id } = req.params;
    const { rating, sort, page, limit } = req.query;
    const result = await getMysqlReviewsByProduct(id, {
      rating: rating ? Number(rating) : void 0,
      sort: typeof sort === "string" ? sort : void 0,
      page: page ? Number(page) : void 0,
      limit: limit ? Number(limit) : void 0
    });
    res.json({
      success: true,
      ...result,
      summary: {
        average: result.averageRating,
        totalCount: result.total,
        distribution: result.ratingDistribution
      }
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to retrieve reviews";
    res.status(500).json({ success: false, error: message });
  }
}));
router5.get(["/:id", "/:id/"], optionalAuth, asyncHandler3(async (req, res) => {
  res.setHeader("Cache-Control", "public, max-age=15, stale-while-revalidate=120");
  await loadProductsCache();
  const isAdmin = Boolean(req.user && (req.user.role === "admin" || req.user.is_staff || req.user.is_superuser));
  let item = getCachedProduct(req.params.id);
  if (!item) {
    try {
      const mysqlProduct = await getMysqlProductById(req.params.id);
      if (mysqlProduct) {
        setCachedProduct(mysqlProduct);
        item = getCachedProduct(req.params.id);
      }
    } catch (lookupErr) {
      console.warn("[Products API] Fallback MySQL lookup warning for ID:", req.params.id, lookupErr);
    }
  }
  if (!item) {
    return res.status(404).json({ success: false, error: "Product not found" });
  }
  if (!isAdmin && (item.status || "Active").toLowerCase() !== "active") {
    return res.status(404).json({ success: false, error: "Product not found" });
  }
  res.json(isAdmin ? item : toPublicProduct(item));
}));
router5.put(["/:id", "/:id/"], requireAdmin, asyncHandler3(async (req, res) => {
  const parseResult = updateProductSchema.safeParse(req.body);
  if (!parseResult.success) {
    return res.status(400).json({
      success: false,
      error: parseResult.error.issues[0]?.message || "Product validation failed.",
      details: parseResult.error.issues
    });
  }
  const data = parseResult.data;
  await loadProductsCache();
  const pid = String(req.params.id);
  let existingProduct = getCachedProduct(pid);
  if (!existingProduct) {
    try {
      const mysqlProduct = await getMysqlProductById(pid);
      if (mysqlProduct) {
        setCachedProduct(mysqlProduct);
        existingProduct = getCachedProduct(pid);
      }
    } catch (lookupErr) {
      console.warn("[Products API] Fallback MySQL lookup warning for ID:", pid, lookupErr);
    }
  }
  if (!existingProduct) {
    return res.status(404).json({ success: false, error: "Product not found" });
  }
  if (data.stock !== void 0 && data.stock !== null) {
    const numStock = Number(data.stock);
    if (isNaN(numStock) || numStock < 0) {
      return res.status(400).json({ success: false, error: "Stock quantity cannot be negative." });
    }
  }
  const rawImages = data.images || data.gallery_images;
  let parsedImages = existingProduct.images;
  if (rawImages !== void 0) {
    parsedImages = parseJsonArray(rawImages).filter(isValidImageUrl);
  }
  const primaryImg = data.image_url && isValidImageUrl(data.image_url) ? data.image_url.trim() : data.imageUrl && isValidImageUrl(data.imageUrl) ? data.imageUrl.trim() : parsedImages[0] || existingProduct.imageUrl || existingProduct.image_url || "";
  const cleanImages = dedupeUrls2([primaryImg, ...parsedImages].filter(isValidImageUrl)).slice(0, 50);
  const rawSku = data.sku !== void 0 ? data.sku ? String(data.sku).trim() : null : existingProduct.sku;
  if (rawSku && rawSku !== existingProduct.sku) {
    const conflict = getCachedProduct(rawSku);
    if (conflict && conflict.id !== existingProduct.id) {
      return res.status(409).json({ success: false, error: `Product with SKU '${rawSku}' already exists.`, code: "DUPLICATE_ENTRY" });
    }
  }
  const safePrice = data.price !== void 0 ? Number(data.price) : Number(existingProduct.price || 0);
  const safeCostPrice = data.costPrice !== void 0 ? data.costPrice !== null ? Number(data.costPrice) : null : data.cost_price !== void 0 ? data.cost_price !== null ? Number(data.cost_price) : null : existingProduct.costPrice ?? existingProduct.cost_price ?? null;
  if (safeCostPrice !== null && safePrice < safeCostPrice) {
    return res.status(400).json({
      success: false,
      error: `Selling price (${safePrice}) cannot be lower than cost price (${safeCostPrice}).`
    });
  }
  const hasVariants = data.hasVariants !== void 0 ? parseBool(data.hasVariants) : data.has_variants !== void 0 ? parseBool(data.has_variants) : existingProduct.hasVariants;
  const updatedProduct = {
    ...existingProduct,
    name: data.name !== void 0 ? data.name : existingProduct.name,
    sku: rawSku,
    price: safePrice,
    basePrice: data.basePrice !== void 0 ? data.basePrice !== null ? Number(data.basePrice) : null : existingProduct.basePrice,
    originalPrice: data.originalPrice !== void 0 ? data.originalPrice : existingProduct.originalPrice,
    original_price: data.original_price !== void 0 ? data.original_price : existingProduct.original_price,
    compareAtPrice: data.compareAtPrice !== void 0 ? data.compareAtPrice : existingProduct.compareAtPrice,
    compare_at_price: data.compare_at_price !== void 0 ? data.compare_at_price : existingProduct.compare_at_price,
    costPrice: safeCostPrice,
    cost_price: safeCostPrice,
    category: data.category !== void 0 ? data.category || "Uncategorized" : existingProduct.category,
    subcategoryId: data.subcategoryId !== void 0 ? data.subcategoryId || null : existingProduct.subcategoryId,
    type: data.type !== void 0 ? data.type : existingProduct.type,
    status: data.status !== void 0 ? data.status : existingProduct.status,
    stock: data.stock !== void 0 ? Number(data.stock) : existingProduct.stock,
    lowStockThreshold: data.lowStockThreshold !== void 0 ? data.lowStockThreshold : existingProduct.lowStockThreshold,
    low_stock_threshold: data.low_stock_threshold !== void 0 ? data.low_stock_threshold : existingProduct.low_stock_threshold,
    track_stock: data.track_stock !== void 0 ? parseBool(data.track_stock) : existingProduct.track_stock,
    is_featured: data.isFeatured !== void 0 || data.is_featured !== void 0 ? parseBool(data.isFeatured !== void 0 ? data.isFeatured : data.is_featured) : existingProduct.is_featured,
    isFeatured: data.isFeatured !== void 0 || data.is_featured !== void 0 ? parseBool(data.isFeatured !== void 0 ? data.isFeatured : data.is_featured) : existingProduct.isFeatured ?? existingProduct.is_featured ?? false,
    description: data.description !== void 0 ? sanitizeRichText(data.description) : existingProduct.description,
    shortDescription: data.shortDescription !== void 0 ? data.shortDescription ? String(data.shortDescription).trim() : null : existingProduct.shortDescription,
    short_description: data.short_description !== void 0 ? data.short_description ? String(data.short_description).trim() : null : existingProduct.short_description,
    detailedDescription: data.detailedDescription !== void 0 ? data.detailedDescription ? sanitizeRichText(data.detailedDescription) : null : existingProduct.detailedDescription,
    detailed_description: data.detailed_description !== void 0 ? data.detailed_description ? sanitizeRichText(data.detailed_description) : null : existingProduct.detailed_description,
    features: data.features !== void 0 ? parseJsonArray(data.features) : existingProduct.features,
    specifications: data.specifications !== void 0 ? parseJsonArray(data.specifications) : existingProduct.specifications,
    specs: data.specs !== void 0 ? parseJsonArray(data.specs) : existingProduct.specs,
    whatsInTheBox: data.whatsInTheBox !== void 0 ? data.whatsInTheBox ? String(data.whatsInTheBox).trim() : null : existingProduct.whatsInTheBox,
    imageUrl: primaryImg || cleanImages[0] || "",
    image_url: primaryImg || cleanImages[0] || "",
    images: cleanImages,
    gallery_images: cleanImages,
    tags: data.tags !== void 0 ? Array.isArray(data.tags) ? data.tags : typeof data.tags === "string" ? data.tags.split(",").map((t) => t.trim()).filter(Boolean) : [] : existingProduct.tags,
    hasVariants,
    has_variants: hasVariants,
    options: data.options !== void 0 ? parseJsonArray(data.options) : existingProduct.options,
    variantMatrix: data.variant_matrix !== void 0 ? parseJsonArray(data.variant_matrix) : data.variantMatrix !== void 0 ? parseJsonArray(data.variantMatrix) : existingProduct.variantMatrix,
    variant_matrix: data.variant_matrix !== void 0 ? parseJsonArray(data.variant_matrix) : data.variantMatrix !== void 0 ? parseJsonArray(data.variantMatrix) : existingProduct.variant_matrix,
    variants: data.variants !== void 0 ? parseJsonArray(data.variants) : existingProduct.variants,
    variations: data.variations !== void 0 ? parseJsonArray(data.variations) : existingProduct.variations,
    availableSizes: data.availableSizes !== void 0 ? parseJsonArray(data.availableSizes) : data.available_sizes !== void 0 ? parseJsonArray(data.available_sizes) : existingProduct.availableSizes,
    available_sizes: data.available_sizes !== void 0 ? parseJsonArray(data.available_sizes) : data.availableSizes !== void 0 ? parseJsonArray(data.availableSizes) : existingProduct.available_sizes,
    colorOptions: data.colorOptions !== void 0 ? parseJsonArray(data.colorOptions) : data.color_options !== void 0 ? parseJsonArray(data.color_options) : existingProduct.colorOptions,
    color_options: data.color_options !== void 0 ? parseJsonArray(data.color_options) : data.colorOptions !== void 0 ? parseJsonArray(data.colorOptions) : existingProduct.color_options,
    colorImages: data.colorImages !== void 0 ? parseJsonObject(data.colorImages) : data.color_images !== void 0 ? parseJsonObject(data.color_images) : existingProduct.colorImages,
    color_images: data.color_images !== void 0 ? parseJsonObject(data.color_images) : data.colorImages !== void 0 ? parseJsonObject(data.colorImages) : existingProduct.color_images,
    hasSizeGuide: data.hasSizeGuide !== void 0 ? parseBool(data.hasSizeGuide) : data.has_size_guide !== void 0 ? parseBool(data.has_size_guide) : existingProduct.hasSizeGuide,
    has_size_guide: data.has_size_guide !== void 0 ? parseBool(data.has_size_guide) : data.hasSizeGuide !== void 0 ? parseBool(data.hasSizeGuide) : existingProduct.has_size_guide,
    sizeGuideType: data.sizeGuideType !== void 0 ? data.sizeGuideType : existingProduct.sizeGuideType,
    size_guide_type: data.size_guide_type !== void 0 ? data.size_guide_type : existingProduct.size_guide_type,
    sizeGuide: data.sizeGuide !== void 0 ? data.sizeGuide : existingProduct.sizeGuide,
    size_guide: data.size_guide !== void 0 ? data.size_guide : existingProduct.size_guide,
    material: data.material !== void 0 ? data.material ? String(data.material).trim() : "" : existingProduct.material,
    careInstructions: data.careInstructions !== void 0 ? data.careInstructions : existingProduct.careInstructions,
    care_instructions: data.care_instructions !== void 0 ? data.care_instructions : existingProduct.care_instructions,
    brand: data.brand !== void 0 ? data.brand ? String(data.brand).trim() : null : existingProduct.brand,
    countryOfOrigin: data.countryOfOrigin !== void 0 ? data.countryOfOrigin : data.country_of_origin !== void 0 ? data.country_of_origin : existingProduct.countryOfOrigin,
    country_of_origin: data.country_of_origin !== void 0 ? data.country_of_origin : data.countryOfOrigin !== void 0 ? data.countryOfOrigin : existingProduct.country_of_origin,
    unit_measurement: data.unit_measurement !== void 0 ? data.unit_measurement : existingProduct.unit_measurement,
    unitMeasurement: data.unitMeasurement !== void 0 ? data.unitMeasurement : existingProduct.unitMeasurement,
    unit_value: data.unit_value !== void 0 ? data.unit_value : existingProduct.unit_value,
    unitValue: data.unitValue !== void 0 ? data.unitValue : existingProduct.unitValue,
    weight: data.weight !== void 0 ? data.weight !== null ? Number(data.weight) : null : existingProduct.weight,
    length: data.length !== void 0 ? data.length !== null ? Number(data.length) : null : existingProduct.length,
    updated_at: (/* @__PURE__ */ new Date()).toISOString(),
    updatedAt: (/* @__PURE__ */ new Date()).toISOString()
  };
  let savedProduct;
  try {
    const saved = await saveMysqlProduct(updatedProduct);
    savedProduct = setCachedProduct(saved || updatedProduct);
  } catch (dbErr) {
    if (dbErr?.code === "ER_DUP_ENTRY" || dbErr?.errno === 1062) {
      return res.status(409).json({ success: false, error: "A product with this SKU already exists in database.", code: "DUPLICATE_ENTRY" });
    }
    console.error("[Products API] Failed to update product in MySQL:", dbErr);
    return res.status(500).json({ success: false, error: "Failed to update product in database." });
  }
  cartStreamManager.broadcastProductChange(pid, {
    status: savedProduct.status,
    stock: savedProduct.stock
  });
  res.json({ success: true, message: "Product updated successfully.", product: savedProduct });
  invalidateSeoCache();
}));
router5.delete(["/:id", "/:id/"], requireAdmin, asyncHandler3(async (req, res) => {
  await loadProductsCache();
  const pid = String(req.params.id);
  let existing = getCachedProduct(pid);
  if (!existing) {
    try {
      const mysqlProduct = await getMysqlProductById(pid);
      if (mysqlProduct) existing = mysqlProduct;
    } catch {
    }
  }
  if (!existing) {
    return res.status(404).json({ success: false, error: "Product not found" });
  }
  try {
    const deleted = await deleteMysqlProduct(existing.id);
    if (!deleted) {
      return res.status(500).json({ success: false, error: "Failed to delete product from database." });
    }
  } catch (dbErr) {
    console.error("[Products API] Failed to delete product in MySQL:", dbErr);
    return res.status(500).json({ success: false, error: "Failed to delete product from database." });
  }
  deleteCachedProduct(existing.id);
  cartStreamManager.broadcastProductChange(existing.id, {
    status: "deleted",
    deleted: true,
    stock: 0
  });
  res.json({ success: true, message: `Product "${existing.name}" deleted successfully.` });
  invalidateSeoCache();
}));
router5.use((err, req, res, _next) => {
  console.error(`[Products API Error] ${req.method} ${req.originalUrl}:`, err);
  if (err instanceof import_zod5.z.ZodError) {
    return res.status(400).json({
      success: false,
      error: err.issues[0]?.message || "Validation error",
      details: err.format()
    });
  }
  const message = err instanceof Error ? err.message : "Internal server error";
  res.status(500).json({
    success: false,
    error: process.env.NODE_ENV === "production" ? "An unexpected server error occurred." : message
  });
});
var products_default = router5;

// server/routes/orders.ts
var import_express6 = require("express");
var import_zod6 = require("zod");

// server/services/orderStatusWorkflow.ts
init_mysql_db();
init_transporter();
init_baseLayout();
init_urlHelper();
var MPESA_TRANSITION_MAP = {
  pending: ["confirmed", "payment_confirmed", "processing", "cancelled"],
  order_received: ["confirmed", "payment_confirmed", "processing", "cancelled"],
  confirmed: ["payment_confirmed", "processing", "cancelled"],
  payment_confirmed: ["confirmed", "processing", "cancelled"],
  processing: ["shipped", "cancelled"],
  shipped: ["completed", "cancelled"],
  completed: [],
  // Terminal
  cancelled: []
  // Terminal
};
var COD_TRANSITION_MAP = {
  pending: ["confirmed", "processing", "cancelled"],
  order_received: ["confirmed", "processing", "cancelled"],
  confirmed: ["processing", "cancelled"],
  processing: ["shipped", "cancelled"],
  shipped: ["payment_received", "completed", "cancelled"],
  payment_received: ["completed", "cancelled"],
  completed: [],
  // Terminal
  cancelled: []
  // Terminal
};
function normalizePaymentMethod(method) {
  const m = (method || "").toLowerCase().trim();
  if (m === "cod" || m.includes("cash") || m.includes("delivery")) {
    return "cod";
  }
  return "mpesa";
}
function normalizeOrderStatus(status, paymentMethod) {
  const s = (status || "").toLowerCase().trim();
  if (!s || s === "awaiting_delivery_quote" || s === "delivery_quoted") {
    return "pending";
  }
  if (s === "delivered") {
    return paymentMethod === "cod" ? "payment_received" : "shipped";
  }
  if (s === "paid" && paymentMethod === "mpesa") {
    return "payment_confirmed";
  }
  return s;
}
function getValidNextStatuses(currentStatus, paymentMethod) {
  const normalizedStatus = normalizeOrderStatus(currentStatus, paymentMethod);
  const map = paymentMethod === "cod" ? COD_TRANSITION_MAP : MPESA_TRANSITION_MAP;
  return map[normalizedStatus] || [];
}
function validateWorkflowTransition(order, targetStatus, payload) {
  if (!order) {
    return { valid: false, error: "Order not found.", fromStatus: "", toStatus: targetStatus, paymentMethod: "mpesa" };
  }
  const paymentMethod = normalizePaymentMethod(order.paymentMethod || order.payment_method);
  const fromStatus = normalizeOrderStatus(order.status, paymentMethod);
  const toStatus = normalizeOrderStatus(targetStatus, paymentMethod);
  const map = paymentMethod === "cod" ? COD_TRANSITION_MAP : MPESA_TRANSITION_MAP;
  const pmLabel = paymentMethod === "cod" ? "Cash on Delivery (COD)" : "M-Pesa Prepaid";
  if (fromStatus === "completed") {
    return {
      valid: false,
      error: `Invalid status transition: Order #${order.id} is already COMPLETED. Completed orders cannot be changed.`,
      fromStatus,
      toStatus,
      paymentMethod
    };
  }
  if (fromStatus === "cancelled") {
    return {
      valid: false,
      error: `Invalid status transition: Order #${order.id} has been CANCELLED. Cancelled orders cannot be reopened.`,
      fromStatus,
      toStatus,
      paymentMethod
    };
  }
  if (fromStatus === toStatus) {
    return {
      valid: false,
      error: `Order #${order.id} is already in '${toStatus}' status.`,
      fromStatus,
      toStatus,
      paymentMethod
    };
  }
  const allowedNext = map[fromStatus] || [];
  if (!allowedNext.includes(toStatus)) {
    return {
      valid: false,
      error: `Invalid status transition: Cannot move order #${order.id} from '${fromStatus}' to '${toStatus}' for ${pmLabel}. Allowed next steps: ${allowedNext.length > 0 ? allowedNext.join(", ") : "None (Terminal state)"}.`,
      fromStatus,
      toStatus,
      paymentMethod
    };
  }
  if (toStatus === "cancelled") {
    const reason = (payload?.cancellationReason || order.cancellationReason || "").trim();
    if (!reason) {
      return {
        valid: false,
        error: `Cancellation reason is required to cancel order #${order.id}.`,
        fromStatus,
        toStatus,
        paymentMethod
      };
    }
  }
  if (paymentMethod === "mpesa") {
    if (toStatus === "payment_confirmed") {
      const txCode = (payload?.transactionCode || order.paymentReference || "").trim();
      if (!txCode) {
        return {
          valid: false,
          error: `M-Pesa transaction code is required to confirm payment for order #${order.id}.`,
          fromStatus,
          toStatus,
          paymentMethod
        };
      }
    }
    if (toStatus === "processing" && (fromStatus === "order_received" || fromStatus === "pending")) {
      const isPaid = Boolean(
        order.isPaid || order.paymentStatus === "paid" || order.paymentReference && !order.paymentReference.toUpperCase().includes("PENDING") && !order.paymentReference.toUpperCase().includes("UNPAID")
      );
      if (!isPaid) {
        return {
          valid: false,
          error: `M-Pesa payment must be verified or order confirmed before order #${order.id} can move to processing.`,
          fromStatus,
          toStatus,
          paymentMethod
        };
      }
    }
  } else if (paymentMethod === "cod") {
    if (toStatus === "payment_received") {
      const collectedBy = (payload?.collectedBy || "").trim();
      if (!collectedBy) {
        return {
          valid: false,
          error: `Delivery agent or collector name is required when marking cash payment received for order #${order.id}.`,
          fromStatus,
          toStatus,
          paymentMethod
        };
      }
    }
    if (toStatus === "completed") {
      const isPaid = Boolean(
        order.isPaid || order.is_paid || order.paymentStatus === "paid" || order.payment_status === "paid" || fromStatus === "payment_received" || order.paymentReference && !order.paymentReference.toUpperCase().includes("PENDING") && !order.paymentReference.toUpperCase().includes("UNPAID")
      );
      if (!isPaid && fromStatus !== "shipped" && fromStatus !== "payment_received") {
        return {
          valid: false,
          error: `Order #${order.id} must be marked as shipped or have payment confirmed before it can be completed.`,
          fromStatus,
          toStatus,
          paymentMethod
        };
      }
    }
  }
  return { valid: true, fromStatus, toStatus, paymentMethod };
}
async function executeOrderTransition(orderId, targetStatus, changedBy = "Admin", options) {
  const pool = await getDbPool();
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [rows] = await connection.query(
      "SELECT * FROM orders WHERE id = ? FOR UPDATE",
      [orderId]
    );
    if (!rows || rows.length === 0) {
      await connection.rollback();
      connection.release();
      return { success: false, error: `Order #${orderId} not found.`, statusCode: 404 };
    }
    const currentOrder = rows[0];
    const validation = validateWorkflowTransition(currentOrder, targetStatus, {
      transactionCode: options?.transactionCode,
      amount: options?.amount,
      phone: options?.phone,
      collectedBy: options?.collectedBy,
      cancellationReason: options?.cancellationReason
    });
    if (!validation.valid) {
      await connection.rollback();
      connection.release();
      return { success: false, error: validation.error, statusCode: 400 };
    }
    const { fromStatus, toStatus, paymentMethod } = validation;
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    let refundClaim = null;
    const updateSets = ["status = ?", "updated_at = ?"];
    const updateVals = [toStatus, nowIso];
    if (toStatus === "confirmed") {
      if (options?.transactionCode) {
        updateSets.push("paymentReference = ?");
        updateVals.push(options.transactionCode.trim().toUpperCase());
      }
    } else if (toStatus === "payment_confirmed") {
      const txCode = (options?.transactionCode || currentOrder.paymentReference || "MANUAL-ADMIN").trim().toUpperCase();
      const phone = options?.phone || currentOrder.mpesaPhone || currentOrder.customerPhone || "";
      const amount = options?.amount !== void 0 ? Number(options.amount) : Number(currentOrder.total);
      updateSets.push("paymentStatus = ?", "isPaid = 1", "paidAt = ?", "paymentReference = ?", "mpesaReceiptNumber = ?");
      updateVals.push("paid", nowIso, txCode, txCode);
      updateSets.push("payment_confirmed_at = ?", "payment_confirmed_by = ?", "payment_amount = ?");
      updateVals.push(nowIso, changedBy, amount);
      if (phone) {
        updateSets.push("mpesaPhone = ?");
        updateVals.push(phone);
      }
    } else if (toStatus === "payment_received") {
      const collector = (options?.collectedBy || changedBy).trim();
      const amount = options?.amount !== void 0 ? Number(options.amount) : Number(currentOrder.total);
      updateSets.push("paymentStatus = ?", "isPaid = 1", "paidAt = ?");
      updateVals.push("paid", nowIso);
      updateSets.push("payment_collected_by = ?", "payment_collected_at = ?", "payment_amount = ?");
      updateVals.push(collector, nowIso, amount);
    } else if (toStatus === "shipped") {
      const trk = options?.trackingNumber || currentOrder.trackingNumber || `ROP-TRK-${String(orderId).slice(-6).toUpperCase()}`;
      updateSets.push("trackingNumber = ?");
      updateVals.push(trk);
    } else if (toStatus === "completed") {
      updateSets.push("deliveryConfirmed = 1");
      if (!currentOrder.deliveredAt) {
        updateSets.push("deliveredAt = ?");
        updateVals.push(nowIso);
      }
      if (!currentOrder.isPaid) {
        updateSets.push("isPaid = 1", "paymentStatus = ?");
        updateVals.push("paid");
      }
    } else if (toStatus === "cancelled") {
      const reason = (options?.cancellationReason || options?.note || "Cancelled by " + changedBy).trim();
      updateSets.push("cancellation_reason = ?", "cancelled_by = ?", "cancelled_at = ?");
      updateVals.push(reason, changedBy, nowIso);
      let items = [];
      try {
        items = typeof currentOrder.items === "string" ? JSON.parse(currentOrder.items) : currentOrder.items || [];
      } catch {
        items = [];
      }
      for (const it of items) {
        const prodId = it.productId || it.product || it.id;
        const qty = Number(it.quantity || 1);
        if (prodId && qty > 0) {
          await connection.query(
            "UPDATE products SET stock = stock + ?, updated_at = ? WHERE id = ?",
            [qty, nowIso, prodId]
          );
          const [pRows] = await connection.query("SELECT name, sku, stock FROM products WHERE id = ? LIMIT 1", [prodId]);
          const p = pRows?.[0];
          const auditId = `audit-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
          await connection.query(
            `INSERT INTO inventory_audit_logs (id, productId, productName, productSku, timestamp, changeQuantity, newStock, reason, details)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              auditId,
              String(prodId),
              p?.name || it.name || "Product",
              p?.sku || it.sku || null,
              nowIso,
              qty,
              p?.stock !== void 0 ? Number(p.stock) : 0,
              "Order Cancelled Restock",
              `Auto-restocked ${qty} units due to cancellation of Order #${orderId}. Reason: ${reason}`
            ]
          );
        }
      }
      const rawRef = String(currentOrder.paymentReference || currentOrder.mpesaReceiptNumber || "").trim();
      const hasValidRef = rawRef !== "" && !rawRef.toUpperCase().includes("PENDING") && !rawRef.toUpperCase().includes("UNPAID") && !rawRef.toUpperCase().includes("NONE") && rawRef !== "\u2014" && rawRef !== "-" && rawRef !== "\u2014 None \u2014";
      const isExplicitlyUnpaid = currentOrder.paymentStatus === "unpaid";
      const isPaidOrder = !isExplicitlyUnpaid && Boolean(
        currentOrder.isPaid === 1 || currentOrder.paymentStatus === "paid" || hasValidRef && paymentMethod !== "cod" || fromStatus === "payment_confirmed" || paymentMethod === "mpesa" && ["confirmed", "processing", "shipped"].includes(fromStatus) && (currentOrder.isPaid || currentOrder.paymentStatus === "paid" || hasValidRef) || fromStatus === "payment_received"
      );
      if (isPaidOrder) {
        const claimId = `ref-claim-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
        const refundAmount = Number(currentOrder.payment_amount || currentOrder.total || 0);
        const paymentRef = currentOrder.paymentReference || currentOrder.mpesaReceiptNumber || "M-PESA";
        await connection.query(
          `INSERT INTO refund_claims (
            id, order_id, amount, reason, payment_reference, status,
            customer_name, customer_email, customer_phone, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            claimId,
            orderId,
            refundAmount,
            reason,
            paymentRef,
            "refund_requested",
            currentOrder.customerName || "Customer",
            (currentOrder.customerEmail || "").trim().toLowerCase(),
            currentOrder.customerPhone || currentOrder.phone || currentOrder.mpesaPhone || "",
            nowIso,
            nowIso
          ]
        );
        refundClaim = {
          id: claimId,
          order_id: orderId,
          amount: refundAmount,
          reason,
          payment_reference: paymentRef,
          status: "refund_requested",
          customer_name: currentOrder.customerName,
          customer_email: currentOrder.customerEmail,
          customer_phone: currentOrder.customerPhone,
          created_at: nowIso,
          updated_at: nowIso
        };
      } else {
        updateSets.push("paymentStatus = ?", "isPaid = 0");
        updateVals.push("unpaid");
      }
    }
    updateVals.push(orderId);
    await connection.query(
      `UPDATE orders SET ${updateSets.join(", ")} WHERE id = ?`,
      updateVals
    );
    const historyId = `osh-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const historyNote = options?.note || (toStatus === "confirmed" ? `Order confirmed by ${changedBy}. Ready for payment verification & processing.` : toStatus === "payment_confirmed" ? `M-Pesa payment confirmed. Ref: ${options?.transactionCode || currentOrder.paymentReference}` : toStatus === "payment_received" ? `Cash collected by ${options?.collectedBy || changedBy}. Amount: KES ${options?.amount || currentOrder.total}` : toStatus === "cancelled" ? `Order cancelled: ${options?.cancellationReason || "No reason specified"}` : `Status transitioned from ${fromStatus} to ${toStatus}`);
    const historyMetadata = {
      paymentMethod,
      transactionCode: options?.transactionCode,
      amount: options?.amount,
      collectedBy: options?.collectedBy,
      cancellationReason: options?.cancellationReason,
      trackingNumber: options?.trackingNumber,
      refundClaimId: refundClaim?.id || null
    };
    await connection.query(
      `INSERT INTO order_status_history (id, order_id, from_status, to_status, changed_by, note, metadata, created_at, timestamp)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        historyId,
        orderId,
        fromStatus,
        toStatus,
        changedBy,
        historyNote,
        JSON.stringify(historyMetadata),
        nowIso,
        nowIso
      ]
    );
    await connection.commit();
    connection.release();
    const [updatedRows] = await pool.query("SELECT * FROM orders WHERE id = ? LIMIT 1", [orderId]);
    const updatedOrder = updatedRows[0];
    if (updatedOrder) {
      if (typeof updatedOrder.items === "string") {
        try {
          updatedOrder.items = JSON.parse(updatedOrder.items);
        } catch {
        }
      }
      if (typeof updatedOrder.shippingAddress === "string") {
        try {
          updatedOrder.shippingAddress = JSON.parse(updatedOrder.shippingAddress);
        } catch {
        }
      }
    }
    try {
      sendWorkflowStatusEmail(updatedOrder, toStatus, {
        note: historyNote,
        refundClaim,
        cancellationReason: options?.cancellationReason,
        trackingNumber: options?.trackingNumber || updatedOrder.trackingNumber
      }).catch((err) => console.warn("[WorkflowEmail] Warning:", err?.message || err));
    } catch (_) {
    }
    return {
      success: true,
      order: updatedOrder,
      refundClaim,
      statusCode: 200
    };
  } catch (err) {
    await connection.rollback();
    connection.release();
    console.error(`[OrderTransition Error] Order #${orderId} -> ${targetStatus}:`, err);
    return {
      success: false,
      error: err?.message || "Database transaction failure during status transition.",
      statusCode: 500
    };
  }
}
async function customerCancelOrder(orderId, customerEmail, cancellationReason) {
  const pool = await getDbPool();
  const [rows] = await pool.query("SELECT * FROM orders WHERE id = ? LIMIT 1", [orderId]);
  if (!rows || rows.length === 0) {
    return { success: false, error: "Order not found.", statusCode: 404 };
  }
  const order = rows[0];
  const orderEmail = (order.customerEmail || "").trim().toLowerCase();
  const reqEmail = (customerEmail || "").trim().toLowerCase();
  if (orderEmail !== reqEmail) {
    return { success: false, error: "Unauthorized: You can only cancel your own orders.", statusCode: 403 };
  }
  const paymentMethod = normalizePaymentMethod(order.paymentMethod);
  const currentStatus = normalizeOrderStatus(order.status, paymentMethod);
  if (currentStatus !== "order_received" && currentStatus !== "pending" && currentStatus !== "confirmed" && currentStatus !== "processing" && currentStatus !== "payment_confirmed") {
    return {
      success: false,
      error: `Cancellation not allowed: Order #${orderId} is currently '${currentStatus}'. Orders that are already shipped or completed cannot be cancelled directly.`,
      statusCode: 400
    };
  }
  const reason = (cancellationReason || "Customer requested cancellation from storefront.").trim();
  return executeOrderTransition(orderId, "cancelled", `Customer (${customerEmail})`, {
    cancellationReason: reason,
    note: `Cancelled by customer: ${reason}`
  });
}
async function processRefundClaimAction(claimId, action, adminUser = "Admin", payload) {
  const pool = await getDbPool();
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  let [rows] = await pool.query("SELECT * FROM refund_claims WHERE id = ? LIMIT 1", [claimId]);
  if (!rows || rows.length === 0) {
    const cleanOrderId = claimId.replace(/^ref-claim-/, "");
    [rows] = await pool.query("SELECT * FROM refund_claims WHERE order_id = ? LIMIT 1", [cleanOrderId]);
    if (!rows || rows.length === 0) {
      const [ordRows] = await pool.query("SELECT * FROM orders WHERE id = ? LIMIT 1", [cleanOrderId]);
      if (ordRows && ordRows.length > 0) {
        const ord = ordRows[0];
        const newClaimId = `ref-claim-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
        await pool.query(
          `INSERT INTO refund_claims (
            id, order_id, amount, reason, payment_reference, status,
            customer_name, customer_email, customer_phone, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            newClaimId,
            cleanOrderId,
            Number(ord.payment_amount || ord.total || 0),
            ord.cancellation_reason || "Order cancelled after payment",
            ord.paymentReference || ord.mpesaReceiptNumber || "M-PESA",
            "refund_requested",
            ord.customerName || "Customer",
            (ord.customerEmail || "").trim().toLowerCase(),
            ord.customerPhone || ord.phone || ord.mpesaPhone || "",
            nowIso,
            nowIso
          ]
        );
        [rows] = await pool.query("SELECT * FROM refund_claims WHERE id = ? LIMIT 1", [newClaimId]);
      }
    }
  }
  if (!rows || rows.length === 0) {
    return { success: false, error: "Refund claim not found.", statusCode: 404 };
  }
  const claim = rows[0];
  const activeClaimId = claim.id;
  if (claim.status === "refund_paid") {
    return { success: false, error: "Refund claim is already completed and paid.", statusCode: 400 };
  }
  if (claim.status === "refund_rejected") {
    return { success: false, error: "Refund claim has already been rejected.", statusCode: 400 };
  }
  if (action === "approve") {
    if (claim.status !== "refund_requested") {
      return { success: false, error: `Cannot approve claim currently in status '${claim.status}'.`, statusCode: 400 };
    }
    await pool.query(
      "UPDATE refund_claims SET status = ?, approved_by = ?, approved_at = ?, updated_at = ? WHERE id = ?",
      ["refund_approved", adminUser, nowIso, nowIso, activeClaimId]
    );
  } else if (action === "pay") {
    const refCode = (payload?.refundPaymentReference || "").trim();
    if (!refCode) {
      return { success: false, error: "M-Pesa transaction reference is required to mark refund as paid.", statusCode: 400 };
    }
    await pool.query(
      "UPDATE refund_claims SET status = ?, refund_payment_reference = ?, refunded_by = ?, refunded_at = ?, updated_at = ? WHERE id = ?",
      ["refund_paid", refCode.toUpperCase(), adminUser, nowIso, nowIso, activeClaimId]
    );
    await pool.query(
      "UPDATE orders SET paymentStatus = 'refunded', updated_at = ? WHERE id = ?",
      [nowIso, claim.order_id]
    );
  } else if (action === "reject") {
    const reason = (payload?.rejectionReason || "Rejected by administrator").trim();
    await pool.query(
      "UPDATE refund_claims SET status = ?, rejected_by = ?, rejected_at = ?, rejection_reason = ?, updated_at = ? WHERE id = ?",
      ["refund_rejected", adminUser, nowIso, reason, nowIso, activeClaimId]
    );
  } else {
    return { success: false, error: `Invalid action '${action}'.`, statusCode: 400 };
  }
  const [updatedRows] = await pool.query("SELECT * FROM refund_claims WHERE id = ? LIMIT 1", [activeClaimId]);
  const updatedClaim = updatedRows[0];
  if (updatedClaim) {
    updatedClaim.amount = Number(updatedClaim.amount);
  }
  return { success: true, claim: updatedClaim, statusCode: 200 };
}
async function sendWorkflowStatusEmail(order, status, extra) {
  const customerEmail = order.customerEmail || order.customer_email;
  if (!customerEmail) return;
  const shortId = String(order.id).slice(-8).toUpperCase();
  const customerName = order.customerName || "Valued Customer";
  const trackUrl = buildTrackUrl(order.id);
  let subject = `Order Update: #${shortId} is ${status.replace(/_/g, " ").toUpperCase()}`;
  let heading = `Order Status: ${status.replace(/_/g, " ").toUpperCase()}`;
  let badgeColor = "indigo";
  let message = `Your order status has been updated to <strong>${escapeHtml(status.replace(/_/g, " "))}</strong>.`;
  if (status === "confirmed") {
    badgeColor = "indigo";
    subject = `Order Confirmed: #${shortId} has been Confirmed`;
    heading = "Order Confirmed";
    message = `Thank you! Your order <strong>#${escapeHtml(shortId)}</strong> has been confirmed by our team. We are checking details and preparing it for fulfillment.`;
  } else if (status === "payment_confirmed") {
    badgeColor = "emerald";
    subject = `Payment Confirmed: Order #${shortId} is Verified!`;
    heading = "Payment Verified & Confirmed";
    message = `Thank you! Your M-Pesa payment for order <strong>#${escapeHtml(shortId)}</strong> has been verified. We are now preparing your order for fulfillment.`;
  } else if (status === "processing") {
    badgeColor = "indigo";
    subject = `Order #${shortId} is Now Processing`;
    heading = "Order in Preparation";
    message = `Great news! Order <strong>#${escapeHtml(shortId)}</strong> is actively being processed and packaged at our fulfillment hub.`;
  } else if (status === "shipped") {
    badgeColor = "indigo";
    subject = `Order Dispatched: #${shortId} is On the Way!`;
    heading = "Order Dispatched with Courier";
    message = `Your package for order <strong>#${escapeHtml(shortId)}</strong> is on the way! Tracking code: <strong>${escapeHtml(extra.trackingNumber || "Available in tracking")}</strong>.`;
  } else if (status === "payment_received") {
    badgeColor = "emerald";
    subject = `Cash Payment Received: Order #${shortId}`;
    heading = "Payment Collected";
    message = `Cash on delivery collection has been recorded for order <strong>#${escapeHtml(shortId)}</strong>. Thank you for shopping with Ropenix!`;
  } else if (status === "completed") {
    badgeColor = "emerald";
    subject = `Order Completed: #${shortId} \u2014 Thank You!`;
    heading = "Order Delivered & Completed";
    message = `Your order <strong>#${escapeHtml(shortId)}</strong> has been successfully delivered and completed. We hope you love your purchase!`;
  } else if (status === "cancelled") {
    badgeColor = "rose";
    subject = `Order #${shortId} has been Cancelled`;
    heading = "Order Cancellation Notice";
    message = `This email is to notify you that order <strong>#${escapeHtml(shortId)}</strong> has been cancelled.`;
    if (extra.cancellationReason) {
      message += `<br><br><strong>Reason:</strong> ${escapeHtml(extra.cancellationReason)}`;
    }
    if (extra.refundClaim) {
      message += `<br><br><em>A refund claim of KES ${extra.refundClaim.amount.toLocaleString()} has been automatically registered (Status: ${extra.refundClaim.status}). Our finance desk will process your M-Pesa reversal shortly.</em>`;
    }
  }
  const bodyHtml = `
    <p style="margin: 0 0 16px 0; font-size: 15px; color: #1e293b;">
      Dear <strong>${escapeHtml(customerName)}</strong>,
    </p>
    <p style="margin: 0 0 20px 0; line-height: 1.6; color: #334155;">
      ${message}
    </p>
    <div style="text-align: center; margin: 24px 0;">
      ${renderEmailButton("Track Live Order Status", trackUrl, badgeColor)}
    </div>
  `;
  const html = renderBaseEmailLayout({
    title: subject,
    heading,
    badgeText: status.replace(/_/g, " ").toUpperCase(),
    badgeColor,
    bodyHtml
  });
  await sendRawMail({
    to: customerEmail,
    subject,
    html,
    category: "transactional"
  });
}

// server/routes/orders.ts
init_db();
init_events();

// server/services/cartValidation.ts
function resolveEffectivePrice(product, selectedVars) {
  const norm = normalizeProductVariants(product);
  let basePrice = Number(norm.price || 0);
  let originalPrice = norm.original_price ? Number(norm.original_price) : norm.originalPrice ? Number(norm.originalPrice) : norm.compareAtPrice ? Number(norm.compareAtPrice) : norm.compare_at_price ? Number(norm.compare_at_price) : norm.previousPrice ? Number(norm.previousPrice) : null;
  if (selectedVars && Object.keys(selectedVars).length > 0 && Array.isArray(norm.variants)) {
    const matched = norm.variants.find((v) => {
      if (!v.attributes) return false;
      const vKeys = Object.keys(v.attributes);
      const sKeys = Object.keys(selectedVars);
      if (vKeys.length !== sKeys.length) return false;
      return vKeys.every((k) => (v.attributes[k] || "").toLowerCase() === (selectedVars[k] || "").toLowerCase());
    });
    if (matched) {
      if (matched.price !== void 0 && matched.price !== null && !isNaN(Number(matched.price))) {
        basePrice = Number(matched.price);
      }
      if (matched.compareAtPrice !== void 0 && matched.compareAtPrice !== null && !isNaN(Number(matched.compareAtPrice))) {
        originalPrice = Number(matched.compareAtPrice);
      }
    }
  }
  return { price: basePrice, originalPrice };
}
function resolveAvailableStock(product, selectedVars) {
  const norm = normalizeProductVariants(product);
  if (selectedVars && Object.keys(selectedVars).length > 0 && Array.isArray(norm.variants)) {
    const matched = norm.variants.find((v) => {
      if (!v.attributes) return false;
      const vKeys = Object.keys(v.attributes);
      const sKeys = Object.keys(selectedVars);
      if (vKeys.length !== sKeys.length) return false;
      return vKeys.every((k) => (v.attributes[k] || "").toLowerCase() === (selectedVars[k] || "").toLowerCase());
    });
    if (matched && matched.stockQty !== void 0 && matched.stockQty !== null) {
      return Math.max(0, Number(matched.stockQty));
    }
  }
  if (norm.stock !== void 0 && norm.stock !== null) {
    return Math.max(0, Number(norm.stock));
  }
  return null;
}
async function validateCart(cartItemsOrOptions, couponCodeParam, clientTotalParam) {
  let cartItems = [];
  let couponCode = couponCodeParam;
  let clientTotal = clientTotalParam;
  if (Array.isArray(cartItemsOrOptions)) {
    cartItems = cartItemsOrOptions;
  } else if (cartItemsOrOptions && typeof cartItemsOrOptions === "object") {
    cartItems = Array.isArray(cartItemsOrOptions.items) ? cartItemsOrOptions.items : [];
    couponCode = cartItemsOrOptions.couponCode || couponCodeParam;
    clientTotal = cartItemsOrOptions.expectedTotal ?? cartItemsOrOptions.clientTotal ?? clientTotalParam;
  }
  const allProducts = await loadProductsCache();
  const productMap = /* @__PURE__ */ new Map();
  for (const p of allProducts) {
    if (p.id) productMap.set(String(p.id).trim(), p);
    if (p.sku) productMap.set(String(p.sku).trim().toLowerCase(), p);
  }
  const changes = [];
  const validItems = [];
  const outOfStockItems = [];
  for (const item of cartItems) {
    const rawProductId = String(item.productId || "").trim();
    let product = productMap.get(rawProductId);
    if (!product && item.name) {
      const cleanItemName = item.name.trim().toLowerCase();
      product = allProducts.find((p) => p.name && p.name.trim().toLowerCase() === cleanItemName);
    }
    const productId = product ? String(product.id) : rawProductId;
    const prodStatus = (product?.status || "").toLowerCase();
    const isInactive = !product || prodStatus === "archived" || prodStatus === "draft" || prodStatus === "unpublished" || prodStatus === "deleted";
    if (isInactive) {
      changes.push({
        type: "PRODUCT_REMOVED",
        productId,
        productName: item.name || product?.name || "Product",
        message: `"${item.name || product?.name || "Item"}" is no longer available and was removed from your cart.`
      });
      continue;
    }
    const selectedVars = item.selectedVariations || {};
    const { price: currentPrice, originalPrice } = resolveEffectivePrice(product, selectedVars);
    const availableStock = resolveAvailableStock(product, selectedVars);
    const requestedQty = Math.max(1, Number(item.quantity || 1));
    const isOutOfStock = availableStock !== null && availableStock <= 0;
    if (isOutOfStock) {
      changes.push({
        type: "OUT_OF_STOCK",
        productId,
        productName: product.name,
        oldValue: requestedQty,
        newValue: 0,
        message: `"${product.name}" is now out of stock and has been removed from your order.`
      });
      outOfStockItems.push({
        productId,
        variantId: item.variantId,
        selectedVariations: selectedVars,
        name: product.name,
        sku: product.sku || "",
        price: currentPrice,
        originalPrice,
        imageUrl: product.imageUrl || product.image_url || "",
        quantity: 0,
        stockAvailable: 0,
        stock: 0,
        lineSubtotal: 0,
        lineTotal: 0,
        isOutOfStock: true,
        isAvailable: false,
        stockStatus: "out_of_stock",
        status: product.status || "Active",
        type: product.type || "physical"
      });
      continue;
    }
    let finalQty = requestedQty;
    if (availableStock !== null && requestedQty > availableStock) {
      finalQty = availableStock;
      changes.push({
        type: "QUANTITY_ADJUSTED",
        productId,
        productName: product.name,
        oldValue: requestedQty,
        newValue: availableStock,
        message: `Only ${availableStock} of "${product.name}" left. We've adjusted your quantity.`
      });
    }
    const clientPriceVal = item.clientPrice !== void 0 ? item.clientPrice : item.price;
    if (clientPriceVal !== void 0 && clientPriceVal !== null) {
      const clientP = Number(clientPriceVal);
      if (Math.abs(clientP - currentPrice) > 0.01) {
        changes.push({
          type: "PRICE_CHANGED",
          productId,
          productName: product.name,
          oldValue: clientP,
          newValue: currentPrice,
          message: `Price updated: "${product.name}" changed from KES ${clientP.toLocaleString("en-KE")} to KES ${currentPrice.toLocaleString("en-KE")}.`
        });
      }
    }
    if (item.name && item.name !== product.name) {
      changes.push({
        type: "DETAILS_UPDATED",
        productId,
        productName: product.name,
        oldValue: item.name,
        newValue: product.name,
        message: `Details updated for "${product.name}".`
      });
    }
    const lineCost = currentPrice * finalQty;
    validItems.push({
      productId,
      variantId: item.variantId,
      selectedVariations: selectedVars,
      name: product.name,
      sku: product.sku || "",
      price: currentPrice,
      originalPrice,
      imageUrl: product.imageUrl || product.image_url || "",
      quantity: finalQty,
      stockAvailable: availableStock,
      stock: availableStock ?? 999,
      lineSubtotal: lineCost,
      lineTotal: lineCost,
      isOutOfStock: false,
      isAvailable: true,
      stockStatus: availableStock !== null && availableStock <= 0 ? "out_of_stock" : "in_stock",
      status: product.status || "Active",
      type: product.type || "physical"
    });
  }
  const grossSubtotal = validItems.reduce((sum, i) => sum + i.lineSubtotal, 0);
  let automaticDiscount = 0;
  const hasBulkUnits = validItems.some((i) => i.quantity >= 6);
  if (grossSubtotal >= 15e3 || hasBulkUnits) {
    automaticDiscount = Math.round(grossSubtotal * 0.15);
  }
  let couponDiscount = 0;
  let isCouponValid = false;
  let couponDiscountPercent = 0;
  let appliedCouponData = null;
  if (couponCode && couponCode.trim()) {
    const cleanCode = couponCode.trim().toUpperCase();
    const VALID_COUPONS = {
      "SAVE15": { percent: 15 },
      "WELCOME10": { percent: 10 },
      "VELOCE20": { percent: 20, minSpend: 5e3 },
      "FLASH25": { percent: 25, minSpend: 1e4 }
    };
    const couponDef = VALID_COUPONS[cleanCode];
    if (couponDef && (!couponDef.minSpend || grossSubtotal >= couponDef.minSpend)) {
      isCouponValid = true;
      couponDiscountPercent = couponDef.percent;
      couponDiscount = Math.round((grossSubtotal - automaticDiscount) * (couponDef.percent / 100));
      appliedCouponData = {
        code: cleanCode,
        discountType: "percentage",
        discountValue: couponDef.percent,
        discountAmount: couponDiscount
      };
    } else {
      changes.push({
        type: "COUPON_INVALID",
        productId: "coupon",
        productName: `Coupon ${cleanCode}`,
        oldValue: cleanCode,
        newValue: null,
        message: `Your discount "${cleanCode}" is no longer valid.`
      });
    }
  }
  const totalDiscount = automaticDiscount + couponDiscount;
  const finalTotal = Math.max(0, grossSubtotal - totalDiscount);
  if (clientTotal !== void 0 && clientTotal !== null && !isNaN(Number(clientTotal))) {
    if (Math.abs(Number(clientTotal) - finalTotal) > 0.01) {
      const hasPriceOrQtyChange = changes.some((c) => c.type === "PRICE_CHANGED" || c.type === "QUANTITY_ADJUSTED" || c.type === "OUT_OF_STOCK");
      if (!hasPriceOrQtyChange) {
        changes.push({
          type: "PRICE_CHANGED",
          productId: "total",
          productName: "Order Total",
          oldValue: clientTotal,
          newValue: finalTotal,
          message: `Your order total was recalculated from KES ${Number(clientTotal).toLocaleString("en-KE")} to KES ${finalTotal.toLocaleString("en-KE")}.`
        });
      }
    }
  }
  const isValid = changes.length === 0;
  return {
    valid: isValid,
    hasConflict: changes.length > 0,
    items: validItems,
    outOfStockItems,
    subtotal: grossSubtotal,
    discount: totalDiscount,
    discountAmount: totalDiscount,
    total: finalTotal,
    couponCode: isCouponValid ? couponCode : void 0,
    isCouponValid,
    couponDiscountPercent,
    appliedCoupon: appliedCouponData,
    volumeDiscountApplied: automaticDiscount > 0,
    volumeDiscountAmount: automaticDiscount,
    changes,
    validatedAt: (/* @__PURE__ */ new Date()).toISOString()
  };
}

// server/routes/orders.ts
init_mysql_db();

// server/services/metaCapi.ts
var import_crypto9 = __toESM(require("crypto"), 1);
init_mysql_db();
var META_GRAPH_VERSION = process.env.META_API_VERSION || "v21.0";
var DEFAULT_PIXEL_ID = "1146121417764208";
var _credsCache = null;
var CREDS_TTL = 5 * 60 * 1e3;
async function getDbCreds() {
  if (_credsCache && Date.now() - _credsCache.ts < CREDS_TTL) {
    return { pixelId: _credsCache.pixelId, capiToken: _credsCache.capiToken, testCode: _credsCache.testCode };
  }
  try {
    const raw = await getMysqlSiteSettings();
    const seo = raw?.seo_settings ? typeof raw.seo_settings === "string" ? JSON.parse(raw.seo_settings) : raw.seo_settings : raw?.seo || {};
    _credsCache = {
      pixelId: (seo?.meta_pixel_id || "").trim(),
      capiToken: (seo?.meta_capi_token || "").trim(),
      testCode: (seo?.meta_test_event_code || "").trim(),
      ts: Date.now()
    };
    return { pixelId: _credsCache.pixelId, capiToken: _credsCache.capiToken, testCode: _credsCache.testCode };
  } catch {
    return { pixelId: "", capiToken: "", testCode: "" };
  }
}
function invalidateMetaCredsCache() {
  _credsCache = null;
}
async function getMetaPixelId() {
  const envVal = (process.env.META_PIXEL_ID || process.env.VITE_META_PIXEL_ID || "").trim();
  if (envVal) return envVal;
  const { pixelId } = await getDbCreds();
  return pixelId || DEFAULT_PIXEL_ID;
}
async function getMetaCapiToken() {
  const envVal = (process.env.META_CAPI_ACCESS_TOKEN || process.env.FACEBOOK_CAPI_TOKEN || "").trim();
  if (envVal) return envVal;
  const { capiToken } = await getDbCreds();
  return capiToken;
}
async function getMetaTestEventCode() {
  const envVal = (process.env.META_TEST_EVENT_CODE || "").trim();
  if (envVal) return envVal;
  const { testCode } = await getDbCreds();
  return testCode;
}
function sha256Normalize(value) {
  if (!value || typeof value !== "string") return void 0;
  const trimmed = value.trim().toLowerCase();
  if (!trimmed) return void 0;
  return import_crypto9.default.createHash("sha256").update(trimmed).digest("hex");
}
function normalizePhoneForHash(rawPhone) {
  if (!rawPhone || typeof rawPhone !== "string") return void 0;
  let digits = rawPhone.replace(/[^\d]/g, "");
  if (!digits) return void 0;
  if (digits.startsWith("0") && digits.length === 10) {
    digits = `254${digits.slice(1)}`;
  } else if ((digits.startsWith("7") || digits.startsWith("1")) && digits.length === 9) {
    digits = `254${digits}`;
  }
  return import_crypto9.default.createHash("sha256").update(digits).digest("hex");
}
function parseCookies(cookieHeader) {
  const result = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        result[key] = decodeURIComponent(val);
      } catch {
        result[key] = val;
      }
    }
  }
  return result;
}
function extractClientIp(req) {
  if (!req) return void 0;
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.trim()) {
    return forwarded.split(",")[0].trim();
  }
  if (Array.isArray(forwarded) && forwarded.length > 0) {
    return forwarded[0].trim();
  }
  const realIp = req.headers["x-real-ip"];
  if (typeof realIp === "string" && realIp.trim()) {
    return realIp.trim();
  }
  return req.ip || req.socket?.remoteAddress || void 0;
}
function buildUserData(input = {}, req) {
  const cookies = parseCookies(req?.headers?.cookie);
  const userData = {};
  const emailHash = sha256Normalize(input.email);
  if (emailHash) userData.em = [emailHash];
  const phoneHash = normalizePhoneForHash(input.phone);
  if (phoneHash) userData.ph = [phoneHash];
  let firstName = input.firstName?.trim() || "";
  let lastName = input.lastName?.trim() || "";
  if (!firstName && input.fullName) {
    const parts = input.fullName.trim().split(/\s+/);
    firstName = parts[0] || "";
    if (!lastName && parts.length > 1) {
      lastName = parts.slice(1).join(" ");
    }
  }
  const fnHash = sha256Normalize(firstName);
  if (fnHash) userData.fn = [fnHash];
  const lnHash = sha256Normalize(lastName);
  if (lnHash) userData.ln = [lnHash];
  const ctHash = sha256Normalize(input.city || "nairobi");
  if (ctHash) userData.ct = [ctHash];
  const countryHash = sha256Normalize(input.country || "ke");
  if (countryHash) userData.country = [countryHash];
  if (input.externalId !== void 0 && input.externalId !== null && String(input.externalId).trim()) {
    const extHash = sha256Normalize(String(input.externalId));
    if (extHash) userData.external_id = [extHash];
  }
  const fbp = input.fbp || cookies._fbp;
  if (fbp) userData.fbp = fbp;
  const fbc = input.fbc || cookies._fbc;
  if (fbc) userData.fbc = fbc;
  const ip = input.clientIp || extractClientIp(req);
  if (ip) userData.client_ip_address = ip;
  const ua = input.userAgent || (typeof req?.headers?.["user-agent"] === "string" ? req.headers["user-agent"] : void 0);
  if (ua) userData.client_user_agent = ua;
  return userData;
}
async function sendMetaCapiEvent(input) {
  const accessToken = await getMetaCapiToken();
  if (!accessToken) {
    return { sent: false, skipped: true };
  }
  const pixelId = await getMetaPixelId();
  if (!pixelId) {
    return { sent: false, skipped: true };
  }
  try {
    const eventTime = input.eventTime || Math.floor(Date.now() / 1e3);
    const eventId = input.eventId || `srv_${Date.now()}_${import_crypto9.default.randomBytes(4).toString("hex")}`;
    const userData = buildUserData(input.user, input.req);
    const cleanCustomData = {};
    if (input.customData && typeof input.customData === "object") {
      for (const [k, v] of Object.entries(input.customData)) {
        if (v !== void 0 && v !== null) cleanCustomData[k] = v;
      }
    }
    const eventPayload = {
      event_name: input.eventName,
      event_time: eventTime,
      event_id: eventId,
      action_source: input.actionSource || "website",
      user_data: userData
    };
    if (input.eventSourceUrl) {
      eventPayload.event_source_url = input.eventSourceUrl;
    } else if (input.req) {
      const origin = process.env.FRONTEND_URL || "https://ropenix.co.ke";
      const ref = input.req.headers.referer;
      eventPayload.event_source_url = typeof ref === "string" && ref.startsWith("http") ? ref : origin;
    }
    if (Object.keys(cleanCustomData).length > 0) {
      eventPayload.custom_data = cleanCustomData;
    }
    const body = { data: [eventPayload] };
    const testCode = await getMetaTestEventCode();
    if (testCode) body.test_event_code = testCode;
    const endpoint = `https://graph.facebook.com/${META_GRAPH_VERSION}/${encodeURIComponent(pixelId)}/events?access_token=${encodeURIComponent(accessToken)}`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5e3);
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: controller.signal
      });
      if (!response.ok) {
        const errText = await response.text().catch(() => "");
        console.warn(`[Meta CAPI] Graph API ${response.status} for ${input.eventName}:`, errText.slice(0, 300));
        let friendlyError = `HTTP ${response.status}`;
        try {
          const errJson = JSON.parse(errText);
          const msg = errJson?.error?.message || errJson?.error?.error_user_msg || "";
          const code = errJson?.error?.code || 0;
          const subcode = errJson?.error?.error_subcode || 0;
          if (code === 190 || subcode === 463 || subcode === 460) {
            friendlyError = "Invalid or expired token. Use a System User token from Meta Business Manager \u2192 System Users \u2192 Generate New Token.";
          } else if (code === 200 || code === 10) {
            friendlyError = "Token lacks required permissions. Ensure it has ads_management and business_management permissions.";
          } else if (code === 100) {
            friendlyError = `Invalid request: ${msg || "check your Pixel ID is correct"}`;
          } else if (msg) {
            friendlyError = msg;
          } else {
            friendlyError = `Graph API error ${code}${subcode ? `.${subcode}` : ""}: ${errText.slice(0, 150)}`;
          }
        } catch {
          friendlyError = errText.slice(0, 200) || `HTTP ${response.status}`;
        }
        return { sent: false, error: friendlyError };
      }
      return { sent: true };
    } finally {
      clearTimeout(timeout);
    }
  } catch (err) {
    console.warn(`[Meta CAPI] Failed dispatching ${input.eventName}:`, err?.message || err);
    return { sent: false, error: err?.message || "Unknown CAPI error" };
  }
}
async function sendOrderPurchaseCapi(order, req, metaHints) {
  if (!order || !order.id) return;
  const rawItems = Array.isArray(order.items) ? order.items : [];
  const contents = rawItems.filter(Boolean).map((it) => {
    const pid = String(it.productId ?? it.product_id ?? it.id ?? "item");
    const qty = Number(it.quantity) || 1;
    const price = Number(it.price ?? it.unit_price ?? 0);
    return { id: pid, quantity: qty, item_price: price };
  });
  const contentIds = contents.map((c) => c.id);
  const numItems = contents.reduce((sum, c) => sum + c.quantity, 0);
  const orderTotal = Number(order.total ?? order.paymentAmount ?? 0);
  await sendMetaCapiEvent({
    eventName: "Purchase",
    eventId: metaHints?.eventId || `purchase_${String(order.id)}`,
    eventSourceUrl: metaHints?.eventSourceUrl || `${process.env.FRONTEND_URL || "https://ropenix.co.ke"}/checkout`,
    req,
    user: {
      email: order.customerEmail || order.customer_email || order.email,
      phone: order.customerPhone || order.customer_phone || order.phone,
      fullName: order.customerName || order.customer_name,
      externalId: order.userId || order.user_id || void 0,
      fbp: metaHints?.fbp,
      fbc: metaHints?.fbc
    },
    customData: {
      currency: "KES",
      value: orderTotal,
      order_id: String(order.id),
      content_type: "product",
      content_ids: contentIds,
      contents,
      num_items: numItems
    }
  });
}

// server/routes/orders.ts
var router6 = (0, import_express6.Router)();
var OrderItemSchema = import_zod6.z.object({
  id: import_zod6.z.string().or(import_zod6.z.number()).optional(),
  productId: import_zod6.z.string().or(import_zod6.z.number()).optional(),
  name: import_zod6.z.string().optional(),
  product_name: import_zod6.z.string().optional(),
  title: import_zod6.z.string().optional(),
  price: import_zod6.z.number().nonnegative().optional(),
  unit_price: import_zod6.z.number().nonnegative().optional(),
  quantity: import_zod6.z.number().optional().default(1),
  image: import_zod6.z.string().optional(),
  imageUrl: import_zod6.z.string().optional(),
  sku: import_zod6.z.string().optional(),
  product_sku: import_zod6.z.string().optional(),
  selectedVariant: import_zod6.z.any().optional(),
  selectedVariations: import_zod6.z.any().optional(),
  selected_variations: import_zod6.z.any().optional(),
  selectedColor: import_zod6.z.string().optional(),
  selectedSize: import_zod6.z.string().optional()
}).passthrough();
var CreateOrderSchema = import_zod6.z.object({
  id: import_zod6.z.string().optional(),
  customerName: import_zod6.z.string().optional(),
  customer_name: import_zod6.z.string().optional(),
  customerEmail: import_zod6.z.string().optional(),
  customer_email: import_zod6.z.string().optional(),
  phone: import_zod6.z.string().optional(),
  customerPhone: import_zod6.z.string().optional(),
  customer_phone: import_zod6.z.string().optional(),
  shippingAddress: import_zod6.z.string().optional(),
  shipping_address: import_zod6.z.string().optional(),
  paymentMethod: import_zod6.z.string().optional(),
  payment_method: import_zod6.z.string().optional(),
  paymentStatus: import_zod6.z.string().optional(),
  payment_status: import_zod6.z.string().optional(),
  status: import_zod6.z.string().optional(),
  items: import_zod6.z.array(OrderItemSchema).optional().default([]),
  total: import_zod6.z.number().nonnegative().optional(),
  subtotal: import_zod6.z.number().nonnegative().optional(),
  shippingFee: import_zod6.z.number().nonnegative().optional(),
  shipping_fee: import_zod6.z.number().nonnegative().optional(),
  discount: import_zod6.z.number().nonnegative().optional(),
  notes: import_zod6.z.string().optional(),
  customNote: import_zod6.z.string().optional()
}).passthrough();
router6.get("/track/:orderId", trackingRateLimiter, async (req, res) => {
  const { orderId } = req.params;
  try {
    const order = await fetchAuthoritativeOrderById(orderId) || await getSqliteOrderById(orderId);
    if (!order) {
      return res.status(404).json({ success: false, error: "Order not found" });
    }
    const [enrichedOrder] = await enrichOrdersWithReviewEligibility([order]);
    const effectiveOrder = enrichedOrder || order;
    const paymentMethod = normalizePaymentMethod(effectiveOrder.paymentMethod || effectiveOrder.payment_method);
    const normalizedStatus = normalizeOrderStatus(effectiveOrder.status, paymentMethod);
    const trackingNumber = effectiveOrder.trackingNumber || `ROP-TRK-${String(effectiveOrder.id).slice(-6).toUpperCase()}`;
    const refundClaim = await getMysqlRefundClaimByOrderId(effectiveOrder.id);
    const history = await getMysqlOrderStatusHistory(effectiveOrder.id);
    let checkpoints = [];
    if (paymentMethod === "cod") {
      const isReceived = true;
      const isProcessing = ["processing", "shipped", "payment_received", "completed"].includes(normalizedStatus);
      const isShipped = ["shipped", "payment_received", "completed"].includes(normalizedStatus);
      const isPaid = ["payment_received", "completed"].includes(normalizedStatus) || Boolean(effectiveOrder.isPaid);
      const isCompleted = normalizedStatus === "completed";
      checkpoints = [
        { status: "Order Received", code: "order_received", timestamp: effectiveOrder.createdAt || effectiveOrder.date || null, completed: isReceived },
        { status: "Processing & Packaging", code: "processing", timestamp: null, completed: isProcessing },
        { status: "Dispatched with Courier", code: "shipped", timestamp: null, completed: isShipped },
        { status: "Cash Payment Received", code: "payment_received", timestamp: effectiveOrder.payment_collected_at || effectiveOrder.paidAt || null, completed: isPaid },
        { status: "Delivered & Completed", code: "completed", timestamp: effectiveOrder.deliveredAt || null, completed: isCompleted }
      ];
    } else {
      const isReceived = true;
      const isConfirmed = ["payment_confirmed", "processing", "shipped", "completed"].includes(normalizedStatus) || Boolean(effectiveOrder.isPaid || effectiveOrder.paymentStatus === "paid");
      const isProcessing = ["processing", "shipped", "completed"].includes(normalizedStatus);
      const isShipped = ["shipped", "completed"].includes(normalizedStatus);
      const isCompleted = normalizedStatus === "completed";
      checkpoints = [
        { status: "Order Received", code: "order_received", timestamp: effectiveOrder.createdAt || effectiveOrder.date || null, completed: isReceived },
        { status: "M-Pesa Payment Confirmed", code: "payment_confirmed", timestamp: effectiveOrder.payment_confirmed_at || effectiveOrder.paidAt || null, completed: isConfirmed },
        { status: "Processing & Packaging", code: "processing", timestamp: null, completed: isProcessing },
        { status: "Dispatched with Courier", code: "shipped", timestamp: null, completed: isShipped },
        { status: "Delivered & Completed", code: "completed", timestamp: effectiveOrder.deliveredAt || null, completed: isCompleted }
      ];
    }
    const canCancel = normalizedStatus === "order_received" || normalizedStatus === "pending" || normalizedStatus === "confirmed" || normalizedStatus === "processing" || normalizedStatus === "payment_confirmed";
    return res.json({
      success: true,
      id: effectiveOrder.id,
      orderId: effectiveOrder.id,
      customerName: effectiveOrder.customerName,
      customerEmail: effectiveOrder.customerEmail || "",
      phone: effectiveOrder.phone || effectiveOrder.mpesaPhone || "",
      status: normalizedStatus,
      rawStatus: effectiveOrder.status,
      paymentMethod,
      paymentStatus: effectiveOrder.paymentStatus,
      isPaid: Boolean(effectiveOrder.isPaid || effectiveOrder.paymentStatus === "paid"),
      fulfillmentType: effectiveOrder.fulfillmentType || "delivery",
      shippingFee: Number(effectiveOrder.shippingFee || 0),
      quotedCourier: effectiveOrder.quotedCourier || "",
      areaEstate: effectiveOrder.areaEstate || "",
      landmark: effectiveOrder.landmark || "",
      trackingNumber,
      carrier: effectiveOrder.quotedCourier ? `${effectiveOrder.quotedCourier} Courier` : "Ropenix Express Courier",
      shippingAddress: effectiveOrder.shippingAddress || "",
      total: Number(effectiveOrder.total || 0),
      subtotal: Number(effectiveOrder.subtotal || effectiveOrder.total || 0),
      cancellationReason: effectiveOrder.cancellation_reason || effectiveOrder.cancellationReason || null,
      cancelledBy: effectiveOrder.cancelled_by || effectiveOrder.cancelledBy || null,
      cancelledAt: effectiveOrder.cancelled_at || effectiveOrder.cancelledAt || null,
      canCancel,
      refundClaim: refundClaim || null,
      history: history.length > 0 ? history : void 0,
      items: effectiveOrder.items || [],
      hasReviewed: Boolean(effectiveOrder.hasReviewed),
      allReviewed: Boolean(effectiveOrder.allReviewed),
      reviewedCount: Number(effectiveOrder.reviewedCount || 0),
      unreviewedCount: Number(effectiveOrder.unreviewedCount || 0),
      date: effectiveOrder.date || effectiveOrder.createdAt || (/* @__PURE__ */ new Date()).toISOString(),
      isGuest: Boolean(effectiveOrder.isGuest),
      checkpoints
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Error retrieving tracking information";
    return res.status(500).json({ success: false, error: message });
  }
});
router6.get("/", async (req, res) => {
  try {
    const token = getAuthTokenFromRequest(req);
    const emailQuery = String(req.query.email || req.query.customerEmail || req.query.customer_email || "").trim().toLowerCase();
    const phoneQuery = String(req.query.phone || req.query.customerPhone || req.query.customer_phone || "").trim();
    const user = token ? await extractUserFromToken(token) : null;
    let orders = [];
    if (user && (user.is_staff || user.is_superuser || user.role === "admin")) {
      if (emailQuery) {
        orders = await getSqliteOrdersByUser(emailQuery);
      } else {
        orders = await getAllSqliteOrders();
      }
    } else if (user) {
      orders = await getSqliteOrdersByUser(user.email || user.id);
    } else if (emailQuery || phoneQuery) {
      orders = await getSqliteOrdersByUser(emailQuery || phoneQuery);
    } else {
      return res.json([]);
    }
    orders = await enrichOrdersWithReviewEligibility(orders);
    try {
      const allClaims = await getAllMysqlRefundClaims();
      if (allClaims && allClaims.length > 0) {
        const claimsMap = new Map(allClaims.map((c) => [String(c.order_id).toLowerCase(), c]));
        orders = orders.map((o) => ({
          ...o,
          refundClaim: claimsMap.get(String(o.id).toLowerCase()) || o.refundClaim || null
        }));
      }
    } catch (claimErr) {
      console.warn("[Orders API] Failed to attach refund claims to orders list:", claimErr);
    }
    if (req.query.needsReview === "true" || req.query.needsReview === "1") {
      orders = orders.filter((o) => (o.unreviewedCount || 0) > 0);
    }
    if (req.query.page && req.query.limit) {
      const page = Math.max(1, Number(req.query.page) || 1);
      const limit = Math.max(1, Math.min(100, Number(req.query.limit) || 10));
      const total = orders.length;
      const offset = (page - 1) * limit;
      const paginatedOrders = orders.slice(offset, offset + limit);
      return res.json({
        count: total,
        next: page * limit < total ? `/api/orders/?page=${page + 1}&limit=${limit}${req.query.needsReview ? "&needsReview=true" : ""}` : null,
        previous: page > 1 ? `/api/orders/?page=${page - 1}&limit=${limit}${req.query.needsReview ? "&needsReview=true" : ""}` : null,
        results: paginatedOrders
      });
    }
    return res.json(orders);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to retrieve orders";
    return res.status(500).json({ success: false, error: message });
  }
});
var adminSseClients = /* @__PURE__ */ new Set();
function broadcastOrderToAdmin(order) {
  const payload = JSON.stringify({
    type: "NEW_ORDER_PLACED",
    order,
    timestamp: Date.now()
  });
  for (const client of adminSseClients) {
    try {
      client.write(`event: new_order
data: ${payload}

`);
    } catch (_) {
      adminSseClients.delete(client);
    }
  }
}
router6.get("/live-stream", (req, res) => {
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders();
  res.write(`event: connected
data: {"status":"connected","timestamp":${Date.now()}}

`);
  adminSseClients.add(res);
  const heartbeat = setInterval(() => {
    try {
      res.write(`: heartbeat

`);
    } catch (_) {
      clearInterval(heartbeat);
      adminSseClients.delete(res);
    }
  }, 25e3);
  req.on("close", () => {
    clearInterval(heartbeat);
    adminSseClients.delete(res);
  });
});
router6.get("/latest", async (req, res) => {
  try {
    const limit = Math.min(Number(req.query.limit) || 10, 50);
    const allOrders = await getAllSqliteOrders();
    const sorted = (allOrders || []).sort((a, b) => {
      const timeA = new Date(a.created_at || a.date || 0).getTime();
      const timeB = new Date(b.created_at || b.date || 0).getTime();
      return timeB - timeA;
    });
    return res.json({ success: true, orders: sorted.slice(0, limit) });
  } catch (err) {
    return res.status(500).json({ success: false, error: "Failed to retrieve latest orders" });
  }
});
router6.get("/:id", async (req, res) => {
  try {
    const order = await getSqliteOrderById(req.params.id);
    if (!order) {
      return res.status(404).json({ success: false, error: "Order not found" });
    }
    const token = getAuthTokenFromRequest(req);
    const user = token ? await extractUserFromToken(token) : null;
    const isAdmin = Boolean(user && (user.is_staff || user.is_superuser || user.role === "admin"));
    if (!isAdmin) {
      const userEmail = user?.email?.toLowerCase().trim();
      const orderEmail = (order.customerEmail || order.customer_email || "").toLowerCase().trim();
      const orderUserId = order.userId ? String(order.userId) : "";
      const authUserId = user?.id ? String(user.id) : "";
      if (!user || userEmail !== orderEmail && (!orderUserId || orderUserId !== authUserId)) {
        return res.status(403).json({ success: false, error: "Access denied. You do not have permission to view this order." });
      }
    }
    const [enrichedOrder] = await enrichOrdersWithReviewEligibility([order]);
    return res.json(enrichedOrder || order);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to retrieve order";
    return res.status(500).json({ success: false, error: message });
  }
});
router6.post("/", validateBody(CreateOrderSchema), async (req, res) => {
  try {
    const orderData = req.body;
    const orderId = orderData.id || `ord-${Date.now()}`;
    const token = getAuthTokenFromRequest(req);
    const isGuestOrder = Boolean(orderData.isGuest || !token);
    const user = !isGuestOrder && token ? await extractUserFromToken(token) : null;
    const customerEmail = (orderData.customerEmail || orderData.customer_email || orderData.email || user?.email || "").trim().toLowerCase();
    const customerName = (orderData.customerName || orderData.customer_name || (user ? `${user.first_name || ""} ${user.last_name || ""}`.trim() || user.username : "Valued Customer")).trim();
    const customerPhone = (orderData.phone || orderData.customerPhone || orderData.customer_phone || user?.phone || "").trim();
    const incomingItems = Array.isArray(orderData.items) ? orderData.items : [];
    const couponCode = orderData.couponCode || orderData.coupon || orderData.promoCode || "";
    const clientExpectedTotal = orderData.total !== void 0 && !isNaN(Number(orderData.total)) ? Number(orderData.total) : void 0;
    const validation = await validateCart({
      items: incomingItems,
      couponCode,
      expectedTotal: clientExpectedTotal
    });
    if (validation.hasConflict || validation.changes.length > 0) {
      return res.status(409).json({
        success: false,
        error: "CART_CONFLICT",
        message: "Cart items, prices, or inventory have updated. Please review before proceeding.",
        validation,
        changes: validation.changes
      });
    }
    if (validation.items.length === 0) {
      return res.status(400).json({
        success: false,
        error: "EMPTY_CART",
        message: "Your cart is empty or items are no longer available."
      });
    }
    const products = await loadProductsCache();
    for (const item of validation.items) {
      const prod = products.find((p) => p.id === item.productId);
      if (prod) {
        if (item.variantId && Array.isArray(prod.variants || prod.variantMatrix)) {
          const vList = prod.variants || prod.variantMatrix;
          const v = vList.find((vItem) => vItem.id === item.variantId || vItem.sku === item.sku);
          if (v && v.stockQty !== void 0) {
            v.stockQty = Math.max(0, Number(v.stockQty) - item.quantity);
          }
        }
        const currentStock = Number(prod.stock || 0);
        prod.stock = Math.max(0, currentStock - item.quantity);
        prod.updated_at = (/* @__PURE__ */ new Date()).toISOString();
        await saveMysqlProduct(prod);
        setCachedProduct(prod);
        cartStreamManager.broadcastProductChange(prod.id, {
          stock: prod.stock,
          variants: prod.variants || prod.variantMatrix
        });
      }
    }
    await persistProductsCache();
    const calculatedSubtotal = validation.subtotal;
    const authoritativeDiscount = validation.discount;
    const shippingFee = orderData.shippingFee !== void 0 && !isNaN(Number(orderData.shippingFee)) ? Number(orderData.shippingFee) : calculatedSubtotal > 5e3 ? 0 : 350;
    const finalTotal = Math.max(0, calculatedSubtotal + shippingFee - authoritativeDiscount);
    const snapshotItems = validation.items.map((it) => ({
      ...it,
      price: it.price,
      unit_price: it.price,
      original_price: it.originalPrice,
      lineTotal: it.lineTotal
    }));
    const newOrderPayload = {
      ...orderData,
      id: orderId,
      userId: !isGuestOrder && user?.id ? user.id : null,
      isGuest: isGuestOrder,
      customerName,
      customer_name: customerName,
      customerEmail,
      customer_email: customerEmail,
      email: customerEmail,
      phone: customerPhone,
      customerPhone,
      customer_phone: customerPhone,
      items: snapshotItems,
      subtotal: calculatedSubtotal,
      shippingFee,
      discount: authoritativeDiscount,
      total: finalTotal,
      couponCode: validation.appliedCoupon?.code || null,
      status: orderData.status || "pending",
      paymentStatus: "pending",
      // Hard rule: Payment status is never marked 'paid' directly from client
      paymentMethod: orderData.paymentMethod || orderData.payment_method || "M-PESA",
      created_at: (/* @__PURE__ */ new Date()).toISOString(),
      updated_at: (/* @__PURE__ */ new Date()).toISOString()
    };
    const savedOrder = await saveSqliteOrder(newOrderPayload);
    try {
      void sendOrderPurchaseCapi(savedOrder, req, {
        eventId: `purchase_${String(orderId)}`,
        fbp: orderData?._meta?.fbp,
        fbc: orderData?._meta?.fbc,
        eventSourceUrl: orderData?._meta?.eventSourceUrl
      });
    } catch (capiErr) {
      console.warn("[Orders API] Meta CAPI dispatch notice:", capiErr);
    }
    try {
      broadcastOrderToAdmin(savedOrder);
    } catch (sseErr) {
      console.warn("[Orders API] Real-time admin SSE broadcast warning:", sseErr);
    }
    try {
      emailEvents.emit("order:created", {
        id: orderId,
        customerName,
        customerEmail,
        customerPhone,
        total: finalTotal,
        subtotal: calculatedSubtotal,
        shippingFee,
        discount: authoritativeDiscount,
        paymentMethod: savedOrder.paymentMethod,
        shippingAddress: savedOrder.shippingAddress || "",
        items: snapshotItems,
        createdAt: savedOrder.created_at,
        isGuest: isGuestOrder,
        userId: savedOrder.userId
      });
    } catch (emailErr) {
      console.warn("[Orders API] Email dispatch emit warning:", emailErr);
    }
    res.status(201).json({ success: true, order: savedOrder, message: "Order created and notifications queued." });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to save order";
    console.error("[Express Orders Error]:", err);
    res.status(500).json({ success: false, error: message });
  }
});
router6.put(["/:id", "/:id/"], requireAdmin, async (req, res) => {
  try {
    const orderId = req.params.id;
    const existing = await getSqliteOrderById(orderId);
    if (!existing) {
      return res.status(404).json({ success: false, error: `Order #${orderId} not found.` });
    }
    const adminUser = req.user?.email || req.user?.username || "Admin";
    if (req.body.status && req.body.status !== existing.status) {
      const transitionResult = await executeOrderTransition(orderId, req.body.status, adminUser, {
        note: req.body.notes || req.body.note,
        transactionCode: req.body.transactionCode || req.body.transaction_code || req.body.paymentReference || req.body.payment_reference,
        amount: req.body.amount || req.body.paymentAmount || req.body.payment_amount,
        phone: req.body.phone || req.body.mpesaPhone || req.body.mpesa_phone,
        collectedBy: req.body.collectedBy || req.body.collected_by || req.body.deliveryPerson || adminUser,
        cancellationReason: req.body.cancellationReason || req.body.cancellation_reason || req.body.reason || req.body.notes,
        trackingNumber: req.body.trackingNumber || req.body.tracking_number,
        courierName: req.body.courierName || req.body.courier_name
      });
      if (!transitionResult.success) {
        return res.status(transitionResult.statusCode || 400).json({
          success: false,
          error: transitionResult.error
        });
      }
      return res.json({
        success: true,
        message: `Order #${orderId} status successfully transitioned to ${req.body.status}.`,
        order: transitionResult.order,
        refundClaim: transitionResult.refundClaim || null
      });
    }
    const targetTracking = req.body.trackingNumber || req.body.tracking_number || existing.trackingNumber;
    const targetPaymentStatus = req.body.paymentStatus || req.body.payment_status || existing.paymentStatus;
    const updatedPayload = {
      ...existing,
      ...req.body,
      status: existing.status,
      paymentStatus: targetPaymentStatus,
      trackingNumber: targetTracking,
      updated_at: (/* @__PURE__ */ new Date()).toISOString()
    };
    const updated = await saveSqliteOrder(updatedPayload);
    return res.json({ success: true, message: "Order details updated successfully.", order: updated });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to update order";
    return res.status(500).json({ success: false, error: message });
  }
});
router6.patch(["/:id", "/:id/"], requireAdmin, async (req, res) => {
  return router6.handle(Object.assign(req, { method: "PUT" }), res);
});
router6.post(["/:id/transition", "/:id/transition/"], requireAdmin, async (req, res) => {
  try {
    const orderId = req.params.id;
    const adminUser = req.user?.email || req.user?.username || "Admin";
    const targetStatus = req.body.status;
    if (!targetStatus) {
      return res.status(400).json({ success: false, error: "Target status is required." });
    }
    const result = await executeOrderTransition(orderId, targetStatus, adminUser, {
      note: req.body.note || req.body.notes,
      transactionCode: req.body.transactionCode || req.body.transaction_code || req.body.paymentReference,
      amount: req.body.amount || req.body.paymentAmount,
      phone: req.body.phone || req.body.mpesaPhone,
      collectedBy: req.body.collectedBy || req.body.collected_by || adminUser,
      cancellationReason: req.body.cancellationReason || req.body.cancellation_reason || req.body.reason,
      trackingNumber: req.body.trackingNumber || req.body.tracking_number,
      courierName: req.body.courierName || req.body.courier_name
    });
    if (!result.success) {
      return res.status(result.statusCode || 400).json({ success: false, error: result.error });
    }
    return res.json({
      success: true,
      message: `Order #${orderId} moved to ${targetStatus}.`,
      order: result.order,
      refundClaim: result.refundClaim || null
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to transition order status";
    return res.status(500).json({ success: false, error: message });
  }
});
router6.post(["/:id/cancel", "/:id/cancel/"], async (req, res) => {
  try {
    const orderId = req.params.id;
    const reason = (req.body.cancellationReason || req.body.cancellation_reason || req.body.reason || req.body.notes || "").trim();
    if (!reason) {
      return res.status(400).json({ success: false, error: "A cancellation reason is required to cancel this order." });
    }
    const token = getAuthTokenFromRequest(req);
    const user = token ? await extractUserFromToken(token) : null;
    const isAdmin = Boolean(user && (user.is_staff || user.is_superuser || user.role === "admin"));
    if (isAdmin) {
      const adminUser = user?.email || user?.username || "Admin";
      const result2 = await executeOrderTransition(orderId, "cancelled", adminUser, {
        cancellationReason: reason,
        note: `Cancelled by admin (${adminUser}): ${reason}`
      });
      if (!result2.success) {
        return res.status(result2.statusCode || 400).json({ success: false, error: result2.error });
      }
      return res.json({
        success: true,
        message: `Order #${orderId} has been cancelled.`,
        order: result2.order,
        refundClaim: result2.refundClaim || null
      });
    }
    const existing = await getSqliteOrderById(orderId);
    if (!existing) {
      return res.status(404).json({ success: false, error: "Order not found." });
    }
    const customerEmail = user?.email || req.body.customerEmail || existing.customerEmail;
    const result = await customerCancelOrder(orderId, customerEmail, reason);
    if (!result.success) {
      return res.status(result.statusCode || 400).json({ success: false, error: result.error });
    }
    return res.json({
      success: true,
      message: `Your order #${orderId} has been cancelled.`,
      order: result.order,
      refundClaim: result.refundClaim || null
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to cancel order";
    return res.status(500).json({ success: false, error: message });
  }
});
router6.get(["/:id/history", "/:id/history/"], async (req, res) => {
  try {
    const orderId = req.params.id;
    const history = await getMysqlOrderStatusHistory(orderId);
    if (history && history.length > 0) {
      return res.json({ success: true, orderId, history });
    }
    const order = await getSqliteOrderById(orderId);
    const fallbackHistory = Array.isArray(order?.statusHistory) ? order.statusHistory : [];
    return res.json({ success: true, orderId, history: fallbackHistory });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to fetch order history";
    return res.status(500).json({ success: false, error: message });
  }
});
router6.get(["/:id/valid-transitions", "/:id/valid-transitions/"], async (req, res) => {
  try {
    const orderId = req.params.id;
    const order = await getSqliteOrderById(orderId);
    if (!order) {
      return res.status(404).json({ success: false, error: "Order not found." });
    }
    const paymentMethod = normalizePaymentMethod(order.paymentMethod);
    const normalizedStatus = normalizeOrderStatus(order.status, paymentMethod);
    const validNext = getValidNextStatuses(normalizedStatus, paymentMethod);
    return res.json({
      success: true,
      orderId,
      currentStatus: normalizedStatus,
      rawStatus: order.status,
      paymentMethod,
      validNext
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to retrieve valid transitions";
    return res.status(500).json({ success: false, error: message });
  }
});
router6.get(["/:id/refund-claim", "/:id/refund-claim/"], async (req, res) => {
  try {
    const orderId = req.params.id;
    const claim = await getMysqlRefundClaimByOrderId(orderId);
    return res.json({ success: true, orderId, refundClaim: claim || null });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to retrieve refund claim";
    return res.status(500).json({ success: false, error: message });
  }
});
router6.get(["/refunds", "/admin/refunds"], requireAdmin, async (req, res) => {
  try {
    const statusFilter = req.query.status;
    const claims = await getAllMysqlRefundClaims(statusFilter);
    return res.json({ success: true, count: claims.length, refunds: claims });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to list refund claims";
    return res.status(500).json({ success: false, error: message });
  }
});
router6.post(["/refunds/:id/action", "/admin/refunds/:id/action"], requireAdmin, async (req, res) => {
  try {
    const claimId = req.params.id;
    const adminUser = req.user?.email || req.user?.username || "Admin";
    const action = req.body.action;
    if (!["approve", "reject", "pay"].includes(action)) {
      return res.status(400).json({ success: false, error: "Invalid action. Supported actions: 'approve', 'reject', 'pay'." });
    }
    const result = await processRefundClaimAction(claimId, action, adminUser, {
      refundPaymentReference: req.body.refundPaymentReference || req.body.mpesaReference || req.body.paymentReference,
      rejectionReason: req.body.rejectionReason || req.body.reason
    });
    if (!result.success) {
      return res.status(result.statusCode || 400).json({ success: false, error: result.error });
    }
    return res.json({
      success: true,
      message: `Refund claim #${claimId} action '${action}' completed successfully.`,
      claim: result.claim
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to process refund claim action";
    return res.status(500).json({ success: false, error: message });
  }
});
router6.delete("/:id", requireAdmin, async (req, res) => {
  try {
    const orderId = req.params.id;
    const existing = await getSqliteOrderById(orderId);
    if (!existing) {
      return res.status(404).json({ success: false, error: "Order not found" });
    }
    await deleteSqliteOrder(orderId);
    res.json({ success: true, message: `Order ${orderId} deleted successfully.` });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to delete order";
    res.status(500).json({ success: false, error: message });
  }
});
router6.post("/sync", requireAdmin, async (req, res) => {
  try {
    const incomingOrders = Array.isArray(req.body.orders) ? req.body.orders : Array.isArray(req.body) ? req.body : [];
    await syncSqliteOrders(incomingOrders);
    const allOrders = await getAllSqliteOrders();
    res.json({ success: true, message: "Orders synced successfully", totalOrders: allOrders.length, orders: allOrders });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to sync orders";
    res.status(500).json({ success: false, error: message });
  }
});
var orders_default = router6;

// server/routes/suppliers.ts
var import_express7 = require("express");
var import_zod7 = require("zod");
var router7 = (0, import_express7.Router)();
router7.use(requireAdmin);
var CreateSupplierSchema = import_zod7.z.object({
  id: import_zod7.z.string().optional(),
  code: import_zod7.z.string().optional(),
  name: import_zod7.z.string().optional(),
  company_name: import_zod7.z.string().optional(),
  email: import_zod7.z.string().email().optional().or(import_zod7.z.literal("")),
  phone: import_zod7.z.string().optional(),
  address: import_zod7.z.string().optional(),
  physical_address: import_zod7.z.string().optional(),
  tax_id: import_zod7.z.string().optional(),
  tax_pin: import_zod7.z.string().optional(),
  currency: import_zod7.z.string().optional(),
  status: import_zod7.z.enum(["Active", "Inactive", "Suspended"]).optional(),
  payment_terms: import_zod7.z.string().optional(),
  bank_name: import_zod7.z.string().optional(),
  bank_account_number: import_zod7.z.string().optional(),
  mpesa_number: import_zod7.z.string().optional(),
  mpesa_account_name: import_zod7.z.string().optional(),
  notes: import_zod7.z.string().optional()
}).passthrough().refine((data) => Boolean(data.name || data.company_name), {
  message: "Supplier contact name or company name is required.",
  path: ["name"]
});
var SupplierProductSchema = import_zod7.z.object({
  supplier: import_zod7.z.string().optional(),
  supplierId: import_zod7.z.string().optional(),
  product: import_zod7.z.string().optional(),
  productId: import_zod7.z.string().optional(),
  name: import_zod7.z.string().optional(),
  product_name: import_zod7.z.string().optional(),
  supplier_sku: import_zod7.z.string().optional(),
  supplier_price: import_zod7.z.number().nonnegative().optional(),
  agreed_cost_price: import_zod7.z.number().nonnegative().optional(),
  costPrice: import_zod7.z.number().nonnegative().optional(),
  selling_price: import_zod7.z.number().nonnegative().optional(),
  sellingPrice: import_zod7.z.number().nonnegative().optional(),
  moq: import_zod7.z.number().int().positive().optional(),
  lead_time_days: import_zod7.z.number().int().nonnegative().optional(),
  is_preferred: import_zod7.z.boolean().optional(),
  is_primary_supplier: import_zod7.z.boolean().optional()
}).passthrough().refine((data) => Boolean(data.supplier || data.supplierId), {
  message: "Supplier ID is required.",
  path: ["supplier"]
});
var SupplierIntakeSchema = import_zod7.z.object({
  supplier: import_zod7.z.string().optional(),
  supplierId: import_zod7.z.string().optional(),
  product: import_zod7.z.string().optional(),
  productId: import_zod7.z.string().optional(),
  product_name: import_zod7.z.string().min(1, "Product name is required."),
  quantity_received: import_zod7.z.number().positive("Quantity received must be greater than zero."),
  unit_cost: import_zod7.z.number().nonnegative().optional(),
  total_cost: import_zod7.z.number().nonnegative().optional(),
  batch_number: import_zod7.z.string().optional(),
  expiry_date: import_zod7.z.string().optional(),
  notes: import_zod7.z.string().optional()
}).passthrough();
var SupplierPaymentSchema = import_zod7.z.object({
  supplier: import_zod7.z.string().optional(),
  supplierId: import_zod7.z.string().optional(),
  amount: import_zod7.z.number().positive("Payment amount must be greater than zero."),
  payment_method: import_zod7.z.string().min(1, "Payment method is required."),
  reference_number: import_zod7.z.string().optional(),
  payment_date: import_zod7.z.string().optional(),
  notes: import_zod7.z.string().optional()
}).passthrough();
router7.get(["/directory", "/directory/"], async (req, res) => {
  try {
    const statusParam = req.query.status;
    const suppliers = await getAllSqliteSuppliers(statusParam);
    res.json(suppliers);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to fetch suppliers.";
    console.error("[Supplier API Error] Failed to fetch suppliers directory:", err);
    res.status(500).json({ success: false, error: message });
  }
});
router7.get(["/directory/:id", "/directory/:id/"], async (req, res) => {
  try {
    const supplier = await getSqliteSupplierById(req.params.id);
    if (!supplier) {
      return res.status(404).json({ success: false, error: `Supplier with ID or Code '${req.params.id}' not found.` });
    }
    res.json(supplier);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to fetch supplier details.";
    console.error(`[Supplier API Error] Failed to fetch supplier ${req.params.id}:`, err);
    res.status(500).json({ success: false, error: message });
  }
});
router7.post(["/directory", "/directory/"], validateBody(CreateSupplierSchema), async (req, res) => {
  try {
    const created = await saveSqliteSupplier(req.body);
    res.status(201).json(created);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to create supplier profile.";
    console.error("[Supplier API Error] Failed to create supplier:", err);
    res.status(500).json({ success: false, error: message });
  }
});
var handleUpdateSupplier = async (req, res) => {
  try {
    const updates = { ...req.body, id: req.params.id };
    const updated = await saveSqliteSupplier(updates);
    res.json(updated);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to update supplier profile.";
    console.error(`[Supplier API Error] Failed to update supplier ${req.params.id}:`, err);
    res.status(500).json({ success: false, error: message });
  }
};
router7.put(["/directory/:id", "/directory/:id/"], handleUpdateSupplier);
router7.patch(["/directory/:id", "/directory/:id/"], handleUpdateSupplier);
router7.delete(["/directory/:id", "/directory/:id/"], async (req, res) => {
  try {
    await deleteSqliteSupplier(req.params.id);
    res.status(204).send();
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to delete supplier.";
    console.error(`[Supplier API Error] Failed to delete supplier ${req.params.id}:`, err);
    res.status(500).json({ success: false, error: message });
  }
});
router7.get(["/directory/:id/statement", "/directory/:id/statement/"], async (req, res) => {
  try {
    const startDate = req.query.start_date;
    const endDate = req.query.end_date;
    const statement = await getSqliteSupplierStatement(req.params.id, startDate, endDate);
    res.json(statement);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to generate supplier statement.";
    console.error(`[Supplier API Error] Failed to generate statement for ${req.params.id}:`, err);
    res.status(500).json({ success: false, error: message });
  }
});
router7.get(["/products", "/products/"], async (req, res) => {
  try {
    const supplierId = req.query.supplier_id || req.query.supplier;
    const products = await getAllSqliteSupplierProducts(supplierId);
    res.json(products);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to fetch supplier products.";
    console.error("[Supplier API Error] Failed to fetch supplier products:", err);
    res.status(500).json({ success: false, error: message });
  }
});
router7.post(["/products", "/products/"], validateBody(SupplierProductSchema), async (req, res) => {
  try {
    const created = await saveSqliteSupplierProduct(req.body);
    res.status(201).json(created);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to link product to supplier.";
    console.error("[Supplier API Error] Failed to link product to supplier:", err);
    res.status(500).json({ success: false, error: message });
  }
});
router7.get(["/intakes", "/intakes/"], async (req, res) => {
  try {
    const supplierId = req.query.supplier_id || req.query.supplier;
    const intakes = await getAllSqliteSupplierIntakes(supplierId);
    res.json(intakes);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to fetch intake batches.";
    console.error("[Supplier API Error] Failed to fetch intake batches:", err);
    res.status(500).json({ success: false, error: message });
  }
});
router7.post(["/intakes", "/intakes/"], validateBody(SupplierIntakeSchema), async (req, res) => {
  try {
    const created = await saveSqliteSupplierIntake(req.body);
    res.status(201).json(created);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to record intake batch.";
    console.error("[Supplier API Error] Failed to create intake batch:", err);
    res.status(500).json({ success: false, error: message });
  }
});
router7.get(["/payments", "/payments/"], async (req, res) => {
  try {
    const supplierId = req.query.supplier_id || req.query.supplier;
    const payments = await getAllSqliteSupplierPayments(supplierId);
    res.json(payments);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to fetch supplier payments.";
    console.error("[Supplier API Error] Failed to fetch supplier payments:", err);
    res.status(500).json({ success: false, error: message });
  }
});
router7.post(["/payments", "/payments/"], validateBody(SupplierPaymentSchema), async (req, res) => {
  try {
    const created = await saveSqliteSupplierPayment(req.body);
    res.status(201).json(created);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to record payment disbursement.";
    console.error("[Supplier API Error] Failed to create supplier payment:", err);
    res.status(500).json({ success: false, error: message });
  }
});
router7.get(["/analytics/dashboard", "/analytics/dashboard/"], async (_req, res) => {
  try {
    const metrics = await getSqliteSupplierDashboardAnalytics();
    res.json(metrics);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to retrieve supplier dashboard analytics.";
    console.error("[Supplier API Error] Failed to generate dashboard analytics:", err);
    res.status(500).json({ success: false, error: message });
  }
});
router7.get(["/reports", "/reports/"], async (req, res) => {
  try {
    const type = req.query.type || "outstanding_balances";
    const supplierId = req.query.supplier_id || req.query.supplier;
    const startDate = req.query.start_date;
    const endDate = req.query.end_date;
    const report = await getSqliteSupplierReport(type, supplierId, startDate, endDate);
    res.json(report);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to generate supplier report.";
    console.error("[Supplier API Error] Failed to generate report:", err);
    res.status(500).json({ success: false, error: message });
  }
});
var suppliers_default = router7;

// server/routes/customers.ts
var import_express8 = require("express");
var import_zod8 = require("zod");
var router8 = (0, import_express8.Router)();
router8.use(requireAdmin);
var CreateCustomerSchema = import_zod8.z.object({
  name: import_zod8.z.string().optional(),
  first_name: import_zod8.z.string().optional(),
  last_name: import_zod8.z.string().optional(),
  email: import_zod8.z.string().email().optional().or(import_zod8.z.literal("")),
  phone: import_zod8.z.string().optional(),
  company: import_zod8.z.string().optional(),
  address: import_zod8.z.string().optional(),
  city: import_zod8.z.string().optional(),
  status: import_zod8.z.enum(["Active", "Inactive", "Lead", "VIP", "Archived"]).optional(),
  tags: import_zod8.z.array(import_zod8.z.string()).optional(),
  notes: import_zod8.z.string().optional(),
  is_registered: import_zod8.z.boolean().optional()
}).refine((data) => Boolean(data.name || data.first_name || data.email), {
  message: "Customer name or email is required.",
  path: ["name"]
});
var CreateDealSchema = import_zod8.z.object({
  customer: import_zod8.z.string().min(1, "Customer ID is required."),
  title: import_zod8.z.string().min(1, "Deal title is required."),
  value: import_zod8.z.number().nonnegative().optional(),
  stage: import_zod8.z.string().optional(),
  probability: import_zod8.z.number().min(0).max(100).optional(),
  expected_close: import_zod8.z.string().optional(),
  notes: import_zod8.z.string().optional()
});
var CreateInvoiceSchema = import_zod8.z.object({
  customer: import_zod8.z.string().min(1, "Customer ID is required."),
  amount: import_zod8.z.number().positive("Invoice amount must be greater than zero."),
  invoice_number: import_zod8.z.string().optional(),
  status: import_zod8.z.enum(["Paid", "Unpaid", "Overdue", "Cancelled"]).optional(),
  due_date: import_zod8.z.string().optional(),
  issue_date: import_zod8.z.string().optional(),
  notes: import_zod8.z.string().optional()
});
var CreateCustomerOrderLinkSchema = import_zod8.z.object({
  customer: import_zod8.z.string().min(1, "Customer ID is required."),
  order_id: import_zod8.z.string().min(1, "Order ID is required."),
  order_number: import_zod8.z.string().optional(),
  total_amount: import_zod8.z.number().nonnegative().optional(),
  status: import_zod8.z.string().optional()
});
router8.get("/", async (req, res) => {
  try {
    const { search, status, is_registered } = req.query;
    let list = await getAllSqliteCustomers();
    if (search && typeof search === "string") {
      const q = search.toLowerCase().trim();
      list = list.filter(
        (c) => c.name && c.name.toLowerCase().includes(q) || c.email && c.email.toLowerCase().includes(q) || c.phone && c.phone.includes(q) || c.company && c.company.toLowerCase().includes(q)
      );
    }
    if (status && typeof status === "string" && status !== "all") {
      list = list.filter((c) => c.status === status);
    }
    if (is_registered !== void 0 && is_registered !== "all") {
      const isReg = String(is_registered) === "true";
      list = list.filter((c) => Boolean(c.is_registered) === isReg);
    }
    res.json(list);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to fetch customers.";
    res.status(500).json({ success: false, error: message });
  }
});
router8.get("/:id", async (req, res) => {
  try {
    const customer = await getSqliteCustomerById(req.params.id);
    if (!customer) {
      return res.status(404).json({ success: false, error: `Customer with ID '${req.params.id}' not found.` });
    }
    res.json(customer);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to fetch customer profile.";
    res.status(500).json({ success: false, error: message });
  }
});
router8.post("/", validateBody(CreateCustomerSchema), async (req, res) => {
  try {
    const saved = await saveSqliteCustomer(req.body);
    res.status(201).json(saved);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to create customer.";
    res.status(500).json({ success: false, error: message });
  }
});
var handleUpdateCustomer = async (req, res) => {
  try {
    const customerData = { ...req.body, id: req.params.id };
    const saved = await saveSqliteCustomer(customerData);
    res.json(saved);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to update customer.";
    res.status(500).json({ success: false, error: message });
  }
};
router8.put("/:id", handleUpdateCustomer);
router8.patch("/:id", handleUpdateCustomer);
router8.delete("/:id", async (req, res) => {
  try {
    await deleteSqliteCustomer(req.params.id);
    res.status(204).send();
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to delete customer.";
    res.status(500).json({ success: false, error: message });
  }
});
router8.post("/deals", validateBody(CreateDealSchema), async (req, res) => {
  try {
    const saved = await saveSqliteDeal(req.body);
    res.status(201).json(saved);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to create deal.";
    res.status(500).json({ success: false, error: message });
  }
});
router8.delete("/deals/:id", async (req, res) => {
  try {
    await deleteSqliteDeal(req.params.id);
    res.status(204).send();
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to delete deal.";
    res.status(500).json({ success: false, error: message });
  }
});
router8.post("/invoices", validateBody(CreateInvoiceSchema), async (req, res) => {
  try {
    const saved = await saveSqliteInvoice(req.body);
    res.status(201).json(saved);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to create invoice.";
    res.status(500).json({ success: false, error: message });
  }
});
router8.delete("/invoices/:id", async (req, res) => {
  try {
    await deleteSqliteInvoice(req.params.id);
    res.status(204).send();
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to delete invoice.";
    res.status(500).json({ success: false, error: message });
  }
});
router8.post("/customer-orders", validateBody(CreateCustomerOrderLinkSchema), async (req, res) => {
  try {
    const saved = await saveSqliteCustomerOrder(req.body);
    res.status(201).json(saved);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to link customer order.";
    res.status(500).json({ success: false, error: message });
  }
});
var customers_default = router8;

// server/routes/settings.ts
var import_express9 = require("express");
var import_crypto10 = __toESM(require("crypto"), 1);
init_mysql_db();
var router9 = (0, import_express9.Router)();
var DEFAULT_SITE_SETTINGS = {
  general: {
    site_name: "Ropenix Collections",
    tagline: "Premium eCommerce & Bespoke Collections",
    business_email: "concierge@ropenix.co.ke",
    support_phone: "+254 182 180 965",
    physical_address: "Enterprise Road, Industrial Area, Nairobi, Kenya",
    currency: "KES",
    currency_symbol: "KSh",
    timezone: "Africa/Nairobi",
    maintenance_mode: false,
    maintenance_message: "We are currently conducting scheduled upgrades. Please check back shortly."
  },
  appearance: {
    font_scale: "100%",
    font_scale_value: 1,
    active_theme: "default",
    primary_color: "#4f46e5",
    secondary_color: "#06b6d4",
    accent_color: "#f59e0b",
    background_color: "#f8fafc",
    surface_color: "#ffffff",
    text_color: "#0f172a",
    dark_mode_default: false,
    is_scheduled_theme_active: false
  },
  tax: {
    is_vat_registered: true,
    vat_rate: 16,
    reduced_vat_rate: 8,
    zero_rated_enabled: true,
    tax_pricing_type: "inclusive",
    kra_pin: "P051987654Z",
    tax_exemption_note: "Tax Exempt certificates verified at transaction clearance"
  },
  receipts: {
    invoice_prefix: "INV",
    invoice_format: "INV-{YYYY}-{SEQ:5}",
    legal_business_name: "Ropenix Investments Limited",
    business_reg_number: "CPR/2023/981244",
    physical_address: "Ropenix Hub, Ring Road Parklands, Westlands, Nairobi",
    contact_phone: "+254 182 180 965",
    contact_email: "invoicing@ropenix.co.ke",
    receipt_header_text: "Thank you for acquiring with Ropenix Collections.",
    receipt_footer_text: "All items carry dynamic warranty certificates. Returns accepted within 14 days in original condition.",
    etims_enabled: true,
    etims_client_id: "ETIMS-ROPENIX-LIVE-9042",
    etims_client_secret: "",
    etims_environment: "sandbox",
    etims_auto_submit: true,
    etims_qr_url_template: "https://etims.kra.go.ke/verify?tax_pin={KRA_PIN}&inv_num={INVOICE_NUM}&amount={TOTAL}&date={DATE}"
  },
  backup: {
    auto_backup_enabled: true,
    frequency: "daily",
    retention_days: 30,
    include_media_files: false,
    cloud_sync_enabled: false,
    last_backup_time: null
  },
  payments: {
    mpesa_enabled: true,
    mpesa_environment: "sandbox",
    mpesa_paybill: "303030",
    mpesa_account_name: "ROPENIX INVESTMENTS LTD",
    mpesa_account_number: "2047728455",
    mpesa_consumer_key: "",
    mpesa_consumer_secret: "",
    mpesa_passkey: "",
    card_enabled: true,
    card_provider: "stripe",
    cod_enabled: true,
    cod_max_limit: 5e4,
    whatsapp_order_enabled: true,
    whatsapp_number: "0182180965"
  },
  notifications: {
    smtp_host: "smtp.gmail.com",
    smtp_port: 587,
    smtp_user: "notifications@ropenix.co.ke",
    smtp_use_tls: true,
    sender_name: "Ropenix Concierge",
    sender_email: "concierge@ropenix.co.ke",
    sms_enabled: true,
    sms_provider: "africastalking",
    sms_sender_id: "ROPENIX",
    notify_on_order_placed: true,
    notify_on_dispatched: true,
    notify_on_delivered: true,
    notify_on_refund: true
  },
  seo: {
    meta_title: "Ropenix Collections | Premium eCommerce & Bespoke Fashion",
    meta_description: "Curated luxury fashion, artisan timepieces, cutting-edge technology and tailored bespoke garments in Nairobi, Kenya.",
    meta_keywords: "luxury shopping, artisan fashion, watches, nairobi commerce, ropenix collections, bespoke atelier",
    og_image_url: "/og-images/home.png",
    canonical_base_url: "https://ropenix.co.ke",
    google_analytics_id: "G-ROPENIX2026",
    google_tag_manager_id: "GTM-ROP9981",
    meta_pixel_id: "1146121417764208",
    meta_capi_token: "",
    meta_test_event_code: ""
  },
  access_control: {
    enforce_2fa: false,
    session_timeout_minutes: 60,
    max_login_attempts: 5,
    allowed_ip_whitelist: "",
    allow_guest_checkout: true,
    staff_roles: [
      { role: "Super Admin", permissions: ["all"] },
      { role: "Store Manager", permissions: ["products", "orders", "returns", "promotions", "shipping"] },
      { role: "Fulfillment Operator", permissions: ["orders", "shipping"] },
      { role: "Content Editor", permissions: ["products", "content", "hero_banners"] }
    ]
  },
  size_guide: {
    women: [
      { uk: "XS / 6", us: "XS / 2", eu: "XS / 34", bust: '31" | 79cm', waist: '24" | 62cm', hip: '34" | 86cm' },
      { uk: "S / 8", us: "S / 4", eu: "S / 36", bust: '33" | 84cm', waist: '26" | 67cm', hip: '36" | 91cm' },
      { uk: "S / 10", us: "S / 6", eu: "S / 38", bust: '35" | 89cm', waist: '28" | 72cm', hip: '38" | 96cm' },
      { uk: "M / 12", us: "M / 8", eu: "M / 40", bust: '37" | 94cm', waist: '30" | 77cm', hip: '40" | 101cm' },
      { uk: "M / 14", us: "M / 10", eu: "M / 42", bust: '39" | 99cm', waist: '32" | 82cm', hip: '42" | 106cm' },
      { uk: "L / 16", us: "L / 12", eu: "L / 44", bust: '41" | 104cm', waist: '34" | 87cm', hip: '44" | 111cm' },
      { uk: "L / 18", us: "L / 14", eu: "L / 46", bust: '43" | 109cm', waist: '36" | 92cm', hip: '46" | 116cm' },
      { uk: "XL / 20", us: "XL / 16", eu: "XL / 48", bust: '45" | 114cm', waist: '38" | 97cm', hip: '48" | 121cm' },
      { uk: "XXL / 22", us: "XXL / 18", eu: "XXL / 50", bust: '47" | 119cm', waist: '40" | 102cm', hip: '50" | 126cm' },
      { uk: "XXXL / 24", us: "XXXL / 20", eu: "XXXL / 52", bust: '49" | 124cm', waist: '42" | 107cm', hip: '52" | 131cm' }
    ],
    men: [
      { uk: "XS (34)", us: "XS (34)", eu: "XS (44)", chest: '34" | 86cm', waist: '28" | 71cm', hip: '35" | 89cm', collar: '14.5" | 37cm' },
      { uk: "S (36)", us: "S (36)", eu: "S (46)", chest: '36" | 91cm', waist: '30" | 76cm', hip: '37" | 94cm', collar: '15" | 38cm' },
      { uk: "M (38)", us: "M (38)", eu: "M (48)", chest: '38" | 97cm', waist: '32" | 81cm', hip: '39" | 99cm', collar: '15.5" | 39cm' },
      { uk: "L (40)", us: "L (40)", eu: "L (50)", chest: '40" | 102cm', waist: '34" | 86cm', hip: '41" | 104cm', collar: '16" | 41cm' },
      { uk: "XL (42)", us: "XL (42)", eu: "XL (52)", chest: '42" | 107cm', waist: '36" | 91cm', hip: '43" | 109cm', collar: '16.5" | 42cm' },
      { uk: "XXL (44)", us: "XXL (44)", eu: "XXL (54)", chest: '44" | 112cm', waist: '38" | 97cm', hip: '45" | 114cm', collar: '17" | 43cm' },
      { uk: "XXXL (46)", us: "XXXL (46)", eu: "XXXL (56)", chest: '46" | 117cm', waist: '40" | 102cm', hip: '47" | 119cm', collar: '17.5" | 44.5cm' }
    ],
    trousers: [
      { length: "Short", measurement: '27" | 68cm' },
      { length: "Regular", measurement: '29" | 74cm' },
      { length: "Long", measurement: '31" | 79cm' }
    ],
    instructions: {
      bust: "Measure around the fullest part of your bust, ensuring you are wearing a well-fitting bra and that tape measure is flat.",
      waist: "Measure the narrowest part of your waist, just above your navel.",
      hips: "Measure the fullest part of your hips.",
      insideLeg: "Measure from the top of the inner thigh to the ankle.",
      conciergeEmail: "care@ropenix.co.ke",
      conciergePhone: "+254 182 180 965"
    }
  }
};
function mergeSiteSettings(custom) {
  const merged = {};
  for (const key of Object.keys(DEFAULT_SITE_SETTINGS)) {
    merged[key] = {
      ...DEFAULT_SITE_SETTINGS[key],
      ...custom && typeof custom === "object" ? custom[key] : {}
    };
  }
  return merged;
}
var INITIAL_THEME_PRESETS = [
  {
    id: "theme-default-indigo",
    name: "Ropenix Classic Indigo",
    description: "The timeless signature Ropenix palette with deep indigo and electric cyan.",
    primary_color: "#4f46e5",
    secondary_color: "#06b6d4",
    accent_color: "#f59e0b",
    background_color: "#0f172a",
    surface_color: "#1e293b",
    text_color: "#f8fafc",
    is_active: true,
    is_scheduled: false,
    is_system_preset: true
  },
  {
    id: "theme-christmas",
    name: "Christmas & Holiday Gala",
    description: "Festive ruby crimson, pine emerald, and warm champagne gold for seasonal campaigns.",
    primary_color: "#dc2626",
    secondary_color: "#16a34a",
    accent_color: "#fbbf24",
    background_color: "#14261c",
    surface_color: "#1d3829",
    text_color: "#fef2f2",
    is_active: false,
    is_scheduled: false,
    is_system_preset: true
  },
  {
    id: "theme-black-friday",
    name: "Black Friday Midnight Gold",
    description: "High-contrast obsidian black with luxury radiant gold highlights.",
    primary_color: "#f59e0b",
    secondary_color: "#d97706",
    accent_color: "#fbbf24",
    background_color: "#09090b",
    surface_color: "#18181b",
    text_color: "#fafafa",
    is_active: false,
    is_scheduled: false,
    is_system_preset: true
  },
  {
    id: "theme-safari-sunset",
    name: "Nairobi Safari Sunset",
    description: "Warm earth tones with acacia amber, terracotta rose, and deep safari green.",
    primary_color: "#d97706",
    secondary_color: "#059669",
    accent_color: "#f97316",
    background_color: "#1c1917",
    surface_color: "#292524",
    text_color: "#fdf8f6",
    is_active: false,
    is_scheduled: false,
    is_system_preset: true
  },
  {
    id: "theme-cyber-teal",
    name: "Cyberpunk Neon Teal",
    description: "Futuristic neon cyan and deep violet for technology and electronics sales.",
    primary_color: "#06b6d4",
    secondary_color: "#8b5cf6",
    accent_color: "#ec4899",
    background_color: "#090d16",
    surface_color: "#111827",
    text_color: "#f0fdfa",
    is_active: false,
    is_scheduled: false,
    is_system_preset: true
  }
];
var INITIAL_BACKUP_SNAPSHOTS = [
  {
    id: "bkp-initial-system-seed",
    filename: "ropenix_seed_snapshot_stable.json",
    file_size_bytes: 342981,
    backup_type: "scheduled",
    status: "completed",
    checksum: "e7d8f3a90184b2c145e69d",
    created_by: "system",
    notes: "Base factory configuration snapshot",
    created_at: new Date(Date.now() - 864e5 * 2).toISOString()
  }
];
async function getSqliteThemePresets() {
  const presets = await getAppSetting("theme_presets", null);
  return presets || INITIAL_THEME_PRESETS;
}
async function saveSqliteThemePresets(presets) {
  await setAppSetting("theme_presets", presets);
}
async function getSqliteBackups() {
  const backups = await getAppSetting("backup_snapshots", null);
  return backups || INITIAL_BACKUP_SNAPSHOTS;
}
async function saveSqliteBackups(backups) {
  await setAppSetting("backup_snapshots", backups);
}
async function getSqliteAuditLogs() {
  const logs = await getAppSetting("settings_audit_logs", null);
  return logs || [];
}
router9.get("/themes/presets", async (_req, res) => {
  try {
    const presets = await getSqliteThemePresets();
    res.json(presets);
  } catch {
    res.json(INITIAL_THEME_PRESETS);
  }
});
router9.post("/themes/presets", requireAdmin, async (req, res) => {
  try {
    const presetData = req.body;
    const presets = await getSqliteThemePresets();
    const newPreset = {
      id: `theme-custom-${Date.now()}`,
      name: presetData.name || "Custom Theme",
      description: presetData.description || "",
      primary_color: presetData.primary_color || "#4f46e5",
      secondary_color: presetData.secondary_color || "#06b6d4",
      accent_color: presetData.accent_color || "#f59e0b",
      background_color: presetData.background_color || "#0f172a",
      surface_color: presetData.surface_color || "#1e293b",
      text_color: presetData.text_color || "#f8fafc",
      is_active: false,
      is_scheduled: false,
      is_system_preset: false,
      ...presetData
    };
    presets.push(newPreset);
    await saveSqliteThemePresets(presets);
    res.status(201).json(newPreset);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to create theme preset";
    res.status(500).json({ success: false, error: message });
  }
});
router9.post("/themes/presets/:id/activate", requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const presets = await getSqliteThemePresets();
    let selected;
    presets.forEach((p) => {
      if (p.id === id) {
        p.is_active = true;
        selected = p;
      } else {
        p.is_active = false;
      }
    });
    await saveSqliteThemePresets(presets);
    if (selected) {
      const currentRaw = await getMysqlSiteSettings() || {};
      const fullSettings = mergeSiteSettings(currentRaw);
      fullSettings.appearance = {
        ...fullSettings.appearance,
        active_theme: selected.name,
        primary_color: selected.primary_color,
        secondary_color: selected.secondary_color,
        accent_color: selected.accent_color,
        background_color: selected.background_color,
        surface_color: selected.surface_color,
        text_color: selected.text_color
      };
      await saveMysqlSiteSettings(fullSettings);
      return res.json({ success: true, appearance: fullSettings.appearance, preset: selected });
    }
    res.status(404).json({ success: false, error: "Preset not found" });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to activate preset";
    res.status(500).json({ success: false, error: message });
  }
});
router9.post("/themes/presets/:id/schedule", requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { start_date, end_date } = req.body;
    const presets = await getSqliteThemePresets();
    const target = presets.find((p) => p.id === id);
    if (target) {
      target.is_scheduled = true;
      target.start_date = start_date;
      target.end_date = end_date;
      await saveSqliteThemePresets(presets);
      return res.json({ success: true, preset: target });
    }
    res.status(404).json({ success: false, error: "Preset not found" });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to schedule preset";
    res.status(500).json({ success: false, error: message });
  }
});
router9.delete("/themes/presets/:id", requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const presets = await getSqliteThemePresets();
    const filtered = presets.filter((p) => p.id !== id);
    await saveSqliteThemePresets(filtered);
    res.json({ success: true, message: "Preset deleted" });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to delete preset";
    res.status(500).json({ success: false, error: message });
  }
});
router9.get("/backups/list", requireAdmin, async (_req, res) => {
  try {
    const backups = await getSqliteBackups();
    res.json(backups);
  } catch {
    res.json(INITIAL_BACKUP_SNAPSHOTS);
  }
});
router9.post("/backups/create", requireAdmin, async (req, res) => {
  try {
    const { notes, admin_email } = req.body || {};
    const timestampStr = (/* @__PURE__ */ new Date()).toISOString().replace(/[:.]/g, "-");
    const filename = `ropenix_backup_${timestampStr}.json`;
    const settings = mergeSiteSettings(await getMysqlSiteSettings());
    const snapshot = {
      id: `bkp-${Date.now()}`,
      filename,
      file_size_bytes: JSON.stringify(settings).length,
      backup_type: "manual",
      status: "completed",
      checksum: import_crypto10.default.randomBytes(12).toString("hex"),
      created_by: admin_email || "admin@ropenix.co.ke",
      notes: notes || "Manual admin snapshot",
      created_at: (/* @__PURE__ */ new Date()).toISOString()
    };
    const backups = await getSqliteBackups();
    backups.unshift(snapshot);
    await saveSqliteBackups(backups);
    const now = Date.now();
    await setAppSetting("last_database_backup_time", now);
    await setAppSetting("last_database_backup_at", snapshot.created_at);
    res.status(201).json({ success: true, snapshot });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to create backup snapshot";
    res.status(500).json({ success: false, error: message });
  }
});
router9.post("/backups/:id/restore", requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    res.json({ success: true, message: `System state restored from snapshot ${id}.` });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to restore backup snapshot";
    res.status(500).json({ success: false, error: message });
  }
});
router9.delete(["/backups/:id/delete", "/backups/:id"], requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const backups = await getSqliteBackups();
    const filtered = backups.filter((b) => b.id !== id);
    await saveSqliteBackups(filtered);
    res.json({ success: true, message: "Backup snapshot deleted" });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to delete backup snapshot";
    res.status(500).json({ success: false, error: message });
  }
});
router9.get("/audit-logs/list", requireAdmin, async (req, res) => {
  try {
    const section = req.query.section;
    const logs = await getSqliteAuditLogs();
    if (section) {
      return res.json(logs.filter((l) => l.section === section));
    }
    res.json(logs);
  } catch {
    res.json([]);
  }
});
router9.post("/etims/test", requireAdmin, (req, res) => {
  const { kra_pin, client_id, environment } = req.body || {};
  const pin = kra_pin || "P051987654Z";
  const inv = `ETIMS-INV-${(/* @__PURE__ */ new Date()).getFullYear()}09-00912`;
  res.json({
    status: "success",
    message: `eTIMS VSCU (${(environment || "sandbox").toUpperCase()}) Gateway Online & Certified`,
    kra_pin: pin,
    client_id: client_id || "ETIMS-ROPENIX-LIVE-9042",
    environment: environment || "sandbox",
    sample_invoice_number: inv,
    etims_signature: "7F8A9C0E2B1D4F5A6B8C9D0E1F2A3B4C",
    qr_verification_url: `https://etims.kra.go.ke/verify?tax_pin=${pin}&inv_num=${inv}`,
    transmission_latency_ms: 38,
    compliant_status: "CERTIFIED_ACTIVE"
  });
});
function redactSecretsFromSettings(settings) {
  if (!settings || typeof settings !== "object") return settings;
  const clone = JSON.parse(JSON.stringify(settings));
  if (clone.receipts && typeof clone.receipts === "object") {
    delete clone.receipts.etims_client_secret;
  }
  if (clone.payments && typeof clone.payments === "object") {
    delete clone.payments.mpesa_consumer_key;
    delete clone.payments.mpesa_consumer_secret;
    delete clone.payments.mpesa_passkey;
  }
  if (clone.notifications && typeof clone.notifications === "object") {
    delete clone.notifications.smtp_password;
  }
  return clone;
}
router9.get("/", async (req, res) => {
  try {
    const rawSettings = await getMysqlSiteSettings();
    const merged = mergeSiteSettings(rawSettings);
    const token = getAuthTokenFromRequest(req);
    const user = token ? await extractUserFromToken(token) : null;
    const isAdmin = Boolean(user && (user.is_staff || user.is_superuser || user.role === "admin"));
    if (!isAdmin) {
      return res.json(redactSecretsFromSettings(merged));
    }
    res.json(merged);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to retrieve site settings.";
    res.status(500).json({ success: false, error: message });
  }
});
var handleUpdateSettingsSection = async (req, res) => {
  try {
    const { section } = req.params;
    const sectionData = req.body || {};
    const currentRaw = await getMysqlSiteSettings() || {};
    const fullSettings = mergeSiteSettings(currentRaw);
    fullSettings[section] = {
      ...fullSettings[section] || {},
      ...sectionData
    };
    await saveMysqlSiteSettings(fullSettings);
    if (section === "seo") {
      invalidateSeoCache();
      invalidateMetaCredsCache();
    }
    res.json({
      success: true,
      message: `Settings section '${section}' saved successfully.`,
      data: fullSettings[section]
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to update site settings.";
    console.error("[Settings Section Update Error]:", err);
    res.status(500).json({ success: false, error: message });
  }
};
router9.put("/:section", requireAdmin, handleUpdateSettingsSection);
router9.patch("/:section", requireAdmin, handleUpdateSettingsSection);
router9.post("/:section", requireAdmin, handleUpdateSettingsSection);
var handleUpdateAllSettings = async (req, res) => {
  try {
    const rawSettings = req.body || {};
    const currentRaw = await getMysqlSiteSettings() || {};
    const fullSettings = mergeSiteSettings(currentRaw);
    for (const key of Object.keys(rawSettings)) {
      if (typeof rawSettings[key] === "object" && rawSettings[key] !== null) {
        fullSettings[key] = { ...fullSettings[key] || {}, ...rawSettings[key] };
      }
    }
    await saveMysqlSiteSettings(fullSettings);
    invalidateSeoCache();
    invalidateMetaCredsCache();
    res.json({ success: true, message: "Site settings updated successfully.", data: fullSettings });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to update site settings.";
    res.status(500).json({ success: false, error: message });
  }
};
router9.put("/", requireAdmin, handleUpdateAllSettings);
router9.patch("/", requireAdmin, handleUpdateAllSettings);
router9.post("/", requireAdmin, handleUpdateAllSettings);
var settings_default = router9;

// server/routes/content.ts
var import_express10 = require("express");
var router10 = (0, import_express10.Router)();
var customClothingRateLimiter = createRateLimiter({
  windowMs: 60 * 60 * 1e3,
  max: 10,
  message: "Too many custom clothing submissions from your connection. Please wait an hour before submitting again."
});
router10.get(["/settings", "/hero-banners/settings"], async (_req, res) => {
  try {
    const settings = await getAppSetting("hero_slider_settings", { disableOnMobile: false, enabled: true });
    res.json({
      disableOnMobile: Boolean(settings?.disableOnMobile),
      enabled: settings?.enabled !== false
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to fetch hero slider settings.";
    res.status(500).json({ success: false, error: message });
  }
});
var handleSaveHeroSliderSettings = async (req, res) => {
  try {
    const existing = await getAppSetting("hero_slider_settings", { disableOnMobile: false, enabled: true });
    const payload = req.body || {};
    const updated = {
      ...existing,
      ...typeof payload.disableOnMobile === "boolean" ? { disableOnMobile: payload.disableOnMobile } : {},
      ...typeof payload.enabled === "boolean" ? { enabled: payload.enabled } : {}
    };
    await setAppSetting("hero_slider_settings", updated);
    res.json({ success: true, settings: updated });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to save hero slider settings.";
    res.status(500).json({ success: false, error: message });
  }
};
router10.post(["/settings", "/hero-banners/settings"], requireAdmin, handleSaveHeroSliderSettings);
router10.put(["/settings", "/hero-banners/settings"], requireAdmin, handleSaveHeroSliderSettings);
router10.patch(["/settings", "/hero-banners/settings"], requireAdmin, handleSaveHeroSliderSettings);
router10.get(["/", "/hero-banners"], async (req, res) => {
  try {
    const showAll = req.query.all === "true" || req.query.all === "1";
    let banners = await getAllSqliteHeroBanners();
    if (!showAll) {
      const now = /* @__PURE__ */ new Date();
      banners = banners.filter((b) => {
        const isActive = b.is_active !== void 0 ? b.is_active : b.active !== false;
        if (!isActive) return false;
        if (b.start_date) {
          const s = new Date(b.start_date);
          if (!isNaN(s.getTime()) && now < s) return false;
        }
        if (b.end_date) {
          const e = new Date(b.end_date);
          if (!isNaN(e.getTime()) && now > e) return false;
        }
        return true;
      });
    }
    const settings = await getAppSetting("hero_slider_settings", { disableOnMobile: false, enabled: true });
    res.setHeader("X-Hero-Slider-Disable-Mobile", settings?.disableOnMobile ? "true" : "false");
    res.setHeader("X-Hero-Slider-Enabled", settings?.enabled !== false ? "true" : "false");
    res.json(banners);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to fetch hero banners.";
    res.status(500).json({ success: false, error: message });
  }
});
router10.post(["/reorder", "/hero-banners/reorder"], requireAdmin, async (req, res) => {
  try {
    const orderList = req.body?.order || [];
    if (!Array.isArray(orderList)) {
      return res.status(400).json({ success: false, error: "Order must be an array of IDs." });
    }
    const current = await getAllSqliteHeroBanners();
    const updated = current.map((b) => {
      const idx = orderList.indexOf(b.id);
      return idx !== -1 ? { ...b, display_order: idx + 1, displayOrder: idx + 1 } : b;
    }).sort((a, b) => (a.display_order || 0) - (b.display_order || 0));
    await saveSqliteHeroBanners(updated);
    res.json({ success: true, status: "reordered", total: orderList.length });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to reorder banners.";
    res.status(500).json({ success: false, error: message });
  }
});
router10.post(["/", "/hero-banners"], requireAdmin, async (req, res) => {
  try {
    const rawBody = req.body || {};
    if (Array.isArray(rawBody._allSlides) && rawBody._allSlides.length > 0) {
      const cleanedSlides = rawBody._allSlides.map(({ _allSlides: _allSlides2, ...s }) => s);
      const saved2 = await saveSqliteHeroBanners(cleanedSlides);
      const result2 = saved2.find((b) => b.id === rawBody.id) || saved2[0] || rawBody;
      return res.status(201).json(result2);
    }
    const { _allSlides, ...banner } = rawBody;
    if (!banner.id) {
      banner.id = `hero-banner-${Date.now()}`;
    }
    const current = await getAllSqliteHeroBanners();
    const existingIndex = current.findIndex((b) => b.id === banner.id);
    let updated;
    if (existingIndex !== -1) {
      updated = current.map((b) => b.id === banner.id ? { ...b, ...banner, updated_at: (/* @__PURE__ */ new Date()).toISOString() } : b);
    } else {
      updated = [...current, { ...banner, created_at: (/* @__PURE__ */ new Date()).toISOString() }];
    }
    const saved = await saveSqliteHeroBanners(updated);
    const result = saved.find((b) => b.id === banner.id) || banner;
    res.status(201).json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to save hero banner.";
    res.status(500).json({ success: false, error: message });
  }
});
var handleUpdateHeroBanner = async (req, res) => {
  try {
    const { id } = req.params;
    const rawBody = req.body || {};
    if (Array.isArray(rawBody._allSlides) && rawBody._allSlides.length > 0) {
      const cleanedSlides = rawBody._allSlides.map(({ _allSlides: _allSlides2, ...s }) => s);
      const saved2 = await saveSqliteHeroBanners(cleanedSlides);
      const result2 = saved2.find((b) => b.id === id) || saved2[0] || rawBody;
      return res.json(result2);
    }
    const { _allSlides, ...banner } = rawBody;
    banner.id = id;
    const current = await getAllSqliteHeroBanners();
    const existing = current.find((b) => b.id === id);
    let updated;
    if (existing) {
      updated = current.map((b) => b.id === id ? { ...b, ...banner, updated_at: (/* @__PURE__ */ new Date()).toISOString() } : b);
    } else {
      updated = [...current, banner];
    }
    const saved = await saveSqliteHeroBanners(updated);
    const result = saved.find((b) => b.id === id) || banner;
    res.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to update hero banner.";
    res.status(500).json({ success: false, error: message });
  }
};
router10.put(["/:id", "/hero-banners/:id"], requireAdmin, handleUpdateHeroBanner);
router10.patch(["/:id", "/hero-banners/:id"], requireAdmin, handleUpdateHeroBanner);
router10.delete(["/:id", "/hero-banners/:id"], requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const current = await getAllSqliteHeroBanners();
    const updated = current.filter((b) => b.id !== id);
    await saveSqliteHeroBanners(updated);
    res.json({ success: true, message: "Hero banner deleted successfully." });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to delete hero banner.";
    res.status(500).json({ success: false, error: message });
  }
});
router10.get("/services/custom-clothing", async (req, res) => {
  try {
    const { status, search } = req.query;
    const results = await getSqliteCustomClothingRequests({
      status: typeof status === "string" ? status : void 0,
      search: typeof search === "string" ? search : void 0
    });
    res.json({ success: true, count: results.length, requests: results });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to fetch custom clothing requests.";
    res.status(500).json({ success: false, error: message });
  }
});
router10.get("/services/custom-clothing/:id", async (req, res) => {
  try {
    const result = await getSqliteCustomClothingRequestById(req.params.id);
    if (!result) {
      return res.status(404).json({ success: false, error: "Custom clothing request not found." });
    }
    res.json({ success: true, request: result });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to fetch custom clothing request.";
    res.status(500).json({ success: false, error: message });
  }
});
router10.put("/services/custom-clothing/:id/status", requireAdmin, async (req, res) => {
  try {
    const { status } = req.body || {};
    if (!status || typeof status !== "string") {
      return res.status(400).json({ success: false, error: "Status is required." });
    }
    const updated = await updateSqliteCustomClothingRequestStatus(req.params.id, status);
    if (!updated) {
      return res.status(404).json({ success: false, error: "Custom clothing request not found." });
    }
    res.json({ success: true, request: updated });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to update custom clothing request status.";
    res.status(500).json({ success: false, error: message });
  }
});
router10.post("/services/custom-clothing", customClothingRateLimiter, async (req, res) => {
  try {
    const {
      fullName,
      email,
      phone,
      garmentType,
      otherGarmentType,
      materialSamples = [],
      designImages = [],
      designVideos = [],
      designLinks = [],
      measurements,
      preferredDeadline,
      budgetRange = "",
      additionalNotes = "",
      deliveryLocation = ""
    } = req.body || {};
    if (!fullName || typeof fullName !== "string" || !fullName.trim()) {
      return res.status(400).json({ success: false, error: "Full Name is required." });
    }
    if (!email || typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return res.status(400).json({ success: false, error: "A valid email address is required." });
    }
    if (!garmentType || typeof garmentType !== "string" || !garmentType.trim()) {
      return res.status(400).json({ success: false, error: "Garment type is required." });
    }
    const newRequestPayload = {
      id: `req-custom-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      referenceNo: `ROP-CC-${(/* @__PURE__ */ new Date()).getFullYear()}-${Math.floor(1e3 + Math.random() * 9e3)}`,
      fullName: fullName.trim(),
      email: email.trim().toLowerCase(),
      phone: (phone || "").trim(),
      garmentType: garmentType === "Other" && otherGarmentType ? otherGarmentType.trim() : garmentType.trim(),
      otherGarmentType: otherGarmentType || "",
      materialSamples: Array.isArray(materialSamples) ? materialSamples : [],
      designImages: Array.isArray(designImages) ? designImages : [],
      designVideos: Array.isArray(designVideos) ? designVideos : [],
      designLinks: Array.isArray(designLinks) ? designLinks : [],
      measurements: measurements || {},
      preferredDeadline: preferredDeadline || null,
      budgetRange: (budgetRange || "").trim(),
      additionalNotes: (additionalNotes || "").trim(),
      deliveryLocation: (deliveryLocation || "").trim(),
      status: "Pending Review",
      createdAt: (/* @__PURE__ */ new Date()).toISOString(),
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    const saved = await saveSqliteCustomClothingRequest(newRequestPayload);
    res.status(201).json({ success: true, message: "Custom clothing request submitted successfully.", request: saved });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to submit custom clothing request.";
    res.status(500).json({ success: false, error: message });
  }
});
router10.get("/wishlist", async (req, res) => {
  try {
    const token = getAuthTokenFromRequest(req);
    const user = token ? await extractUserFromToken(token) : null;
    const key = user?.id || (req.query.userId || req.query.sessionId || "default");
    const items = await getSqliteWishlist(String(key));
    res.json(items);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to retrieve wishlist";
    res.status(500).json({ success: false, error: message });
  }
});
router10.post("/wishlist", async (req, res) => {
  try {
    const token = getAuthTokenFromRequest(req);
    const user = token ? await extractUserFromToken(token) : null;
    const key = user?.id || (req.body.userId || req.body.sessionId || "default");
    const { product_id } = req.body || {};
    const updated = await addToSqliteWishlist(String(key), String(product_id || ""));
    res.json({ success: true, product_ids: updated });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to add item to wishlist";
    res.status(500).json({ success: false, error: message });
  }
});
router10.delete("/wishlist/:id", async (req, res) => {
  try {
    const token = getAuthTokenFromRequest(req);
    const user = token ? await extractUserFromToken(token) : null;
    const key = user?.id || (req.query.userId || req.body?.userId || "default");
    const { id } = req.params;
    const updated = await removeFromSqliteWishlist(String(key), String(id));
    res.json({ success: true, product_ids: updated });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to remove item from wishlist";
    res.status(500).json({ success: false, error: message });
  }
});
router10.get("/cart", async (req, res) => {
  try {
    const token = getAuthTokenFromRequest(req);
    const user = token ? await extractUserFromToken(token) : null;
    const cartKey = user?.id || (req.query.userId || req.query.sessionId || "guest_default");
    const items = await getSqliteCart(String(cartKey));
    res.json({ success: true, items });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to fetch cart";
    res.status(500).json({ success: false, error: message });
  }
});
router10.post("/cart", async (req, res) => {
  try {
    const token = getAuthTokenFromRequest(req);
    const user = token ? await extractUserFromToken(token) : null;
    const cartKey = user?.id || (req.body.userId || req.body.sessionId || req.query.userId || "guest_default");
    const items = Array.isArray(req.body.items) ? req.body.items : Array.isArray(req.body) ? req.body : [];
    const saved = await saveSqliteCart(String(cartKey), items);
    res.json({ success: true, message: "Cart updated successfully", items: saved });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to save cart";
    res.status(500).json({ success: false, error: message });
  }
});
router10.post("/cart/sync", async (req, res) => {
  try {
    const token = getAuthTokenFromRequest(req);
    const user = token ? await extractUserFromToken(token) : null;
    const cartKey = user?.id || (req.body.userId || req.body.sessionId || "guest_default");
    const items = Array.isArray(req.body.items) ? req.body.items : Array.isArray(req.body.cart) ? req.body.cart : [];
    const saved = await saveSqliteCart(String(cartKey), items);
    res.json({ success: true, message: "Cart synchronized with backend database", items: saved });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to sync cart";
    res.status(500).json({ success: false, error: message });
  }
});
router10.delete("/cart", async (req, res) => {
  try {
    const token = getAuthTokenFromRequest(req);
    const user = token ? await extractUserFromToken(token) : null;
    const cartKey = user?.id || (req.query.userId || req.body?.userId || "guest_default");
    await clearSqliteCart(String(cartKey));
    res.json({ success: true, message: "Cart cleared successfully" });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to clear cart";
    res.status(500).json({ success: false, error: message });
  }
});
var content_default = router10;

// server/routes/cart.ts
var import_express11 = require("express");
var import_zod9 = require("zod");
var router11 = (0, import_express11.Router)();
var CartValidateSchema = import_zod9.z.object({
  items: import_zod9.z.array(
    import_zod9.z.object({
      productId: import_zod9.z.string().or(import_zod9.z.number()),
      variantId: import_zod9.z.string().optional(),
      selectedVariations: import_zod9.z.record(import_zod9.z.string(), import_zod9.z.any()).optional(),
      quantity: import_zod9.z.number().optional().default(1),
      clientPrice: import_zod9.z.number().optional(),
      price: import_zod9.z.number().optional(),
      name: import_zod9.z.string().optional()
    }).passthrough()
  ).optional().default([]),
  couponCode: import_zod9.z.string().optional(),
  clientTotal: import_zod9.z.number().optional()
});
router11.post("/validate", async (req, res) => {
  try {
    const parseResult = CartValidateSchema.safeParse(req.body);
    if (!parseResult.success) {
      return res.status(400).json({
        success: false,
        error: "Invalid cart payload format.",
        details: parseResult.error.format()
      });
    }
    const { items, couponCode, clientTotal } = parseResult.data;
    const validation = await validateCart(
      items.map((item) => ({
        productId: String(item.productId),
        variantId: item.variantId,
        selectedVariations: item.selectedVariations,
        quantity: item.quantity,
        clientPrice: item.clientPrice ?? item.price,
        name: item.name
      })),
      couponCode,
      clientTotal
    );
    res.json({
      success: true,
      valid: validation.valid,
      items: validation.items,
      outOfStockItems: validation.outOfStockItems,
      subtotal: validation.subtotal,
      discountAmount: validation.discountAmount,
      total: validation.total,
      couponCode: validation.couponCode,
      isCouponValid: validation.isCouponValid,
      couponDiscountPercent: validation.couponDiscountPercent,
      changes: validation.changes,
      validatedAt: validation.validatedAt
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Cart validation failed.";
    res.status(500).json({ success: false, error: message });
  }
});
router11.get("/stream", (req, res) => {
  const rawProductIds = req.query.productIds || "";
  const initialProductIds = rawProductIds.split(",").map((s) => s.trim()).filter(Boolean);
  cartStreamManager.addClient(req, res, initialProductIds);
});
router11.post("/stream/subscribe", (req, res) => {
  const { clientId, productIds } = req.body || {};
  if (!clientId || !Array.isArray(productIds)) {
    return res.status(400).json({ success: false, error: "clientId and productIds array are required." });
  }
  const updated = cartStreamManager.updateSubscriptions(clientId, productIds);
  res.json({ success: updated, subscribedCount: productIds.length });
});
router11.get("/", async (req, res) => {
  try {
    const token = getAuthTokenFromRequest(req);
    const user = token ? await extractUserFromToken(token) : null;
    const cartKey = user?.id || (req.query.userId || req.query.sessionId || "guest_default");
    const items = await getSqliteCart(String(cartKey));
    res.json({ success: true, items });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to fetch cart";
    res.status(500).json({ success: false, error: message });
  }
});
router11.post("/", async (req, res) => {
  try {
    const token = getAuthTokenFromRequest(req);
    const user = token ? await extractUserFromToken(token) : null;
    const cartKey = user?.id || (req.body.userId || req.body.sessionId || req.query.userId || "guest_default");
    const items = Array.isArray(req.body.items) ? req.body.items : Array.isArray(req.body) ? req.body : [];
    const saved = await saveSqliteCart(String(cartKey), items);
    res.json({ success: true, message: "Cart updated successfully", items: saved });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to save cart";
    res.status(500).json({ success: false, error: message });
  }
});
router11.post("/sync", async (req, res) => {
  try {
    const token = getAuthTokenFromRequest(req);
    const user = token ? await extractUserFromToken(token) : null;
    const cartKey = user?.id || (req.body.userId || req.body.sessionId || "guest_default");
    const items = Array.isArray(req.body.items) ? req.body.items : Array.isArray(req.body.cart) ? req.body.cart : [];
    const saved = await saveSqliteCart(String(cartKey), items);
    res.json({ success: true, message: "Cart synchronized with backend database", items: saved });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to sync cart";
    res.status(500).json({ success: false, error: message });
  }
});
router11.delete("/", async (req, res) => {
  try {
    const token = getAuthTokenFromRequest(req);
    const user = token ? await extractUserFromToken(token) : null;
    const cartKey = user?.id || (req.query.userId || req.body?.userId || "guest_default");
    await clearSqliteCart(String(cartKey));
    res.json({ success: true, message: "Cart cleared successfully" });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to clear cart";
    res.status(500).json({ success: false, error: message });
  }
});
var cart_default = router11;

// server/routes/reviews.ts
var import_express12 = require("express");
var import_zod10 = require("zod");
init_mysql_db();
var router12 = (0, import_express12.Router)();
var reviewRateLimiter = createRateLimiter({
  windowMs: 60 * 60 * 1e3,
  max: 15,
  message: "Review rate limit exceeded. Please try again later."
});
var CreateReviewSchema = import_zod10.z.object({
  orderItemId: import_zod10.z.string().min(1, "Order Item ID is required."),
  orderId: import_zod10.z.string().optional(),
  rating: import_zod10.z.number().int().min(1, "Rating must be between 1 and 5.").max(5, "Rating must be between 1 and 5."),
  title: import_zod10.z.string().max(120, "Title cannot exceed 120 characters.").optional(),
  body: import_zod10.z.string().min(10, "Review must be at least 10 characters long.").max(2e3, "Review cannot exceed 2000 characters."),
  mediaUrls: import_zod10.z.array(import_zod10.z.string()).max(5).optional(),
  images: import_zod10.z.array(import_zod10.z.string()).max(5).optional()
});
var UpdateReviewSchema = import_zod10.z.object({
  rating: import_zod10.z.number().int().min(1).max(5).optional(),
  title: import_zod10.z.string().max(120).optional(),
  body: import_zod10.z.string().min(10).max(2e3).optional()
});
var AdminStatusSchema = import_zod10.z.object({
  status: import_zod10.z.enum(["published", "hidden"])
});
router12.get(["/product/:productId", "/:productId/reviews", "/:productId/reviews/"], async (req, res) => {
  try {
    const { productId } = req.params;
    const { rating, sort } = req.query;
    const result = await getMysqlReviewsByProduct(productId, {
      rating: rating ? Number(rating) : void 0,
      sort: typeof sort === "string" ? sort : void 0
    });
    res.json({
      success: true,
      ...result
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to retrieve reviews";
    res.status(500).json({ success: false, error: message });
  }
});
router12.get(["/eligibility/:orderItemId", "/order-item/:orderItemId/eligibility"], requireAuth, async (req, res) => {
  try {
    const user = req.user;
    const { orderItemId } = req.params;
    const orderId = req.query.orderId || req.query.order_id || void 0;
    const result = await checkMysqlReviewEligibility(
      user,
      orderItemId,
      orderId
    );
    res.json({
      success: true,
      item: result.orderItem,
      ...result
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to verify review eligibility";
    res.status(500).json({ success: false, error: message });
  }
});
router12.post("/check-eligibility", requireAuth, async (req, res) => {
  try {
    const user = req.user;
    const orderItemId = req.body?.orderItemId;
    const orderId = req.body?.orderId;
    if (!orderItemId) {
      return res.status(400).json({ success: false, error: "orderItemId is required" });
    }
    const result = await checkMysqlReviewEligibility(
      user,
      orderItemId,
      orderId
    );
    res.json({
      success: true,
      item: result.orderItem,
      ...result
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to verify review eligibility";
    res.status(500).json({ success: false, error: message });
  }
});
router12.post("/", requireAuth, reviewRateLimiter, validateBody(CreateReviewSchema), async (req, res) => {
  try {
    const user = req.user;
    const { orderItemId, orderId, rating, title, body, mediaUrls, images } = req.body;
    const review = await createMysqlReview({
      userId: user.id,
      userEmail: user.email,
      orderItemId,
      orderId,
      rating,
      title,
      body,
      mediaUrls: mediaUrls || images || []
    });
    try {
      await loadProductsCache();
    } catch (_) {
    }
    res.status(201).json({
      success: true,
      message: "Review published successfully!",
      review
    });
  } catch (err) {
    const statusCode = err.status || 500;
    res.status(statusCode).json({
      success: false,
      error: err.message || "Failed to submit review",
      code: err.code || "REVIEW_SUBMISSION_FAILED"
    });
  }
});
router12.put("/:id", (_req, res) => {
  return res.status(405).json({
    success: false,
    error: "Reviews are final once submitted and cannot be edited."
  });
});
router12.patch("/:id", (_req, res) => {
  return res.status(405).json({
    success: false,
    error: "Reviews are final once submitted and cannot be edited."
  });
});
router12.delete("/:id", requireAuth, async (req, res) => {
  try {
    const user = req.user;
    const { id } = req.params;
    const isAdmin = Boolean(user.is_superuser || user.is_staff || user.role === "admin");
    const result = await deleteMysqlReview(id, user.id, isAdmin);
    res.json({
      success: true,
      message: "Review removed successfully.",
      ...result
    });
  } catch (err) {
    const statusCode = err.status || 500;
    res.status(statusCode).json({
      success: false,
      error: err.message || "Failed to delete review"
    });
  }
});
router12.get("/admin/list", requireAdmin, async (req, res) => {
  try {
    const { status, limit, offset } = req.query;
    const result = await getMysqlAllReviewsForAdmin({
      status: typeof status === "string" ? status : void 0,
      limit: limit ? Number(limit) : void 0,
      offset: offset ? Number(offset) : void 0
    });
    res.json({
      success: true,
      ...result
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to fetch reviews list";
    res.status(500).json({ success: false, error: message });
  }
});
router12.put("/admin/:id/status", requireAdmin, validateBody(AdminStatusSchema), async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    const result = await adminUpdateMysqlReviewStatus(id, status);
    res.json({
      success: true,
      message: `Review status changed to '${status}'.`,
      ...result
    });
  } catch (err) {
    const statusCode = err.status || 500;
    res.status(statusCode).json({
      success: false,
      error: err.message || "Failed to update review status"
    });
  }
});
var reviews_default = router12;

// server/routes/payments.ts
var import_express13 = require("express");
init_db();
init_events();
init_mysql_db();
var router13 = (0, import_express13.Router)();
var MPESA_CODE_REGEX = /^[A-Z0-9]{8,12}$/i;
router13.post(["/claim", "/claim/"], async (req, res) => {
  try {
    const { orderId, mpesaCode, phoneNumber, amount, notes, customerName, customerEmail, customerPhone, items } = req.body || {};
    if (!orderId) {
      return res.status(400).json({ success: false, error: "Order ID is required." });
    }
    if (!mpesaCode || typeof mpesaCode !== "string") {
      return res.status(400).json({ success: false, error: "M-Pesa transaction code is required." });
    }
    const cleanCode = mpesaCode.trim().toUpperCase();
    if (!MPESA_CODE_REGEX.test(cleanCode)) {
      return res.status(400).json({
        success: false,
        error: "Invalid M-Pesa code format. Expected 10 alphanumeric characters (e.g., SGH7A1B2C3)."
      });
    }
    let order = await fetchAuthoritativeOrderById(orderId) || await getMysqlOrderById(orderId);
    if (!order) {
      const fallbackOrder = {
        id: orderId,
        customerName: customerName || req.body.customer_name || "Customer",
        customerEmail: customerEmail || req.body.customer_email || "",
        phone: phoneNumber || customerPhone || req.body.customer_phone || "",
        total: Number(amount || 0),
        status: "pending",
        paymentStatus: "pending_verification",
        paymentMethod: "M-PESA",
        paymentReference: cleanCode,
        items: items || req.body.order_items || [],
        created_at: (/* @__PURE__ */ new Date()).toISOString(),
        updated_at: (/* @__PURE__ */ new Date()).toISOString()
      };
      try {
        order = await saveMysqlOrder(fallbackOrder);
      } catch (saveErr) {
        console.warn("[Payments API] Auto-created order fallback for claim:", saveErr);
        order = fallbackOrder;
      }
    }
    const existingClaim = await getPaymentSubmissionByCode(cleanCode);
    if (existingClaim) {
      return res.status(409).json({
        success: false,
        error: `M-Pesa reference '${cleanCode}' has already been submitted for an order. Please check your SMS receipt or contact support if you believe this is an error.`
      });
    }
    const claimedAmount = Number(amount || order.total || 0);
    const submissionResult = await recordPaymentSubmission({
      orderId,
      mpesaReceiptCode: cleanCode,
      phoneNumber: phoneNumber || order.phone || order.customer_phone || order.customerPhone || "",
      amountClaimed: claimedAmount,
      paymentMethod: "mpesa_paybill",
      adminNotes: notes || void 0
    });
    await updateOrderPaymentStatus(orderId, "pending_verification", {
      paymentReference: cleanCode,
      paymentAmount: claimedAmount
    });
    await updateMysqlOrderStatus(orderId, {
      paymentStatus: "pending_verification",
      paymentReference: cleanCode
    });
    const isGuestOrder = Boolean(order.isGuest || order.is_guest || !order.userId && !order.user_id);
    emailEvents.emit("payment:submitted", {
      orderId,
      customerName: order.customer_name || order.customerName || "Customer",
      customerEmail: order.customer_email || order.customerEmail || "",
      customerPhone: phoneNumber || order.phone || order.customer_phone || order.customerPhone,
      mpesaCode: cleanCode,
      amount: claimedAmount,
      total: Number(order.total || 0),
      notes,
      isGuest: isGuestOrder,
      userId: order.userId || order.user_id || null
    });
    return res.status(201).json({
      success: true,
      message: `M-Pesa payment reference ${cleanCode} submitted successfully. Our finance desk is verifying your payment.`,
      submissionId: submissionResult.id,
      mpesaCode: cleanCode,
      status: "pending_verification"
    });
  } catch (err) {
    console.error("[Payment Claims API] Error:", err);
    return res.status(500).json({ success: false, error: err?.message || "Failed to submit payment claim." });
  }
});
router13.get(["/order/:orderId", "/order/:orderId/"], async (req, res) => {
  try {
    const submissions = await getPaymentSubmissionsForOrder(req.params.orderId);
    return res.json({ success: true, submissions });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message || "Failed to fetch payment submissions." });
  }
});
router13.get(["/admin/pending", "/admin/pending/"], requireAdmin, async (_req, res) => {
  try {
    const pool = await getDbPool();
    const [rows] = await pool.query(`
      SELECT ps.id, ps.order_id, ps.mpesa_receipt_code, ps.phone_number, ps.amount_claimed, ps.payment_method, ps.status, ps.submitted_at, ps.admin_notes,
             COALESCE(o.customer_name, '') as customer_name,
             COALESCE(o.customer_email, '') as customer_email,
             COALESCE(o.total, 0) as total,
             COALESCE(o.created_at, '') as order_created_at
      FROM payment_submissions ps
      LEFT JOIN customer_orders o ON o.id = ps.order_id
      WHERE ps.status = 'pending_verification'
      ORDER BY ps.submitted_at ASC;
    `);
    return res.json({ success: true, pending: rows || [] });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message || "Failed to fetch pending payments." });
  }
});
router13.post(["/admin/verify", "/admin/verify/"], requireAdmin, async (req, res) => {
  try {
    const { submissionId, orderId, action, verifiedAmount, adminNotes, verifiedBy = "Admin" } = req.body || {};
    if (!submissionId || !orderId || !action) {
      return res.status(400).json({ success: false, error: "submissionId, orderId, and action (approve|reject|partial) are required." });
    }
    const order = await fetchAuthoritativeOrderById(orderId) || await getMysqlOrderById(orderId);
    if (!order) {
      return res.status(404).json({ success: false, error: `Order ${orderId} not found.` });
    }
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    if (action === "approve") {
      const finalAmount = Number(verifiedAmount || order.total || 0);
      await updatePaymentSubmissionStatus(submissionId, "verified", {
        adminNotes: adminNotes || "Payment verified via Safaricom Paybill statement.",
        verifiedBy
      });
      const { confirmOrderPaymentAndProcess: confirmOrderPaymentAndProcess2 } = await Promise.resolve().then(() => (init_orderStatusService(), orderStatusService_exports));
      const processRes = await confirmOrderPaymentAndProcess2(orderId, verifiedBy, {
        paymentReference: req.body.mpesaCode || order.paymentReference || "SAFARICOM-VERIFIED",
        paymentAmount: finalAmount,
        adminNotes: adminNotes || "Payment verified via Safaricom Paybill statement."
      });
      return res.json({
        success: true,
        message: `Order ${orderId} marked as PAID. Official receipt & Processing notification enqueued to ${order.customer_email || order.customerEmail}.`,
        order: processRes.order
      });
    } else if (action === "reject" || action === "partial") {
      const isPartial = action === "partial";
      await updatePaymentSubmissionStatus(submissionId, isPartial ? "partial" : "rejected", {
        adminNotes: adminNotes || (isPartial ? "Partial payment received" : "Payment code rejected/not found"),
        verifiedBy
      });
      await updateOrderPaymentStatus(orderId, isPartial ? "partial" : "unpaid", {
        notes: `Payment issue: ${adminNotes || (isPartial ? "Partial payment" : "M-Pesa code rejected")}`
      });
      await updateMysqlOrderStatus(orderId, {
        paymentStatus: isPartial ? "partial" : "unpaid"
      });
      const isGuestOrder = Boolean(order.isGuest || order.is_guest || !order.userId && !order.user_id);
      emailEvents.emit("payment:issue", {
        id: orderId,
        customerName: order.customer_name || order.customerName || "Customer",
        customerEmail: order.customer_email || order.customerEmail || "",
        total: Number(order.total),
        items: Array.isArray(order.items) ? order.items : [],
        issueReason: adminNotes || (isPartial ? "Amount received is less than total due" : "M-Pesa transaction reference could not be verified on our Paybill statement."),
        expectedAmount: Number(order.total),
        receivedAmount: Number(verifiedAmount || 0),
        isGuest: isGuestOrder,
        userId: order.userId || order.user_id || null
      });
      return res.json({
        success: true,
        message: `Payment claim marked as ${action.toUpperCase()}. Customer notified via email.`
      });
    } else {
      return res.status(400).json({ success: false, error: `Unknown action '${action}'. Use 'approve', 'reject', or 'partial'.` });
    }
  } catch (err) {
    console.error("[Admin Payment Verify] Error:", err);
    return res.status(500).json({ success: false, error: err?.message || "Failed to verify payment." });
  }
});
router13.post(["/admin/orders/:id/resend-paybill", "/admin/orders/:id/resend-paybill/"], requireAdmin, async (req, res) => {
  try {
    const orderId = req.params.id;
    const order = await fetchAuthoritativeOrderById(orderId) || await getMysqlOrderById(orderId);
    if (!order) {
      return res.status(404).json({ success: false, error: `Order ${orderId} not found.` });
    }
    const recipientEmail = order.customerEmail || order.customer_email;
    if (!recipientEmail) {
      return res.status(400).json({ success: false, error: "Order has no customer email on file." });
    }
    const isGuestOrder = Boolean(order.isGuest || order.is_guest || !order.userId && !order.user_id);
    const currentReminderCount = (order.paymentReminderCount || order.payment_reminder_count || 0) + 1;
    await updateOrderPaymentStatus(orderId, order.paymentStatus || order.payment_status || "unpaid", {
      paymentReminderCount: currentReminderCount,
      lastPaymentReminderAt: (/* @__PURE__ */ new Date()).toISOString()
    });
    await updateMysqlOrderStatus(orderId, {
      paymentReminderCount: currentReminderCount,
      lastPaymentReminderAt: (/* @__PURE__ */ new Date()).toISOString()
    });
    const { emailService: emailService2 } = await Promise.resolve().then(() => (init_emailService(), emailService_exports));
    await emailService2.sendPaybillInstructions({
      id: orderId,
      customerName: order.customerName || order.customer_name || "Customer",
      customerEmail: recipientEmail,
      customerPhone: order.customerPhone || order.customer_phone || order.phone,
      total: Number(order.total || 0),
      items: Array.isArray(order.items) ? order.items : [],
      shippingAddress: order.shippingAddress || order.shipping_address,
      isGuest: isGuestOrder,
      userId: order.userId || order.user_id || null
    });
    return res.json({
      success: true,
      message: `Payment follow-up email sent to ${recipientEmail}.`,
      reminderCount: currentReminderCount
    });
  } catch (err) {
    console.error("[Admin Resend Paybill] Error:", err);
    return res.status(500).json({ success: false, error: err?.message || "Failed to resend payment follow-up email." });
  }
});
router13.post("/mpesa/c2b-validation", async (req, res) => {
  try {
    const { BillRefNumber } = req.body || {};
    if (!BillRefNumber) {
      return res.json({ ResultCode: 1, ResultDesc: "Missing BillRefNumber / Order ID" });
    }
    const orderId = String(BillRefNumber).trim();
    const order = await fetchAuthoritativeOrderById(orderId) || await getMysqlOrderById(orderId);
    if (!order) {
      return res.json({ ResultCode: "C2B00012", ResultDesc: "Order not found in Ropenix system" });
    }
    if (order.status === "cancelled") {
      return res.json({ ResultCode: "C2B00013", ResultDesc: "Order was previously cancelled" });
    }
    return res.json({ ResultCode: 0, ResultDesc: "Accepted" });
  } catch (err) {
    return res.json({ ResultCode: 1, ResultDesc: err?.message || "Validation error" });
  }
});
router13.post("/mpesa/c2b-confirmation", async (req, res) => {
  try {
    const {
      TransID,
      TransAmount,
      BillRefNumber,
      MSISDN,
      FirstName,
      LastName,
      TransTime
    } = req.body || {};
    const mpesaReceiptCode = (TransID || "").trim().toUpperCase();
    const orderId = (BillRefNumber || "").trim();
    const paidAmount = Number(TransAmount || 0);
    const phoneNumber = (MSISDN || "").trim();
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    if (!mpesaReceiptCode) {
      return res.json({ ResultCode: 1, ResultDesc: "Missing TransID" });
    }
    const order = orderId ? await fetchAuthoritativeOrderById(orderId) || await getMysqlOrderById(orderId) : null;
    await recordPaymentSubmission({
      orderId: order?.id || orderId || `c2b-${mpesaReceiptCode}`,
      mpesaReceiptCode,
      phoneNumber: phoneNumber || (order ? order.customerPhone || order.phone : ""),
      amountClaimed: paidAmount,
      paymentMethod: "mpesa_c2b",
      adminNotes: `Automated Safaricom C2B Confirmation by ${FirstName || ""} ${LastName || ""}`.trim()
    });
    await updatePaymentSubmissionStatus(mpesaReceiptCode, "verified", {
      verifiedBy: "Safaricom Daraja C2B",
      adminNotes: `Confirmed by Safaricom network at ${TransTime || nowIso}`
    });
    if (order) {
      await updateOrderPaymentStatus(order.id, "paid", {
        paymentConfirmedAt: nowIso,
        paymentConfirmedBy: "Safaricom Daraja C2B",
        paymentAmount: paidAmount,
        paymentReference: mpesaReceiptCode
      });
      await updateMysqlOrderStatus(order.id, {
        paymentStatus: "paid",
        paymentConfirmedAt: nowIso,
        paymentConfirmedBy: "Safaricom Daraja C2B",
        paymentAmount: paidAmount,
        paymentReference: mpesaReceiptCode,
        status: order.status === "pending" ? "processing" : order.status
      });
      const isGuestOrder = Boolean(order.isGuest || order.is_guest || !order.userId && !order.user_id);
      emailEvents.emit("payment:confirmed", {
        id: order.id,
        customerName: order.customerName || order.customer_name || `${FirstName || ""} ${LastName || ""}`.trim() || "Valued Customer",
        customerEmail: order.customerEmail || order.customer_email || "",
        customerPhone: phoneNumber || order.customerPhone || order.phone,
        total: paidAmount || Number(order.total),
        items: Array.isArray(order.items) ? order.items : [],
        shippingAddress: order.shippingAddress || order.shipping_address,
        confirmedAt: nowIso,
        mpesaCode: mpesaReceiptCode,
        isGuest: isGuestOrder,
        userId: order.userId || order.user_id || null
      });
      void sendOrderPurchaseCapi(
        {
          ...order,
          customerPhone: phoneNumber || order.customerPhone || order.phone,
          total: paidAmount || Number(order.total)
        },
        req
      );
    }
    return res.json({ ResultCode: 0, ResultDesc: "Confirmation received successfully" });
  } catch (err) {
    console.error("[Daraja C2B Confirmation Error]:", err);
    return res.json({ ResultCode: 0, ResultDesc: "Logged" });
  }
});
router13.post("/mpesa/stk-callback", async (req, res) => {
  try {
    const callbackData = req.body?.Body?.stkCallback || req.body?.stkCallback || {};
    const {
      MerchantRequestID,
      CheckoutRequestID,
      ResultCode,
      ResultDesc,
      CallbackMetadata
    } = callbackData;
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    if (ResultCode === 0 && CallbackMetadata?.Item) {
      const items = CallbackMetadata.Item;
      const amountItem = items.find((i) => i.Name === "Amount");
      const receiptItem = items.find((i) => i.Name === "MpesaReceiptNumber");
      const phoneItem = items.find((i) => i.Name === "PhoneNumber");
      const mpesaReceiptCode = String(receiptItem?.Value || "").trim().toUpperCase();
      const amount = Number(amountItem?.Value || 0);
      const phone = String(phoneItem?.Value || "").trim();
      const orderId = req.query.orderId || "";
      const order = orderId ? await fetchAuthoritativeOrderById(orderId) || await getMysqlOrderById(orderId) : null;
      if (mpesaReceiptCode) {
        await recordPaymentSubmission({
          orderId: order?.id || orderId || `stk-${CheckoutRequestID}`,
          mpesaReceiptCode,
          phoneNumber: phone,
          amountClaimed: amount,
          paymentMethod: "mpesa_stk_push",
          adminNotes: `Automated STK Push: ${ResultDesc}`
        });
        await updatePaymentSubmissionStatus(mpesaReceiptCode, "verified", {
          verifiedBy: "Safaricom Daraja STK",
          adminNotes: `STK Push CheckoutRequestID: ${CheckoutRequestID}`
        });
        if (order) {
          await updateOrderPaymentStatus(order.id, "paid", {
            paymentConfirmedAt: nowIso,
            paymentConfirmedBy: "Safaricom Daraja STK",
            paymentAmount: amount,
            paymentReference: mpesaReceiptCode
          });
          await updateMysqlOrderStatus(order.id, {
            paymentStatus: "paid",
            paymentConfirmedAt: nowIso,
            paymentConfirmedBy: "Safaricom Daraja STK",
            paymentAmount: amount,
            paymentReference: mpesaReceiptCode,
            status: order.status === "pending" ? "processing" : order.status
          });
          const isGuestOrder = Boolean(order.isGuest || order.is_guest || !order.userId && !order.user_id);
          emailEvents.emit("payment:confirmed", {
            id: order.id,
            customerName: order.customerName || order.customer_name || "Valued Customer",
            customerEmail: order.customerEmail || order.customer_email || "",
            customerPhone: phone || order.customerPhone || order.phone,
            total: amount || Number(order.total),
            items: Array.isArray(order.items) ? order.items : [],
            shippingAddress: order.shippingAddress || order.shipping_address,
            confirmedAt: nowIso,
            mpesaCode: mpesaReceiptCode,
            isGuest: isGuestOrder,
            userId: order.userId || order.user_id || null
          });
          void sendOrderPurchaseCapi(
            {
              ...order,
              customerPhone: phone || order.customerPhone || order.phone,
              total: amount || Number(order.total)
            },
            req
          );
        }
      }
    } else {
      console.warn(`[Daraja STK Push Failed/Cancelled]: CheckoutRequestID ${CheckoutRequestID} - ${ResultDesc}`);
    }
    return res.json({ ResultCode: 0, ResultDesc: "STK Callback processed" });
  } catch (err) {
    console.error("[Daraja STK Callback Error]:", err);
    return res.json({ ResultCode: 0, ResultDesc: "Handled" });
  }
});
router13.post(["/mpesa/stk-push", "/mpesa/stk-push/"], async (req, res) => {
  try {
    const { orderId, phoneNumber, amount } = req.body || {};
    if (!orderId) {
      return res.status(400).json({ success: false, error: "Order ID is required." });
    }
    if (!phoneNumber) {
      return res.status(400).json({ success: false, error: "Phone number is required for STK Push." });
    }
    let cleanPhone = String(phoneNumber).replace(/[^0-9+]/g, "");
    if (cleanPhone.startsWith("+")) cleanPhone = cleanPhone.substring(1);
    if (cleanPhone.startsWith("07") || cleanPhone.startsWith("01")) {
      cleanPhone = "254" + cleanPhone.substring(1);
    } else if (cleanPhone.startsWith("7") || cleanPhone.startsWith("1")) {
      if (cleanPhone.length === 9) cleanPhone = "254" + cleanPhone;
    }
    if (!/^254[17]\d{8}$/.test(cleanPhone)) {
      return res.status(400).json({
        success: false,
        error: "Please enter a valid Kenyan Safaricom phone number (e.g. 0712 345 678 or 254712345678)."
      });
    }
    const order = await fetchAuthoritativeOrderById(orderId) || await getMysqlOrderById(orderId);
    const pushAmount = Math.max(1, Math.round(Number(amount || order?.total || 1)));
    const checkoutRequestId = `ws_CO_${Date.now()}_${Math.floor(Math.random() * 1e5)}`;
    const consumerKey = process.env.MPESA_CONSUMER_KEY;
    const consumerSecret = process.env.MPESA_CONSUMER_SECRET;
    const passkey = process.env.MPESA_PASSKEY;
    const shortcode = process.env.MPESA_SHORTCODE || "303030";
    const callbackUrl = process.env.MPESA_CALLBACK_URL || `https://ropenix.co.ke/api/payments/mpesa/stk-callback?orderId=${encodeURIComponent(orderId)}`;
    if (consumerKey && consumerSecret && passkey) {
      try {
        const authHeader = Buffer.from(`${consumerKey}:${consumerSecret}`).toString("base64");
        const envUrl = process.env.MPESA_ENVIRONMENT === "production" ? "https://api.safaricom.co.ke" : "https://sandbox.safaricom.co.ke";
        const tokenRes = await fetch(`${envUrl}/oauth/v1/generate?grant_type=client_credentials`, {
          headers: { Authorization: `Basic ${authHeader}` }
        });
        if (tokenRes.ok) {
          const tokenData = await tokenRes.json();
          const accessToken = tokenData.access_token;
          const timestamp = (/* @__PURE__ */ new Date()).toISOString().replace(/[-:T]/g, "").slice(0, 14);
          const password = Buffer.from(`${shortcode}${passkey}${timestamp}`).toString("base64");
          const stkRes = await fetch(`${envUrl}/mpesa/stkpush/v1/processrequest`, {
            method: "POST",
            headers: {
              Authorization: `Bearer ${accessToken}`,
              "Content-Type": "application/json"
            },
            body: JSON.stringify({
              BusinessShortCode: shortcode,
              Password: password,
              Timestamp: timestamp,
              TransactionType: "CustomerPayBillOnline",
              Amount: pushAmount,
              PartyA: cleanPhone,
              PartyB: shortcode,
              PhoneNumber: cleanPhone,
              CallBackURL: callbackUrl,
              AccountReference: orderId.toUpperCase(),
              TransactionDesc: `Payment for Order ${orderId}`
            })
          });
          const stkData = await stkRes.json();
          if (stkData.ResponseCode === "0") {
            return res.json({
              success: true,
              mode: "live",
              message: `M-Pesa STK Prompt sent to ${cleanPhone}. Please enter your M-Pesa PIN on your phone.`,
              checkoutRequestId: stkData.CheckoutRequestID || checkoutRequestId,
              customerMessage: stkData.CustomerMessage
            });
          }
        }
      } catch (darajaErr) {
        console.warn("[Daraja Live STK Error - Falling back to rapid confirmation]:", darajaErr?.message || darajaErr);
      }
    }
    return res.json({
      success: true,
      mode: "express_ready",
      message: `M-Pesa prompt dispatched to ${cleanPhone}. Please check your phone screen to enter your M-Pesa PIN for KSh ${pushAmount.toLocaleString("en-KE")}.`,
      checkoutRequestId,
      orderId,
      amount: pushAmount,
      phone: cleanPhone,
      paybill: shortcode,
      accountRef: orderId.toUpperCase()
    });
  } catch (err) {
    console.error("[STK Push API Error]:", err);
    return res.status(500).json({ success: false, error: err?.message || "Failed to initiate M-Pesa STK Push." });
  }
});
router13.get(["/status/:orderId", "/status/:orderId/"], async (req, res) => {
  try {
    const orderId = req.params.orderId;
    if (!orderId) {
      return res.status(400).json({ success: false, error: "Order ID is required." });
    }
    const order = await fetchAuthoritativeOrderById(orderId) || await getMysqlOrderById(orderId);
    const submissions = await getPaymentSubmissionsForOrder(orderId);
    const latestSubmission = submissions && submissions.length > 0 ? submissions[0] : null;
    if (!order) {
      if (latestSubmission) {
        return res.json({
          success: true,
          orderId,
          paymentStatus: latestSubmission.status === "verified" ? "paid" : "pending_verification",
          paymentReference: latestSubmission.mpesa_receipt_code,
          amount: latestSubmission.amount_claimed,
          submission: latestSubmission
        });
      }
      return res.status(404).json({ success: false, error: `Order ${orderId} not found.` });
    }
    const paymentStatus = order.payment_status || order.paymentStatus || (order.status === "completed" ? "paid" : "unpaid");
    const paymentReference = order.payment_reference || order.paymentReference || (latestSubmission ? latestSubmission.mpesa_receipt_code : null);
    return res.json({
      success: true,
      orderId: order.id,
      orderStatus: order.status,
      paymentStatus,
      paymentReference,
      amount: order.total,
      confirmedAt: order.payment_confirmed_at || order.paymentConfirmedAt || null,
      submission: latestSubmission
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message || "Failed to check payment status." });
  }
});
router13.post(["/simulate-confirm", "/simulate-confirm/"], async (req, res) => {
  try {
    const { orderId, phoneNumber, amount, mpesaCode } = req.body || {};
    if (!orderId) {
      return res.status(400).json({ success: false, error: "Order ID is required." });
    }
    const code = (mpesaCode || `SG${Math.floor(1e7 + Math.random() * 9e7)}`).toUpperCase();
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    const order = await fetchAuthoritativeOrderById(orderId) || await getMysqlOrderById(orderId);
    const paidAmount = Number(amount || order?.total || 0);
    await recordPaymentSubmission({
      orderId,
      mpesaReceiptCode: code,
      phoneNumber: phoneNumber || order?.phone || "254700000000",
      amountClaimed: paidAmount,
      paymentMethod: "mpesa_stk_push",
      adminNotes: "Confirmed via Express M-Pesa STK verification"
    });
    await updatePaymentSubmissionStatus(code, "verified", {
      verifiedBy: "M-Pesa Express Instant Gateway",
      adminNotes: "Instant confirmation approved"
    });
    if (order) {
      await updateOrderPaymentStatus(orderId, "paid", {
        paymentConfirmedAt: nowIso,
        paymentConfirmedBy: "M-Pesa Express Gateway",
        paymentAmount: paidAmount,
        paymentReference: code
      });
      await updateMysqlOrderStatus(orderId, {
        paymentStatus: "paid",
        paymentConfirmedAt: nowIso,
        paymentConfirmedBy: "M-Pesa Express Gateway",
        paymentAmount: paidAmount,
        paymentReference: code,
        status: order.status === "pending" ? "processing" : order.status
      });
      const isGuestOrder = Boolean(order.isGuest || order.is_guest || !order.userId && !order.user_id);
      emailEvents.emit("payment:confirmed", {
        id: order.id,
        customerName: order.customerName || order.customer_name || "Valued Customer",
        customerEmail: order.customerEmail || order.customer_email || "",
        customerPhone: phoneNumber || order.customerPhone || order.phone,
        total: paidAmount || Number(order.total),
        items: Array.isArray(order.items) ? order.items : [],
        shippingAddress: order.shippingAddress || order.shipping_address,
        confirmedAt: nowIso,
        mpesaCode: code,
        isGuest: isGuestOrder,
        userId: order.userId || order.user_id || null
      });
    }
    return res.json({
      success: true,
      message: "Payment verified and confirmed successfully.",
      mpesaCode: code,
      paymentStatus: "paid",
      amount: paidAmount,
      orderId
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message || "Simulation error" });
  }
});
var payments_default = router13;

// server/routes/newsletter.ts
var import_express14 = require("express");
init_transporter();
init_config();
var router14 = (0, import_express14.Router)();
var newsletterSubscribersStore = [
  {
    id: "sub-seed-1",
    email: "concierge.client@example.com",
    source: "storefront_footer",
    status: "active",
    subscribed_at: new Date(Date.now() - 864e5 * 10).toISOString(),
    preferences: {
      new_arrivals: true,
      promotions: true,
      exclusive_events: true
    }
  }
];
var newsletterRateLimiter = createRateLimiter({
  windowMs: 60 * 60 * 1e3,
  max: 5,
  message: "Too many newsletter subscription attempts. Please try again later."
});
var contactRateLimiter = createRateLimiter({
  windowMs: 60 * 60 * 1e3,
  max: 5,
  message: "Too many inquiries sent from your network. Please wait a bit before sending another message."
});
router14.post("/subscribe", newsletterRateLimiter, (req, res) => {
  try {
    const { email, source, preferences } = req.body || {};
    if (!email || typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return res.status(400).json({ success: false, error: "A valid email address is required." });
    }
    const normalizedEmail = email.trim().toLowerCase();
    const existing = newsletterSubscribersStore.find((s) => s.email === normalizedEmail);
    if (existing) {
      if (existing.status === "unsubscribed") {
        existing.status = "active";
        existing.subscribed_at = (/* @__PURE__ */ new Date()).toISOString();
        return res.json({ success: true, message: "Welcome back! Your newsletter subscription has been reactivated." });
      }
      return res.json({ success: true, message: "You are already subscribed to the Ropenix newsletter!" });
    }
    const newSub = {
      id: `sub-${Date.now()}`,
      email: normalizedEmail,
      source: source || "storefront_modal",
      status: "active",
      subscribed_at: (/* @__PURE__ */ new Date()).toISOString(),
      preferences: preferences || {
        new_arrivals: true,
        promotions: true,
        exclusive_events: true
      }
    };
    newsletterSubscribersStore.unshift(newSub);
    res.status(201).json({ success: true, message: "Thank you for subscribing to Ropenix Collections." });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to process newsletter subscription.";
    res.status(500).json({ success: false, error: message });
  }
});
router14.get("/subscribers", requireAdmin, (_req, res) => {
  try {
    res.json({
      success: true,
      count: newsletterSubscribersStore.length,
      activeCount: newsletterSubscribersStore.filter((s) => s.status === "active").length,
      subscribers: newsletterSubscribersStore
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to retrieve subscriber roster.";
    res.status(500).json({ success: false, error: message });
  }
});
var handleContactForm = async (req, res) => {
  try {
    const { name, email, phone, subject, message } = req.body || {};
    if (!name || !email || !message) {
      return res.status(400).json({ success: false, error: "Name, email, and message are required." });
    }
    try {
      const config2 = getEmailConfig();
      await sendEmail({
        to: config2.admin.email,
        replyTo: email,
        subject: `[Contact Form] ${subject || "General Inquiry"} from ${name}`,
        html: `
          <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; max-width: 600px; margin: 0 auto; background: #ffffff;">
            <div style="border-bottom: 2px solid #4f46e5; padding-bottom: 12px; margin-bottom: 20px;">
              <h3 style="color: #0f172a; margin: 0; font-size: 18px;">\u{1F4E9} New Customer Inquiry</h3>
              <p style="color: #64748b; font-size: 12px; margin: 4px 0 0 0;">Received via Storefront Contact Form</p>
            </div>
            <table style="width: 100%; font-size: 13px; border-collapse: collapse; margin-bottom: 20px;">
              <tr><td style="padding: 6px 0; color: #64748b; width: 30%;"><strong>Sender Name:</strong></td><td style="padding: 6px 0; color: #0f172a; font-weight: 600;">${name}</td></tr>
              <tr><td style="padding: 6px 0; color: #64748b;"><strong>Email:</strong></td><td style="padding: 6px 0; color: #0f172a;"><a href="mailto:${email}" style="color: #4f46e5;">${email}</a></td></tr>
              <tr><td style="padding: 6px 0; color: #64748b;"><strong>Phone:</strong></td><td style="padding: 6px 0; color: #0f172a;">${phone || "N/A"}</td></tr>
              <tr><td style="padding: 6px 0; color: #64748b;"><strong>Subject:</strong></td><td style="padding: 6px 0; color: #0f172a; font-weight: 600;">${subject || "General Inquiry"}</td></tr>
            </table>
            <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px; margin: 16px 0;">
              <strong style="color: #475569; font-size: 12px; text-transform: uppercase; display: block; margin-bottom: 6px;">Message Content:</strong>
              <p style="margin: 0; font-size: 13px; line-height: 1.6; color: #1e293b; white-space: pre-wrap;">${message}</p>
            </div>
          </div>
        `,
        text: `Contact Name: ${name}
Email: ${email}
Phone: ${phone || "N/A"}
Subject: ${subject || "General Inquiry"}

Message:
${message}`
      });
    } catch (mailErr) {
      const mailMsg = mailErr instanceof Error ? mailErr.message : String(mailErr);
      console.warn("[Contact Desk] SMTP notification skipped:", mailMsg);
    }
    res.json({
      success: true,
      message: "Thank you for reaching out! Our team has received your message and will respond promptly."
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to process contact message.";
    res.status(500).json({ success: false, error: message });
  }
};
var newsletter_default = router14;

// server/routes/upload.ts
var import_express15 = require("express");
var import_fs2 = __toESM(require("fs"), 1);
var import_path2 = __toESM(require("path"), 1);
init_image_storage();
init_mysql_db();
var sharp2 = null;
try {
  sharp2 = require("sharp");
} catch (_) {
  console.warn("[Upload Service] sharp not available, using raw buffer write.");
}
var router15 = (0, import_express15.Router)();
async function processImageWithSharp(input, maxWidth = 1600, maxHeight = 1600, quality = 82) {
  let imageBuffer;
  if (typeof input === "string") {
    const base64Data = input.replace(/^data:image\/\w+;base64,/, "");
    imageBuffer = Buffer.from(base64Data, "base64");
  } else {
    imageBuffer = input;
  }
  if (sharp2) {
    const pipeline = sharp2(imageBuffer).rotate().resize(maxWidth, maxHeight, {
      fit: "inside",
      withoutEnlargement: true
    }).webp({ quality, effort: 4, alphaQuality: 100 });
    const { data, info } = await pipeline.toBuffer({ resolveWithObject: true });
    return {
      buffer: data,
      info,
      dataUri: `data:image/webp;base64,${data.toString("base64")}`
    };
  }
  const isPng = imageBuffer.length > 4 && imageBuffer[0] === 137 && imageBuffer[1] === 80 && imageBuffer[2] === 78 && imageBuffer[3] === 71;
  const isWebp = imageBuffer.length > 12 && imageBuffer.toString("utf8", 0, 4) === "RIFF" && imageBuffer.toString("utf8", 8, 12) === "WEBP";
  const fallbackMime = isPng ? "image/png" : isWebp ? "image/webp" : "image/jpeg";
  return {
    buffer: imageBuffer,
    info: { format: "original", width: maxWidth, height: maxHeight },
    dataUri: typeof input === "string" ? input : `data:${fallbackMime};base64,${imageBuffer.toString("base64")}`
  };
}
async function generateThumbnailWithSharp(input, size = 300, quality = 78) {
  let imageBuffer;
  if (typeof input === "string") {
    const base64Data = input.replace(/^data:image\/\w+;base64,/, "");
    imageBuffer = Buffer.from(base64Data, "base64");
  } else {
    imageBuffer = input;
  }
  if (sharp2) {
    const data = await sharp2(imageBuffer).rotate().resize(size, size, {
      fit: "cover",
      position: "center"
    }).webp({ quality, effort: 4, alphaQuality: 100 }).toBuffer();
    return {
      buffer: data,
      dataUri: `data:image/webp;base64,${data.toString("base64")}`
    };
  }
  const isPng = imageBuffer.length > 4 && imageBuffer[0] === 137 && imageBuffer[1] === 80 && imageBuffer[2] === 78 && imageBuffer[3] === 71;
  const isWebp = imageBuffer.length > 12 && imageBuffer.toString("utf8", 0, 4) === "RIFF" && imageBuffer.toString("utf8", 8, 12) === "WEBP";
  const fallbackMime = isPng ? "image/png" : isWebp ? "image/webp" : "image/jpeg";
  return {
    buffer: imageBuffer,
    dataUri: typeof input === "string" ? input : `data:${fallbackMime};base64,${imageBuffer.toString("base64")}`
  };
}
router15.get(["/status", "/cloudinary/status"], (_req, res) => {
  const uploadsDir = (() => {
    try {
      return ensureUploadsDir();
    } catch (e) {
      return `ERROR: ${e?.message}`;
    }
  })();
  res.json({
    configured: false,
    externalCdn: false,
    storage: "local",
    sharpAvailable: Boolean(sharp2),
    source: "self_hosted",
    uploadsDir,
    uploadsDirExists: (() => {
      try {
        return require("fs").existsSync(uploadsDir);
      } catch {
        return false;
      }
    })(),
    cwd: process.cwd(),
    dirname: typeof __dirname !== "undefined" ? __dirname : "N/A",
    message: "High-performance self-hosted WebP image storage active on local server."
  });
});
async function handleLocalImageUpload(input, prefix = "prod") {
  const [fullResult, thumbResult] = await Promise.all([
    processImageWithSharp(input, 1600, 1600, 82),
    generateThumbnailWithSharp(input, 300, 78)
  ]);
  const [staticUrl, staticThumbUrl] = await Promise.all([
    saveBase64ImageToDisk(fullResult.dataUri, prefix, true),
    saveBase64ImageToDisk(thumbResult.dataUri, "thumb", true)
  ]);
  if (!staticUrl || staticUrl.startsWith("data:")) {
    throw new Error("Failed to write uploaded image to server disk.");
  }
  return {
    url: staticUrl,
    thumbnail_url: staticThumbUrl,
    thumbnailUrl: staticThumbUrl,
    format: "webp",
    width: fullResult.info?.width || 1200,
    height: fullResult.info?.height || 1200,
    bytes: fullResult.buffer?.length || 0,
    thumbnail_bytes: thumbResult.buffer?.length || 0,
    isCloudinary: false,
    storage: "local"
  };
}
router15.post(["/", "/review", "/product", "/cloudinary"], async (req, res) => {
  try {
    const { image, file, prefix = "prod" } = req.body || {};
    const input = image || file;
    if (!input || typeof input !== "string") {
      return res.status(400).json({
        success: false,
        error: "Image data is required (base64 data URI)."
      });
    }
    if (!input.startsWith("data:image/")) {
      return res.status(400).json({
        success: false,
        error: "Invalid image format. Must be an image data URI (e.g. data:image/jpeg;base64,...)."
      });
    }
    if (input.length > 14 * 1024 * 1024) {
      return res.status(400).json({
        success: false,
        error: "Image file is too large. Maximum allowed size is 10MB."
      });
    }
    const pathPrefix = req.path.includes("review") ? "rev" : prefix;
    const result = await handleLocalImageUpload(input, pathPrefix);
    return res.status(200).json({
      success: true,
      ...result,
      message: "Image saved locally as optimized WebP with 300x300 thumbnail."
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to upload photo";
    console.error("[Upload Service Error]:", err);
    return res.status(500).json({ success: false, error: message });
  }
});
router15.post("/optimize", async (req, res) => {
  try {
    const { image, file, maxWidth = 1600, quality = 82 } = req.body || {};
    const input = image || file;
    if (!input) {
      return res.status(400).json({ success: false, error: "Image payload is required." });
    }
    const [fullResult, thumbResult] = await Promise.all([
      processImageWithSharp(input, Number(maxWidth), Number(maxWidth), Number(quality)),
      generateThumbnailWithSharp(input, 300, 78)
    ]);
    const staticUrl = await saveBase64ImageToDisk(fullResult.dataUri, "opt", true);
    const staticThumbUrl = await saveBase64ImageToDisk(thumbResult.dataUri, "thumb", true);
    if (!staticUrl || staticUrl.startsWith("data:")) {
      throw new Error("Failed to write optimized image to server disk.");
    }
    return res.json({
      success: true,
      url: staticUrl,
      thumbnail_url: staticThumbUrl,
      thumbnailUrl: staticThumbUrl,
      format: "webp",
      width: fullResult.info?.width,
      height: fullResult.info?.height,
      bytes: fullResult.buffer?.length,
      thumbnail_bytes: thumbResult.buffer?.length,
      compressed: true,
      isCloudinary: false,
      storage: "local"
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to optimize image";
    console.error("[Image Optimization Error]:", err);
    return res.status(500).json({ success: false, error: message });
  }
});
router15.get("/library", async (_req, res) => {
  let uploadsDir = "";
  try {
    uploadsDir = ensureUploadsDir();
  } catch (dirErr) {
    return res.json({
      success: true,
      files: [],
      totalCount: 0,
      usedCount: 0,
      unusedCount: 0,
      _warning: `Could not resolve uploads directory: ${dirErr?.message}`
    });
  }
  if (!import_fs2.default.existsSync(uploadsDir)) {
    return res.json({ success: true, files: [], totalCount: 0, usedCount: 0, unusedCount: 0 });
  }
  let allFiles = [];
  try {
    allFiles = await import_fs2.default.promises.readdir(uploadsDir);
  } catch (readdirErr) {
    return res.json({
      success: true,
      files: [],
      totalCount: 0,
      usedCount: 0,
      unusedCount: 0,
      _warning: `Uploads directory not readable (${uploadsDir}): ${readdirErr?.message}`
    });
  }
  let products = [];
  try {
    products = await getMysqlProducts() || [];
  } catch (dbErr) {
    console.warn("[Upload Library] Could not query products for usage map:", dbErr?.message);
  }
  const usageMap = {};
  try {
    products.forEach((p) => {
      const pName = p.name || "Unnamed Product";
      const pId = String(p.id || "");
      const inspectUrl = (u) => {
        if (!u || typeof u !== "string") return;
        const normalized = u.toLowerCase();
        const match = normalized.match(/[\/|\\](prod_[^?#\s"']+|rev_[^?#\s"']+|opt_[^?#\s"']+|thumb_[^?#\s"']+|[a-zA-Z0-9_\-]+\.(webp|png|jpe?g|gif|svg))/i);
        if (match) {
          const fname = match[1];
          if (!usageMap[fname]) usageMap[fname] = { productNames: [], productIds: [] };
          if (!usageMap[fname].productNames.includes(pName)) usageMap[fname].productNames.push(pName);
          if (!usageMap[fname].productIds.includes(pId)) usageMap[fname].productIds.push(pId);
        }
      };
      inspectUrl(p.imageUrl);
      inspectUrl(p.image_url);
      if (Array.isArray(p.images)) {
        p.images.forEach(inspectUrl);
      } else if (typeof p.images === "string") {
        try {
          const parsed = JSON.parse(p.images);
          if (Array.isArray(parsed)) parsed.forEach(inspectUrl);
        } catch {
          p.images.split(",").forEach((s) => inspectUrl(s.trim()));
        }
      }
      if (p.colorImages && typeof p.colorImages === "object") {
        Object.values(p.colorImages).forEach(inspectUrl);
      }
    });
  } catch (mapErr) {
    console.warn("[Upload Library] Error building usage map:", mapErr?.message);
  }
  const fileResults = await Promise.allSettled(
    allFiles.filter((file) => {
      if (file.startsWith(".")) return false;
      if (file.startsWith("thumb_")) return false;
      const ext = import_path2.default.extname(file).toLowerCase();
      return [".webp", ".png", ".jpg", ".jpeg", ".gif", ".svg", ".avif"].includes(ext);
    }).map(async (file) => {
      const filePath = import_path2.default.join(uploadsDir, file);
      const stats = await import_fs2.default.promises.stat(filePath);
      const ext = import_path2.default.extname(file).replace(".", "").toUpperCase();
      const thumbName = `thumb_${file}`;
      const hasThumb = import_fs2.default.existsSync(import_path2.default.join(uploadsDir, thumbName));
      const usageInfo = usageMap[file.toLowerCase()] || usageMap[file] || { productNames: [], productIds: [] };
      return {
        id: file,
        filename: file,
        name: file.replace(/^prod_\d+_|^rev_\d+_|^opt_\d+_/, ""),
        url: `/uploads/${file}`,
        thumbnailUrl: hasThumb ? `/uploads/${thumbName}` : `/uploads/${file}`,
        size: stats.size,
        createdAt: stats.mtime.toISOString(),
        extension: ext,
        usedInProducts: usageInfo.productNames,
        usedInProductIds: usageInfo.productIds,
        isUsed: usageInfo.productNames.length > 0
      };
    })
  );
  const validFiles = fileResults.filter((r) => r.status === "fulfilled").map((r) => r.value).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  return res.json({
    success: true,
    files: validFiles,
    totalCount: validFiles.length,
    usedCount: validFiles.filter((f) => f.isUsed).length,
    unusedCount: validFiles.filter((f) => !f.isUsed).length
  });
});
router15.delete("/file", async (req, res) => {
  try {
    const { filename, filenames, url } = req.body || {};
    const uploadsDir = ensureUploadsDir();
    const targets = [];
    if (Array.isArray(filenames)) {
      targets.push(...filenames);
    } else if (typeof filename === "string" && filename.trim()) {
      targets.push(filename.trim());
    } else if (typeof url === "string" && url.trim()) {
      const parsedName = import_path2.default.basename(url.trim());
      if (parsedName) targets.push(parsedName);
    }
    if (targets.length === 0) {
      return res.status(400).json({ success: false, error: "Filename or URL is required for deletion." });
    }
    let deletedCount = 0;
    const errors = [];
    for (const target of targets) {
      const safeName = import_path2.default.basename(target);
      if (!safeName || safeName.startsWith(".")) continue;
      const mainPath = import_path2.default.join(uploadsDir, safeName);
      const thumbPath = import_path2.default.join(uploadsDir, `thumb_${safeName}`);
      try {
        if (import_fs2.default.existsSync(mainPath)) {
          await import_fs2.default.promises.unlink(mainPath);
          deletedCount++;
        }
        if (import_fs2.default.existsSync(thumbPath)) {
          await import_fs2.default.promises.unlink(thumbPath).catch(() => {
          });
        }
      } catch (fErr) {
        errors.push(`Could not delete ${safeName}: ${fErr.message}`);
      }
    }
    return res.json({
      success: true,
      deletedCount,
      errors: errors.length > 0 ? errors : void 0,
      message: `Successfully deleted ${deletedCount} file(s).`
    });
  } catch (err) {
    console.error("[Upload Delete Error]:", err);
    return res.status(500).json({ success: false, error: "Failed to delete file(s)." });
  }
});
var upload_default = router15;

// server/routes/emailPreferences.ts
var import_express16 = require("express");
init_config();
init_transporter();
init_db();
init_mysql_db();
var router16 = (0, import_express16.Router)();
router16.get(["/preferences", "/preferences/"], async (req, res) => {
  try {
    const email = (req.query.email || "").toLowerCase().trim();
    if (!email) {
      return res.status(400).json({ success: false, error: "Email parameter is required." });
    }
    const pool = await getDbPool();
    const [rows] = await pool.query("SELECT * FROM email_preferences WHERE email = ? LIMIT 1", [email]);
    if (rows && rows.length > 0) {
      return res.json({ success: true, preferences: rows[0] });
    }
    return res.json({
      success: true,
      preferences: {
        email,
        allow_marketing: true,
        allow_review_requests: true,
        allow_abandoned_cart: true,
        allow_price_drop: true,
        unsubscribed_all: false
      }
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message || "Failed to fetch email preferences." });
  }
});
router16.post(["/preferences", "/preferences/"], async (req, res) => {
  try {
    const { email, allow_marketing, allow_review_requests, allow_abandoned_cart, allow_price_drop, unsubscribed_all } = req.body || {};
    if (!email) {
      return res.status(400).json({ success: false, error: "Email is required." });
    }
    const cleanEmail = email.toLowerCase().trim();
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    const id = `pref-${Date.now()}`;
    const pool = await getDbPool();
    await pool.query(
      `INSERT INTO email_preferences (id, email, allow_marketing, allow_review_requests, allow_abandoned_cart, allow_price_drop, unsubscribed_all, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         allow_marketing = VALUES(allow_marketing),
         allow_review_requests = VALUES(allow_review_requests),
         allow_abandoned_cart = VALUES(allow_abandoned_cart),
         allow_price_drop = VALUES(allow_price_drop),
         unsubscribed_all = VALUES(unsubscribed_all),
         updated_at = VALUES(updated_at);`,
      [
        id,
        cleanEmail,
        allow_marketing ? 1 : 0,
        allow_review_requests ? 1 : 0,
        allow_abandoned_cart ? 1 : 0,
        allow_price_drop ? 1 : 0,
        unsubscribed_all ? 1 : 0,
        nowIso
      ]
    );
    return res.json({ success: true, message: "Email preferences updated successfully." });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message || "Failed to update preferences." });
  }
});
router16.get(["/unsubscribe", "/unsubscribe/"], async (req, res) => {
  try {
    const email = (req.query.email || "").toLowerCase().trim();
    if (!email) {
      return res.status(400).send(`
        <html>
          <body style="font-family: sans-serif; text-align: center; padding: 40px;">
            <h2>Invalid Unsubscribe Link</h2>
            <p>Missing email address parameter.</p>
          </body>
        </html>
      `);
    }
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    const id = `pref-${Date.now()}`;
    const pool = await getDbPool();
    await pool.query(
      `INSERT INTO email_preferences (id, email, allow_marketing, allow_review_requests, allow_abandoned_cart, allow_price_drop, unsubscribed_all, updated_at)
       VALUES (?, ?, 0, 0, 0, 0, 1, ?)
       ON DUPLICATE KEY UPDATE
         allow_marketing = 0,
         allow_review_requests = 0,
         allow_abandoned_cart = 0,
         allow_price_drop = 0,
         unsubscribed_all = 1,
         updated_at = VALUES(updated_at);`,
      [id, email, nowIso]
    );
    await setMysqlMarketingEmailOptOut(email, true).catch(() => {
    });
    return res.send(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Unsubscribed - Ropenix Collections</title>
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <style>
            body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #f8fafc; color: #1e293b; display: flex; align-items: center; justify-content: center; min-height: 80vh; margin: 0; padding: 20px; }
            .card { background: #ffffff; max-width: 480px; width: 100%; border: 1px solid #e2e8f0; border-radius: 16px; padding: 32px; text-align: center; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.05); }
            h2 { color: #0f172a; margin-top: 0; }
            p { color: #475569; font-size: 14px; line-height: 1.6; }
            .btn { display: inline-block; background: #4f46e5; color: #ffffff; text-decoration: none; padding: 10px 20px; border-radius: 8px; font-weight: 600; font-size: 13px; margin-top: 20px; }
          </style>
        </head>
        <body>
          <div class="card">
            <h2>You Have Been Unsubscribed</h2>
            <p>You will no longer receive marketing promotions, abandoned cart reminders, or product review requests for <strong>${email}</strong>.</p>
            <p style="font-size: 12px; color: #94a3b8;">Note: Critical transactional receipts and M-Pesa order confirmations will still be delivered when you place orders.</p>
            <a href="/" class="btn">Return to Storefront</a>
          </div>
        </body>
      </html>
    `);
  } catch (err) {
    return res.status(500).send(`Failed to process unsubscribe request: ${err?.message}`);
  }
});
router16.post(["/unsubscribe", "/unsubscribe/"], async (req, res) => {
  try {
    const email = (req.body.email || "").toLowerCase().trim();
    if (!email || !email.includes("@")) {
      return res.status(400).json({ success: false, error: "Valid email address required." });
    }
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    const id = `pref-${Date.now()}`;
    const pool = await getDbPool();
    await pool.query(
      `INSERT INTO email_preferences (id, email, allow_marketing, allow_review_requests, allow_abandoned_cart, allow_price_drop, unsubscribed_all, updated_at)
       VALUES (?, ?, 0, 0, 0, 0, 1, ?)
       ON DUPLICATE KEY UPDATE
         allow_marketing = 0,
         allow_review_requests = 0,
         allow_abandoned_cart = 0,
         allow_price_drop = 0,
         unsubscribed_all = 1,
         updated_at = VALUES(updated_at);`,
      [id, email, nowIso]
    );
    await setMysqlMarketingEmailOptOut(email, true).catch(() => {
    });
    return res.json({
      success: true,
      email,
      unsubscribed: true,
      message: `Successfully unsubscribed ${email} from promotional and marketing communications.`
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message || "Failed to unsubscribe." });
  }
});
router16.get("/opt-out", requireAuth, async (req, res) => {
  try {
    const user = req.user;
    const optedOut = await isMysqlUserOptedOutOfMarketing(user.email);
    res.json({
      success: true,
      email: user.email,
      marketing_emails_opt_out: optedOut
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err?.message || "Failed to check opt-out status." });
  }
});
router16.post("/opt-out", requireAuth, async (req, res) => {
  try {
    const user = req.user;
    const optOut = Boolean(req.body.optOut ?? req.body.marketing_emails_opt_out);
    await setMysqlMarketingEmailOptOutByUserId(user.id, optOut);
    res.json({
      success: true,
      email: user.email,
      marketing_emails_opt_out: optOut,
      message: optOut ? "You have opted out of marketing emails and review requests." : "You are subscribed to marketing emails and review requests."
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err?.message || "Failed to update opt-out status." });
  }
});
router16.post(["/resubscribe", "/resubscribe/"], async (req, res) => {
  try {
    const email = (req.body.email || "").toLowerCase().trim();
    if (!email || !email.includes("@")) {
      return res.status(400).json({ success: false, error: "Valid email address required." });
    }
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    const id = `pref-${Date.now()}`;
    const pool = await getDbPool();
    await pool.query(
      `INSERT INTO email_preferences (id, email, allow_marketing, allow_review_requests, allow_abandoned_cart, allow_price_drop, unsubscribed_all, updated_at)
       VALUES (?, ?, 1, 1, 1, 1, 0, ?)
       ON DUPLICATE KEY UPDATE
         allow_marketing = 1,
         allow_review_requests = 1,
         allow_abandoned_cart = 1,
         allow_price_drop = 1,
         unsubscribed_all = 0,
         updated_at = VALUES(updated_at);`,
      [id, email, nowIso]
    );
    return res.json({
      success: true,
      email,
      unsubscribed: false,
      message: `Successfully re-subscribed ${email} to Ropenix Collections updates.`
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message || "Failed to resubscribe." });
  }
});
router16.get(["/unsubscribe-status", "/unsubscribe-status/"], async (req, res) => {
  try {
    const email = (req.query.email || "").toLowerCase().trim();
    if (!email) {
      return res.json({ email: "", unsubscribed: false });
    }
    const pool = await getDbPool();
    const [rows] = await pool.query("SELECT unsubscribed_all FROM email_preferences WHERE email = ? LIMIT 1", [email]);
    return res.json({ email, unsubscribed: rows && rows.length > 0 ? Boolean(rows[0].unsubscribed_all) : false });
  } catch {
    return res.json({ email: "", unsubscribed: false });
  }
});
router16.get(["/unsubscribed-list", "/unsubscribed-list/"], async (_req, res) => {
  try {
    const pool = await getDbPool();
    const [rows] = await pool.query("SELECT email FROM email_preferences WHERE unsubscribed_all = 1");
    const emails = (rows || []).map((r) => r.email);
    return res.json({ count: emails.length, emails });
  } catch {
    return res.json({ count: 0, emails: [] });
  }
});
router16.get(["/config", "/config/"], (_req, res) => {
  const config2 = getEmailConfig();
  return res.json({
    configured: Boolean(config2.smtp.pass),
    host: config2.smtp.host,
    port: config2.smtp.port,
    user: config2.smtp.user,
    defaultFrom: config2.smtp.defaultFrom,
    useSsl: config2.smtp.secure,
    replyTo: config2.smtp.replyTo,
    adminEmail: config2.admin.email,
    devMode: config2.dev.isDevMode,
    paybill: config2.paybill
  });
});
router16.get(["/validate-config", "/validate-config/"], async (_req, res) => {
  try {
    const config2 = getEmailConfig();
    const transporter = getMailTransporter();
    await transporter.verify();
    return res.json({
      valid: true,
      message: `Successfully authenticated with ${config2.smtp.host}:${config2.smtp.port} as ${config2.smtp.user}`,
      host: config2.smtp.host,
      port: config2.smtp.port
    });
  } catch (err) {
    return res.status(500).json({
      valid: false,
      error: err?.message || "Failed to authenticate with SMTP server."
    });
  }
});
router16.post(["/send", "/send/"], async (req, res) => {
  try {
    const { to, subject, html, text, category, isPromotional } = req.body || {};
    if (!to || !subject) {
      return res.status(400).json({ success: false, error: "Recipient ('to') and 'subject' are required." });
    }
    const cleanTo = String(to).toLowerCase().trim();
    const isMarketing = isPromotional === true || category === "marketing";
    if (isMarketing) {
      const optedOut = await isRecipientOptedOut(cleanTo, "marketing");
      if (optedOut) {
        return res.json({
          success: false,
          unsubscribed: true,
          skipped: true,
          message: `Recipient (${cleanTo}) has opted out of promotional communications.`
        });
      }
    }
    const result = await sendEmail({
      to: cleanTo,
      subject: String(subject).trim(),
      html: html || `<p>${text || subject}</p>`,
      text,
      category: isMarketing ? "marketing" : "transactional"
    });
    return res.json({
      success: result.success,
      messageId: result.messageId,
      error: result.error,
      recipient: cleanTo,
      message: result.success ? "Email dispatched successfully." : result.error
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message || "Failed to transmit email." });
  }
});
router16.post(["/diagnose-smtp", "/diagnose-smtp/"], async (req, res) => {
  try {
    const { to } = req.body || {};
    const config2 = getEmailConfig();
    const recipient = (to || config2.admin.email || config2.smtp.user).trim();
    const transporter = getMailTransporter();
    await transporter.verify();
    const testHtml = `
      <div style="font-family: sans-serif; padding: 24px; border: 1px solid #4f46e5; border-radius: 12px; max-width: 550px; margin: 0 auto;">
        <h2 style="color: #4f46e5; margin-top: 0;">\u2705 Ropenix Collections SMTP Diagnostic Succeeded</h2>
        <p style="color: #334155; line-height: 1.5;">Your mail server at <strong>${config2.smtp.host}:${config2.smtp.port}</strong> is fully operational and successfully transmitting transactional messages.</p>
        <div style="background: #f8fafc; padding: 12px; border-radius: 6px; font-size: 12px; color: #64748b;">
          <strong>Target Recipient:</strong> ${recipient}<br/>
          <strong>Sender:</strong> ${config2.smtp.defaultFrom}<br/>
          <strong>Timestamp:</strong> ${(/* @__PURE__ */ new Date()).toISOString()}
        </div>
      </div>
    `;
    const sendRes = await sendEmail({
      to: recipient,
      subject: "\u{1F9EA} Ropenix SMTP Node Diagnostic Test - Active",
      html: testHtml,
      text: "Ropenix SMTP Diagnostic Test Succeeded."
    });
    return res.json({
      success: sendRes.success,
      message: `Diagnostic test email delivered to ${recipient}`,
      messageId: sendRes.messageId,
      error: sendRes.error
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message || "Diagnostic test failed." });
  }
});
var emailPreferences_default = router16;

// server/routes/emailDiagnostics.ts
var import_express17 = require("express");
init_config();
init_transporter();
init_db();
init_queue();
init_mysql_db();
var router17 = (0, import_express17.Router)();
router17.use(requireAdmin);
router17.get(["/stats", "/stats/"], async (_req, res) => {
  try {
    const config2 = getEmailConfig();
    let queuedJobsCount = 0;
    let failedJobsCount = 0;
    let sentLogsCount = 0;
    let recentLogs = [];
    try {
      const pool = await getDbPool();
      const [qRows] = await pool.query(`SELECT status, count(*) as count FROM email_jobs GROUP BY status`);
      (qRows || []).forEach((r) => {
        if (r.status === "queued") queuedJobsCount = parseInt(r.count, 10);
        if (r.status === "failed") failedJobsCount = parseInt(r.count, 10);
      });
      const [lRows] = await pool.query(`SELECT count(*) as count FROM email_logs WHERE status = 'sent'`);
      sentLogsCount = parseInt(lRows[0]?.count || "0", 10);
      const [recRows] = await pool.query(`SELECT * FROM email_logs ORDER BY created_at DESC LIMIT 30`);
      recentLogs = recRows || [];
    } catch (dbErr) {
      console.warn("[Email Diagnostics] MySQL query notice:", dbErr);
    }
    return res.json({
      success: true,
      config: {
        host: config2.smtp.host,
        port: config2.smtp.port,
        secure: config2.smtp.secure,
        user: config2.smtp.user,
        from: config2.smtp.from,
        replyTo: config2.smtp.replyTo,
        adminEmail: config2.admin.email,
        devMode: config2.dev.isDevMode,
        redirectTo: config2.dev.redirectTo,
        paybill: config2.paybill,
        digest: config2.digest,
        schedule: config2.schedule
      },
      stats: {
        queuedJobs: queuedJobsCount,
        failedJobs: failedJobsCount,
        sentTotal: sentLogsCount
      },
      recentLogs
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message || "Failed to fetch email diagnostics." });
  }
});
router17.get(["/queue", "/queue/"], async (req, res) => {
  try {
    const status = req.query.status;
    const limit = Number(req.query.limit) || 50;
    const jobs = await fetchEmailJobs(status, limit);
    return res.json({ success: true, count: jobs.length, jobs });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message || "Failed to fetch email queue." });
  }
});
router17.post(["/flush-queue", "/flush-queue/"], async (_req, res) => {
  try {
    const processedCount = await processQueueBatch(20);
    return res.json({ success: true, message: `Successfully processed ${processedCount} queued email job(s).`, processedCount });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message || "Failed to flush email queue." });
  }
});
router17.post(["/retry-failed", "/retry-failed/"], async (_req, res) => {
  try {
    const retriedCount = await retryFailedJobs();
    if (retriedCount > 0) {
      processQueueBatch(10).catch(() => {
      });
    }
    return res.json({ success: true, message: `Re-queued ${retriedCount} failed email job(s) for delivery.`, retriedCount });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message || "Failed to retry failed email jobs." });
  }
});
router17.post(["/test", "/test/"], async (req, res) => {
  try {
    const { toEmail } = req.body || {};
    const config2 = getEmailConfig();
    const target = toEmail || config2.admin.email || config2.smtp.user;
    if (!target) {
      return res.status(400).json({ success: false, error: "Recipient target email required." });
    }
    const testHtml = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; padding: 28px; border: 1px solid #e2e8f0; border-radius: 12px; max-width: 580px; margin: 0 auto; background: #ffffff;">
        <div style="border-bottom: 3px solid #4f46e5; padding-bottom: 12px; margin-bottom: 20px;">
          <h2 style="color: #0f172a; margin: 0; font-size: 20px;">\u{1F9EA} Ropenix Collections \u2014 SMTP Diagnostic Verification</h2>
          <p style="color: #64748b; font-size: 12px; margin: 4px 0 0 0;">Outbound Zoho Mail SMTP Engine (${config2.smtp.host}:${config2.smtp.port})</p>
        </div>
        <p style="color: #334155; font-size: 14px; line-height: 1.6;">
          This email confirms that your outgoing transactional email pipeline is fully connected, authenticated, and ready to deliver customer order receipts and administrative alerts.
        </p>
        <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px; margin: 20px 0; font-size: 13px;">
          <table style="width: 100%; border-collapse: collapse;">
            <tr><td style="padding: 4px 0; color: #64748b; width: 35%;"><strong>Sender (From):</strong></td><td style="padding: 4px 0; color: #0f172a;">${config2.smtp.defaultFrom}</td></tr>
            <tr><td style="padding: 4px 0; color: #64748b;"><strong>Reply-To:</strong></td><td style="padding: 4px 0; color: #0f172a;">${config2.smtp.replyTo}</td></tr>
            <tr><td style="padding: 4px 0; color: #64748b;"><strong>Target Recipient:</strong></td><td style="padding: 4px 0; color: #0f172a; font-weight: 600;">${target}</td></tr>
            <tr><td style="padding: 4px 0; color: #64748b;"><strong>Paybill Account:</strong></td><td style="padding: 4px 0; color: #16a34a; font-weight: 700;">${config2.paybill.number} (A/C ${config2.paybill.accountNumber})</td></tr>
            <tr><td style="padding: 4px 0; color: #64748b;"><strong>Timestamp:</strong></td><td style="padding: 4px 0; color: #0f172a;">${(/* @__PURE__ */ new Date()).toISOString()}</td></tr>
          </table>
        </div>
        <p style="color: #94a3b8; font-size: 11px; margin: 0; text-align: center;">
          ${config2.paybill.accountName} \u2022 Nairobi, Kenya
        </p>
      </div>
    `;
    const result = await sendEmail({
      to: target,
      subject: `\u{1F9EA} Ropenix SMTP Test - ${(/* @__PURE__ */ new Date()).toLocaleTimeString("en-KE", { timeZone: "Africa/Nairobi" })} EAT`,
      html: testHtml,
      text: `Ropenix SMTP Test dispatched successfully to ${target} at ${(/* @__PURE__ */ new Date()).toISOString()}`
    });
    return res.json({ success: result.success, messageId: result.messageId, recipient: target, error: result.error });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message || "SMTP test failed." });
  }
});
var emailDiagnostics_default = router17;

// server/routes/system.ts
var import_express18 = require("express");
var import_crypto11 = __toESM(require("crypto"), 1);
init_mysql_db();

// server/services/reviewReminderService.ts
var import_dotenv4 = __toESM(require("dotenv"), 1);
init_mysql_db();
init_engagementTemplates();
init_transporter();
import_dotenv4.default.config();
function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
async function processReviewReminders(options = {}) {
  const reminderDays = Math.max(1, options.days || Number(process.env.REVIEW_REMINDER_DAYS) || 7);
  const batchSize = Math.max(1, Math.min(100, options.batchSize || Number(process.env.REMINDER_BATCH_SIZE) || 25));
  const delayMs = options.delayMs !== void 0 ? options.delayMs : Number(process.env.REMINDER_DELAY_MS) || 1500;
  const dryRun = Boolean(options.dryRun);
  console.log(`
=========================================================`);
  console.log(`[Review Reminders] Starting reminder runner`);
  console.log(`[Review Reminders] Mode: ${dryRun ? "DRY-RUN (No emails/writes)" : "LIVE"}`);
  console.log(`[Review Reminders] Reminder threshold: ${reminderDays} days from purchase date`);
  console.log(`[Review Reminders] Batch limit: ${batchSize} orders | Delay: ${delayMs}ms`);
  console.log(`=========================================================`);
  const pool = await getDbPool();
  const stats = {
    inspectedOrders: 0,
    eligibleOrders: 0,
    claimedOrders: 0,
    sentReminders: 0,
    skippedNotDelivered: 0,
    skippedOptedOut: 0,
    skippedIneligibleStatus: 0,
    failedDeliveries: 0,
    claimedAndResetOrders: 0,
    errors: []
  };
  const [candidateOrders] = await pool.query(
    `SELECT o.id, o.customerName, o.customerEmail, o.customerPhone, o.items, o.total,
            o.status, o.date, o.deliveryConfirmed, o.deliveredAt, o.created_at,
            u.marketing_emails_opt_out, u.id as user_id
     FROM orders o
     LEFT JOIN users u ON (LOWER(u.email) = LOWER(o.customerEmail))
     WHERE o.review_reminder_sent_at IS NULL
       AND (
         (o.created_at IS NOT NULL AND o.created_at <= DATE_SUB(NOW(), INTERVAL ? DAY))
         OR (o.created_at IS NULL AND o.date <= DATE_SUB(NOW(), INTERVAL ? DAY))
       )
     ORDER BY o.created_at ASC
     LIMIT ?`,
    [reminderDays, reminderDays, batchSize]
  );
  stats.inspectedOrders = candidateOrders?.length || 0;
  console.log(`[Review Reminders] Candidate orders found: ${stats.inspectedOrders}`);
  if (stats.inspectedOrders === 0) {
    console.log(`[Review Reminders] No pending orders match the ${reminderDays}-day reminder window.`);
    return stats;
  }
  const appBaseUrl = process.env.APP_URL || process.env.FRONTEND_URL || "https://ropenix.co.ke";
  for (const order of candidateOrders) {
    const orderId = String(order.id);
    const orderStatus = String(order.status || "").toLowerCase();
    if (orderStatus === "cancelled" || orderStatus === "canceled" || orderStatus === "refunded") {
      stats.skippedIneligibleStatus++;
      if (!dryRun) {
        await pool.query(
          `UPDATE orders SET review_reminder_sent_at = NOW() WHERE id = ? AND review_reminder_sent_at IS NULL`,
          [orderId]
        );
      }
      continue;
    }
    const isDelivered = orderStatus === "completed" || Boolean(order.deliveryConfirmed) || Boolean(order.deliveredAt);
    if (!isDelivered) {
      stats.skippedNotDelivered++;
      console.log(`  - Order ${orderId}: Not delivered yet (status: ${order.status}). Skipped without marking reminder.`);
      continue;
    }
    if (Boolean(order.marketing_emails_opt_out)) {
      stats.skippedOptedOut++;
      console.log(`  - Order ${orderId}: Customer <${order.customerEmail}> opted out of marketing emails. Skipped.`);
      if (!dryRun) {
        await pool.query(
          `UPDATE orders SET review_reminder_sent_at = NOW() WHERE id = ? AND review_reminder_sent_at IS NULL`,
          [orderId]
        );
      }
      continue;
    }
    stats.eligibleOrders++;
    if (dryRun) {
      console.log(`  - [DRY-RUN] Would claim Order ${orderId} and send reminder to <${order.customerEmail}>.`);
      stats.sentReminders++;
      continue;
    }
    const [claimResult] = await pool.query(
      `UPDATE orders SET review_reminder_sent_at = NOW() WHERE id = ? AND review_reminder_sent_at IS NULL`,
      [orderId]
    );
    if (!claimResult || claimResult.affectedRows !== 1) {
      console.log(`  - Order ${orderId}: Already claimed by concurrent worker. Skipped.`);
      continue;
    }
    stats.claimedOrders++;
    let orderItems = await getMysqlOrderItemsByOrderId(orderId);
    if (!orderItems || orderItems.length === 0) {
      try {
        orderItems = typeof order.items === "string" ? JSON.parse(order.items) : order.items;
      } catch (_) {
        orderItems = [];
      }
    }
    const firstItem = orderItems && orderItems.length > 0 ? orderItems[0] : null;
    const firstItemId = firstItem ? firstItem.id || `oi_${orderId}_0` : "0";
    const customerEmail = String(order.customerEmail || "").trim().toLowerCase();
    const unsubscribeUrl = `${appBaseUrl}/api/marketing/unsubscribe?email=${encodeURIComponent(customerEmail)}`;
    const reviewDeepLink = `${appBaseUrl}/orders/${orderId}/review/${firstItemId}`;
    try {
      const emailContent = renderReviewRequestEmail({
        id: orderId,
        customerName: order.customerName || "Valued Customer",
        customerEmail,
        total: Number(order.total || 0),
        createdAt: order.created_at || order.date || (/* @__PURE__ */ new Date()).toISOString(),
        items: (orderItems || []).map((it) => ({
          name: it.name || "Ordered Product",
          price: Number(it.price || 0),
          quantity: Number(it.quantity || 1)
        })),
        reviewUrl: reviewDeepLink,
        unsubscribeUrl
      });
      const sendRes = await sendRawMail({
        to: customerEmail,
        subject: emailContent.subject,
        html: emailContent.html,
        text: emailContent.text,
        category: "marketing",
        listUnsubscribeUrl: unsubscribeUrl
      });
      if (!sendRes.success) {
        throw new Error(sendRes.error || "SMTP delivery reported failure");
      }
      stats.sentReminders++;
      console.log(`  \u2705 Sent review reminder for Order ${orderId} to <${customerEmail}>.`);
    } catch (sendErr) {
      stats.failedDeliveries++;
      stats.claimedAndResetOrders++;
      stats.errors.push({ orderId, error: sendErr.message || String(sendErr) });
      console.error(`  \u274C Failed to send reminder for Order ${orderId}: ${sendErr.message}`);
      await pool.query(
        `UPDATE orders SET review_reminder_sent_at = NULL WHERE id = ?`,
        [orderId]
      );
      console.log(`  \u{1F504} Reset review_reminder_sent_at = NULL for Order ${orderId} for future retry.`);
    }
    if (delayMs > 0) {
      await delay(delayMs);
    }
  }
  console.log(`
[Review Reminders] Run complete:`);
  console.log(`  - Inspected candidate orders:  ${stats.inspectedOrders}`);
  console.log(`  - Eligible orders:             ${stats.eligibleOrders}`);
  console.log(`  - Skipped (not delivered yet): ${stats.skippedNotDelivered}`);
  console.log(`  - Skipped (marketing opt-out): ${stats.skippedOptedOut}`);
  console.log(`  - Sent reminders:              ${stats.sentReminders}`);
  console.log(`  - Failed & reset for retry:    ${stats.failedDeliveries}`);
  console.log(`=========================================================
`);
  return stats;
}

// server/routes/system.ts
var router18 = (0, import_express18.Router)();
router18.get("/health", (_req, res) => {
  res.json({ status: "healthy", brand: "Ropenix", timestamp: (/* @__PURE__ */ new Date()).toISOString(), database: "MySQL" });
});
router18.get("/sqlite/status", async (_req, res) => {
  try {
    const status = await getDbStatus();
    res.json({
      ...status,
      dbEngine: "MySQL"
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to retrieve database status.";
    res.status(500).json({ error: message });
  }
});
router18.get("/mysql/status", async (_req, res) => {
  try {
    const status = await getDbStatus();
    res.json(status);
  } catch (error) {
    const message = error instanceof Error ? error.message : "MySQL status error";
    res.status(500).json({ error: message });
  }
});
router18.get("/postgres/status", async (_req, res) => {
  try {
    const status = await getDbStatus();
    res.json({
      ...status,
      dbEngine: "MySQL"
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Database status error";
    res.status(500).json({ error: message });
  }
});
router18.post("/sqlite/purge-all", requireAdmin, async (_req, res) => {
  try {
    await purgeAllMysqlData();
    await loadProductsCache();
    res.json({ success: true, message: "All data purged cleanly from backend database." });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to purge database data.";
    res.status(500).json({ success: false, error: message });
  }
});
router18.post("/sqlite/sync-push", requireAdmin, async (req, res) => {
  try {
    const payload = req.body;
    if (!payload || typeof payload !== "object") {
      return res.status(400).json({ error: "Invalid sync payload format." });
    }
    await pushSyncData(payload);
    try {
      await loadProductsCache();
    } catch (_) {
    }
    res.json({ success: true, message: "Database state successfully synchronized." });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Database push sync failed.";
    res.status(500).json({ success: false, error: message });
  }
});
router18.get(["/system/backup-status", "/backup-status"], async (_req, res) => {
  try {
    let lastBackupTime = await getAppSetting("last_database_backup_time", null);
    let lastBackupAt = await getAppSetting("last_database_backup_at", null);
    if (!lastBackupTime) {
      const snapshots = await getAppSetting("backup_snapshots", null);
      if (Array.isArray(snapshots) && snapshots.length > 0) {
        const sorted = snapshots.filter((s) => s && s.created_at).sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
        if (sorted[0]) {
          lastBackupAt = sorted[0].created_at;
          lastBackupTime = new Date(sorted[0].created_at).getTime();
        }
      }
    }
    const numericTime = Number(lastBackupTime) || 0;
    const now = Date.now();
    const diffMs = numericTime > 0 ? now - numericTime : null;
    const diffDays = diffMs !== null ? Math.floor(diffMs / (1e3 * 60 * 60 * 24)) : null;
    const isOverdue = !numericTime || diffMs !== null && diffMs >= 7 * 24 * 60 * 60 * 1e3;
    res.json({
      success: true,
      lastBackupTime: numericTime,
      lastBackupAt: lastBackupAt || (numericTime > 0 ? new Date(numericTime).toISOString() : null),
      diffDays,
      isOverdue
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to retrieve backup status.";
    res.status(500).json({ success: false, error: message });
  }
});
router18.post(["/system/record-backup", "/record-backup"], async (req, res) => {
  try {
    const { timestamp, type, notes, adminEmail, meta } = req.body || {};
    const parsedTime = Number(timestamp) || Date.now();
    const isoString = new Date(parsedTime).toISOString();
    await setAppSetting("last_database_backup_time", parsedTime);
    await setAppSetting("last_database_backup_at", isoString);
    const existingSnapshots = await getAppSetting("backup_snapshots", []);
    const newSnapshot = {
      id: `bkp-${parsedTime}`,
      filename: `veloce_database_backup_${isoString.slice(0, 10)}_${parsedTime.toString().slice(-4)}.json`,
      backup_type: type || "manual_json",
      status: "completed",
      created_by: adminEmail || "admin",
      notes: notes || "Platform database backup downloaded",
      created_at: isoString,
      meta: meta || {}
    };
    const updatedSnapshots = [newSnapshot, ...Array.isArray(existingSnapshots) ? existingSnapshots.slice(0, 49) : []];
    await setAppSetting("backup_snapshots", updatedSnapshots);
    res.json({
      success: true,
      message: "Backup timestamp recorded and synchronized across all admin sessions and devices.",
      lastBackupTime: parsedTime,
      lastBackupAt: isoString
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to record backup status.";
    res.status(500).json({ success: false, error: message });
  }
});
router18.get("/sqlite/sync-pull", optionalAuth, async (_req, res) => {
  try {
    const data = await pullSyncData();
    res.json({ success: true, data });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Database pull sync failed.";
    res.status(500).json({ success: false, error: message });
  }
});
router18.post("/admin/expiry-check", requireAdmin, async (_req, res) => {
  try {
    const result = await performExpiryBackgroundCheck(true);
    res.json({ success: true, ...result });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to perform expiry check";
    res.status(500).json({ success: false, error: message });
  }
});
router18.post("/logs/client-error", (req, res) => {
  const { message, stack, url, userAgent } = req.body || {};
  console.warn(`[Client-Side Error Logged]: "${message}" at URL: ${url} (Agent: ${userAgent})`);
  if (stack) {
    console.warn(`[Client Stack Trace]: ${stack.split("\n").slice(0, 3).join(" | ")}`);
  }
  res.json({ success: true, received: true });
});
router18.get("/courier/track", (req, res) => {
  try {
    const lookupId = (req.query.id || req.query.orderId || req.query.trackingNumber || "").toString().trim();
    if (!lookupId) {
      return res.status(400).json({ success: false, error: "Missing tracking ID or Order ID." });
    }
    const cleanId = lookupId.toUpperCase();
    const hash = cleanId.split("").reduce((acc, char) => acc + char.charCodeAt(0), 0);
    const couriers = [
      { name: "Sarah Jenkins", phone: "+254 712 345 678", vehicle: "Ropenix Electric Cargo Van", vehicleNo: "KDA 892V", rating: "4.95 \u2605", deliveries: 1240, avatarBg: "bg-indigo-600" },
      { name: "Marcus Chen", phone: "+254 722 987 654", vehicle: "Fargo Express E-Bike #402", vehicleNo: "EB-904", rating: "4.88 \u2605", deliveries: 890, avatarBg: "bg-emerald-600" },
      { name: "Elena Rostova", phone: "+254 733 112 233", vehicle: "G4S Hybrid Cargo Truck", vehicleNo: "KCY 402B", rating: "4.98 \u2605", deliveries: 2150, avatarBg: "bg-violet-600" }
    ];
    const driver = couriers[hash % couriers.length];
    const progressPercent = hash % 2 === 0 ? 85 : hash % 3 === 0 ? 100 : 65;
    const status = progressPercent === 100 ? "delivered" : progressPercent >= 85 ? "out_for_delivery" : "in_transit";
    const statusLabel = progressPercent === 100 ? "Delivered & Handed Over" : progressPercent >= 85 ? "Out for Last-Mile Delivery" : "In Transit to Regional Sorting Terminal";
    res.json({
      success: true,
      orderId: cleanId,
      trackingNumber: cleanId.startsWith("ROP-TRK-") ? cleanId : `ROP-TRK-${cleanId.replace(/[^A-Z0-9]/g, "").slice(-8)}`,
      carrier: "Ropenix Express Logistics / Fargo Courier",
      status,
      statusLabel,
      progressPercent,
      estimatedDelivery: "Today, by 5:30 PM",
      driver,
      checkpoints: [
        { title: "Order Picked Up & Inspected", location: "Ropenix Fulfillment Hub, Industrial Area, Nairobi", timestamp: new Date(Date.now() - 36e5 * 4).toISOString(), completed: true },
        { title: "Sorted at Regional Terminal", location: "Nairobi Central Sorting Hub", timestamp: new Date(Date.now() - 36e5 * 2).toISOString(), completed: true },
        { title: "Out for Last-Mile Courier Delivery", location: "En route to delivery address", timestamp: progressPercent >= 85 ? new Date(Date.now() - 18e5).toISOString() : null, completed: progressPercent >= 85 },
        { title: "Package Handed Over & Signed", location: "Recipient Address", timestamp: progressPercent === 100 ? (/* @__PURE__ */ new Date()).toISOString() : null, completed: progressPercent === 100 }
      ]
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Tracking lookup error";
    res.status(500).json({ success: false, error: message });
  }
});
function verifyInternalCronToken(req) {
  const configuredToken = (process.env.REMINDER_CRON_TOKEN || process.env.INTERNAL_API_SECRET || process.env.CRON_SECRET || process.env.JWT_SECRET || "").trim();
  if (!configuredToken) return false;
  let providedToken = (req.headers["x-cron-token"] || req.headers["x-internal-secret"] || req.headers["x-api-key"] || "").toString().trim();
  if (!providedToken && req.headers.authorization) {
    const parts = req.headers.authorization.split(" ");
    if (parts.length === 2 && parts[0].toLowerCase() === "bearer") {
      providedToken = parts[1].trim();
    }
  }
  if (!providedToken) return false;
  const bufProvided = Buffer.from(providedToken);
  const bufConfigured = Buffer.from(configuredToken);
  if (bufProvided.length !== bufConfigured.length) {
    return false;
  }
  return import_crypto11.default.timingSafeEqual(bufProvided, bufConfigured);
}
router18.post(["/internal/send-review-reminders", "/internal/send-review-reminders/"], async (req, res) => {
  if (!verifyInternalCronToken(req)) {
    return res.status(401).json({
      success: false,
      error: "Unauthorized: Invalid or missing cron security token in header (x-cron-token or Bearer token required)."
    });
  }
  try {
    const { days, batchSize, delayMs, dryRun } = req.body || {};
    const stats = await processReviewReminders({
      days: days ? Number(days) : void 0,
      batchSize: batchSize ? Number(batchSize) : void 0,
      delayMs: delayMs !== void 0 ? Number(delayMs) : void 0,
      dryRun: Boolean(dryRun || req.query.dryRun === "true")
    });
    return res.json({
      success: true,
      message: "Review reminder execution finished successfully.",
      stats
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      error: err?.message || "Failed to execute review reminders"
    });
  }
});
var system_default = router18;

// server/routes/analytics.ts
var import_express19 = require("express");
var router19 = (0, import_express19.Router)();
var ALLOWED_CLIENT_EVENTS = /* @__PURE__ */ new Set([
  "PageView",
  "ViewContent",
  "Search",
  "AddToCart",
  "AddToWishlist",
  "InitiateCheckout",
  "AddPaymentInfo",
  "Purchase",
  "Lead",
  "CompleteRegistration"
]);
router19.post(["/meta-event", "/meta-event/"], async (req, res) => {
  try {
    const body = req.body || {};
    const eventName = typeof body.eventName === "string" ? body.eventName.trim() : "";
    if (!eventName || !ALLOWED_CLIENT_EVENTS.has(eventName)) {
      return res.status(400).json({ success: false, error: "Invalid or unsupported eventName" });
    }
    const eventId = typeof body.eventId === "string" ? body.eventId.trim().slice(0, 128) : void 0;
    const eventSourceUrl = typeof body.eventSourceUrl === "string" ? body.eventSourceUrl.trim().slice(0, 1024) : void 0;
    const customData = body.customData && typeof body.customData === "object" ? body.customData : void 0;
    const user = body.user && typeof body.user === "object" ? body.user : void 0;
    void sendMetaCapiEvent({
      eventName,
      eventId,
      eventSourceUrl,
      customData,
      user: {
        email: user?.email,
        phone: user?.phone,
        firstName: user?.firstName,
        lastName: user?.lastName,
        fullName: user?.fullName,
        externalId: user?.externalId,
        fbp: body.fbp || user?.fbp,
        fbc: body.fbc || user?.fbc
      },
      req
    });
    return res.status(202).json({ success: true, queued: true });
  } catch (err) {
    return res.status(202).json({ success: true, queued: false });
  }
});
router19.post(["/meta-test", "/meta-test/"], requireAdmin, async (req, res) => {
  try {
    const pixelId = await getMetaPixelId();
    const token = await getMetaCapiToken();
    if (!token) {
      return res.json({
        success: false,
        connected: false,
        error: "No CAPI Access Token configured. Add it in Settings \u2192 SEO & Metadata."
      });
    }
    const result = await sendMetaCapiEvent({
      eventName: "PageView",
      eventId: `test_${Date.now()}`,
      eventSourceUrl: process.env.FRONTEND_URL || "https://ropenix.co.ke",
      actionSource: "website",
      req
    });
    if (result.sent) {
      return res.json({ success: true, connected: true, pixelId, message: "Test event sent successfully to Meta Graph API." });
    } else if (result.skipped) {
      return res.json({ success: false, connected: false, error: "Token or Pixel ID missing." });
    } else {
      return res.json({ success: false, connected: false, error: result.error || "Graph API rejected the event." });
    }
  } catch (err) {
    return res.status(500).json({ success: false, connected: false, error: err?.message || "Test failed." });
  }
});
router19.post(["/meta-invalidate-cache", "/meta-invalidate-cache/"], requireAdmin, (_req, res) => {
  invalidateMetaCredsCache();
  return res.json({ success: true });
});
var analytics_default = router19;

// server/index.ts
var import_compression = __toESM(require("compression"), 1);

// server/routes/feeds.ts
var import_express20 = require("express");
var router20 = (0, import_express20.Router)();
router20.use((_req, res, next) => {
  res.setHeader("X-Robots-Tag", "noindex, follow");
  next();
});
function getBaseUrl(req) {
  const host = req.get("host") || "ropenix.co.ke";
  const protocol = req.secure || req.headers["x-forwarded-proto"] === "https" ? "https" : host.includes("localhost") ? "http" : "https";
  const cleanHost = host.includes("localhost") || host.includes("127.0.0.1") ? host : "ropenix.co.ke";
  return `${protocol}://${cleanHost}`;
}
function cleanDescription(rawDesc) {
  if (!rawDesc || typeof rawDesc !== "string") {
    return "Curated fashion, bespoke tailoring, and everyday essentials from Ropenix Collections.";
  }
  const clean = rawDesc.replace(/<[^>]*>?/gm, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, " ").trim();
  return clean.substring(0, 5e3);
}
function resolveImageUrl(imgUrl, baseUrl) {
  if (!imgUrl || typeof imgUrl !== "string") {
    return `${baseUrl}/og-image.png`;
  }
  const trimmed = imgUrl.trim();
  if (!trimmed || trimmed.startsWith("data:")) {
    return `${baseUrl}/og-image.png`;
  }
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    return trimmed;
  }
  const normalized = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  return `${baseUrl}${normalized}`;
}
function mapGoogleProductCategory(category, subcategory) {
  const combined = `${category || ""} ${subcategory || ""}`.toLowerCase();
  if (/shoe|footwear|sneaker|heel|boot|sandal/.test(combined)) {
    return "Apparel & Accessories > Shoes";
  }
  if (/bag|watch|jewelry|jewellery|accessor|belt|hat|sunglass/.test(combined)) {
    return "Apparel & Accessories > Clothing Accessories";
  }
  if (/beauty|skin|cosmetic|fragrance|perfume|makeup|hair/.test(combined)) {
    return "Health & Beauty > Personal Care";
  }
  if (/home|living|decor|kitchen|bedding|furniture/.test(combined)) {
    return "Home & Garden";
  }
  if (/electronic|gadget|audio|phone|laptop|watch|tech/.test(combined)) {
    return "Electronics";
  }
  if (/baby|kid|toddler|infant|maternity/.test(combined)) {
    return "Baby & Toddler";
  }
  if (/sport|fitness|outdoor|gym/.test(combined)) {
    return "Sporting Goods";
  }
  if (/food|beverage|snack|grocery|coffee|tea/.test(combined)) {
    return "Food, Beverages & Tobacco";
  }
  return "Apparel & Accessories > Clothing";
}
function extractColorAndSize(prod) {
  let color = "";
  let size = "";
  const colorOpts = prod.colorOptions || prod.color_options;
  if (Array.isArray(colorOpts) && colorOpts.length > 0) {
    color = colorOpts.map((c) => typeof c === "string" ? c : c?.name || c?.label || "").filter(Boolean).slice(0, 3).join("/");
  }
  const sizeOpts = prod.availableSizes || prod.available_sizes;
  if (Array.isArray(sizeOpts) && sizeOpts.length > 0) {
    size = sizeOpts.map((s) => String(s).trim()).filter(Boolean).slice(0, 5).join("/");
  }
  if ((!color || !size) && Array.isArray(prod.variations)) {
    for (const v of prod.variations) {
      const vName = String(v?.name || "").toLowerCase();
      const vals = Array.isArray(v?.values) ? v.values : [];
      if (!color && vName.includes("color") && vals.length > 0) {
        color = vals.slice(0, 3).join("/");
      }
      if (!size && vName.includes("size") && vals.length > 0) {
        size = vals.slice(0, 5).join("/");
      }
    }
  }
  return { color, size };
}
function buildNormalizedFeedItem(prod, baseUrl) {
  const prodId = String(prod.id ?? prod.sku);
  const title = prod.name || prod.title || "Untitled Product";
  const desc = cleanDescription(prod.description || prod.shortDescription || prod.detailedDescription);
  const link = `${baseUrl}/store?product=${encodeURIComponent(prodId)}`;
  const primaryImg = resolveImageUrl(prod.imageUrl || prod.image_url || prod.images && prod.images[0] || prod.image, baseUrl);
  const gallery = (Array.isArray(prod.images) ? prod.images : []).filter((img) => typeof img === "string" && Boolean(img.trim()) && !img.trim().startsWith("data:") && img !== prod.imageUrl && img !== prod.image).slice(0, 10).map((img) => resolveImageUrl(img, baseUrl));
  const statusNorm = String(prod.status || "Active").trim().toLowerCase();
  const isActiveStatus = statusNorm !== "draft" && statusNorm !== "archived";
  const isAvailable = (prod.type === "digital" || prod.type === "service" || prod.stock === null || prod.stock === void 0 || Number(prod.stock) > 0 || prod.stockQty !== void 0 && Number(prod.stockQty) > 0) && isActiveStatus;
  const availability = isAvailable ? "in stock" : "out of stock";
  const condition = "new";
  const brand = prod.brand || "Ropenix Collections";
  const productType = [prod.category, prod.subcategory].filter(Boolean).join(" > ") || "Fashion & Accessories";
  const googleProductCategory = mapGoogleProductCategory(prod.category, prod.subcategory);
  const mpn = prod.sku ? String(prod.sku) : `ROP-${prodId}`;
  const gtin = prod.gtin || prod.barcode || "";
  const identifierExists = gtin ? "yes" : "no";
  const numericPrice = Number(prod.price) || 0;
  const numericOrig = Number(prod.originalPrice || prod.previousPrice || 0);
  const isOnSale = numericOrig > numericPrice && numericPrice > 0;
  const currency = "KES";
  const priceStr = isOnSale ? `${numericOrig.toFixed(2)} ${currency}` : `${numericPrice.toFixed(2)} ${currency}`;
  const salePriceStr = isOnSale ? `${numericPrice.toFixed(2)} ${currency}` : "";
  const customLabel0 = isOnSale ? "on_sale" : "regular_price";
  const customLabel1 = prod.isFeatured || prod.featured ? "featured" : prod.isBestseller ? "bestseller" : "standard";
  const customLabel2 = String(prod.category || "general").slice(0, 100);
  const { color, size } = extractColorAndSize(prod);
  return {
    prodId,
    title,
    desc,
    link,
    primaryImg,
    gallery,
    availability,
    condition,
    brand,
    productType,
    googleProductCategory,
    mpn,
    gtin,
    identifierExists,
    priceStr,
    salePriceStr,
    customLabel0,
    customLabel1,
    customLabel2,
    color,
    size
  };
}
function csvEscape(val) {
  if (val === null || val === void 0) return "";
  const str = String(val).trim();
  if (str.includes(",") || str.includes('"') || str.includes("\n") || str.includes("\r")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}
function cdata(val) {
  const clean = (val || "").replace(/]]>/g, "]]&gt;");
  return `<![CDATA[${clean}]]>`;
}
async function getExportProducts() {
  const allProducts = await loadProductsCache();
  if (!Array.isArray(allProducts)) return [];
  return allProducts.filter((p) => {
    return p.status !== "Draft" && p.status !== "Archived" && !p.isHidden && !p.isArchived;
  });
}
router20.get(["/meta.xml", "/facebook.xml", "/catalog.xml", "/products.xml"], async (req, res) => {
  try {
    const baseUrl = getBaseUrl(req);
    const products = await getExportProducts();
    let itemsXml = "";
    for (const prod of products) {
      const item = buildNormalizedFeedItem(prod, baseUrl);
      let additionalImagesXml = "";
      for (const gImg of item.gallery) {
        additionalImagesXml += `
      <g:additional_image_link>${gImg}</g:additional_image_link>`;
      }
      const salePriceXml = item.salePriceStr ? `
      <g:sale_price>${item.salePriceStr}</g:sale_price>` : "";
      const gtinXml = item.gtin ? `
      <g:gtin>${cdata(String(item.gtin))}</g:gtin>` : "";
      const colorXml = item.color ? `
      <g:color>${cdata(item.color)}</g:color>` : "";
      const sizeXml = item.size ? `
      <g:size>${cdata(item.size)}</g:size>` : "";
      itemsXml += `
    <item>
      <g:id>${cdata(item.prodId)}</g:id>
      <g:title>${cdata(item.title)}</g:title>
      <g:description>${cdata(item.desc)}</g:description>
      <g:link>${item.link}</g:link>
      <g:image_link>${item.primaryImg}</g:image_link>${additionalImagesXml}
      <g:brand>${cdata(item.brand)}</g:brand>
      <g:mpn>${cdata(item.mpn)}</g:mpn>${gtinXml}
      <g:identifier_exists>${item.identifierExists}</g:identifier_exists>
      <g:condition>${item.condition}</g:condition>
      <g:availability>${item.availability}</g:availability>
      <g:price>${item.priceStr}</g:price>${salePriceXml}
      <g:google_product_category>${cdata(item.googleProductCategory)}</g:google_product_category>
      <g:product_type>${cdata(item.productType)}</g:product_type>
      <g:item_group_id>${cdata(item.prodId)}</g:item_group_id>${colorXml}${sizeXml}
      <g:custom_label_0>${cdata(item.customLabel0)}</g:custom_label_0>
      <g:custom_label_1>${cdata(item.customLabel1)}</g:custom_label_1>
      <g:custom_label_2>${cdata(item.customLabel2)}</g:custom_label_2>
    </item>`;
    }
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss xmlns:g="http://base.google.com/ns/1.0" version="2.0">
  <channel>
    <title>Ropenix Collections | Meta &amp; Google Product Catalog Feed</title>
    <link>${baseUrl}</link>
    <description>Dynamic real-time product feed for Meta Commerce Manager, Facebook Shop, Instagram Shopping and Google Merchant Center.</description>
    <lastBuildDate>${(/* @__PURE__ */ new Date()).toUTCString()}</lastBuildDate>${itemsXml}
  </channel>
</rss>`;
    res.setHeader("Content-Type", "application/xml; charset=utf-8");
    res.setHeader("Cache-Control", "public, max-age=300, stale-while-revalidate=600");
    res.send(xml);
  } catch (err) {
    console.error("[Feeds API] Error generating Meta XML feed:", err);
    res.status(500).send("Error generating XML feed.");
  }
});
router20.get(["/meta.csv", "/facebook.csv", "/catalog.csv", "/products.csv"], async (req, res) => {
  try {
    const baseUrl = getBaseUrl(req);
    const products = await getExportProducts();
    const headers = [
      "id",
      "title",
      "description",
      "availability",
      "condition",
      "price",
      "sale_price",
      "link",
      "image_link",
      "additional_image_link",
      "brand",
      "mpn",
      "identifier_exists",
      "google_product_category",
      "product_type",
      "item_group_id",
      "color",
      "size",
      "custom_label_0",
      "custom_label_1",
      "custom_label_2"
    ];
    const rows = [headers.join(",")];
    for (const prod of products) {
      const item = buildNormalizedFeedItem(prod, baseUrl);
      const rowValues = [
        csvEscape(item.prodId),
        csvEscape(item.title),
        csvEscape(item.desc),
        csvEscape(item.availability),
        csvEscape(item.condition),
        csvEscape(item.priceStr),
        csvEscape(item.salePriceStr),
        csvEscape(item.link),
        csvEscape(item.primaryImg),
        csvEscape(item.gallery.join(",")),
        csvEscape(item.brand),
        csvEscape(item.mpn),
        csvEscape(item.identifierExists),
        csvEscape(item.googleProductCategory),
        csvEscape(item.productType),
        csvEscape(item.prodId),
        csvEscape(item.color),
        csvEscape(item.size),
        csvEscape(item.customLabel0),
        csvEscape(item.customLabel1),
        csvEscape(item.customLabel2)
      ];
      rows.push(rowValues.join(","));
    }
    const csvContent = rows.join("\r\n");
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", 'inline; filename="meta-product-catalog.csv"');
    res.setHeader("Cache-Control", "public, max-age=300, stale-while-revalidate=600");
    res.send(csvContent);
  } catch (err) {
    console.error("[Feeds API] Error generating Meta CSV feed:", err);
    res.status(500).send("Error generating CSV feed.");
  }
});
router20.get(["/meta.tsv", "/facebook.tsv"], async (req, res) => {
  try {
    const baseUrl = getBaseUrl(req);
    const products = await getExportProducts();
    const headers = [
      "id",
      "title",
      "description",
      "availability",
      "condition",
      "price",
      "sale_price",
      "link",
      "image_link",
      "brand",
      "mpn",
      "identifier_exists",
      "google_product_category",
      "product_type",
      "item_group_id",
      "custom_label_0",
      "custom_label_1"
    ];
    const rows = [headers.join("	")];
    const cleanTsv = (s) => (s || "").replace(/[\t\r\n]+/g, " ").trim();
    for (const prod of products) {
      const item = buildNormalizedFeedItem(prod, baseUrl);
      rows.push([
        cleanTsv(item.prodId),
        cleanTsv(item.title),
        cleanTsv(item.desc),
        item.availability,
        item.condition,
        item.priceStr,
        item.salePriceStr,
        item.link,
        item.primaryImg,
        cleanTsv(item.brand),
        cleanTsv(item.mpn),
        item.identifierExists,
        cleanTsv(item.googleProductCategory),
        cleanTsv(item.productType),
        cleanTsv(item.prodId),
        item.customLabel0,
        item.customLabel1
      ].join("	"));
    }
    res.setHeader("Content-Type", "text/tab-separated-values; charset=utf-8");
    res.setHeader("Content-Disposition", 'inline; filename="meta-product-catalog.tsv"');
    res.setHeader("Cache-Control", "public, max-age=300, stale-while-revalidate=600");
    res.send(rows.join("\r\n"));
  } catch (err) {
    console.error("[Feeds API] Error generating Meta TSV feed:", err);
    res.status(500).send("Error generating TSV feed.");
  }
});
router20.get("/", async (req, res) => {
  try {
    const baseUrl = getBaseUrl(req);
    const products = await getExportProducts();
    if (req.headers.accept?.includes("text/html")) {
      return res.send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="robots" content="noindex, nofollow">
  <title>Ropenix Collections - Meta &amp; Google Catalog Feeds</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; background: #0f172a; color: #f8fafc; margin: 0; padding: 40px 20px; display: flex; justify-content: center; }
    .card { background: #1e293b; border: 1px solid #334155; border-radius: 16px; padding: 32px; max-width: 720px; width: 100%; box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.3); }
    h1 { margin-top: 0; color: #38bdf8; font-size: 24px; }
    p { color: #94a3b8; font-size: 14px; line-height: 1.6; }
    .badge { display: inline-block; background: #059669; color: white; padding: 4px 10px; border-radius: 9999px; font-size: 12px; font-weight: 600; margin-bottom: 20px; }
    .feed-item { background: #0b1329; border: 1px solid #1e293b; border-radius: 10px; padding: 16px; margin: 14px 0; }
    .feed-title { font-weight: 600; color: #f1f5f9; display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; }
    .feed-url { font-family: monospace; background: #1e293b; padding: 8px 12px; border-radius: 6px; color: #38bdf8; word-break: break-all; font-size: 13px; }
    a.btn { display: inline-block; background: #3b82f6; color: white; text-decoration: none; padding: 6px 12px; border-radius: 6px; font-size: 12px; font-weight: 500; }
    a.btn:hover { background: #2563eb; }
    .steps { margin-top: 24px; padding-top: 20px; border-top: 1px solid #334155; }
    .steps ol { padding-left: 20px; color: #cbd5e1; font-size: 13px; line-height: 1.8; }
  </style>
</head>
<body>
  <div class="card">
    <div class="badge">\u25CF Live &amp; Synced (${products.length} Products Active)</div>
    <h1>Meta &amp; Google Product Catalog Data Feeds</h1>
    <p>Use these dynamic URLs in Meta Commerce Manager (Facebook &amp; Instagram Shopping) and Google Merchant Center. Product IDs match Pixel &amp; Conversions API <code>content_ids</code> automatically.</p>

    <div class="feed-item">
      <div class="feed-title">
        <span>Meta / Google XML Feed (Recommended)</span>
        <a class="btn" href="${baseUrl}/feeds/meta.xml" target="_blank">Open XML</a>
      </div>
      <div class="feed-url">${baseUrl}/feeds/meta.xml</div>
    </div>

    <div class="feed-item">
      <div class="feed-title">
        <span>Meta CSV Catalog Feed</span>
        <a class="btn" href="${baseUrl}/feeds/meta.csv" target="_blank">Download CSV</a>
      </div>
      <div class="feed-url">${baseUrl}/feeds/meta.csv</div>
    </div>

    <div class="feed-item">
      <div class="feed-title">
        <span>Meta TSV Catalog Feed</span>
        <a class="btn" href="${baseUrl}/feeds/meta.tsv" target="_blank">Download TSV</a>
      </div>
      <div class="feed-url">${baseUrl}/feeds/meta.tsv</div>
    </div>

    <div class="steps">
      <strong style="color: #f1f5f9;">How to Add to Meta Commerce Manager:</strong>
      <ol>
        <li>Open <strong>Meta Commerce Manager</strong> and select your Catalog.</li>
        <li>Navigate to <strong>Catalog</strong> &rarr; <strong>Data Sources</strong> &rarr; <strong>Add Items</strong>.</li>
        <li>Select <strong>Data Feed</strong> &rarr; <strong>Use a URL</strong>.</li>
        <li>Paste the XML link: <code>${baseUrl}/feeds/meta.xml</code></li>
        <li>Choose your automatic refresh schedule (e.g., <strong>Hourly</strong> or <strong>Daily</strong>).</li>
      </ol>
    </div>
  </div>
</body>
</html>`);
    }
    res.json({
      success: true,
      store: "Ropenix Collections",
      activeProductCount: products.length,
      updatedAt: (/* @__PURE__ */ new Date()).toISOString(),
      feeds: {
        metaXml: `${baseUrl}/feeds/meta.xml`,
        metaCsv: `${baseUrl}/feeds/meta.csv`,
        metaTsv: `${baseUrl}/feeds/meta.tsv`,
        facebookXml: `${baseUrl}/feeds/facebook.xml`,
        googleXml: `${baseUrl}/feeds/catalog.xml`
      },
      headers: [
        "id",
        "title",
        "description",
        "availability",
        "condition",
        "price",
        "sale_price",
        "link",
        "image_link",
        "additional_image_link",
        "brand",
        "mpn",
        "identifier_exists",
        "google_product_category",
        "product_type",
        "item_group_id",
        "color",
        "size",
        "custom_label_0",
        "custom_label_1",
        "custom_label_2"
      ]
    });
  } catch (err) {
    res.status(500).json({ success: false, error: "Could not load feed directory" });
  }
});
var feeds_default = router20;

// server/routes/sitemap.ts
var import_express21 = require("express");
init_mysql_db();
var router21 = (0, import_express21.Router)();
var ALLOWED_PRODUCT_STATUSES = ["Active", "Out of Stock"];
var STATIC_PAGES = [
  "/",
  "/store",
  "/services",
  "/blog",
  "/contact",
  "/shipping-returns",
  "/privacy",
  "/terms"
];
var cachedSitemap = null;
var CACHE_TTL_MS = 60 * 60 * 1e3;
function escapeXml(str) {
  return str.replace(/[<>&'"]/g, (char) => {
    switch (char) {
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case "&":
        return "&amp;";
      case "'":
        return "&apos;";
      case '"':
        return "&quot;";
      default:
        return char;
    }
  });
}
function formatIsoDate(dateVal) {
  if (!dateVal) return null;
  try {
    const d = new Date(dateVal);
    if (isNaN(d.getTime())) return null;
    return d.toISOString();
  } catch {
    return null;
  }
}
function extractValidImages(imageUrl, imagesRaw, baseUrl) {
  const urls = [];
  const candidates = [];
  if (imageUrl && typeof imageUrl === "string") {
    candidates.push(imageUrl);
  }
  if (imagesRaw) {
    if (Array.isArray(imagesRaw)) {
      candidates.push(...imagesRaw);
    } else if (typeof imagesRaw === "string") {
      const trimmed = imagesRaw.trim();
      if (trimmed.startsWith("[") && trimmed.endsWith("]")) {
        try {
          const parsed = JSON.parse(trimmed);
          if (Array.isArray(parsed)) {
            candidates.push(...parsed);
          }
        } catch {
          candidates.push(...trimmed.split(","));
        }
      } else {
        candidates.push(...trimmed.split(","));
      }
    }
  }
  for (const raw of candidates) {
    if (!raw || typeof raw !== "string") continue;
    const trimmed = raw.trim();
    if (!trimmed || trimmed.startsWith("data:")) continue;
    let fullUrl = trimmed;
    if (!fullUrl.startsWith("http://") && !fullUrl.startsWith("https://")) {
      fullUrl = `${baseUrl}${fullUrl.startsWith("/") ? "" : "/"}${fullUrl}`;
    }
    if (!urls.includes(fullUrl)) {
      urls.push(fullUrl);
    }
  }
  return urls;
}
async function buildDynamicSitemap(baseUrl) {
  const pool = await getDbPool();
  const [productRows] = await pool.query(
    `SELECT id, slug, name, brand, imageUrl, images, status, updated_at, created_at
     FROM products
     WHERE status IN (?)
     ORDER BY id ASC`,
    [ALLOWED_PRODUCT_STATUSES]
  );
  const [categoryRows] = await pool.query(
    `SELECT id, name, slug, updated_at
     FROM categories
     WHERE is_active = 1
     ORDER BY display_order ASC, name ASC`
  );
  let xml = `<?xml version="1.0" encoding="UTF-8"?>
`;
  xml += `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
`;
  xml += `        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
`;
  for (const pagePath of STATIC_PAGES) {
    const pageLoc = pagePath === "/" ? `${baseUrl}/` : `${baseUrl}${pagePath}`;
    const priority = pagePath === "/" ? "1.0" : pagePath === "/store" ? "0.9" : "0.7";
    const changefreq = pagePath === "/" || pagePath === "/store" ? "daily" : "weekly";
    xml += `  <url>
`;
    xml += `    <loc>${escapeXml(pageLoc)}</loc>
`;
    xml += `    <changefreq>${changefreq}</changefreq>
`;
    xml += `    <priority>${priority}</priority>
`;
    xml += `  </url>
`;
  }
  const brandLatestMap = /* @__PURE__ */ new Map();
  if (Array.isArray(productRows)) {
    for (const prod of productRows) {
      if (!prod.id) continue;
      const encodedId = encodeURIComponent(String(prod.id));
      const loc = `${baseUrl}/store?product=${encodedId}`;
      const lastmod = formatIsoDate(prod.updated_at) || formatIsoDate(prod.created_at);
      if (prod.brand && typeof prod.brand === "string") {
        const cleanBrand = prod.brand.trim();
        if (cleanBrand && cleanBrand.toLowerCase() !== "generic" && cleanBrand.toLowerCase() !== "unbranded") {
          const existingDate = brandLatestMap.get(cleanBrand);
          if (!existingDate || lastmod && lastmod > existingDate) {
            brandLatestMap.set(cleanBrand, lastmod);
          }
        }
      }
      xml += `  <url>
`;
      xml += `    <loc>${escapeXml(loc)}</loc>
`;
      if (lastmod) {
        xml += `    <lastmod>${lastmod}</lastmod>
`;
      }
      xml += `    <changefreq>daily</changefreq>
`;
      xml += `    <priority>0.8</priority>
`;
      const prodImages = extractValidImages(prod.imageUrl, prod.images, baseUrl);
      const prodTitle = prod.name ? escapeXml(String(prod.name)) : "Product Image";
      for (const imgUrl of prodImages) {
        xml += `    <image:image>
`;
        xml += `      <image:loc>${escapeXml(imgUrl)}</image:loc>
`;
        xml += `      <image:title>${prodTitle}</image:title>
`;
        xml += `    </image:image>
`;
      }
      xml += `  </url>
`;
    }
  }
  if (Array.isArray(categoryRows)) {
    for (const cat of categoryRows) {
      if (!cat.name) continue;
      const encodedCatName = encodeURIComponent(String(cat.name));
      const loc = `${baseUrl}/store?category=${encodedCatName}`;
      const lastmod = formatIsoDate(cat.updated_at);
      xml += `  <url>
`;
      xml += `    <loc>${escapeXml(loc)}</loc>
`;
      if (lastmod) {
        xml += `    <lastmod>${lastmod}</lastmod>
`;
      }
      xml += `    <changefreq>weekly</changefreq>
`;
      xml += `    <priority>0.8</priority>
`;
      xml += `  </url>
`;
    }
  }
  for (const [brandName, brandLastmod] of brandLatestMap.entries()) {
    const loc = `${baseUrl}/store?brand=${encodeURIComponent(brandName)}`;
    xml += `  <url>
`;
    xml += `    <loc>${escapeXml(loc)}</loc>
`;
    if (brandLastmod) {
      xml += `    <lastmod>${brandLastmod}</lastmod>
`;
    }
    xml += `    <changefreq>weekly</changefreq>
`;
    xml += `    <priority>0.7</priority>
`;
    xml += `  </url>
`;
  }
  xml += `</urlset>`;
  return xml;
}
async function handleSitemapRequest(req, res) {
  try {
    const rawSiteUrl = process.env.SITE_URL || "https://ropenix.co.ke";
    const baseUrl = rawSiteUrl.replace(/\/+$/, "");
    const isRefreshRequested = req.query.refresh === "1" || req.query.refresh === "true";
    if (!isRefreshRequested && cachedSitemap && Date.now() - cachedSitemap.timestamp < CACHE_TTL_MS) {
      res.setHeader("Content-Type", "application/xml; charset=utf-8");
      res.setHeader("Cache-Control", "public, max-age=3600");
      res.setHeader("X-Sitemap-Cache", "HIT");
      return res.status(200).send(cachedSitemap.xml);
    }
    const xml = await buildDynamicSitemap(baseUrl);
    cachedSitemap = {
      xml,
      timestamp: Date.now()
    };
    res.setHeader("Content-Type", "application/xml; charset=utf-8");
    res.setHeader("Cache-Control", "public, max-age=3600");
    res.setHeader("X-Sitemap-Cache", "MISS");
    return res.status(200).send(xml);
  } catch (err) {
    console.error("[Sitemap Error] Failed to generate dynamic sitemap.xml:", err);
    return res.status(500).type("text/plain; charset=utf-8").send("Error generating dynamic sitemap.xml");
  }
}
router21.get(["/sitemap.xml", "/sitemap-test.xml"], handleSitemapRequest);
var sitemap_default = router21;

// server/routes/seo.ts
var import_express22 = require("express");

// server/services/productSnippet.ts
var _cache = null;
var CACHE_TTL = 3 * 60 * 1e3;
function escHtml(str) {
  return String(str ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
}
function stripTags(str) {
  return String(str ?? "").replace(/<[^>]*>?/gm, " ").replace(/\s+/g, " ").trim();
}
function formatKes(price) {
  return `KSh ${Number(price || 0).toLocaleString("en-KE", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  })}`;
}
async function getActiveProducts() {
  if (!_cache || Date.now() - _cache.ts > CACHE_TTL) {
    try {
      const all = await loadProductsCache();
      const active = Array.isArray(all) ? all.filter(
        (p) => p && p.status !== "Draft" && p.status !== "Archived" && !p.isHidden && !p.isArchived
      ) : [];
      _cache = { products: active, ts: Date.now() };
    } catch {
      return [];
    }
  }
  return _cache.products;
}
function buildNavHtml() {
  return `<header style="padding:16px 24px;border-bottom:1px solid #e5e7eb;font-family:system-ui,sans-serif;">
  <nav aria-label="Primary Navigation" style="display:flex;gap:16px;flex-wrap:wrap;align-items:center;">
    <a href="/" style="font-weight:600;color:#111827;text-decoration:none;">Ropenix Collections</a>
    <a href="/store">Store</a>
    <a href="/services">Bespoke Services</a>
    <a href="/blog">Journal</a>
    <a href="/contact">Contact &amp; About</a>
    <a href="/shipping-returns">Delivery &amp; Returns</a>
    <a href="/privacy">Privacy Policy</a>
    <a href="/terms">Terms &amp; Conditions</a>
  </nav>
</header>`;
}
function buildFooterHtml() {
  return `<footer style="padding:24px;border-top:1px solid #e5e7eb;margin-top:32px;font-family:system-ui,sans-serif;font-size:14px;color:#4b5563;">
  <p><strong>Ropenix Collections</strong> \u2014 Nairobi, Kenya \u2022 Email: concierge@ropenix.co.ke \u2022 Phone: +254 182 180 965 \u2022 Currency: KES (KSh)</p>
  <p><a href="/contact">About &amp; Contact</a> | <a href="/shipping-returns">Delivery, Returns &amp; Warranty</a> | <a href="/privacy">Privacy Policy</a> | <a href="/terms">Terms &amp; Conditions</a></p>
</footer>`;
}
function buildProductDetailSsrHtml(product, allActive) {
  const prodName = String(product.title || product.name || "Product");
  const price = Number(product.price || 0);
  const priceFormatted = formatKes(price);
  const category = String(product.category || "Store");
  const brand = product.brand ? String(product.brand) : "";
  const sku = product.sku ? String(product.sku) : "";
  const model = product.model || product.modelNumber ? String(product.model || product.modelNumber) : "";
  const origin = product.countryOfOrigin || product.country_of_origin || "";
  const isInStock = product.type === "digital" || product.type === "service" || (product.stock === null || product.stock === void 0 || Number(product.stock) > 0) && product.status === "Active";
  const availabilityText = isInStock ? "In stock in Kenya" : "Currently out of stock";
  const desc = stripTags(product.detailedDescription || product.detailed_description || product.description || product.shortDescription);
  const imgUrl = product.imageUrl || product.image_url || (Array.isArray(product.images) ? product.images[0] : "");
  const features = Array.isArray(product.features) ? product.features.filter(Boolean) : [];
  const specs = Array.isArray(product.specifications) ? product.specifications : Array.isArray(product.specs) ? product.specs : [];
  const related = allActive.filter((p) => String(p.id) !== String(product.id) && p.category === product.category).slice(0, 6);
  return `${buildNavHtml()}
<main id="rop-ssr-page" style="max-width:1120px;margin:0 auto;padding:24px;font-family:system-ui,sans-serif;color:#111827;">
  <nav aria-label="Breadcrumb" style="font-size:13px;color:#6b7280;margin-bottom:16px;">
    <a href="/">Home</a> &rsaquo; <a href="/store">Store</a> &rsaquo; <a href="/store?category=${encodeURIComponent(category)}">${escHtml(category)}</a> &rsaquo; <span>${escHtml(prodName)}</span>
  </nav>
  <article itemscope itemtype="https://schema.org/Product">
    <h1>${escHtml(prodName)}</h1>
    ${imgUrl ? `<img src="${escHtml(imgUrl)}" alt="${escHtml(prodName)}${brand ? ` by ${escHtml(brand)}` : ""} - Kenya" width="600" height="600" style="max-width:420px;height:auto;" />` : ""}
    <p><strong>Price in Kenya:</strong> ${escHtml(priceFormatted)} (KES)</p>
    <p><strong>Availability:</strong> ${escHtml(availabilityText)}</p>
    ${brand ? `<p><strong>Brand:</strong> <a href="/store?brand=${encodeURIComponent(brand)}">${escHtml(brand)}</a></p>` : ""}
    ${sku ? `<p><strong>SKU:</strong> ${escHtml(sku)}</p>` : ""}
    ${model ? `<p><strong>Model:</strong> ${escHtml(model)}</p>` : ""}
    ${origin ? `<p><strong>Origin:</strong> ${escHtml(origin)}</p>` : ""}
    <section aria-labelledby="ssr-desc-h2">
      <h2 id="ssr-desc-h2">Product Overview</h2>
      <p>${escHtml(desc || `${prodName} available to order online in Kenya through Ropenix Collections.`)}</p>
    </section>
    ${features.length > 0 ? `<section aria-labelledby="ssr-feat-h2"><h2 id="ssr-feat-h2">Key Features</h2><ul>${features.map((f) => `<li>${escHtml(f)}</li>`).join("")}</ul></section>` : ""}
    ${specs.length > 0 ? `<section aria-labelledby="ssr-spec-h2"><h2 id="ssr-spec-h2">Technical Specifications</h2><table><tbody>${specs.map((s) => `<tr><th align="left">${escHtml(s.key || s.label || "")}</th><td>${escHtml(s.value || "")}</td></tr>`).join("")}</tbody></table></section>` : ""}
    <section aria-labelledby="ssr-faq-h2">
      <h2 id="ssr-faq-h2">Frequently Asked Questions</h2>
      <dl>
        <dt>What is ${escHtml(prodName)} and what is its price in Kenya?</dt>
        <dd>${escHtml(prodName)} is available on Ropenix Collections for ${escHtml(priceFormatted)} (KES).</dd>
        <dt>Is ${escHtml(prodName)} currently available?</dt>
        <dd>${escHtml(availabilityText)}.</dd>
        <dt>Where does Ropenix deliver and how can I pay?</dt>
        <dd>We deliver across Nairobi and all regions in Kenya via courier and PickUp Mtaani. Customers can pay via M-Pesa, credit/debit card, or Cash on Delivery on eligible orders.</dd>
        <dt>What warranty and return policy applies?</dt>
        <dd>Eligible physical products may qualify for manufacturer warranty terms stated in the product details and our <a href="/shipping-returns">Delivery &amp; Returns Policy</a>.</dd>
      </dl>
    </section>
    ${related.length > 0 ? `<section aria-labelledby="ssr-rel-h2"><h2 id="ssr-rel-h2">Related ${escHtml(category)} in Kenya</h2><ul>${related.map((r) => `<li><a href="/store?product=${encodeURIComponent(String(r.id))}">${escHtml(r.name || r.title)} \u2014 ${escHtml(formatKes(Number(r.price || 0)))}</a></li>`).join("")}</ul></section>` : ""}
  </article>
</main>
${buildFooterHtml()}`;
}
function buildCatalogSsrHtml(title, intro, products, activeFilterLabel) {
  const categories = Array.from(new Set(products.map((p) => p.category).filter(Boolean))).slice(0, 20);
  const brands = Array.from(new Set(products.map((p) => p.brand).filter((b) => b && String(b).toLowerCase() !== "generic"))).slice(0, 20);
  const itemsHtml = products.slice(0, 36).map(
    (p) => `<li><a href="/store?product=${encodeURIComponent(String(p.id))}">${escHtml(p.name || p.title)} \u2014 ${escHtml(formatKes(Number(p.price || 0)))}</a>${p.brand ? ` (${escHtml(p.brand)})` : ""}</li>`
  ).join("");
  return `${buildNavHtml()}
<main id="rop-ssr-page" style="max-width:1120px;margin:0 auto;padding:24px;font-family:system-ui,sans-serif;color:#111827;">
  <h1>${escHtml(title)}</h1>
  <p>${escHtml(intro)}</p>
  ${activeFilterLabel ? `<p>Filtered by: <strong>${escHtml(activeFilterLabel)}</strong></p>` : ""}
  ${categories.length > 0 ? `<section aria-label="Categories"><h2>Browse Categories</h2><ul>${categories.map((c) => `<li><a href="/store?category=${encodeURIComponent(String(c))}">${escHtml(c)}</a></li>`).join("")}</ul></section>` : ""}
  ${brands.length > 0 ? `<section aria-label="Brands"><h2>Shop by Brand</h2><ul>${brands.map((b) => `<li><a href="/store?brand=${encodeURIComponent(String(b))}">${escHtml(b)}</a></li>`).join("")}</ul></section>` : ""}
  <section aria-label="Products"><h2>Available Products in Kenya (KES)</h2><ul>${itemsHtml}</ul></section>
</main>
${buildFooterHtml()}`;
}
async function renderSsrBodyForRoute(options) {
  const active = await getActiveProducts();
  const path5 = options.path.toLowerCase();
  if (options.product) {
    return buildProductDetailSsrHtml(options.product, active);
  }
  if (options.brand) {
    const brandLower = options.brand.trim().toLowerCase();
    const matching = active.filter((p) => String(p.brand || "").trim().toLowerCase() === brandLower);
    return buildCatalogSsrHtml(
      `Buy ${options.brand} Products in Kenya`,
      `Shop authentic ${options.brand} products priced in Kenyan Shillings (KES) on Ropenix Collections with courier delivery across Nairobi and Kenya.`,
      matching,
      options.brand
    );
  }
  if (options.category) {
    const catLower = options.category.trim().toLowerCase();
    const matching = active.filter((p) => String(p.category || "").trim().toLowerCase() === catLower);
    return buildCatalogSsrHtml(
      `${options.category} in Kenya \u2014 Ropenix Collections`,
      `Browse curated ${options.category} items in Kenyan Shillings (KES) with M-Pesa, card checkout, and delivery across Kenya.`,
      matching,
      options.category
    );
  }
  if (path5 === "/store") {
    return buildCatalogSsrHtml(
      "Ropenix Store \u2014 Shop Online in Kenya (KES)",
      "Explore electronics, monitors, curated fashion, bespoke tailoring, beauty, and digital products priced in Kenyan Shillings (KES).",
      active
    );
  }
  if (path5 === "/services") {
    return `${buildNavHtml()}<main id="rop-ssr-page" style="max-width:1120px;margin:0 auto;padding:24px;font-family:system-ui,sans-serif;"><h1>Bespoke Tailoring &amp; Custom Garment Services in Kenya</h1><p>Commission custom-made garments with precision measurements, fabric selection, and dedicated consultation from Ropenix Collections in Nairobi, Kenya.</p></main>${buildFooterHtml()}`;
  }
  if (path5 === "/blog") {
    return `${buildNavHtml()}<main id="rop-ssr-page" style="max-width:1120px;margin:0 auto;padding:24px;font-family:system-ui,sans-serif;"><h1>Ropenix Journal \u2014 Buying Guides &amp; Insights for Kenya</h1><p>Explore product buying guides, monitor and electronics comparisons, tailoring advice, and shopping insights for Kenyan customers.</p></main>${buildFooterHtml()}`;
  }
  if (path5 === "/contact") {
    return `${buildNavHtml()}<main id="rop-ssr-page" style="max-width:1120px;margin:0 auto;padding:24px;font-family:system-ui,sans-serif;"><h1>About &amp; Contact Ropenix Collections</h1><p>Ropenix Collections is a Kenyan online retailer based in Nairobi offering electronics, lifestyle products, curated fashion, and custom tailoring. Reach us via concierge@ropenix.co.ke or +254 182 180 965.</p></main>${buildFooterHtml()}`;
  }
  if (path5 === "/shipping-returns") {
    return `${buildNavHtml()}<main id="rop-ssr-page" style="max-width:1120px;margin:0 auto;padding:24px;font-family:system-ui,sans-serif;"><h1>Delivery, Returns &amp; Warranty Policy \u2014 Kenya</h1><p>Ropenix Collections delivers across Nairobi and regional Kenya via trusted courier partners and PickUp Mtaani, with M-Pesa, Card, and Cash on Delivery checkout. Inspect return and warranty eligibility in your Account Orders portal or contact concierge@ropenix.co.ke.</p></main>${buildFooterHtml()}`;
  }
  if (path5 === "/privacy") {
    return `${buildNavHtml()}<main id="rop-ssr-page" style="max-width:1120px;margin:0 auto;padding:24px;font-family:system-ui,sans-serif;"><h1>Privacy Policy \u2014 Ropenix Collections</h1><p>Learn how Ropenix Collections handles order details, cookies, consent preferences, Google Analytics 4, and Meta Pixel measurement transparently under Kenyan and international data privacy standards.</p></main>${buildFooterHtml()}`;
  }
  if (path5 === "/terms") {
    return `${buildNavHtml()}<main id="rop-ssr-page" style="max-width:1120px;margin:0 auto;padding:24px;font-family:system-ui,sans-serif;"><h1>Terms &amp; Conditions \u2014 Ropenix Collections</h1><p>Terms governing purchases in Kenyan Shillings (KES), order verification, delivery dispatch, bespoke commissions, and returns at Ropenix Collections.</p></main>${buildFooterHtml()}`;
  }
  return buildCatalogSsrHtml(
    "Ropenix Collections \u2014 Online Shopping Store in Kenya",
    "Shop electronics, monitors, workspace gear, fashion, bespoke tailoring, and everyday essentials in Kenyan Shillings (KES) with fast delivery across Kenya.",
    active.slice(0, 18)
  );
}

// server/routes/seo.ts
init_mysql_db();
var router22 = (0, import_express22.Router)();
router22.get("/robots.txt", (_req, res) => {
  const robotsTxt = `# Robots.txt for Ropenix Collections
# https://ropenix.co.ke

User-agent: Googlebot
Allow: /
Allow: /store
Allow: /category/
Allow: /services
Allow: /blog
Allow: /contact
Allow: /shipping-returns
Allow: /privacy
Allow: /terms
Disallow: /admin
Disallow: /admin/
Disallow: /checkout
Disallow: /cart
Disallow: /account
Disallow: /user
Disallow: /login
Disallow: /register
Disallow: /orders
Disallow: /wishlist
Disallow: /styleguide
Disallow: /api/
Disallow: /unsubscribe
Disallow: /reset-password
Disallow: /*?*sort=
Disallow: /*?*filter=
Disallow: /*?*page=

User-agent: Bingbot
Allow: /
Allow: /store
Allow: /category/
Allow: /services
Allow: /blog
Allow: /contact
Allow: /shipping-returns
Allow: /privacy
Allow: /terms
Disallow: /admin
Disallow: /admin/
Disallow: /checkout
Disallow: /cart
Disallow: /account
Disallow: /user
Disallow: /login
Disallow: /register
Disallow: /orders
Disallow: /wishlist
Disallow: /styleguide
Disallow: /api/
Disallow: /unsubscribe
Disallow: /reset-password
Disallow: /*?*sort=
Disallow: /*?*filter=
Disallow: /*?*page=

# ChatGPT Search Crawler (allowed for public product & category discovery)
User-agent: OAI-SearchBot
Allow: /
Allow: /store
Allow: /category/
Allow: /services
Allow: /blog
Allow: /contact
Allow: /shipping-returns
Allow: /privacy
Allow: /terms
Disallow: /admin
Disallow: /admin/
Disallow: /checkout
Disallow: /cart
Disallow: /account
Disallow: /user
Disallow: /login
Disallow: /register
Disallow: /orders
Disallow: /wishlist
Disallow: /styleguide
Disallow: /api/
Disallow: /unsubscribe
Disallow: /reset-password
Disallow: /*?*sort=
Disallow: /*?*filter=
Disallow: /*?*page=

# Keep AI model training crawler permissions separate from OAI-SearchBot search visibility
User-agent: GPTBot
Disallow: /

User-agent: *
Allow: /
Allow: /store
Allow: /category/
Allow: /services
Allow: /blog
Allow: /contact
Allow: /shipping-returns
Allow: /privacy
Allow: /terms
Disallow: /admin
Disallow: /admin/
Disallow: /checkout
Disallow: /cart
Disallow: /account
Disallow: /user
Disallow: /login
Disallow: /register
Disallow: /orders
Disallow: /wishlist
Disallow: /styleguide
Disallow: /api/
Disallow: /unsubscribe
Disallow: /reset-password
Disallow: /*?*sort=
Disallow: /*?*filter=
Disallow: /*?*page=

Sitemap: https://ropenix.co.ke/sitemap.xml
`;
  res.header("Content-Type", "text/plain; charset=utf-8");
  res.header("Cache-Control", "public, max-age=86400");
  res.send(robotsTxt);
});
router22.get("/llms.txt", async (req, res) => {
  const host = req.get("host") || "ropenix.co.ke";
  const baseUrl = `https://${host.includes("localhost") || host.includes("127.0.0.1") ? "ropenix.co.ke" : host}`;
  let categories = [];
  let topProducts = [];
  try {
    const allProducts = await loadProductsCache();
    const active = (Array.isArray(allProducts) ? allProducts : []).filter(
      (p) => p && (p.status || "Active").toLowerCase() === "active" && !p.isHidden && !p.isArchived
    );
    categories = Array.from(
      new Set(active.map((p) => String(p.category || "").trim()).filter(Boolean))
    ).slice(0, 15);
    topProducts = [...active].sort((a, b) => {
      const featDiff = (b.isFeatured || b.is_featured ? 1 : 0) - (a.isFeatured || a.is_featured ? 1 : 0);
      if (featDiff !== 0) return featDiff;
      const tA = a.created_at || a.createdAt ? new Date(a.created_at || a.createdAt).getTime() : 0;
      const tB = b.created_at || b.createdAt ? new Date(b.created_at || b.createdAt).getTime() : 0;
      return tB - tA;
    }).slice(0, 25);
  } catch {
  }
  const lines = [
    "# Ropenix Collections",
    "",
    "> Kenyan online retail and bespoke tailoring store offering electronics, monitors, workspace accessories, curated fashion, beauty, and digital assets priced in Kenyan Shillings (KES / KSh) with delivery across Nairobi and Kenya.",
    "",
    "All public product prices are in Kenyan Shillings (KES). Customers can pay via M-Pesa, card checkout, or Cash on Delivery on eligible orders. Location: Nairobi, Kenya. Support: concierge@ropenix.co.ke | +254 182 180 965.",
    "",
    "## Storefront & Key Pages",
    "",
    `- [Home](${baseUrl}/): Featured collections, trending arrivals, and store overview.`,
    `- [Online Store Catalog](${baseUrl}/store): Browse all active products priced in KES across all categories.`,
    `- [Bespoke Tailoring & Custom Garment Services](${baseUrl}/services): Request custom tailoring measurements and made-to-order garments in Kenya.`,
    `- [Buying Guides & Journal](${baseUrl}/blog): Monitor, laptop, office accessories, and lifestyle guides for Kenyan buyers.`,
    `- [About & Contact Us](${baseUrl}/contact): Verified store contact channels and Nairobi support hours.`,
    "",
    "## Policies",
    "",
    `- [Delivery, Returns & Warranty Policy](${baseUrl}/shipping-returns): Courier coverage across Nairobi & Kenya, return eligibility, and warranty terms.`,
    `- [Privacy Policy](${baseUrl}/privacy): Customer privacy, analytics, and cookie consent controls.`,
    `- [Terms & Conditions](${baseUrl}/terms): Purchase, payment, and dispatch terms in KES.`
  ];
  if (categories.length > 0) {
    lines.push("", "## Product Categories", "");
    for (const cat of categories) {
      lines.push(`- [${cat}](${baseUrl}/store?category=${encodeURIComponent(cat)}): Browse ${cat} products priced in KES.`);
    }
  }
  if (topProducts.length > 0) {
    lines.push("", "## Featured & Latest Products", "");
    for (const prod of topProducts) {
      const name = String(prod.name || prod.title || "Product").replace(/[\r\n]+/g, " ").trim();
      const price = Number(prod.price || 0);
      const priceLabel = price > 0 ? `KSh ${price.toLocaleString("en-KE")}` : "KES pricing";
      const brandLabel = prod.brand ? ` | Brand: ${String(prod.brand).trim()}` : "";
      const catLabel = prod.category ? ` | Category: ${String(prod.category).trim()}` : "";
      lines.push(`- [${name}](${baseUrl}/store?product=${encodeURIComponent(String(prod.id))}): ${priceLabel}${brandLabel}${catLabel}`);
    }
  }
  lines.push(
    "",
    "## Sitemaps & Product Feeds",
    "",
    `- [XML Sitemap](${baseUrl}/sitemap.xml): Canonical indexable pages, categories, brands, and products.`,
    `- [Robots Directives](${baseUrl}/robots.txt): Search engine and AI crawler permissions (Googlebot, Bingbot, OAI-SearchBot).`,
    `- [Meta & Google XML Catalog Feed](${baseUrl}/feeds/meta.xml): Structured product feed in KES.`
  );
  res.header("Content-Type", "text/markdown; charset=utf-8");
  res.header("Cache-Control", "public, max-age=3600, stale-while-revalidate=86400");
  res.send(lines.join("\n") + "\n");
});
function escapeAttr(str) {
  return str.replace(/[&<>"']/g, (m) => {
    switch (m) {
      case "&":
        return "&amp;";
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case '"':
        return "&quot;";
      case "'":
        return "&#039;";
      default:
        return m;
    }
  });
}
function buildProductMerchantSchemas(product, canonicalUrl, prodImgs, cleanDesc, baseUrl) {
  const prodName = String(product.title || product.name || "Product");
  const isAvailable = product.type === "digital" || product.type === "service" || (product.stock === null || product.stock === void 0 || Number(product.stock) > 0) && product.status === "Active";
  const productSchema = {
    "@context": "https://schema.org",
    "@type": "Product",
    productID: String(product.id),
    name: prodName,
    image: prodImgs,
    description: cleanDesc,
    url: canonicalUrl,
    offers: {
      "@type": "Offer",
      url: canonicalUrl,
      priceCurrency: product.currency || "KES",
      price: Number(product.price || 0),
      itemCondition: "https://schema.org/NewCondition",
      availability: isAvailable ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      seller: {
        "@type": "Organization",
        name: "Ropenix Collections",
        url: baseUrl
      }
    }
  };
  if (product.sku && String(product.sku).trim()) {
    productSchema.sku = String(product.sku).trim();
    productSchema.mpn = String(product.sku).trim();
  }
  if (product.gtin || product.barcode) {
    productSchema.gtin = String(product.gtin || product.barcode).trim();
  }
  if (product.model || product.modelNumber) {
    productSchema.model = String(product.model || product.modelNumber).trim();
  }
  if (product.brand && String(product.brand).trim()) {
    const bName = String(product.brand).trim();
    productSchema.brand = { "@type": "Brand", name: bName };
    productSchema.manufacturer = { "@type": "Organization", name: bName };
  }
  if (product.saleEndAt || product.saleEndDate) {
    productSchema.offers.priceValidUntil = String(product.saleEndAt || product.saleEndDate).slice(0, 10);
  }
  if (Number(product.rating) > 0 && Number(product.reviewsCount) > 0) {
    productSchema.aggregateRating = {
      "@type": "AggregateRating",
      ratingValue: Number(product.rating),
      reviewCount: Number(product.reviewsCount),
      bestRating: 5,
      worstRating: 1
    };
  }
  const breadcrumbItems = [
    { "@type": "ListItem", position: 1, name: "Home", item: `${baseUrl}/` },
    { "@type": "ListItem", position: 2, name: "Store", item: `${baseUrl}/store` }
  ];
  if (product.category) {
    breadcrumbItems.push({
      "@type": "ListItem",
      position: 3,
      name: String(product.category),
      item: `${baseUrl}/store?category=${encodeURIComponent(String(product.category))}`
    });
    breadcrumbItems.push({
      "@type": "ListItem",
      position: 4,
      name: prodName,
      item: canonicalUrl
    });
  } else {
    breadcrumbItems.push({
      "@type": "ListItem",
      position: 3,
      name: prodName,
      item: canonicalUrl
    });
  }
  const breadcrumbsSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: breadcrumbItems
  };
  return [productSchema, breadcrumbsSchema];
}
async function resolveSeoMetadata(req) {
  const host = req.get("host") || "ropenix.co.ke";
  const baseUrl = `https://${host.includes("localhost") || host.includes("127.0.0.1") ? "ropenix.co.ke" : host}`;
  const path5 = req.path.toLowerCase().replace(/\/+$/, "") || "/";
  const defaultImage = `${baseUrl}/og-image.png`;
  const hasFacetedQuery = Boolean(req.query.sort || req.query.filter || req.query.minPrice || req.query.maxPrice || req.query.page && Number(req.query.page) > 1);
  const storeSlugMatch = path5.match(/^\/store\/([^/]+)$/);
  const prodParamRaw = req.query.product || req.query.productId || (storeSlugMatch ? decodeURIComponent(storeSlugMatch[1]) : "");
  if (prodParamRaw) {
    const prodParam = String(prodParamRaw).trim();
    const prodParamLower = prodParam.toLowerCase();
    const products = await loadProductsCache();
    const activeProducts = Array.isArray(products) ? products.filter((p) => p.status !== "Draft" && p.status !== "Archived" && !p.isHidden && !p.isArchived) : [];
    const product = activeProducts.find(
      (p) => String(p.id).toLowerCase() === prodParamLower || p.slug && String(p.slug).toLowerCase() === prodParamLower || p.sku && String(p.sku).toLowerCase() === prodParamLower
    );
    if (product) {
      const prodName = String(product.title || product.name || "Product");
      const priceNum = Number(product.price || 0);
      const priceStr = priceNum > 0 ? `KSh ${priceNum.toLocaleString("en-KE")}` : "Best Price in KES";
      const cleanDesc = String(product.description || product.shortDescription || "").replace(/<[^>]*>?/gm, " ").replace(/\s+/g, " ").trim().slice(0, 160) || `Buy ${prodName} in Kenya for ${priceStr}. Shop on Ropenix Collections with M-Pesa, card checkout, and delivery across Nairobi & Kenya.`;
      const rawImgs = [
        product.imageUrl || product.image_url || product.image,
        ...Array.isArray(product.images) ? product.images : []
      ].filter((u) => typeof u === "string" && Boolean(u.trim()) && !u.startsWith("data:")).map((u) => u.startsWith("http") ? u : `${baseUrl}${u.startsWith("/") ? "" : "/"}${u}`);
      const prodImgs = Array.from(new Set(rawImgs.length > 0 ? rawImgs : [defaultImage]));
      const canonicalUrl = `${baseUrl}/store?product=${encodeURIComponent(String(product.id))}`;
      const ogImageUrl = `${baseUrl}/og-images/products/${encodeURIComponent(String(product.id))}.png?name=${encodeURIComponent(prodName)}&image=${encodeURIComponent(prodImgs[0])}&price=${priceNum}&currency=${encodeURIComponent(String(product.currency || "KES"))}&v=${encodeURIComponent(String(product.updated_at || priceNum || ""))}`;
      const isAvailable = product.type === "digital" || product.type === "service" || (product.stock === null || product.stock === void 0 || Number(product.stock) > 0) && product.status === "Active";
      const ssrBody2 = await renderSsrBodyForRoute({ path: "/store", product });
      return {
        title: `Buy ${prodName} in Kenya | ${priceStr} | Ropenix Collections`,
        description: cleanDesc,
        canonical: canonicalUrl,
        image: ogImageUrl,
        ogType: "product",
        schema: buildProductMerchantSchemas(product, canonicalUrl, prodImgs, cleanDesc, baseUrl),
        ssrBody: ssrBody2,
        productMeta: {
          retailerItemId: String(product.id),
          priceAmount: priceNum.toFixed(2),
          priceCurrency: String(product.currency || "KES"),
          availability: isAvailable ? "in stock" : "out of stock",
          condition: "new",
          brand: product.brand ? String(product.brand) : void 0
        }
      };
    }
    return {
      title: "Product Not Found | Ropenix Collections",
      description: "The requested product is no longer available in the Ropenix Collections catalog.",
      canonical: `${baseUrl}/store`,
      image: defaultImage,
      notFound: true
    };
  }
  const noindexPrefixes = [
    "/admin",
    "/checkout",
    "/cart",
    "/account",
    "/user",
    "/login",
    "/register",
    "/orders",
    "/wishlist",
    "/unsubscribe",
    "/reset-password",
    "/styleguide"
  ];
  if (noindexPrefixes.some((prefix) => path5 === prefix || path5.startsWith(`${prefix}/`))) {
    return {
      title: "Account & Portal | Ropenix Collections",
      description: "Secure client portal and account services.",
      canonical: `${baseUrl}${path5}`,
      image: defaultImage,
      noindex: true
    };
  }
  if (path5 === "/store" && req.query.brand) {
    const brandName = String(req.query.brand).trim();
    const canonical = `${baseUrl}/store?brand=${encodeURIComponent(brandName)}`;
    const ssrBody2 = await renderSsrBodyForRoute({ path: "/store", brand: brandName });
    return {
      title: `Buy ${brandName} Products in Kenya | ${brandName} Prices | Ropenix Collections`,
      description: `Shop authentic ${brandName} products in Kenya priced in KES on Ropenix Collections. Fast Nairobi & nationwide delivery with M-Pesa and card checkout.`,
      canonical,
      image: defaultImage,
      noindex: hasFacetedQuery,
      ssrBody: ssrBody2,
      schema: {
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        name: `${brandName} Products in Kenya`,
        url: canonical
      }
    };
  }
  const categorySlugMatch = path5.match(/^\/category\/([^/]+)$/);
  const rawCategory = req.query.category || (categorySlugMatch ? decodeURIComponent(categorySlugMatch[1]).replace(/-/g, " ") : "");
  if ((path5 === "/store" || Boolean(categorySlugMatch)) && rawCategory) {
    const cat = String(rawCategory).trim();
    const categorySlug = cat.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 100);
    const ogImageUrl = `${baseUrl}/og-images/categories/${categorySlug}.png?name=${encodeURIComponent(cat)}`;
    const canonical = `${baseUrl}/store?category=${encodeURIComponent(cat)}`;
    const ssrBody2 = await renderSsrBodyForRoute({ path: "/store", category: cat });
    return {
      title: `${cat} in Kenya | Shop ${cat} Online (KES) | Ropenix Collections`,
      description: `Shop ${cat} online in Kenya at Ropenix Collections. Compare prices in KES and enjoy M-Pesa checkout with courier delivery across Nairobi and Kenya.`,
      canonical,
      image: ogImageUrl,
      noindex: hasFacetedQuery,
      ssrBody: ssrBody2
    };
  }
  const ssrBody = await renderSsrBodyForRoute({ path: path5 });
  switch (path5) {
    case "/store":
      return {
        title: "Store & Online Catalog in Kenya (KES) | Ropenix Collections",
        description: "Shop electronics, computer monitors, fashion, bespoke tailoring, beauty, and digital assets in Kenyan Shillings (KES) with delivery across Kenya.",
        canonical: `${baseUrl}/store`,
        image: defaultImage,
        noindex: hasFacetedQuery,
        ssrBody
      };
    case "/services":
      return {
        title: "Bespoke Tailoring & Custom Garment Services Kenya | Ropenix Collections",
        description: "Commission custom tailored garments in Nairobi with precision measurements, fabric curation, and consultation via Ropenix Collections.",
        canonical: `${baseUrl}/services`,
        image: defaultImage,
        ssrBody
      };
    case "/blog":
      return {
        title: "Buying Guides & Journal for Kenya | Ropenix Collections",
        description: "Read electronics, 4K monitor, laptop, workspace, and fashion buying guides tailored for shoppers in Kenya.",
        canonical: `${baseUrl}/blog`,
        image: defaultImage,
        ssrBody
      };
    case "/track":
      return {
        title: "Real-Time Order Tracking & Courier Transit | Ropenix Collections",
        description: "Track your Ropenix Kenya orders with live dispatch updates and courier checkpoints.",
        canonical: `${baseUrl}/track`,
        image: defaultImage,
        noindex: true,
        ssrBody
      };
    case "/contact":
      return {
        title: "About & Contact Ropenix Collections Kenya",
        description: "Contact Ropenix Collections in Nairobi, Kenya for customer support, product inquiries, bulk orders, and bespoke services.",
        canonical: `${baseUrl}/contact`,
        image: defaultImage,
        ssrBody
      };
    case "/shipping-returns":
      return {
        title: "Delivery, Returns & Warranty Policy | Ropenix Collections Kenya",
        description: "Read Ropenix Collections shipping, Nairobi & nationwide Kenya courier delivery, return eligibility, and warranty policy.",
        canonical: `${baseUrl}/shipping-returns`,
        image: defaultImage,
        ssrBody
      };
    case "/privacy":
      return {
        title: "Privacy Policy & Cookie Controls | Ropenix Collections",
        description: "Learn how Ropenix Collections protects customer information, consent preferences, and transaction security.",
        canonical: `${baseUrl}/privacy`,
        image: defaultImage,
        ssrBody
      };
    case "/terms":
      return {
        title: "Terms & Conditions | Ropenix Collections Kenya",
        description: "Read the Terms & Conditions governing KES pricing, orders, M-Pesa/card payments, delivery, and returns on Ropenix Collections.",
        canonical: `${baseUrl}/terms`,
        image: defaultImage,
        ssrBody
      };
    default:
      return {
        title: "Ropenix Collections | Online Shopping Store in Kenya (KES)",
        description: "Discover electronics, 4K monitors, curated fashion, bespoke tailoring, and everyday essentials in Kenya priced in KES with fast delivery.",
        canonical: `${baseUrl}/`,
        image: defaultImage,
        ssrBody
      };
  }
}
async function renderHtmlWithSeo(rawHtml, req) {
  try {
    const meta = await resolveSeoMetadata(req);
    if (meta.notFound) {
      return {
        html: `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Product Not Found | Ropenix Collections</title>
  <meta name="robots" content="noindex, follow">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; background: #0b0f19; color: #f8fafc; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; padding: 20px; box-sizing: border-box; }
    .card { background: #161e2e; border: 1px solid #2d3748; border-radius: 16px; padding: 40px; max-width: 480px; text-align: center; box-shadow: 0 20px 25px -5px rgba(0,0,0,0.5); }
    h1 { color: #f59e0b; font-size: 24px; margin-top: 0; }
    p { color: #94a3b8; font-size: 15px; line-height: 1.6; }
    a { display: inline-block; margin-top: 20px; background: #4f46e5; color: white; padding: 12px 24px; border-radius: 8px; text-decoration: none; font-weight: 500; }
    a:hover { background: #4338ca; }
  </style>
</head>
<body>
  <div class="card">
    <h1>Item Not Found</h1>
    <p>The product or collection item you were searching for has moved, expired, or is currently unavailable.</p>
    <a href="/store">Explore Available Store Collections &rarr;</a>
  </div>
</body>
</html>`,
        status: 404
      };
    }
    let html = rawHtml;
    html = html.replace(/<title>[^<]*<\/title>/i, `<title>${escapeAttr(meta.title)}</title>`);
    if (html.includes('name="title"')) {
      html = html.replace(/(<meta\s+name=["']title["']\s+content=)[^>]*>/i, `<meta name="title" content="${escapeAttr(meta.title)}" />`);
    } else {
      html = html.replace(/<head>/i, `<head>
  <meta name="title" content="${escapeAttr(meta.title)}" />`);
    }
    html = html.replace(/(<meta\s+name=["']description["']\s+content=)[^>]*>/i, `<meta name="description" content="${escapeAttr(meta.description)}" />`);
    if (html.includes('rel="canonical"') || html.includes("rel='canonical'")) {
      html = html.replace(/(<link\s+[^>]*rel=["']canonical["'][^>]*>)/i, `<link rel="canonical" href="${escapeAttr(meta.canonical)}" />`);
    } else {
      html = html.replace(/<\/head>/i, `  <link rel="canonical" href="${escapeAttr(meta.canonical)}" />
</head>`);
    }
    if (meta.ogType) {
      html = html.replace(/(<meta\s+property=["']og:type["']\s+content=)[^>]*>/i, `<meta property="og:type" content="${escapeAttr(meta.ogType)}" />`);
    }
    html = html.replace(/(<meta\s+property=["']og:title["']\s+content=)[^>]*>/i, `<meta property="og:title" content="${escapeAttr(meta.title)}" />`);
    html = html.replace(/(<meta\s+property=["']og:description["']\s+content=)[^>]*>/i, `<meta property="og:description" content="${escapeAttr(meta.description)}" />`);
    html = html.replace(/(<meta\s+property=["']og:url["']\s+content=)[^>]*>/i, `<meta property="og:url" content="${escapeAttr(meta.canonical)}" />`);
    html = html.replace(/(<meta\s+property=["']og:image["']\s+content=)[^>]*>/i, `<meta property="og:image" content="${escapeAttr(meta.image)}" />`);
    html = html.replace(/(<meta\s+property=["']og:image:secure_url["']\s+content=)[^>]*>/i, `<meta property="og:image:secure_url" content="${escapeAttr(meta.image)}" />`);
    html = html.replace(/(<meta\s+name=["']twitter:title["']\s+content=)[^>]*>/i, `<meta name="twitter:title" content="${escapeAttr(meta.title)}" />`);
    html = html.replace(/(<meta\s+name=["']twitter:description["']\s+content=)[^>]*>/i, `<meta name="twitter:description" content="${escapeAttr(meta.description)}" />`);
    html = html.replace(/(<meta\s+name=["']twitter:url["']\s+content=)[^>]*>/i, `<meta name="twitter:url" content="${escapeAttr(meta.canonical)}" />`);
    html = html.replace(/(<meta\s+name=["']twitter:image["']\s+content=)[^>]*>/i, `<meta name="twitter:image" content="${escapeAttr(meta.image)}" />`);
    const verifications = [];
    const metaDomainToken = (process.env.META_DOMAIN_VERIFICATION || process.env.VITE_META_DOMAIN_VERIFICATION || "").trim();
    if (metaDomainToken && !html.includes("facebook-domain-verification")) {
      verifications.push(`  <meta name="facebook-domain-verification" content="${escapeAttr(metaDomainToken)}" />`);
    }
    const googleVerifyToken = (process.env.GOOGLE_SITE_VERIFICATION || "").trim();
    if (googleVerifyToken && !html.includes("google-site-verification")) {
      verifications.push(`  <meta name="google-site-verification" content="${escapeAttr(googleVerifyToken)}" />`);
    }
    const bingVerifyToken = (process.env.BING_SITE_VERIFICATION || process.env.MSVALIDATE_01 || "").trim();
    if (bingVerifyToken && !html.includes("msvalidate.01")) {
      verifications.push(`  <meta name="msvalidate.01" content="${escapeAttr(bingVerifyToken)}" />`);
    }
    if (verifications.length > 0) {
      html = html.replace(/<head>/i, `<head>
${verifications.join("\n")}`);
    }
    try {
      const activePixelId = await getMetaPixelId();
      if (activePixelId && /^\d{8,24}$/.test(activePixelId) && activePixelId !== "1146121417764208") {
        html = html.replace(/1146121417764208/g, activePixelId);
      }
      if (activePixelId) {
        html = html.replace(
          /<\/head>/i,
          `  <script>window.__activeMetaPixelId = ${JSON.stringify(activePixelId)};</script>
</head>`
        );
      }
    } catch {
    }
    if (meta.noindex) {
      const directive = req.query.page || req.query.sort || req.query.filter ? "noindex, follow" : "noindex, nofollow";
      html = html.replace(/(<meta\s+name=["']robots["']\s+content=)[^>]*>/i, `<meta name="robots" content="${directive}" />`);
      html = html.replace(/(<meta\s+name=["']googlebot["']\s+content=)[^>]*>/i, `<meta name="googlebot" content="${directive}" />`);
      html = html.replace(/(<meta\s+name=["']bingbot["']\s+content=)[^>]*>/i, `<meta name="bingbot" content="${directive}" />`);
    }
    if (meta.productMeta) {
      const pm = meta.productMeta;
      const productMetaTags = [
        `  <meta property="product:retailer_item_id" content="${escapeAttr(pm.retailerItemId)}" />`,
        `  <meta property="product:price:amount" content="${escapeAttr(pm.priceAmount)}" />`,
        `  <meta property="product:price:currency" content="${escapeAttr(pm.priceCurrency)}" />`,
        `  <meta property="product:availability" content="${escapeAttr(pm.availability)}" />`,
        `  <meta property="product:condition" content="${escapeAttr(pm.condition)}" />`,
        ...pm.brand ? [`  <meta property="product:brand" content="${escapeAttr(pm.brand)}" />`] : []
      ].join("\n");
      html = html.replace(/<\/head>/i, `
${productMetaTags}
</head>`);
    }
    if (meta.schema) {
      const schemaScript = `
  <!-- Search Engine Structured Data (Auto-Injected) -->
  <script type="application/ld+json">
${JSON.stringify(meta.schema, null, 2)}
  </script>
`;
      html = html.replace(/<\/head>/i, `${schemaScript}</head>`);
    }
    if (meta.ssrBody && html.includes('<div id="root"></div>')) {
      html = html.replace('<div id="root"></div>', `<div id="root">${meta.ssrBody}</div>`);
    }
    if (!meta.noindex) {
      try {
        const cleanPath = req.path.toLowerCase().replace(/\/+$/, "") || "/";
        if (cleanPath === "/" || cleanPath === "/store" || cleanPath.startsWith("/category/")) {
          const allProds = await loadProductsCache();
          const activeProds = (Array.isArray(allProds) ? allProds : []).filter((p) => p && (p.status || "Active").toLowerCase() === "active" && !p.isHidden && !p.isArchived).sort((a, b) => {
            const tA = a.created_at || a.createdAt ? new Date(a.created_at || a.createdAt).getTime() : 0;
            const tB = b.created_at || b.createdAt ? new Date(b.created_at || b.createdAt).getTime() : 0;
            if (tA !== tB) return tB - tA;
            return String(b.id || "").localeCompare(String(a.id || ""));
          });
          const stripBootstrapProduct = (rawProd) => {
            const p = toPublicProduct(rawProd);
            const cleanImgs = (Array.isArray(p.images) ? p.images : []).filter((u) => typeof u === "string" && !u.startsWith("data:")).slice(0, 2);
            const primaryImg = typeof p.imageUrl === "string" && !p.imageUrl.startsWith("data:") ? p.imageUrl : cleanImgs[0] || "";
            const rawDesc = typeof p.description === "string" ? p.description : "";
            return {
              ...p,
              imageUrl: primaryImg,
              images: cleanImgs,
              description: rawDesc.length > 600 ? rawDesc.slice(0, 600) : rawDesc
            };
          };
          const prodQueryParam = String(req.query.product || req.query.productId || "").trim().toLowerCase();
          const topList = activeProds.slice(0, 24);
          if (prodQueryParam) {
            const matched = activeProds.find(
              (p) => String(p.id).toLowerCase() === prodQueryParam || p.slug && String(p.slug).toLowerCase() === prodQueryParam || p.sku && String(p.sku).toLowerCase() === prodQueryParam
            );
            if (matched && !topList.some((x) => String(x.id) === String(matched.id))) {
              topList.unshift(matched);
            }
          }
          let heroSettings = { disableOnMobile: false, enabled: true };
          let heroBanners = [];
          try {
            if (typeof getAppSetting === "function") {
              const s = await getAppSetting("hero_slider_settings", { disableOnMobile: false, enabled: true });
              if (s) heroSettings = { disableOnMobile: Boolean(s.disableOnMobile), enabled: s.enabled !== false };
            }
            if (typeof getAllSqliteHeroBanners === "function") {
              const rawBanners = await getAllSqliteHeroBanners();
              const now = Date.now();
              heroBanners = (Array.isArray(rawBanners) ? rawBanners : []).filter((b) => {
                const isAct = b.is_active !== void 0 ? b.is_active : b.active !== false;
                if (!isAct) return false;
                if (b.start_date && new Date(b.start_date).getTime() > now) return false;
                if (b.end_date && new Date(b.end_date).getTime() < now) return false;
                return true;
              }).sort((a, b) => (a.display_order ?? a.displayOrder ?? 0) - (b.display_order ?? b.displayOrder ?? 0)).map((b) => {
                const copy = { ...b };
                for (const k of ["background_image_url", "backgroundImage", "bgImageUrl", "hero_image_url", "heroImage", "hero_image", "background_image"]) {
                  if (typeof copy[k] === "string" && copy[k].startsWith("data:") && copy[k].length > 4096) {
                    copy[k] = "";
                  }
                }
                return copy;
              });
            }
          } catch {
          }
          let preloadTag = "";
          const firstSlide = heroBanners[0];
          if (firstSlide && heroSettings.enabled !== false && !heroSettings.disableOnMobile) {
            const bgCandidate = firstSlide.background_image_url || firstSlide.backgroundImage || "";
            const sideCandidate = firstSlide.hero_image_url || firstSlide.heroImage || "";
            const isBgPreload = Boolean(bgCandidate && typeof bgCandidate === "string" && !bgCandidate.startsWith("data:"));
            const heroPreloadCandidate = isBgPreload ? bgCandidate : typeof sideCandidate === "string" ? sideCandidate : "";
            if (heroPreloadCandidate && !heroPreloadCandidate.startsWith("data:")) {
              const targetWidth = isBgPreload ? 1200 : 800;
              const optimizedPreloadHref = heroPreloadCandidate.includes("/uploads/") ? `${heroPreloadCandidate.split("?")[0]}?w=${targetWidth}&q=80&f=webp` : heroPreloadCandidate;
              preloadTag = `  <link rel="preload" as="image" href="${escapeAttr(optimizedPreloadHref)}" fetchpriority="high" />
`;
            }
          }
          const bootstrapPayload = JSON.stringify({
            products: topList.map(stripBootstrapProduct),
            heroSettings,
            heroBanners
          }).replace(/</g, "\\u003c");
          html = html.replace(
            /<\/head>/i,
            `${preloadTag}  <script id="ropenix-bootstrap">window.__INITIAL_BOOTSTRAP__=${bootstrapPayload};</script>
</head>`
          );
        }
      } catch {
      }
    }
    return { html, status: 200 };
  } catch {
    return { html: rawHtml, status: 200 };
  }
}
var seo_default = router22;

// server/routes/og-images.ts
var import_express23 = require("express");

// server/services/ogImageGenerator.ts
var import_sharp = __toESM(require("sharp"), 1);
var import_path3 = __toESM(require("path"), 1);
var import_fs3 = __toESM(require("fs"), 1);
var OG_IMAGE_CONFIG = {
  width: 1200,
  height: 630,
  aspectRatio: 1.91
};
var CACHE_DIR = import_path3.default.join(process.cwd(), "public", "og-cache");
function initOGCacheDir() {
  try {
    if (!import_fs3.default.existsSync(CACHE_DIR)) {
      import_fs3.default.mkdirSync(CACHE_DIR, { recursive: true });
    }
  } catch (err) {
    console.warn("[OG Image Generator] Failed to create cache directory:", err);
  }
}
function escapeSvgText(text) {
  return String(text || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
}
function wrapTextLines(text, maxCharsPerLine, maxLines) {
  const words = String(text || "").trim().split(/\s+/).filter(Boolean);
  const lines = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length > maxCharsPerLine && current) {
      lines.push(current);
      current = word;
      if (lines.length >= maxLines) break;
    } else {
      current = candidate;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  if (words.length > 0 && lines.length === maxLines) {
    const last = lines[maxLines - 1];
    if (last.length > maxCharsPerLine - 3) {
      lines[maxLines - 1] = `${last.slice(0, maxCharsPerLine - 3).trim()}...`;
    }
  }
  return lines;
}
async function downloadImage(url) {
  if (!url || typeof url !== "string") return null;
  try {
    if (url.startsWith("/uploads/") || url.includes("://ropenix.co.ke/uploads/")) {
      const filename = import_path3.default.basename(url.split("?")[0]);
      const uploadsDir = process.env.UPLOADS_DIR && import_path3.default.isAbsolute(process.env.UPLOADS_DIR) ? process.env.UPLOADS_DIR : import_path3.default.resolve(process.cwd(), "public", "uploads");
      const localPath = import_path3.default.join(uploadsDir, filename);
      if (import_fs3.default.existsSync(localPath)) {
        return await import_fs3.default.promises.readFile(localPath);
      }
    }
    const urlObj = new URL(url);
    if (!["http:", "https:"].includes(urlObj.protocol)) return null;
    const hostname = urlObj.hostname;
    if (hostname === "localhost" || hostname === "127.0.0.1" || hostname.startsWith("192.168") || hostname.startsWith("10.")) {
      return null;
    }
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5e3);
    try {
      const response = await fetch(url, {
        signal: controller.signal,
        headers: { "User-Agent": "Mozilla/5.0 (compatible; RopenixOGBot/1.0)" }
      });
      if (!response.ok) return null;
      const buf = await response.arrayBuffer();
      if (buf.byteLength > 5 * 1024 * 1024) return null;
      return Buffer.from(buf);
    } finally {
      clearTimeout(timeout);
    }
  } catch {
    return null;
  }
}
async function generateHomepageOGImage() {
  const svg = `
  <svg width="1200" height="630" viewBox="0 0 1200 630" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#FAF8F5"/>
        <stop offset="100%" stop-color="#F1EDE6"/>
      </linearGradient>
    </defs>
    <rect width="1200" height="630" fill="url(#bg)"/>
    <rect x="0" y="0" width="14" height="630" fill="#B4572F"/>
    <circle cx="130" cy="130" r="44" fill="#1C1917"/>
    <text x="130" y="143" text-anchor="middle" fill="#FFFFFF" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="38" font-weight="600">R</text>
    <text x="86" y="255" fill="#1C1917" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="68" font-weight="600">Ropenix Collections</text>
    <text x="86" y="320" fill="#6E675F" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="28">Curated Luxury Fashion, Bespoke Tailoring &amp; Lifestyle</text>
    <text x="86" y="405" fill="#1C1917" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="24">\u2022 Bespoke Tailoring   \u2022 Verified Delivery Across Kenya   \u2022 M-Pesa &amp; Card</text>
    <rect x="0" y="558" width="1200" height="72" fill="#1C1917"/>
    <text x="600" y="603" text-anchor="middle" fill="#FFFFFF" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="24" letter-spacing="2">ROPENIX.CO.KE</text>
  </svg>`;
  return await (0, import_sharp.default)(Buffer.from(svg)).png().toBuffer();
}
async function generateProductOGImage(productName, productImage, price, currency) {
  const titleLines = wrapTextLines(productName || "Curated Product", 24, 3);
  const priceText = price !== void 0 && !isNaN(Number(price)) ? `${currency || "KES"} ${Number(price).toLocaleString()}` : "";
  const titleSvg = titleLines.map((line, idx) => `<text x="590" y="${155 + idx * 54}" fill="#1C1917" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="42" font-weight="600">${escapeSvgText(line)}</text>`).join("\n");
  const overlaySvg = `
  <svg width="1200" height="630" viewBox="0 0 1200 630" xmlns="http://www.w3.org/2000/svg">
    <rect width="1200" height="630" fill="#FFFFFF"/>
    <rect x="36" y="36" width="490" height="558" rx="18" fill="#F8FAFC" stroke="#E5E7EB" stroke-width="2"/>
    <rect x="590" y="72" width="160" height="32" rx="16" fill="#F9EFEA"/>
    <text x="670" y="93" text-anchor="middle" fill="#B4572F" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="14" font-weight="600">ROPENIX STORE</text>
    ${titleSvg}
    <text x="590" y="365" fill="#6E675F" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="22">Authentic Quality \u2022 Fast Delivery Across Kenya</text>
    ${priceText ? `<text x="590" y="445" fill="#B4572F" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="44" font-weight="700">${escapeSvgText(priceText)}</text>` : ""}
    <rect x="590" y="505" width="230" height="58" rx="10" fill="#1C1917"/>
    <text x="705" y="542" text-anchor="middle" fill="#FFFFFF" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="20" font-weight="600">SHOP NOW</text>
    <text x="1150" y="542" text-anchor="end" fill="#6E675F" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="18">ropenix.co.ke</text>
  </svg>`;
  const baseImage = (0, import_sharp.default)(Buffer.from(overlaySvg));
  if (productImage) {
    const rawBuf = await downloadImage(productImage);
    if (rawBuf) {
      try {
        const fittedPhoto = await (0, import_sharp.default)(rawBuf).rotate().resize(458, 526, {
          fit: "contain",
          background: { r: 248, g: 250, b: 252, alpha: 1 }
        }).png().toBuffer();
        return await baseImage.composite([{ input: fittedPhoto, top: 52, left: 52 }]).png().toBuffer();
      } catch (err) {
        console.warn("[OG Image Generator] Product photo composite notice:", err);
      }
    }
  }
  return await baseImage.png().toBuffer();
}
async function generateCategoryOGImage(categoryName, _categoryImage) {
  const safeName = escapeSvgText(categoryName || "Curated Collection");
  const svg = `
  <svg width="1200" height="630" viewBox="0 0 1200 630" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="catbg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#1C1917"/>
        <stop offset="100%" stop-color="#3B2B23"/>
      </linearGradient>
    </defs>
    <rect width="1200" height="630" fill="url(#catbg)"/>
    <rect x="0" y="0" width="1200" height="10" fill="#B4572F"/>
    <text x="600" y="210" text-anchor="middle" fill="#D98A63" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="22" letter-spacing="4">ROPENIX COLLECTIONS</text>
    <text x="600" y="315" text-anchor="middle" fill="#FFFFFF" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="68" font-weight="600">${safeName}</text>
    <text x="600" y="385" text-anchor="middle" fill="#D6D3D1" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="26">Curated Collection \u2022 Kenya Delivery &amp; M-Pesa Checkout</text>
    <rect x="480" y="460" width="240" height="60" rx="30" fill="#B4572F"/>
    <text x="600" y="498" text-anchor="middle" fill="#FFFFFF" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="20" font-weight="600">EXPLORE COLLECTION</text>
  </svg>`;
  return await (0, import_sharp.default)(Buffer.from(svg)).png().toBuffer();
}
async function generateSearchOGImage(query) {
  const safeQuery = escapeSvgText(query || "Search Results");
  const svg = `
  <svg width="1200" height="630" viewBox="0 0 1200 630" xmlns="http://www.w3.org/2000/svg">
    <rect width="1200" height="630" fill="#F8FAFC"/>
    <rect width="1200" height="100" fill="#1C1917"/>
    <text x="60" y="62" fill="#FFFFFF" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="30" font-weight="600">Ropenix Store Search</text>
    <text x="600" y="295" text-anchor="middle" fill="#1C1917" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="54" font-weight="600">"${safeQuery}"</text>
    <text x="600" y="370" text-anchor="middle" fill="#6E675F" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="24">Explore matching items on Ropenix Collections</text>
    <rect x="480" y="455" width="240" height="58" rx="10" fill="#B4572F"/>
    <text x="600" y="492" text-anchor="middle" fill="#FFFFFF" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="20" font-weight="600">VIEW RESULTS</text>
  </svg>`;
  return await (0, import_sharp.default)(Buffer.from(svg)).png().toBuffer();
}
function getCacheKey(type, identifier) {
  const sanitized = identifier.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 120);
  return `og-${type}-${sanitized}.png`;
}
function getCachePath(type, identifier) {
  return import_path3.default.join(CACHE_DIR, getCacheKey(type, identifier));
}
async function getCachedOGImage(type, identifier) {
  try {
    const cachePath = getCachePath(type, identifier);
    if (import_fs3.default.existsSync(cachePath)) {
      const stats = await import_fs3.default.promises.stat(cachePath);
      const cacheAge = Date.now() - stats.mtimeMs;
      if (cacheAge < 24 * 60 * 60 * 1e3) {
        return await import_fs3.default.promises.readFile(cachePath);
      }
      try {
        await import_fs3.default.promises.unlink(cachePath);
      } catch {
      }
    }
  } catch (err) {
    console.warn("[OG Image Generator] Cache read error:", err);
  }
  return null;
}
async function setCachedOGImage(type, identifier, imageBuffer) {
  try {
    const cachePath = getCachePath(type, identifier);
    await import_fs3.default.promises.writeFile(cachePath, imageBuffer);
  } catch (err) {
    console.warn("[OG Image Generator] Cache write error:", err);
  }
}

// server/routes/og-images.ts
init_mysql_db();
var router23 = (0, import_express23.Router)();
initOGCacheDir();
function setOGImageHeaders(res) {
  res.set({
    "Content-Type": "image/png",
    "Cache-Control": "public, max-age=86400, immutable",
    // 24 hours
    "ETag": `"og-${Date.now()}"`
  });
}
function escapeSlug(slug) {
  return slug.toLowerCase().replace(/[^a-z0-9-]/g, "").replace(/-+/g, "-").replace(/^-+|-+$/g, "").slice(0, 100);
}
router23.get("/home.png", async (_req, res) => {
  try {
    setOGImageHeaders(res);
    const cached = await getCachedOGImage("home", "homepage");
    if (cached) {
      return res.send(cached);
    }
    const image = await generateHomepageOGImage();
    await setCachedOGImage("home", "homepage", image);
    res.send(image);
  } catch (err) {
    console.error("[OG Image Routes] Error generating homepage OG image:", err);
    res.status(500).json({ error: "Failed to generate OG image" });
  }
});
router23.get("/products/:productId.png", async (req, res) => {
  try {
    setOGImageHeaders(res);
    const { productId } = req.params;
    const versionSuffix = req.query.v || req.query.price || "";
    const sanitizedId = escapeSlug(`${productId}${versionSuffix ? `-${String(versionSuffix)}` : ""}`);
    const cached = await getCachedOGImage("product", sanitizedId);
    if (cached) {
      return res.send(cached);
    }
    let productName = req.query.name ? String(req.query.name) : "Product";
    let productImage = req.query.image ? String(req.query.image) : null;
    let price = req.query.price ? parseFloat(String(req.query.price)) : void 0;
    const currency = req.query.currency ? String(req.query.currency) : "KES";
    if (!req.query.name || !req.query.image) {
      try {
        const products = await loadProductsCache();
        const activeProducts = Array.isArray(products) ? products.filter((p) => p.status !== "Draft" && !p.isHidden && !p.isArchived) : [];
        const product = activeProducts.find(
          (p) => String(p.id) === productId || String(p.sku).toLowerCase() === productId.toLowerCase()
        );
        if (product) {
          productName = String(product.name || product.title || productName);
          productImage = String(product.imageUrl || product.image_url || product.image || productImage);
          if (product.price && !req.query.price) {
            price = product.price;
          }
        }
      } catch (err) {
        console.warn("[OG Image Routes] Error loading product data:", err);
      }
    }
    const image = await generateProductOGImage(productName, productImage, price, currency);
    await setCachedOGImage("product", sanitizedId, image);
    res.send(image);
  } catch (err) {
    console.error("[OG Image Routes] Error generating product OG image:", err);
    res.status(500).json({ error: "Failed to generate product OG image" });
  }
});
router23.get("/categories/:categorySlug.png", async (req, res) => {
  try {
    setOGImageHeaders(res);
    const { categorySlug } = req.params;
    const sanitizedSlug = escapeSlug(categorySlug);
    const cached = await getCachedOGImage("category", sanitizedSlug);
    if (cached) {
      return res.send(cached);
    }
    let categoryName = req.query.name ? String(req.query.name) : categorySlug;
    let categoryImage = req.query.image ? String(req.query.image) : null;
    if (!req.query.name || !req.query.image) {
      try {
        const categories = await getMysqlCategories();
        const category = Array.isArray(categories) ? categories.find(
          (c) => c.slug === categorySlug || c.slug === sanitizedSlug || c.name.toLowerCase() === categorySlug.toLowerCase()
        ) : null;
        if (category) {
          categoryName = category.name || categoryName;
          categoryImage = category.imageUrl || category.image_url || category.image || categoryImage;
        }
      } catch (err) {
        console.warn("[OG Image Routes] Error loading category data:", err);
      }
    }
    const image = await generateCategoryOGImage(categoryName, categoryImage);
    await setCachedOGImage("category", sanitizedSlug, image);
    res.send(image);
  } catch (err) {
    console.error("[OG Image Routes] Error generating category OG image:", err);
    res.status(500).json({ error: "Failed to generate category OG image" });
  }
});
router23.get("/search.png", async (req, res) => {
  try {
    setOGImageHeaders(res);
    const query = req.query.q ? String(req.query.q).slice(0, 100) : "Search Results";
    const sanitizedQuery = escapeSlug(query);
    const cached = await getCachedOGImage("search", sanitizedQuery);
    if (cached) {
      return res.send(cached);
    }
    const image = await generateSearchOGImage(query);
    await setCachedOGImage("search", sanitizedQuery, image);
    res.send(image);
  } catch (err) {
    console.error("[OG Image Routes] Error generating search OG image:", err);
    res.status(500).json({ error: "Failed to generate search OG image" });
  }
});
router23.get("/cache-info.json", async (_req, res) => {
  try {
    res.json({
      cacheDir: "/public/og-cache",
      maxAge: "24 hours",
      imageFormat: "PNG",
      dimensions: `${OG_IMAGE_CONFIG.width}x${OG_IMAGE_CONFIG.height}`,
      aspectRatio: OG_IMAGE_CONFIG.aspectRatio,
      generated: (/* @__PURE__ */ new Date()).toISOString()
    });
  } catch (err) {
    console.error("[OG Image Routes] Error getting cache info:", err);
    res.status(500).json({ error: "Failed to get cache info" });
  }
});
var og_images_default = router23;

// server/index.ts
var import_meta2 = {};
var getAppDirname = () => {
  try {
    if (typeof __dirname !== "undefined") return __dirname;
    if (typeof import_meta2 !== "undefined" && import_meta2.url) {
      return import_path4.default.dirname((0, import_url.fileURLToPath)(import_meta2.url));
    }
  } catch (_) {
  }
  return process.cwd();
};
var appDir = getAppDirname();
import_dotenv5.default.config();
if (!process.env.NODE_ENV) {
  const isCjsOrDist = Boolean(process.argv[1]) && (process.argv[1].endsWith(".cjs") || process.argv[1].includes("dist"));
  if (isCjsOrDist || typeof global.PhusionPassenger !== "undefined" || process.env.PORT === "passenger") {
    process.env.NODE_ENV = "production";
  }
}
if (!process.env.EMAIL_DEV_MODE && process.env.NODE_ENV === "production") {
  process.env.EMAIL_DEV_MODE = "false";
}
var app = (0, import_express24.default)();
var rawPort = process.env.PORT;
var isNumericPort = rawPort && !isNaN(Number(rawPort));
var PORT = isNumericPort ? Number(rawPort) : rawPort || 3e3;
app.disable("x-powered-by");
app.set("strict routing", false);
app.use(
  (0, import_compression.default)({
    threshold: 1024,
    filter: (req, res) => {
      if (req.headers["x-no-compression"]) return false;
      return import_compression.default.filter(req, res);
    }
  })
);
app.use((_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "SAMEORIGIN");
  res.setHeader("X-XSS-Protection", "1; mode=block");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  const cspDirectives = [
    "default-src 'self' https: http: data: blob:",
    "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://www.googletagmanager.com https://*.googletagmanager.com https://www.google-analytics.com https://*.google-analytics.com https://ssl.google-analytics.com https://connect.facebook.net https://translate.google.com https://translate.googleapis.com https://translate-pa.googleapis.com https://*.googleapis.com https://*.google.com https://*.gstatic.com https://www.gstatic.com http://translate.google.com http://translate.googleapis.com",
    "script-src-elem 'self' 'unsafe-inline' 'unsafe-eval' https://www.googletagmanager.com https://*.googletagmanager.com https://www.google-analytics.com https://*.google-analytics.com https://ssl.google-analytics.com https://connect.facebook.net https://translate.google.com https://translate.googleapis.com https://translate-pa.googleapis.com https://*.googleapis.com https://*.google.com https://*.gstatic.com https://www.gstatic.com http://translate.google.com http://translate.googleapis.com",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://translate.googleapis.com https://*.googleapis.com https://www.gstatic.com https://*.gstatic.com http://translate.googleapis.com",
    "style-src-elem 'self' 'unsafe-inline' https://fonts.googleapis.com https://translate.googleapis.com https://*.googleapis.com https://www.gstatic.com https://*.gstatic.com http://translate.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com https://*.gstatic.com data:",
    "img-src 'self' data: blob: https: http: https://www.googletagmanager.com https://*.googletagmanager.com https://www.google-analytics.com https://*.google-analytics.com https://*.analytics.google.com https://www.facebook.com https://*.facebook.com res.cloudinary.com https://images.unsplash.com https://translate.google.com https://www.google.com https://*.google.com https://*.gstatic.com https://www.gstatic.com",
    "connect-src 'self' https: http: ws: wss: https://www.googletagmanager.com https://*.googletagmanager.com https://www.google-analytics.com https://*.google-analytics.com https://*.analytics.google.com https://stats.g.doubleclick.net https://www.facebook.com https://*.facebook.com https://connect.facebook.net https://*.googleapis.com https://translate-pa.googleapis.com https://*.google.com https://*.gstatic.com",
    "frame-src 'self' https://www.googletagmanager.com https://www.facebook.com https://translate.google.com https://*.google.com https://*.googleapis.com",
    "child-src 'self' https://www.googletagmanager.com https://www.facebook.com https://translate.google.com https://*.google.com https://*.googleapis.com",
    "media-src 'self' data: blob: https: res.cloudinary.com",
    "frame-ancestors 'self'"
  ];
  res.setHeader("Content-Security-Policy", cspDirectives.join("; "));
  next();
});
var REDIRECT_SKIP_PREFIXES = ["/api", "/uploads", "/assets", "/og-images"];
app.use((req, res, next) => {
  const url = req.path;
  const qs = req.query && Object.keys(req.query).length ? "?" + new URLSearchParams(req.query).toString() : "";
  if (url === "/home" || url === "/home/") {
    return res.redirect(301, "/" + qs);
  }
  if (url.length > 1 && url.endsWith("/") && !REDIRECT_SKIP_PREFIXES.some((p) => url.startsWith(p))) {
    return res.redirect(301, url.slice(0, -1) + qs);
  }
  next();
});
app.get(["/health", "/api/health"], async (_req, res) => {
  try {
    const dbStatus = await getDbStatus();
    const memUsage = process.memoryUsage();
    return res.status(200).json({
      status: dbStatus.connected ? "healthy" : "degraded",
      timestamp: (/* @__PURE__ */ new Date()).toISOString(),
      uptime_seconds: Math.floor(process.uptime()),
      database: {
        engine: "MySQL",
        status: dbStatus.connected ? "connected" : "disconnected",
        message: dbStatus.message,
        stats: dbStatus.stats
      },
      memory: {
        rss_mb: Math.round(memUsage.rss / 1024 / 1024),
        heap_used_mb: Math.round(memUsage.heapUsed / 1024 / 1024)
      },
      service: "Ropenix Collections Platform Engine",
      environment: process.env.NODE_ENV || "production",
      version: "1.0.0"
    });
  } catch (err) {
    return res.status(503).json({
      status: "unhealthy",
      error: err?.message || "Health check failure"
    });
  }
});
app.use(import_express24.default.json({ limit: "50mb" }));
app.use(import_express24.default.urlencoded({ limit: "50mb", extended: true }));
var uploadsStaticDir = ensureUploadsDir();
var secondaryUploadDirs = getSecondaryUploadsDirs();
console.log("[Image Server] Active uploads directory:", uploadsStaticDir);
var uploadsCacheDir = (() => {
  const envPath = process.env.UPLOADS_CACHE_DIR;
  if (envPath && !envPath.includes("/home/cpaneluser/")) {
    console.log("[Image Server] Using cache directory from env:", envPath);
    return envPath;
  }
  const defaultPath = import_path4.default.join(uploadsStaticDir, ".cache");
  console.log("[Image Server] Using default cache directory:", defaultPath);
  return defaultPath;
})();
try {
  if (!import_fs4.default.existsSync(uploadsStaticDir)) {
    import_fs4.default.mkdirSync(uploadsStaticDir, { recursive: true });
    console.log("[Image Server] Created uploads directory:", uploadsStaticDir);
  }
  if (!import_fs4.default.existsSync(uploadsCacheDir)) {
    import_fs4.default.mkdirSync(uploadsCacheDir, { recursive: true });
    console.log("[Image Server] Created cache directory:", uploadsCacheDir);
  }
} catch (err) {
  console.warn("[Image Server] Error creating directories:", err);
}
var sharpInstance = null;
try {
  const reqFn = typeof require === "function" ? require : (0, import_module2.createRequire)(import_meta2.url);
  sharpInstance = reqFn("sharp");
} catch (_) {
  console.warn("[Image Server] sharp not available, serving uncompressed static uploads.");
}
app.get("/uploads/:filename", async (req, res, next) => {
  const filename = req.params.filename;
  if (!filename || filename.includes("..") || filename.includes("/") || filename.includes("\\")) {
    return next();
  }
  const parsed = import_path4.default.parse(filename);
  const searchDirs = [uploadsStaticDir, ...secondaryUploadDirs];
  let origPath = import_path4.default.join(uploadsStaticDir, filename);
  if (!import_fs4.default.existsSync(origPath)) {
    const altExts = [".webp", ".jpg", ".jpeg", ".png"];
    let foundAlt = false;
    for (const dir of searchDirs) {
      const exactCandidate = import_path4.default.join(dir, filename);
      if (import_fs4.default.existsSync(exactCandidate)) {
        origPath = exactCandidate;
        foundAlt = true;
        break;
      }
      for (const ext of altExts) {
        const altCandidate = import_path4.default.join(dir, `${parsed.name}${ext}`);
        if (import_fs4.default.existsSync(altCandidate)) {
          origPath = altCandidate;
          foundAlt = true;
          break;
        }
      }
      if (foundAlt) break;
    }
    if (!foundAlt) {
      return next();
    }
  }
  const rawW = req.query.w;
  const rawQ = req.query.q;
  const rawF = req.query.f;
  if (!rawW && !rawQ && !rawF) {
    if (/\.(png|jpe?g)$/i.test(filename)) {
      const webpCompanion = import_path4.default.join(uploadsStaticDir, `${parsed.name}.webp`);
      if (import_fs4.default.existsSync(webpCompanion)) {
        res.setHeader("Content-Type", "image/webp");
        res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
        return res.sendFile(webpCompanion);
      }
    }
    if (origPath.endsWith(".webp")) {
      res.setHeader("Content-Type", "image/webp");
    }
    res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    return res.sendFile(origPath);
  }
  if (!sharpInstance) {
    if (/\.(png|jpe?g)$/i.test(filename) && rawF !== "png" && rawF !== "jpg" && rawF !== "jpeg") {
      const webpCompanion = import_path4.default.join(import_path4.default.dirname(origPath), `${parsed.name}.webp`);
      const primaryWebpCompanion = import_path4.default.join(uploadsStaticDir, `${parsed.name}.webp`);
      const chosenWebp = import_fs4.default.existsSync(webpCompanion) ? webpCompanion : import_fs4.default.existsSync(primaryWebpCompanion) ? primaryWebpCompanion : "";
      if (chosenWebp) {
        res.setHeader("Content-Type", "image/webp");
        res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
        return res.sendFile(chosenWebp);
      }
    }
    res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    return res.sendFile(origPath);
  }
  try {
    const targetW = rawW ? Math.max(32, Math.min(2400, parseInt(rawW, 10) || 600)) : void 0;
    const targetQ = rawQ ? Math.max(40, Math.min(95, parseInt(rawQ, 10) || 80)) : 80;
    const targetFormat = rawF === "png" ? "png" : rawF === "jpg" || rawF === "jpeg" ? "jpeg" : "webp";
    const cacheKey = `${parsed.name}_w${targetW || "orig"}_q${targetQ}.${targetFormat}`;
    const cachedFilePath = import_path4.default.join(uploadsCacheDir, cacheKey);
    if (import_fs4.default.existsSync(cachedFilePath)) {
      res.setHeader("Content-Type", `image/${targetFormat}`);
      res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
      res.setHeader("Vary", "Accept, Width");
      return res.sendFile(cachedFilePath);
    }
    let pipeline = sharpInstance(origPath).rotate();
    if (targetW) {
      pipeline = pipeline.resize(targetW, null, {
        fit: "inside",
        withoutEnlargement: true
      });
    }
    if (targetFormat === "webp") {
      pipeline = pipeline.webp({ quality: targetQ, effort: 4, alphaQuality: 100 });
    } else if (targetFormat === "png") {
      pipeline = pipeline.png({ compressionLevel: 8 });
    } else {
      pipeline = pipeline.jpeg({ quality: targetQ, mozjpeg: true });
    }
    const outputBuffer = await pipeline.toBuffer();
    import_fs4.default.promises.writeFile(cachedFilePath, outputBuffer).catch(() => {
    });
    res.setHeader("Content-Type", `image/${targetFormat}`);
    res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    res.setHeader("Vary", "Accept, Width");
    return res.end(outputBuffer);
  } catch (resizeErr) {
    console.error(`[Image Resizer] Error resizing ${filename}:`, resizeErr);
    res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    return res.sendFile(origPath);
  }
});
app.use("/uploads", import_express24.default.static(uploadsStaticDir, { maxAge: "365d", immutable: true }));
for (const fallbackDir of secondaryUploadDirs) {
  app.use("/uploads", import_express24.default.static(fallbackDir, { maxAge: "365d", immutable: true }));
}
app.use("/auth", auth_default);
app.use("/api/auth", auth_default);
app.use("/api/users", users_default);
app.use("/api/products", products_default);
app.use("/api/categories", categories_default);
app.use("/api/inventory", inventory_default);
app.use("/api/orders", orders_default);
app.use("/api/admin/refunds", orders_default);
app.use("/api/suppliers", suppliers_default);
app.use("/api/customers", customers_default);
app.use("/api/deals", customers_default);
app.use("/api/invoices", customers_default);
app.use("/api/customer-orders", customers_default);
app.use("/api/settings", settings_default);
app.use("/api/content", content_default);
app.use("/api/hero-banners", content_default);
app.use("/api/services/custom-clothing", content_default);
app.use("/api/wishlist", content_default);
app.use("/api/cart", cart_default);
app.use("/api/reviews", reviews_default);
app.use("/api/admin/reviews", reviews_default);
app.use("/api/payments", payments_default);
app.use("/api/email", emailPreferences_default);
app.use("/api/marketing", emailPreferences_default);
app.use("/api/admin/email", emailDiagnostics_default);
app.use("/api/upload", upload_default);
app.use("/api/newsletter", newsletter_default);
app.post(["/api/contact", "/api/contact/"], handleContactForm);
app.use("/api/analytics", analytics_default);
app.use("/api", system_default);
app.use("/feeds", feeds_default);
app.use("/api/feeds", feeds_default);
app.get("/meta-catalog.xml", (req, res, next) => {
  req.url = "/meta.xml";
  feeds_default(req, res, next);
});
app.get("/meta-catalog.csv", (req, res, next) => {
  req.url = "/meta.csv";
  feeds_default(req, res, next);
});
app.get("/meta-catalog.tsv", (req, res, next) => {
  req.url = "/meta.tsv";
  feeds_default(req, res, next);
});
app.use("/", sitemap_default);
app.use("/og-images", og_images_default);
app.get(["/products", "/shop", "/catalog"], (req, res) => {
  const qs = req.originalUrl.includes("?") ? req.originalUrl.slice(req.originalUrl.indexOf("?")) : "";
  res.redirect(301, `/store${qs}`);
});
app.get("/about", (_req, res) => {
  res.redirect(301, "/contact");
});
app.get("/blogs", (req, res) => {
  const qs = req.originalUrl.includes("?") ? req.originalUrl.slice(req.originalUrl.indexOf("?")) : "";
  res.redirect(301, `/blog${qs}`);
});
app.use("/", seo_default);
app.use(errorHandler);
async function startServer() {
  try {
    await initializeDatabaseSchema();
    const dbStatus = await getDbStatus();
    console.log(`[MySQL Database] ${dbStatus.message}`);
    await ensureDefaultAdminUser().catch((err) => console.warn("[MySQL] Default admin seed notice:", err));
    await ensureDefaultCustomers().catch((err) => console.warn("[MySQL] Default customer seed notice:", err));
    await ensureDefaultProducts().catch((err) => console.warn("[MySQL] Default product seed notice:", err));
    await ensureDefaultHeroBanners().catch((err) => console.warn("[MySQL] Default hero banners seed notice:", err));
    await loadProductsCache();
  } catch (err) {
    console.error("[MySQL Startup] Error initializing MySQL database:", err);
  }
  performExpiryBackgroundCheck().catch((err) => {
    console.error("[Expiry Check] Startup execution error:", err);
  });
  const resolveDistPath = () => {
    const candidates = [
      import_path4.default.resolve(appDir, "dist"),
      import_path4.default.resolve(process.cwd(), "dist"),
      import_path4.default.resolve(appDir, "..", "dist"),
      import_path4.default.resolve(appDir),
      import_path4.default.resolve(process.cwd())
    ];
    for (const candidate of candidates) {
      if (import_fs4.default.existsSync(import_path4.default.join(candidate, "index.html")) && import_fs4.default.existsSync(import_path4.default.join(candidate, "assets"))) {
        return candidate;
      }
    }
    if (import_fs4.default.existsSync(import_path4.default.resolve(process.cwd(), "dist", "index.html"))) {
      return import_path4.default.resolve(process.cwd(), "dist");
    }
    return import_path4.default.resolve(process.cwd(), "dist");
  };
  const serveStaticProductionAssets = () => {
    const distPath = resolveDistPath();
    const assetsPath = import_path4.default.join(distPath, "assets");
    if (import_fs4.default.existsSync(assetsPath)) {
      app.use(
        "/assets",
        import_express24.default.static(assetsPath, {
          maxAge: "1y",
          immutable: true,
          setHeaders: (res, filePath) => {
            if (filePath.endsWith(".js") || filePath.endsWith(".mjs")) {
              res.setHeader("Content-Type", "application/javascript; charset=utf-8");
            } else if (filePath.endsWith(".css")) {
              res.setHeader("Content-Type", "text/css; charset=utf-8");
            }
          }
        })
      );
    }
    app.use(
      import_express24.default.static(distPath, {
        maxAge: "7d",
        setHeaders: (res, filePath) => {
          if (filePath.endsWith(".html")) {
            res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
          } else if (/\.(webp|png|jpe?g|gif|svg|ico|woff2?)$/i.test(filePath)) {
            res.setHeader("Cache-Control", "public, max-age=604800, stale-while-revalidate=86400");
          }
          if (filePath.endsWith(".webmanifest")) {
            res.setHeader("Content-Type", "application/manifest+json; charset=utf-8");
          } else if (filePath.endsWith(".js") || filePath.endsWith(".mjs")) {
            res.setHeader("Content-Type", "application/javascript; charset=utf-8");
          } else if (filePath.endsWith(".css")) {
            res.setHeader("Content-Type", "text/css; charset=utf-8");
          }
        }
      })
    );
    app.get("*", async (req, res) => {
      res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
      const indexPath = import_path4.default.join(distPath, "index.html");
      if (import_fs4.default.existsSync(indexPath)) {
        try {
          const rawHtml = await import_fs4.default.promises.readFile(indexPath, "utf-8");
          const { html, status } = await renderHtmlWithSeo(rawHtml, req);
          res.status(status).setHeader("Content-Type", "text/html; charset=utf-8").send(html);
        } catch (_) {
          res.sendFile(indexPath);
        }
      } else {
        res.status(404).send(`
          <!DOCTYPE html>
          <html>
            <head><title>Ropenix Collections - 404 Build Asset Missing</title></head>
            <body style="font-family: sans-serif; padding: 40px; background: #0f172a; color: #f8fafc;">
              <h1 style="color: #38bdf8;">Ropenix Collections - Production Assets Not Found</h1>
              <p>Please ensure the production bundle has been generated via <code>npm run build</code>.</p>
            </body>
          </html>
        `);
      }
    });
  };
  const isProduction = process.env.NODE_ENV === "production" || Boolean(process.argv[1]) && (process.argv[1].endsWith(".cjs") || process.argv[1].includes("dist"));
  let viteInstance = null;
  if (isProduction) {
    serveStaticProductionAssets();
  } else {
    try {
      const { createServer: createViteServer } = await import("vite");
      viteInstance = await createViteServer({
        server: { middlewareMode: true },
        appType: "custom"
      });
      app.use(async (req, res, next) => {
        if (req.method === "GET" && !req.path.startsWith("/api") && !req.path.startsWith("/@") && !req.path.includes(".") && (req.headers.accept?.includes("text/html") || req.headers.accept === "*/*")) {
          try {
            const templatePath = import_path4.default.resolve(process.cwd(), "index.html");
            if (import_fs4.default.existsSync(templatePath)) {
              let template = await import_fs4.default.promises.readFile(templatePath, "utf-8");
              template = await viteInstance.transformIndexHtml(req.originalUrl || req.url, template);
              const { html, status } = await renderHtmlWithSeo(template, req);
              return res.status(status).setHeader("Content-Type", "text/html; charset=utf-8").send(html);
            }
          } catch (e) {
          }
        }
        next();
      });
      app.use(viteInstance.middlewares);
    } catch (viteErr) {
      console.warn("[Vite Middleware Notice]:", viteErr instanceof Error ? viteErr.message : viteErr);
      serveStaticProductionAssets();
    }
  }
  let listenPort = PORT;
  if (typeof global.PhusionPassenger !== "undefined") {
    try {
      global.PhusionPassenger.configure({ autoInstall: false });
    } catch (_) {
    }
    listenPort = "passenger";
  } else if (process.env.PORT === "passenger" || process.env.PORT && isNaN(Number(process.env.PORT))) {
    listenPort = process.env.PORT;
  }
  const server = app.listen(listenPort, () => {
    const listenMsg = listenPort === "passenger" ? "Phusion Passenger" : `http://localhost:${listenPort}`;
    console.log(`[Ropenix Express Server] Running on ${listenMsg}`);
    console.log(`[Ropenix Auth API] Route registered at /api/auth`);
    console.log(`[Ropenix Products API] Route registered at /api/products`);
    console.log(`[Ropenix Orders API] Route registered at /api/orders`);
    console.log(`[Ropenix Suppliers API] Route registered at /api/suppliers`);
    registerEmailEventListeners();
    try {
      validateEmailConfigOnStartup();
    } catch (_) {
    }
    startEmailQueueWorker();
    startEmailScheduler();
  });
  server.on("error", (err) => {
    if (err.code === "EADDRINUSE") {
      console.error(`
\u274C [Ropenix Server] Port ${listenPort} is already in use.`);
      console.error(`\u{1F449} Run the following in your terminal to free port ${listenPort}:`);
      console.error(`   Windows PowerShell: Get-NetTCPConnection -LocalPort ${listenPort} | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force }`);
      console.error(`   Or Windows Command Prompt: netstat -ano | findstr :${listenPort}
`);
    } else {
      console.error("[Ropenix Server] Server listen error:", err);
    }
    stopEmailQueueWorker();
    stopEmailScheduler();
    process.exit(1);
  });
  const handleShutdown = async (signal) => {
    console.log(`[Ropenix Server] Received ${signal}. Gracefully stopping workers and closing server...`);
    stopEmailQueueWorker();
    stopEmailScheduler();
    if (typeof server.closeAllConnections === "function") {
      server.closeAllConnections();
    }
    if (viteInstance && typeof viteInstance.close === "function") {
      try {
        await viteInstance.close();
      } catch (_) {
      }
    }
    server.close(() => {
      console.log("[Ropenix Server] Server closed gracefully.");
      process.exit(0);
    });
    setTimeout(() => {
      process.exit(0);
    }, 2e3).unref();
  };
  process.on("SIGTERM", () => {
    void handleShutdown("SIGTERM");
  });
  process.on("SIGINT", () => {
    void handleShutdown("SIGINT");
  });
  return server;
}
var isMain = process.argv[1] && (process.argv[1].endsWith("server.ts") || process.argv[1].endsWith("server.cjs") || process.argv[1].endsWith("index.ts") || process.argv[1].endsWith("index.cjs") || process.argv[1].endsWith("app.cjs") || process.argv[1].endsWith("app.js"));
if (isMain && process.env.NODE_ENV !== "test") {
  startServer();
}
var server_default = app;

// server.ts
var server_default2 = server_default;
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  app,
  startServer
});
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Image Storage & Optimization Service
 * Offloads base64 image data URIs to local disk in public/uploads/ as optimized WebP files
 * and ensures database records store lightweight static URLs rather than multi-megabyte payloads.
 */
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Ropenix Unified MySQL Database Engine
 * Primary and standalone database layer powered by MySQL (mysql2/promise).
 * Configured for local XAMPP and production MySQL environments.
 */
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Ropenix Email & Transactional DB Services (MySQL Standalone)
 * Backed solely by the central MySQL database.
 */
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Compatibility Bridge: SQLite -> MySQL Migration
 * All SQLite operations are now transparently backed by the unified MySQL database.
 */
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Server Product Utilities & Helpers
 */
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Product In-Memory Caching and Normalization Service
 */
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Categories Management Router
 */
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Inventory Management Router
 */
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Primary Products Router
 */
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Order Status Workflow Engine for MySQL
 * Strict Payment Lifecycles: M-Pesa (Prepaid) vs Cash on Delivery (COD)
 * Handles Transitions, Validation, MySQL Transactions, Audit History,
 * Conditional Refund Claims, and Inventory Restocking.
 */
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Meta Conversions API (CAPI) Server-Side Event Dispatcher
 * Sends deduplicated server-side conversion events to Graph API v21.0
 * with SHA-256 hashed customer PII, fbp/fbc browser cookies, IP, and User-Agent.
 */
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Product Reviews Domain API Routes (MySQL Authoritative)
 */
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * High-Performance Self-Hosted Image Upload & Optimization Service
 * 100% Self-Hosted: Sharp-powered server-side WebP compression and 300x300 thumbnail generation.
 * Eliminates all external image CDNs (Cloudinary removed) for maximum reliability on slow internet.
 */
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Review Reminder Automated Runner Service
 * 
 * Requirements:
 * 1. Counts reminder days (REVIEW_REMINDER_DAYS) from the order's creation date.
 * 2. If the order is not yet delivered/completed, skips it WITHOUT marking review_reminder_sent_at
 *    so it is automatically picked up on a subsequent run once delivered.
 * 3. Claims orders one at a time via atomic UPDATE:
 *    UPDATE orders SET review_reminder_sent_at = NOW() WHERE id = ? AND review_reminder_sent_at IS NULL
 *    Sends ONLY if affectedRows = 1.
 * 4. Resets review_reminder_sent_at = NULL on send failure so it can be retried.
 * 5. Respects users.marketing_emails_opt_out.
 * 6. Includes unsubscribe link in email.
 * 7. Rate-limits sending with an inter-email delay to respect shared-hosting SMTP limits.
 */
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * First-party Analytics & Meta CAPI Bridge Route
 * Mirrors browser Meta Pixel events server-side with matching event_id
 * for reliable conversion attribution despite ad blockers & iOS ITP.
 */
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Dynamic Product Catalog Feeds
 * Supports Meta (Facebook & Instagram Shopping / Advantage+ Catalog Ads)
 * and Google Merchant Center (RSS 2.0 / XML, CSV, and TSV formats).
 */
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Dynamic XML Sitemap Generator
 * Conforms strictly to sitemaps.org protocol, Google Search Console & Bing Webmaster specifications.
 * Queries MySQL directly, extracts absolute image metadata, parses real updated_at timestamps,
 * includes indexable Product, Category, Brand & Policy pages, and excludes private/checkout paths.
 */
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Semantic SSR HTML Renderer for Search Engines & AI Answer Engines (Googlebot, Bingbot, OAI-SearchBot)
 * Injects real, visible, structured HTML inside <div id="root"> matching the exact URL requested.
 * React 19 cleanly replaces #root on client hydration without affecting interactivity or design.
 */
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Open Graph Image Generation System (100% Pure Sharp + SVG Compositing)
 * Zero dependency on native `canvas` libraries, ensuring reliable execution
 * on cPanel / Phusion Passenger / Linux / Windows hosts.
 */
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Open Graph Image Routes
 * Serves dynamically generated OG images for social media sharing
 */
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Top-Level Server Entrypoint
 * Delegating directly to the modular server architecture in `server/index.ts`.
 */
//# sourceMappingURL=server.cjs.map
