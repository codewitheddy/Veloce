# cPanel Image Persistence - Visual Guide

**Diagrams and visual explanations of the solution.**

---

## Problem: Current State (Images Lost on Deploy)

```
BEFORE DEPLOYMENT
─────────────────────────────────────────────────────────

/home/username/
└── public_html/
    ├── dist/
    ├── server/
    ├── public/
    │   └── uploads/
    │       ├── prod_1794710266302_aeb70604.webp     ← Product images
    │       ├── prod_1794711234567_def80912.webp
    │       └── thumb_*.webp
    ├── app.cjs
    └── [other files]

MySQL Database:
  products.imageUrl = "/uploads/prod_1794710266302_aeb70604.webp"
                      ↓
                      Points to file above ✓


DEPLOYMENT PROCESS (THE PROBLEM)
─────────────────────────────────────────────────────────

1. rm -rf /home/username/public_html/*
   
   BOOM! 💥 All files deleted including uploads/
   
2. unzip application.zip -d /home/username/public_html/


AFTER DEPLOYMENT
─────────────────────────────────────────────────────────

/home/username/
└── public_html/
    ├── dist/
    ├── server/
    ├── public/
    │   └── uploads/              ← EMPTY! Just created from ZIP
    │       ├── (empty)
    │       └── [no product images]
    ├── app.cjs
    └── [other files]

MySQL Database (unchanged):
  products.imageUrl = "/uploads/prod_1794710266302_aeb70604.webp"
                      ↓
                      FILE DOESN'T EXIST! ✗ 404 ERROR
```

---

## Solution: New Architecture (Images Persist)

```
BEFORE DEPLOYMENT
─────────────────────────────────────────────────────────

/home/username/
├── public_html/                      ← Application (gets deleted)
│   ├── dist/
│   ├── server/
│   ├── public/
│   │   ├── favicon.ico
│   │   └── og-image.png              ← Only static non-upload assets
│   ├── app.cjs
│   └── .env (with UPLOADS_DIR set)
│
└── persistent_uploads/               ← NEW: Safe from deletion!
    ├── prod_1794710266302_aeb70604.webp
    ├── prod_1794711234567_def80912.webp
    └── thumb_*.webp


DEPLOYMENT PROCESS (NOW SAFE!)
─────────────────────────────────────────────────────────

1. rm -rf /home/username/public_html/*
   
   ✓ Application files deleted
   ✓ persistent_uploads/ is OUTSIDE, so it's SAFE!
   
2. unzip application.zip -d /home/username/public_html/

   ✓ New app extracted
   ✓ persistent_uploads/ still exists!


AFTER DEPLOYMENT
─────────────────────────────────────────────────────────

/home/username/
├── public_html/                      ← Fresh new application
│   ├── dist/                         ← New build
│   ├── server/                       ← New code
│   ├── public/
│   │   ├── favicon.ico               ← New static assets
│   │   └── og-image.png
│   ├── app.cjs
│   └── .env (with UPLOADS_DIR set)   ← Configured to point outside
│
└── persistent_uploads/               ← STILL HERE! 🎉
    ├── prod_1794710266302_aeb70604.webp  ← OLD images safe!
    ├── prod_1794711234567_def80912.webp
    └── thumb_*.webp


ENVIRONMENT CONFIGURATION
─────────────────────────────────────────────────────────

~/.env file contains:
  UPLOADS_DIR="/home/username/persistent_uploads"


APPLICATION STARTUP FLOW
─────────────────────────────────────────────────────────

1. Node.js starts
   
2. src/lib/image-storage.ts loads:
   const UPLOADS_DIR = process.env.UPLOADS_DIR;  // "/home/username/persistent_uploads"
   
3. server/index.ts configures image serving:
   const uploadsStaticDir = process.env.UPLOADS_DIR;  // "/home/username/persistent_uploads"
   
4. App logs startup messages:
   [Image Storage] Using persistent uploads directory: /home/username/persistent_uploads
   [Image Server] Using persistent uploads directory: /home/username/persistent_uploads
   
5. Image requests served from persistent location
   GET /uploads/prod_1794710266302_aeb70604.webp
   → Returns file from /home/username/persistent_uploads/prod_1794710266302_aeb70604.webp
   → Browser displays image ✓
```

---

## Request Flow: Image Upload & Display

### New Image Upload

