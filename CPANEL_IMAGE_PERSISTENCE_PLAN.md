# cPanel Product Image Persistence - Analysis & Migration Plan

**Problem:** Product images stored in `public/uploads/` are deleted when you delete old application files before extracting new deployment ZIP, causing image loss.

**Root Cause:** Current deployment workflow deletes the entire application directory (including `public/uploads/`) before extracting new application version.

**Solution:** Move `public/uploads/` outside the application directory into a persistent location, then configure Node.js to serve and store images from that persistent path.

---

## Part 1: Root Cause Analysis

### Current Setup
```
/home/username/public_html/              ← Your application root
├── dist/
├── node_modules/
├── public/
│   └── uploads/                        ← GETS DELETED during deployment
│       ├── prod_1794710266302_aeb70604.webp
│       ├── prod_1794711234567_def80912.webp
│       └── thumb_prod_*.webp
├── server/
├── src/
└── [other app files]
```

### Deployment Process (Current)
```bash
# Step 5: Delete all old files
rm -rf /home/username/public_html/*

# Step 6: Extract new version
unzip application.zip -d /home/username/public_html/

# RESULT: public/uploads/ is GONE → Images deleted → Database has broken URLs
```

### Image Reference Flow
```
MySQL:                   Server:                      Frontend:
┌──────────────────┐     ┌──────────────────┐         ┌──────────────┐
│ products table   │     │ server/index.ts  │         │ React App    │
│                  │     │ GET /uploads/:.. │         │              │
│ imageUrl:        │────▶│                  │────────▶│ <img src..   │
│ /uploads/        │     │ Serves from:     │         │              │
│ prod_*.webp      │     │ public/uploads/  │         │ Displays ok  │
└──────────────────┘     └──────────────────┘         └──────────────┘
                              ↑
                              │
                         GETS DELETED
                         DURING DEPLOY
```

---

## Part 2: Proposed Solution Architecture

### New Directory Structure (cPanel)

**Keep application ZIP deployments simple — no changes needed there.**

```
/home/username/
├── public_html/                          ← Application (gets replaced on deploy)
│   ├── dist/
│   ├── node_modules/
│   ├── public/                           ← Only static assets (favicon, og-image, etc)
│   │   ├── favicon.ico
│   │   ├── og-image.png
│   │   └── [other static non-upload files]
│   ├── server/
│   ├── src/
│   ├── app.cjs                           ← Entry point
│   └── [config files]
│
└── persistent_uploads/                   ← NEW: Outside app directory
    ├── products/
    │   ├── prod_1794710266302_aeb70604.webp
    │   ├── prod_1794711234567_def80912.webp
    │   └── thumb_prod_*.webp
    └── .cache/                           ← Resized image cache
        └── [cached variants]
```

### Key Benefits

1. ✅ **Survives Deployments** — `persistent_uploads/` never touched during ZIP deployment
2. ✅ **Simple Workflow** — No changes to your ZIP deployment process
3. ✅ **Environment Variable Configuration** — `UPLOADS_DIR` env var points to persistent path
4. ✅ **Backward Compatible** — Existing image URLs in database still work
5. ✅ **Easy Symlink Fallback** — Can optionally create symlink for local dev

---

## Part 3: Implementation Steps

### Step 1: Update Environment Configuration

**Create `.env.production` (or update `.env` for cPanel):**

```bash
# Production cPanel paths
UPLOADS_DIR="/home/username/persistent_uploads"
UPLOADS_CACHE_DIR="/home/username/persistent_uploads/.cache"

# Keep existing configs
DB_HOST="127.0.0.1"
DB_NAME="ropenix"
# ... rest of .env
```

**For local development (optional symlink):**

```bash
# Create symlink so local dev also uses persistent path (not needed if using public/uploads)
mkdir -p ../persistent_uploads
ln -s ../persistent_uploads public/uploads
```

### Step 2: Modify Image Storage Service

**File: `src/lib/image-storage.ts`** — Update to use environment variable:

```typescript
// OLD (line 17)
const UPLOADS_DIR = path.resolve(process.cwd(), 'public', 'uploads');

// NEW
const UPLOADS_DIR = (() => {
  const envPath = process.env.UPLOADS_DIR;
  if (envPath && path.isAbsolute(envPath)) {
    // Production: Use absolute path from env
    return envPath;
  }
  // Development: Use default public/uploads
  return path.resolve(process.cwd(), 'public', 'uploads');
})();
```

### Step 3: Modify Server Image Serving Configuration

**File: `server/index.ts`** — Update upload directory paths (lines 148-249):

