# cPanel Image Persistence - Implementation Steps

**Complete guide to implement the image persistence solution on your cPanel server.**

---

## Quick Summary

| Step | Location | Action | Time |
|------|----------|--------|------|
| 1 | Local | Update code 2 files | 5 min |
| 2 | Local | Test locally | 5 min |
| 3 | Local | Build & ZIP | 10 min |
| 4 | cPanel | Backup existing images | 10 min |
| 5 | cPanel | Create persistent directory | 2 min |
| 6 | cPanel | Deploy new ZIP | 10 min |
| 7 | cPanel | Configure environment | 5 min |
| 8 | Both | Verify & test | 10 min |

---

## Phase 1: Local Development (Your Machine)

### Step 1a: Code Changes Already Applied ✅

The following changes have been made to your codebase:

**File: `src/lib/image-storage.ts`** (lines 14-29)
- Added environment variable support for `UPLOADS_DIR`
- Falls back to `public/uploads/` for local development
- Logs which directory is being used

**File: `server/index.ts`** (lines 148-184)
- Added environment variable support for `UPLOADS_DIR` and `UPLOADS_CACHE_DIR`
- Falls back to `public/uploads/` and `.cache/` for local development
- Logs directory paths on startup

**File: `.env.example`** (lines 11-24)
- Added documentation for new environment variables
- Instructions for local dev vs production

### Step 1b: Verify Code Changes

```bash
# Confirm changes are in place
grep -n "UPLOADS_DIR" src/lib/image-storage.ts    # Should show env var check
grep -n "UPLOADS_DIR" server/index.ts             # Should show env var check
grep -n "UPLOADS_DIR" .env.example                # Should show documentation
```

Expected output:
```
src/lib/image-storage.ts:21:  const envPath = process.env.UPLOADS_DIR;
server/index.ts:155:  const envPath = process.env.UPLOADS_DIR;
server/index.ts:160:  const envPath = process.env.UPLOADS_CACHE_DIR;
.env.example:14:# UPLOADS_DIR="/home/username/persistent_uploads"
```

### Step 1c: Test Locally (Optional but Recommended)

**On your local machine:**

```bash
# 1. Build the application
npm run build

# 2. Test with default paths (should use public/uploads)
npm start

# 3. In another terminal, verify logs show correct path
npm start | grep "Image Storage\|Image Server"

# Should output:
# [Image Storage] Using default uploads directory: /path/to/project/public/uploads
# [Image Server] Using default uploads directory: /path/to/project/public/uploads
```

**Upload a test image via admin UI:**
- Visit http://localhost:3000/admin
- Create a test product or upload an image
- Verify file appears in `public/uploads/prod_*.webp`

### Step 1d: Commit and Push

```bash
git add -A
git commit -m "feat: add cPanel persistent upload directory support via UPLOADS_DIR env var"
git push origin main
```

---

## Phase 2: Prepare cPanel Server

### Step 2a: SSH into Your Server

```bash
# Using Terminal on Mac/Linux or PowerShell on Windows with OpenSSH
ssh username@ropenix.co.ke

# Or use cPanel terminal if available
# Navigate to your home directory
cd ~
```

### Step 2b: Check Current State

```bash
# See what's currently stored
ls -lah ~/public_html/public/uploads/ 2>/dev/null | head -20

# Count files
find ~/public_html/public/uploads/ -type f 2>/dev/null | wc -l
# This tells you how many images you have

# Check disk usage
du -sh ~/public_html/public/uploads/ 2>/dev/null
# This tells you how much space they use
```

**Record these numbers for verification later.**

### Step 2c: Backup Existing Images

```bash
# Create backup of all current uploads
mkdir -p ~/backups
tar -czf ~/backups/uploads-backup-$(date +%Y%m%d-%H%M%S).tar.gz \
  ~/public_html/public/uploads/ 2>/dev/null

# Verify backup was created
ls -lh ~/backups/uploads-backup-*.tar.gz

# Example output:
# -rw-r--r-- 1 user user 45M Oct 24 14:30 uploads-backup-20261024-143012.tar.gz
```

**Keep this backup for at least 30 days. Test extracting it:**

```bash
# Test backup integrity (don't actually extract, just verify)
tar -tzf ~/backups/uploads-backup-*.tar.gz | head -20
# Should show list of files
```

### Step 2d: Create Persistent Directory

```bash
# Create the persistent uploads directory (outside application directory)
mkdir -p ~/persistent_uploads
mkdir -p ~/persistent_uploads/.cache

# Set correct permissions (let Node.js app write)
chmod 755 ~/persistent_uploads
chmod 755 ~/persistent_uploads/.cache

# Verify
ls -la ~/ | grep persistent_uploads
# Should show: drwxr-xr-x ... persistent_uploads
```