```
Admin Dashboard
     │
     │ 1. User selects image file
     │
     ▼
React Component (ProductImageUpload)
     │
     │ 2. Convert file to base64 data URI
     │
     ▼
POST /api/upload
  {
    image: "data:image/jpeg;base64,...",
    prefix: "prod"
  }
     │
     │ 3. Server receives base64
     │
     ▼
server/routes/upload.ts
     │
     │ 4. Sharp compresses to WebP
     │
     ▼
src/lib/image-storage.ts::saveBase64ImageToDisk()
     │
     │ 5. UPLOADS_DIR env var checked:
     │    process.env.UPLOADS_DIR = "/home/username/persistent_uploads"
     │
     ▼
Saves file to:
  /home/username/persistent_uploads/prod_1794710266302_aeb70604.webp
     │
     │ 6. Returns URL to frontend
     │
     ▼
Response:
  {
    success: true,
    url: "/uploads/prod_1794710266302_aeb70604.webp"
  }
     │
     │ 7. Database updated with URL
     │
     ▼
MySQL products table:
  imageUrl = "/uploads/prod_1794710266302_aeb70604.webp"
```

### Image Display

```
User visits product page
     │
     │ 1. Browser requests: https://ropenix.co.ke/store?product=1
     │
     ▼
server/routes/seo.ts
     │
     │ 2. Fetches product from MySQL
     │    imageUrl = "/uploads/prod_1794710266302_aeb70604.webp"
     │
     ▼
React renders:
  <img src="/uploads/prod_1794710266302_aeb70604.webp" />
     │
     │ 3. Browser requests: GET /uploads/prod_1794710266302_aeb70604.webp
     │
     ▼
server/index.ts (image serving endpoint)
     │
     │ 4. UPLOADS_DIR env var checked:
     │    const uploadsStaticDir = process.env.UPLOADS_DIR
     │    = "/home/username/persistent_uploads"
     │
     ▼
Serves file from:
  /home/username/persistent_uploads/prod_1794710266302_aeb70604.webp
     │
     │ 5. Sets caching headers (1-year immutable)
     │
     ▼
Browser receives image
     │
     │ 6. Displays in <img> tag
     │
     ▼
Product page loads with image ✓
```

---

## Environment Variable Resolution

```
Application Startup
     │
     ▼
Check process.env.UPLOADS_DIR
     │
     ├─→ Env var SET + is absolute path?
     │        │
     │        ▼
     │   Use persistent path
     │   "/home/username/persistent_uploads"
     │        │
     │        └──→ Logs: "[Image Storage] Using persistent uploads directory from env: ..."
     │
     └─→ Env var NOT SET or relative?
              │
              ▼
         Use default path
         "public/uploads"
              │
              └──→ Logs: "[Image Storage] Using default uploads directory: ..."


For Production (cPanel):
  Set in ~/.env:
    UPLOADS_DIR="/home/username/persistent_uploads"
         ↓
    App uses persistent location ✓

For Development (Local):
  .env unset (or commented out)
         ↓
    App uses public/uploads ✓
```

---

## Deployment Timeline

```
Day 0 (Today)
─────────────────────────────────────────────────────────
  ✓ Review documentation
  ✓ Run: npm run build (verify no errors)
  ✓ Understand new deployment workflow


Day 1 (Preparation)
─────────────────────────────────────────────────────────
  ✓ Create backup of current images
    tar -czf ~/backups/uploads-backup-$(date +%Y%m%d).tar.gz ...
  
  ✓ Create persistent directory
    mkdir -p ~/persistent_uploads
  
  ✓ Migrate existing images (if any)
    cp -r ~/public_html/public/uploads/* ~/persistent_uploads/
  
  ✓ Build & prepare deployment ZIP
    npm run build
    zip -r app-$(date +%Y%m%d).zip ...


Day 2 (Deployment)
─────────────────────────────────────────────────────────
  ✓ Upload ZIP to cPanel
  
  ✓ Delete old application
    cd ~/public_html && rm -rf *
  
  ✓ Verify persistent_uploads still exists
    ls ~/persistent_uploads/ | head -5
  
  ✓ Extract new ZIP
    unzip ~/app-*.zip -d ./
  
  ✓ Configure .env
    nano .env
    UPLOADS_DIR="/home/username/persistent_uploads"
    (Ctrl+O, Enter, Ctrl+X)
  
  ✓ Restart application
    pm2 restart app
  
  ✓ Wait and monitor logs
    pm2 logs app | grep "Image Storage\|Image Server"


Day 2 Evening (Verification)
─────────────────────────────────────────────────────────
  ✓ Verify existing images display
  ✓ Verify new image upload works
  ✓ Check persistent_uploads directory
  ✓ Test dynamic image resizing
  ✓ Monitor for 24 hours


Day 3+ (Monitoring)
─────────────────────────────────────────────────────────
  ✓ Continue monitoring logs
  ✓ Test real user uploads
  ✓ Plan next deployment cycle
  ✓ Schedule regular backups
```