```typescript
// OLD (line 150)
const uploadsStaticDir = path.resolve(process.cwd(), 'public', 'uploads');
const uploadsCacheDir = path.join(uploadsStaticDir, '.cache');

// NEW
const uploadsStaticDir = (() => {
  const envPath = process.env.UPLOADS_DIR;
  if (envPath && path.isAbsolute(envPath)) {
    return envPath;
  }
  return path.resolve(process.cwd(), 'public', 'uploads');
})();

const uploadsCacheDir = process.env.UPLOADS_CACHE_DIR 
  ? process.env.UPLOADS_CACHE_DIR
  : path.join(uploadsStaticDir, '.cache');
```

**Ensure directories exist on startup:**

```typescript
// Already exists (line 152-159), verify it's still there:
try {
  if (!fs.existsSync(uploadsStaticDir)) {
    fs.mkdirSync(uploadsStaticDir, { recursive: true });
  }
  if (!fs.existsSync(uploadsCacheDir)) {
    fs.mkdirSync(uploadsCacheDir, { recursive: true });
  }
} catch (_) {}
```

### Step 4: Migrate Existing Images

**On your cPanel server, run this migration script:**

```bash
#!/bin/bash
# migrate-uploads.sh

# 1. Create persistent directory
mkdir -p /home/username/persistent_uploads
mkdir -p /home/username/persistent_uploads/.cache

# 2. If existing images exist in public/uploads, move them
if [ -d "/home/username/public_html/public/uploads" ]; then
    cp -r /home/username/public_html/public/uploads/* \
        /home/username/persistent_uploads/ 2>/dev/null || true
    echo "✓ Migrated existing uploads from public/uploads/"
fi

# 3. Set correct permissions (let Node.js app write)
chmod -R 755 /home/username/persistent_uploads
chmod 755 /home/username/persistent_uploads/.cache

# 4. Verify
ls -la /home/username/persistent_uploads/
echo "✓ Migration complete"
```

---

## Part 4: Updated Deployment Workflow

Your manual deployment process remains EXACTLY THE SAME, but now it's safe:

```bash
# 1. Make changes to code
# 2. Run production build
npm run build

# 3. ZIP the application
zip -r application.zip dist/ node_modules/ server/ src/ \
    app.cjs package.json tsconfig.json vite.config.ts index.html

# 4. Upload ZIP to cPanel via web interface
# 5. SSH into server and run:
cd /home/username/public_html
rm -rf *                              # Delete old application files
unzip ~/application.zip -d ./         # Extract new version
npm install                           # Update node_modules if needed (optional)
pm2 restart app                       # Restart Node.js app

# IMPORTANT: persistent_uploads/ is never touched!
# Your images remain intact
```

---

## Part 5: Safe Migration Checklist

Before implementing, complete these steps:

### Pre-Migration (Backup)
- [ ] SSH into cPanel server
- [ ] Create backup: `tar -czf ~/uploads-backup-$(date +%Y%m%d).tar.gz /home/username/public_html/public/uploads/`
- [ ] Verify backup size: `du -sh ~/uploads-backup-*.tar.gz`
- [ ] Keep backup for 30 days (minimum)

### Create Persistent Directory
- [ ] `mkdir -p /home/username/persistent_uploads`
- [ ] `mkdir -p /home/username/persistent_uploads/.cache`
- [ ] `chmod 755 /home/username/persistent_uploads`

### Migrate Existing Images (if any)
- [ ] `cp -r /home/username/public_html/public/uploads/* /home/username/persistent_uploads/`
- [ ] `ls /home/username/persistent_uploads/ | wc -l` (count files)
- [ ] Verify images display correctly on website (refresh in browser)

### Update Configuration
- [ ] Edit `.env` or `.env.production` with `UPLOADS_DIR=/home/username/persistent_uploads`
- [ ] Commit changes to git
- [ ] Run `npm run build` locally
- [ ] Test locally: upload new product image, verify it goes to correct location

### Deploy Updated Application
- [ ] ZIP updated application code
- [ ] Upload to cPanel
- [ ] Run deployment commands (rm -rf *, unzip, restart)
- [ ] Test: visit product page, verify images still display
- [ ] Test: upload new product image via admin, verify it's saved to persistent_uploads

### Verify Persistence
- [ ] Delete application directory: `rm -rf /home/username/public_html/public/uploads/`
- [ ] Verify images still exist: `ls /home/username/persistent_uploads/ | head -20`
- [ ] Visit website, verify old product images still display
- [ ] Delete application: `rm -rf /home/username/public_html/*`
- [ ] Extract new ZIP: `unzip ~/application.zip -d /home/username/public_html/`
- [ ] Restart app: `pm2 restart app`
- [ ] Visit website again, verify images STILL display (this is the key test!)