### Step 2e: Migrate Existing Images (Critical!)

```bash
# If you have existing images, copy them to persistent directory
if [ -d "~/public_html/public/uploads" ]; then
    cp -r ~/public_html/public/uploads/* ~/persistent_uploads/ 2>/dev/null || true
    echo "✓ Migrated existing uploads"
else
    echo "No existing uploads to migrate"
fi

# Verify migration
ls ~/persistent_uploads/ | head -10
# Should show your image files

# Count files
find ~/persistent_uploads/ -type f | wc -l
# Should match count from Step 2b
```

---

## Phase 3: Deploy New Application Version

### Step 3a: Prepare Updated ZIP

**On your local machine:**

```bash
# Ensure you have the latest code with persistence changes
git pull origin main

# Run production build
npm run build

# Create deployment ZIP
# IMPORTANT: Include only application code, NOT persistent_uploads
zip -r application-$(date +%Y%m%d).zip \
  dist/ \
  node_modules/ \
  server/ \
  src/ \
  public/ \
  app.cjs \
  package.json \
  package-lock.json \
  tsconfig.json \
  vite.config.ts \
  index.html \
  .env \
  .env.example \
  -x "node_modules/.bin/*" \
  "dist/server.cjs.map" \
  "public/uploads/*"

# Verify ZIP was created
ls -lh application-*.zip

# Example output:
# -rw-r--r-- 1 user user 85M Oct 24 14:35 application-20261024.zip
```

### Step 3b: Upload ZIP to cPanel

**Using cPanel File Manager:**

1. Log in to cPanel
2. Click "File Manager"
3. Navigate to "Home Directory"
4. Click "Upload" 
5. Select your `application-20261024.zip` file
6. Wait for upload to complete

**Or using SCP (if you prefer command line):**

```bash
# From your local machine
scp application-20261024.zip username@ropenix.co.ke:~/
```

### Step 3c: Verify Upload

```bash
# On cPanel server
ls -lh ~/application-*.zip
# Should show your uploaded ZIP

# Check integrity
unzip -t ~/application-*.zip | tail -5
# Should show "No errors detected"
```

### Step 3d: Extract New Version

**On cPanel server:**

```bash
cd ~/public_html

# 1. BACKUP current version (optional, but safe)
mkdir -p ~/deployments
tar -czf ~/deployments/app-$(date +%Y%m%d-%H%M%S).tar.gz . 2>/dev/null &

# 2. DELETE old application files (but NOT persistent_uploads!)
rm -rf *

# 3. VERIFY persistent_uploads still exists
ls -la ~/persistent_uploads/ | head -5
# Should still show your image files

# 4. Extract new version
unzip ~/application-*.zip -d ./

# 5. Verify extraction
ls -la ./dist/ ./server/ ./app.cjs
# Should show dist, server directories and app.cjs
```

---

## Phase 4: Configure cPanel Server

### Step 4a: Set Environment Variables

**On cPanel server:**

```bash
cd ~/public_html

# Edit or create .env file
nano .env

# Add these lines (replace "username" with your actual cPanel username):
UPLOADS_DIR="/home/username/persistent_uploads"
UPLOADS_CACHE_DIR="/home/username/persistent_uploads/.cache"

# Press Ctrl+O, Enter, Ctrl+X to save

# Verify it was saved
grep UPLOADS /home/username/public_html/.env
# Should show:
# UPLOADS_DIR="/home/username/persistent_uploads"
# UPLOADS_CACHE_DIR="/home/username/persistent_uploads/.cache"
```

**To find your cPanel username:**

```bash
# Method 1: Check home directory
echo $HOME
# Example output: /home/myusername
# Your username is "myusername"

# Method 2: Check current directory
pwd
# Should show /home/myusername/public_html when in website directory
```

### Step 4b: Verify Environment Configuration

```bash
# Check the .env file is correct
cat ~/public_html/.env | grep -A5 "Upload Storage"

# Should show:
# UPLOADS_DIR="/home/username/persistent_uploads"
# UPLOADS_CACHE_DIR="/home/username/persistent_uploads/.cache"
```

### Step 4c: Install/Update Dependencies (Optional)

```bash
# If Node.js versions changed, reinstall dependencies
cd ~/public_html

# Option 1: If npm is very slow
npm ci --only=production

# Option 2: Standard install (might be slower)
npm install --only=production

# Option 3: Skip if nothing changed (fastest)
# Just restart the app in Step 5
```

---