---

## Code Change Impact Map

```
Request Flow:
─────────────────────────────────────────────────────────

POST /api/upload (image upload)
  ↓
  server/routes/upload.ts (unchanged)
  ├→ Calls: saveBase64ImageToDisk()
  │
  └→ src/lib/image-storage.ts ⭐ CHANGED
     ├→ Checks: process.env.UPLOADS_DIR
     ├→ Fallback: public/uploads
     └→ Saves: file to configured path


GET /uploads/:filename (image serving)
  ↓
  server/index.ts ⭐ CHANGED
  ├→ Checks: process.env.UPLOADS_DIR
  ├→ Fallback: public/uploads
  └→ Serves: file from configured path


Database (unchanged):
  ├→ imageUrl: still stores "/uploads/prod_*.webp"
  ├→ No schema changes
  ├→ No data migration
  └→ All URLs remain valid


Frontend (unchanged):
  ├→ <img src="/uploads/prod_*.webp" />
  ├→ No URL format changes
  ├→ No React component changes
  └→ All existing images continue working
```

---

## Directory Structure Comparison

### Before (Problematic)

```
/home/username/public_html/        ← ENTIRE DIR DELETED ON DEPLOY
├── dist/                          ← NEW build goes here
├── public/
│   └── uploads/                   ← Product images DELETED! 💥
│       └── prod_1794710266302_aeb70604.webp
└── app.cjs


Result: Images lost ✗
```

### After (Safe)

```
/home/username/
├── public_html/                   ← GETS DELETED, then replaced
│   ├── dist/                      ← NEW build
│   ├── public/
│   │   ├── favicon.ico            ← Regenerated by build
│   │   └── og-image.png           ← Regenerated by build
│   ├── app.cjs
│   └── .env (UPLOADS_DIR set)
│
└── persistent_uploads/            ← NEVER TOUCHED! 🎉
    ├── prod_1794710266302_aeb70604.webp  ← Survives deploys
    ├── prod_1794711234567_def80912.webp
    └── thumb_*.webp


Result: Images safe, deployments easy ✓
```

---

## Environment Variable Hierarchy

```
START: Need to configure UPLOADS_DIR
     │
     ▼
IS THIS LOCAL DEVELOPMENT?
     │
     ├─ YES (node_modules exists locally)
     │       └─ Leave UPLOADS_DIR unset
     │          Use default: public/uploads
     │          Safe to delete/recreate during builds
     │
     └─ NO (This is production on cPanel)
            │
            ▼
        SET UPLOADS_DIR in .env
            │
            └─ UPLOADS_DIR="/home/USERNAME/persistent_uploads"
               Replace USERNAME with actual cPanel username


Finding your cPanel username:
  pwd | grep -o '/home/[^/]*' | cut -d'/' -f3
  
  or
  
  echo $HOME | awk -F'/' '{print $3}'
```

---

## Troubleshooting Decision Tree

```
START: Images missing after deployment
     │
     ▼
Check 1: Is .env UPLOADS_DIR configured?
     │
     ├─ NO  → Edit .env, add UPLOADS_DIR="/home/username/persistent_uploads"
     │        Restart app: pm2 restart app
     │
     └─ YES → Check 2
     
Check 2: Does persistent directory exist?
     │
     ├─ NO  → Create: mkdir -p /home/username/persistent_uploads
     │        Migrate: cp -r ~/public_html/public/uploads/* ~/persistent_uploads/
     │        Restart app
     │
     └─ YES → Check 3
     
Check 3: Are files in persistent directory?
     │
     ├─ NO  → Restore from backup:
     │        tar -xzf ~/backups/uploads-*.tar.gz -C ~/
     │        Restart app
     │
     └─ YES → Check 4
     
Check 4: Can app read the files?
     │
     ├─ NO  → Fix permissions:
     │        chmod 755 ~/persistent_uploads
     │        chmod 644 ~/persistent_uploads/prod_*
     │        Restart app
     │
     └─ YES → Check 5
     
Check 5: Is app using correct path?
     │
     ├─ Check logs: pm2 logs app | grep "Image Storage\|Image Server"
     ├─ Should show: "[Image Storage] Using persistent uploads directory from UPLOADS_DIR env"
     │
     └─ If not → Review .env UPLOADS_DIR path
                  Verify path is absolute (starts with /)
                  Verify path exists and has files


RESULT: Image display restored ✓
```