---

## Part 6: Database No Changes Required

**Good news:** Your MySQL database needs NO schema changes.

✅ Existing image URLs like `/uploads/prod_1794710266302_aeb70604.webp` continue working  
✅ Database columns (`imageUrl`, `images`) remain unchanged  
✅ No data migration needed  
✅ Existing products continue to reference images correctly

---

## Part 7: Code Changes Summary

### Files to Modify

#### 1. `.env` (or `.env.production`)
```diff
+ UPLOADS_DIR="/home/username/persistent_uploads"
+ UPLOADS_CACHE_DIR="/home/username/persistent_uploads/.cache"
```

#### 2. `src/lib/image-storage.ts` (lines 17-23)
```diff
- const UPLOADS_DIR = path.resolve(process.cwd(), 'public', 'uploads');

+ const UPLOADS_DIR = (() => {
+   const envPath = process.env.UPLOADS_DIR;
+   if (envPath && path.isAbsolute(envPath)) {
+     return envPath;
+   }
+   return path.resolve(process.cwd(), 'public', 'uploads');
+ })();
```

#### 3. `server/index.ts` (lines 150-159)
```diff
- const uploadsStaticDir = path.resolve(process.cwd(), 'public', 'uploads');
- const uploadsCacheDir = path.join(uploadsStaticDir, '.cache');

+ const uploadsStaticDir = (() => {
+   const envPath = process.env.UPLOADS_DIR;
+   if (envPath && path.isAbsolute(envPath)) {
+     return envPath;
+   }
+   return path.resolve(process.cwd(), 'public', 'uploads');
+ })();
+
+ const uploadsCacheDir = process.env.UPLOADS_CACHE_DIR 
+   ? process.env.UPLOADS_CACHE_DIR
+   : path.join(uploadsStaticDir, '.cache');
```

#### 4. `.env.example` (for documentation)
```diff
+ # ==========================================
+ # Upload Storage Configuration (cPanel)
+ # ==========================================
+ # On cPanel, use absolute path outside application directory
+ # On local/dev, omit to use default public/uploads/
+ UPLOADS_DIR="/home/username/persistent_uploads"
+ UPLOADS_CACHE_DIR="/home/username/persistent_uploads/.cache"
```

### No Changes Needed
- ✅ Database schema (`src/lib/mysql-db.ts`) — no changes
- ✅ Upload routes (`server/routes/upload.ts`) — calls `ensureUploadsDir()` which respects new path
- ✅ Frontend components — image URLs remain `/uploads/...`
- ✅ Image serving logic (`server/index.ts` lines 169-249) — works with new path

---

## Part 8: Fallback: Symlink Alternative (Optional)

If you prefer NOT to use environment variables, you can use a symlink (simpler but less flexible):

```bash
# On cPanel server (one-time setup)
mkdir -p /home/username/persistent_uploads
mkdir -p /home/username/persistent_uploads/.cache

# After extracting ZIP
cd /home/username/public_html
rm public/uploads
ln -s /home/username/persistent_uploads public/uploads

# Now public/uploads points to persistent location
# Survives all deployments
```

**Pros:** No code changes needed, works with existing code  
**Cons:** Symlink may break if filesystem permissions change, less explicit

**Recommendation:** Use environment variables (more reliable, clearer for future developers).

---

## Part 9: Testing Plan

### Test 1: Existing Images Survive Deployment
```bash
# On cPanel
cd /home/username/public_html

# Count current images
ls public/uploads/ 2>/dev/null | wc -l      # Should show > 0

# Simulate deployment
rm -rf *
unzip ~/application.zip -d ./

# Check images still exist
ls /home/username/persistent_uploads/ | wc -l  # Should show SAME count

# Verify website
curl https://ropenix.co.ke/store?product=1 | grep /uploads/  # Should find image URL
```

### Test 2: New Images Go to Persistent Location
```bash
# Upload via admin dashboard
# Curl product upload API
curl -X POST https://ropenix.co.ke/api/upload \
  -H "Content-Type: application/json" \
  -d '{"image":"data:image/jpeg;base64,...","prefix":"prod"}'

# Response should include URL like: /uploads/prod_1794710266302_aeb70604.webp

# Verify file exists in persistent location
ls /home/username/persistent_uploads/prod_1794710266302_aeb70604.webp
# Should exist ✓
```