## Phase 5: Restart Application

### Step 5a: Restart Node.js Application

**Using PM2 (recommended):**

```bash
# Check if app is running
pm2 list

# Restart app
pm2 restart app

# Or if app name is different:
pm2 restart all

# Verify restart
pm2 logs app | head -20
# Should show [Image Storage] and [Image Server] log lines with correct paths
```

**Using cPanel (if no PM2):**

1. Log in to cPanel
2. Click "Terminal" (or SSH)
3. Run: `killall node` (careful! kills all Node.js processes)
4. Wait 5 seconds
5. Manually restart app or let cPanel's process manager restart it

**Using Node manager in cPanel:**

1. Log in to cPanel
2. Look for "Node.js App Manager" or similar
3. Find your app
4. Click "Restart"

### Step 5b: Verify Application Started

```bash
# Check application logs
pm2 logs app --lines 50 | grep -E "Image Storage|Image Server|listening|started"

# Should show something like:
# [Image Storage] Using persistent uploads directory from UPLOADS_DIR env: /home/username/persistent_uploads
# [Image Server] Using persistent uploads directory from env: /home/username/persistent_uploads

# Check if app is accessible
curl -I https://ropenix.co.ke/health
# Should return: HTTP 200 OK
```

---

## Phase 6: Verification & Testing

### Step 6a: Verify Existing Images Still Display

```bash
# From your local machine or any browser
curl https://ropenix.co.ke/store | grep /uploads/prod
# Should find image URLs in the HTML

# Or manually:
# 1. Visit https://ropenix.co.ke in browser
# 2. Click on a product with an image
# 3. Right-click image → "Inspect" 
# 4. Verify src starts with /uploads/prod_

# Should NOT see broken image icons
```

### Step 6b: Test New Image Upload

```bash
# 1. Log in to admin dashboard: https://ropenix.co.ke/admin
# 2. Create a new test product or edit existing one
# 3. Upload a new image via the product form
# 4. Click Save/Publish

# Then verify on server:
ls -lh ~/persistent_uploads/ | tail -5
# Should show NEW file just created (most recent)

# Verify file size is reasonable (not huge data URI)
du -sh ~/persistent_uploads/prod_* | head -3
# Should show files around 50-500KB (not MB)
```

### Step 6c: Test Dynamic Image Resizing

```bash
# Request resized version
curl -I "https://ropenix.co.ke/uploads/prod_FILENAME.webp?w=300&q=80"
# Should return: HTTP 200 OK

# Verify cache was created
ssh username@ropenix.co.ke "ls ~/persistent_uploads/.cache/ | head -5"
# Should show cached versions like: prod_FILENAME_w300_q80.webp
```

### Step 6d: Test Complete Deployment Cycle (Critical!)

**This is the ultimate test:**

```bash
# 1. On cPanel server, delete application directory (simulating new deployment)
cd ~
rm -rf ~/public_html/*

# 2. Verify persistent uploads still exist
ls ~/persistent_uploads/ | wc -l
# Should show SAME count as before deletion

# 3. Extract new ZIP again
cd ~/public_html
unzip ~/application-*.zip -d ./

# 4. Restart app
pm2 restart app

# 5. Wait 10 seconds for app to start
sleep 10

# 6. Test website is working
curl -I https://ropenix.co.ke/health
# Should return: HTTP 200 OK

# 7. Test images still display
curl https://ropenix.co.ke/store | grep -c /uploads/prod
# Should return > 0 (meaning images are found)

# 8. Manually verify in browser
# Visit https://ropenix.co.ke
# Click on a product
# Image should display (NOT broken)
```

**If image displays → SUCCESS! 🎉**

---

## Phase 7: Troubleshooting

### Issue: Images 404 (not found)

```bash
# Check 1: Verify persistent directory exists
ls -la ~/persistent_uploads/
# Should show files

# Check 2: Verify .env has correct UPLOADS_DIR
grep UPLOADS_DIR ~/public_html/.env
# Should show absolute path

# Check 3: Check application logs for errors
pm2 logs app | grep -i "error\|permission\|uploads"

# Fix: If directory path wrong, edit .env
nano ~/public_html/.env
# Check path is correct, save, restart app
pm2 restart app
```

### Issue: Images upload but don't appear

```bash
# Check 1: Verify files are being created
ls -lh ~/persistent_uploads/ | tail -5
# Should show recently modified files

# Check 2: Check file permissions
ls -la ~/persistent_uploads/prod_* | head -3
# Should show: -rw-r--r-- (readable by web server)

# Fix: If permission wrong
chmod 644 ~/persistent_uploads/prod_*

# Check 3: Verify new uploads are going to correct place
watch "ls -lht ~/persistent_uploads/ | head -5"
# Upload image, watch should show new file appear

# Check 4: Check for error in app logs
pm2 logs app | tail -50 | grep -i "error\|fail"
```