---

## Success Verification Flowchart

```
START: Deployed new version
     │
     ▼
STEP 1: Check application started
  Command: pm2 status | grep app
  Expected: Shows "app" with status "online"
  Problem? → Check logs: pm2 logs app | tail -50
     │
     ✓ OK → Continue to STEP 2
     │
     ✗ FAIL → Check UPLOADS_DIR exists, fix, restart
     │

STEP 2: Check app sees correct path
  Command: pm2 logs app | grep "Image"
  Expected: Shows "Using persistent uploads directory from UPLOADS_DIR env"
  Problem? → Check .env UPLOADS_DIR value
     │
     ✓ OK → Continue to STEP 3
     │
     ✗ FAIL → Edit .env, restart app
     │

STEP 3: Check persistent directory has files
  Command: ls ~/persistent_uploads/prod_* | wc -l
  Expected: Shows > 0 (at least 1 file)
  Problem? → Restore from backup
     │
     ✓ OK → Continue to STEP 4
     │
     ✗ FAIL → Migrate images from backup
     │

STEP 4: Check existing images display
  Command: curl https://ropenix.co.ke/store | grep -c /uploads/prod
  Expected: Shows > 0 (finds image URLs)
  Problem? → Check database still has URLs
     │
     ✓ OK → Continue to STEP 5
     │
     ✗ FAIL → Verify image URLs in database
     │

STEP 5: Test new image upload
  Action: Upload image via admin dashboard
  Expected: Image appears in product, file in persistent_uploads
  Problem? → Check app has write permissions
     │
     ✓ OK → Continue to STEP 6
     │
     ✗ FAIL → Fix directory permissions: chmod 755
     │

STEP 6: Final verification
  Action: Visit https://ropenix.co.ke in browser
  Expected: All product images display, no 404s, no console errors
  Problem? → Check browser console (F12)
     │
     ✓ OK → DEPLOYMENT SUCCESSFUL! 🎉
     │
     ✗ FAIL → Check specific error in console, investigate


RESULT: Images persisting across deployments ✓
```

---

## One-Minute Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                    PROBLEM SOLVED                               │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  BEFORE:  Images lost on every ZIP deployment                  │
│           public/uploads/ inside app directory                 │
│           Deleted during deployment                            │
│                                                                 │
│  SOLUTION: Move uploads outside application directory          │
│            Use environment variable: UPLOADS_DIR               │
│            Survives all deployments                            │
│                                                                 │
│  AFTER:   Images never lost                                    │
│           Safe manual deployments                              │
│           Zero downtime                                        │
│           No database changes                                  │
│                                                                 │
├─────────────────────────────────────────────────────────────────┤
│  IMPLEMENTATION: 2 code files + 1 env var configuration         │
│  BUILD STATUS:   ✅ Passes (Exit Code 0)                       │
│  DATABASE:       ✅ No changes needed                           │
│  BACKWARD COMPAT: ✅ 100% maintained                            │
│  TIME TO DEPLOY: ~1 hour (spread over 2 days)                 │
│  RISK LEVEL:     🟢 LOW (environment variable only)            │
│  ROLLBACK:       ✅ Possible at any time                        │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

---

## Quick Visual Summary

```
Your Current Workflow:
  Deploy ZIP → Delete app → Extract ZIP → 💥 Images gone → Reupload images

New Workflow:
  Deploy ZIP → Delete app → Extract ZIP → ✅ Images still here! 🎉


What Changed:
  Code:     2 files (image-storage.ts, server/index.ts)
  Config:   1 environment variable (UPLOADS_DIR)
  Database: 0 changes
  Risk:     Minimal (env var only, fallback to default)


Impact:
  Upside:   Images never lost, safe deployments
  Downside: None (100% backward compatible)
```