### Test 3: Dynamic Image Resizing Still Works
```bash
# Request resized image
curl https://ropenix.co.ke/uploads/prod_1794710266302_aeb70604.webp?w=300&q=80

# Should return resized image (200 OK)
# Cached version should exist in persistent .cache directory
ls /home/username/persistent_uploads/.cache/ | grep -E "w300|q80"
```

### Test 4: Old Images Still Accessible with New Code
```bash
# After migration but BEFORE code deployment
# Verify old image URLs still work
curl https://ropenix.co.ke/uploads/prod_OLD_IMAGE.webp
# Should return 200 OK

# After code deployment with new UPLOADS_DIR env var
# Same URLs should still work
curl https://ropenix.co.ke/uploads/prod_OLD_IMAGE.webp
# Should still return 200 OK ✓
```

---

## Part 10: Troubleshooting

### Images 404 after deployment
**Cause:** `UPLOADS_DIR` env var not set on cPanel  
**Fix:** Verify `.env` file contains correct `UPLOADS_DIR` path:
```bash
grep UPLOADS_DIR /home/username/public_html/.env
# Should show: UPLOADS_DIR="/home/username/persistent_uploads"
```

### Permission denied when saving images
**Cause:** Directory permissions too restrictive  
**Fix:**
```bash
chmod 755 /home/username/persistent_uploads
chmod 755 /home/username/persistent_uploads/.cache
# Or allow Node.js app user (usually nobody or www-data):
chown -R nobody:nobody /home/username/persistent_uploads
```

### Image URLs are relative (missing domain)
**Expected:** This is normal. Frontend constructs full URLs using `window.location.origin`  
**Check:** Image src should be `/uploads/prod_...webp` (relative), not `http://...` (absolute)

### Symlink permission error
```bash
# If using symlink approach and getting permission errors
# Recreate symlink with absolute path
cd /home/username/public_html
rm public/uploads
ln -s /home/username/persistent_uploads ./public/uploads

# Verify
ls -la public/ | grep uploads
# Should show: uploads -> /home/username/persistent_uploads
```

---

## Part 11: Maintenance & Monitoring

### Regular Tasks

**Daily:** None required (automatic)

**Weekly:** Monitor disk space
```bash
du -sh /home/username/persistent_uploads/
# If over 10GB, consider cleanup of old images
find /home/username/persistent_uploads/ -mtime +90 -type f -delete  # Delete files > 90 days old
```

**Monthly:** Backup
```bash
tar -czf ~/uploads-backup-$(date +%Y%m).tar.gz \
  /home/username/persistent_uploads/
# Store offsite
```

### Logging

Add debug logging to verify path being used:

**In `src/lib/image-storage.ts`:**
```typescript
console.log('[Image Storage] Using uploads directory:', UPLOADS_DIR);
```

**In `server/index.ts`:**
```typescript
console.log('[Image Server] Serving uploads from:', uploadsStaticDir);
```

After deployment, check logs:
```bash
pm2 logs app | grep "Image Storage\|Image Server"
# Should show correct persistent path
```

---

## Summary

| Aspect | Before | After |
|--------|--------|-------|
| **Image Storage** | `public/uploads/` (gets deleted) | `/home/username/persistent_uploads/` (survives) |
| **Deployment Risk** | ⚠️ High (images lost) | ✅ Safe (images persisted) |
| **Code Changes** | None needed | 2 files, 3 small updates |
| **Database Changes** | N/A | None required |
| **Downtime** | None | None |
| **Backward Compatibility** | N/A | ✅ 100% (existing URLs work) |
| **Configuration** | Simple | Simple (env var only) |

---

## Next Steps

1. ✅ **Backup existing images** (run on cPanel): `tar -czf ~/uploads-backup-$(date +%Y%m%d).tar.gz /home/username/public_html/public/uploads/`
2. ✅ **Create persistent directory** (run on cPanel): `mkdir -p /home/username/persistent_uploads`
3. ✅ **Apply code changes** (locally): Update `src/lib/image-storage.ts`, `server/index.ts`, `.env`
4. ✅ **Test locally** (dev machine): Verify upload still works, images go to `public/uploads/`
5. ✅ **Deploy to cPanel**: Build, ZIP, upload, extract as usual
6. ✅ **Configure on cPanel**: Add `UPLOADS_DIR` to `.env` file
7. ✅ **Verify**: Test image persistence after deployment
8. ✅ **Monitor**: Check logs for any issues in first week

Ready to implement? See **Implementation Instructions** below.