### Issue: Disk space problem

```bash
# Check how much space is used
du -sh ~/persistent_uploads/

# If over 20GB, cleanup old images
find ~/persistent_uploads/ -type f -name "prod_*" -mtime +180 -delete
# This deletes product images older than 180 days

# Check disk space
df -h ~

# If still problem, check for cache bloat
du -sh ~/persistent_uploads/.cache/
# If over 5GB, it's safe to clear cache (will be regenerated on demand)
rm -rf ~/persistent_uploads/.cache/*
```

### Issue: App won't restart

```bash
# Check if port is in use
lsof -i :3000

# Kill any stuck processes
pm2 kill
pm2 start app.cjs --name app

# Or manually
killall -9 node
sleep 2
npm start &

# Check logs
pm2 logs app | tail -30
```

---

## Phase 8: Ongoing Maintenance

### Weekly Check

```bash
# Check disk usage
du -sh ~/persistent_uploads/

# Verify recent uploads are working
ls -lt ~/persistent_uploads/prod_* | head -3

# Check app is running
pm2 list | grep "app"
# Should show status: online (green)
```

### Monthly Maintenance

```bash
# Backup latest uploads
tar -czf ~/backups/uploads-backup-$(date +%Y%m).tar.gz \
  ~/persistent_uploads/

# List backups
ls -lh ~/backups/uploads-backup-*.tar.gz

# Keep only last 3 months
ls -1t ~/backups/uploads-backup-*.tar.gz | tail -n +4 | xargs rm -f
```

### Troubleshooting Production Issues

```bash
# 1. Check application health
curl https://ropenix.co.ke/health | jq .

# 2. Check database connection
curl https://ropenix.co.ke/health | jq .database

# 3. Check file system
du -sh ~/persistent_uploads/

# 4. Monitor real-time logs
pm2 logs app --follow

# 5. Check for recent errors
pm2 logs app | grep -i "error" | tail -10
```

---

## Checklist: Final Verification

Before considering deployment complete, verify:

- [ ] Existing product images display on website
- [ ] New products can upload images
- [ ] Images appear in persistent directory on server
- [ ] Application restarted successfully (pm2 logs shows no errors)
- [ ] Deleted and re-extracted application ZIP without image loss
- [ ] Can view product page without errors
- [ ] Admin dashboard works
- [ ] File count in persistent_uploads matches expectations
- [ ] Backup of original images exists
- [ ] .env file contains correct UPLOADS_DIR path

---

## Rollback Plan (If Something Goes Wrong)

**If you need to revert this change:**

```bash
# 1. Stop the application
pm2 stop app

# 2. Restore from backup
cd ~/public_html
rm -rf *
unzip ~/deployments/app-*.tar.gz -d ./

# 3. Create symlink to persistent uploads (optional for local testing)
ln -s ~/persistent_uploads ./public/uploads

# 4. Update .env to remove UPLOADS_DIR (use defaults)
# Remove or comment out:
# UPLOADS_DIR="/home/username/persistent_uploads"

# 5. Restart
pm2 restart app

# Your site will continue to work, but with OLD deployment system
```

---

## Support & Questions

If something doesn't work:

1. Check the error message in `pm2 logs app`
2. Verify file paths are correct: `echo $HOME` to find username
3. Test permissions: `touch ~/persistent_uploads/test.txt && rm ~/persistent_uploads/test.txt`
4. Check disk space: `df -h ~`
5. Contact your hosting provider for file system issues

---

## Success Indicators

After complete deployment, you should see:

✅ All existing product images display correctly  
✅ Application logs show: `[Image Storage] Using persistent uploads directory from UPLOADS_DIR env`  
✅ New images upload and appear in `/persistent_uploads/`  
✅ Restarting app doesn't affect images  
✅ Deploying new ZIP doesn't delete images  
✅ Browser shows no broken image icons  

You can now deploy new versions without fear of losing product images! 🎉

---

## Next Steps

1. **Now:** Review this guide and confirm all prerequisites met
2. **Tomorrow:** Follow Phase 1-2 steps (local changes + backup)
3. **Day 2:** Follow Phase 3-4 steps (deploy + configure)
4. **Day 2 Evening:** Follow Phase 5-6 steps (restart + verify)
5. **Monitor:** Watch logs for first 24 hours for any issues

The entire process takes about 1 hour of active work spread across 2 days.
