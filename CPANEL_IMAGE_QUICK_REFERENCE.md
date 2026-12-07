# cPanel Image Persistence - Quick Reference Card

**Keep this handy during deployment.**

---

## Pre-Deployment (Local Machine)

```bash
# 1. Confirm code is updated
grep "UPLOADS_DIR" src/lib/image-storage.ts     # Should exist
grep "UPLOADS_DIR" server/index.ts              # Should exist

# 2. Build and create ZIP
npm run build
zip -r app-new.zip dist/ node_modules/ server/ src/ public/ app.cjs \
  package.json tsconfig.json vite.config.ts index.html .env .env.example

# 3. Upload ZIP to cPanel
```

---

## On cPanel Server

### Backup (Critical First Step!)

```bash
# Backup existing images
mkdir -p ~/backups
tar -czf ~/backups/uploads-$(date +%Y%m%d).tar.gz ~/public_html/public/uploads/

# Verify backup
tar -tzf ~/backups/uploads-*.tar.gz | head -5
```

### Create Persistent Directory

```bash
# Create persistence location
mkdir -p ~/persistent_uploads
mkdir -p ~/persistent_uploads/.cache
chmod 755 ~/persistent_uploads

# Migrate existing images
cp -r ~/public_html/public/uploads/* ~/persistent_uploads/ 2>/dev/null || true

# Verify
ls ~/persistent_uploads/ | head -5
```

### Deploy New Version

```bash
cd ~/public_html

# Delete old application (persistent_uploads is OUTSIDE, so safe!)
rm -rf *

# Extract new ZIP
unzip ~/app-new.zip -d ./

# Configure environment
nano .env
# Add these lines (replace USERNAME with your actual cPanel username):
# UPLOADS_DIR="/home/USERNAME/persistent_uploads"
# UPLOADS_CACHE_DIR="/home/USERNAME/persistent_uploads/.cache"

# Save: Ctrl+O, Enter, Ctrl+X

# Restart app
pm2 restart app

# Verify startup
pm2 logs app | grep -E "Image Storage|Image Server" | head -2
```

---

## Verification Commands

### Quick Health Check

```bash
# App running?
curl -s https://ropenix.co.ke/health | jq .status

# Images exist on server?
ls ~/persistent_uploads/ | wc -l

# App can see them?
curl -s https://ropenix.co.ke/store | grep -c /uploads/prod

# Specific image working?
curl -I https://ropenix.co.ke/uploads/prod_*.webp | head -1
```

### Diagnostic Logs

```bash
# Real-time logs
pm2 logs app --follow

# Last 50 lines
pm2 logs app | tail -50

# Search for errors
pm2 logs app | grep -i "error\|fail\|not found"

# Check startup messages
pm2 logs app | grep -E "listening|started|Image"
```

---

## Troubleshooting

| Problem | Diagnosis | Fix |
|---------|-----------|-----|
| Images 404 | `curl -I https://ropenix.co.ke/uploads/prod_*.webp` returns 404 | Check `.env` has correct `UPLOADS_DIR` path, restart app |
| App won't start | `pm2 logs app` shows errors | Check `.env` path exists: `ls /home/USERNAME/persistent_uploads/` |
| New uploads missing | `ls ~/persistent_uploads/ | tail -5` shows old files only | Check `.env` is loaded, verify app logs, restart with `pm2 restart app --no-daemon` |
| Permission denied | Errors in logs about write access | `chmod 755 ~/persistent_uploads && chmod 755 ~/persistent_uploads/.cache` |
| Disk space issue | `du -sh ~/persistent_uploads/` > 20GB | `find ~/persistent_uploads -mtime +180 -delete` to clean old images |

---

## Find Your cPanel Username

```bash
# Method 1: Home directory
pwd | grep -o '/home/[^/]*' | cut -d'/' -f3

# Method 2: Home variable  
echo $HOME | awk -F'/' '{print $3}'

# Method 3: Whoami
whoami
```

---

## Critical Environment Variable

**Must add to `.env` on cPanel after extracting ZIP:**

```bash
# Replace USERNAME with your actual cPanel username
UPLOADS_DIR="/home/USERNAME/persistent_uploads"
UPLOADS_CACHE_DIR="/home/USERNAME/persistent_uploads/.cache"
```

**Verify it's set:**

```bash
grep UPLOADS_DIR ~/public_html/.env
```

---

## Deployment Checklist

```
PRE-DEPLOYMENT
 □ Backup existing images
 □ Build & test locally
 □ Create ZIP file
 □ Upload ZIP to cPanel

ON CPANEL
 □ Create persistent directory
 □ Migrate existing images
 □ Delete old application files
 □ Extract new ZIP
 □ Add UPLOADS_DIR to .env
 □ Restart application

VERIFICATION
 □ Check app health: curl /health
 □ Verify images display
 □ Test new image upload
 □ Check persistent directory has files
 □ Monitor logs for errors
```

---

## One-Liner Commands

```bash
# Full deployment (after extracting ZIP and setting .env)
cd ~/public_html && pm2 restart app && sleep 5 && curl -s https://ropenix.co.ke/health | jq .

# Check everything works
pm2 logs app | grep "Image" && echo "✓ Logging" && \
curl -s https://ropenix.co.ke/health | jq .status && echo "✓ App running" && \
ls ~/persistent_uploads | wc -l | xargs echo "✓ Images found:"

# Debug permission issues
chmod 755 ~/persistent_uploads ~/.cache && \
ls -la ~/persistent_uploads | head -3 && \
echo "✓ Permissions fixed"

# Cleanup old images (90+ days)
find ~/persistent_uploads -type f -name "prod_*" -mtime +90 -delete && \
echo "✓ Cleaned old uploads"
```

---

## Emergency Rollback

```bash
# If something goes wrong, quick restore
cd ~/public_html
rm -rf *
tar -xzf ~/deployments/app-*.tar.gz -C ./
pm2 restart app
# Your site is back (but with old code)

# To restore images from backup
tar -xzf ~/backups/uploads-*.tar.gz -C ~/
```

---

## Expected Output (Good Signs)

After restart, should see in logs:

```
[Image Storage] Using persistent uploads directory from UPLOADS_DIR env: /home/USERNAME/persistent_uploads
[Image Server] Using persistent uploads directory from env: /home/USERNAME/persistent_uploads
Server running on port 3000
```

If you see these → deployment successful ✅

---

## File Locations to Know

```
Local deployment ZIP:           ~/app-new.zip
Application root:                ~/public_html/
Persistent uploads (SAFE):        ~/persistent_uploads/
Application backups:              ~/deployments/
Upload backups:                   ~/backups/
Current environment config:       ~/public_html/.env
Application logs:                 pm2 logs app
```

---

## Important Notes

⚠️ **DO NOT:**
- Delete `/persistent_uploads/` during deployment
- Use `/public/uploads/` for persistent storage
- Forget to add `UPLOADS_DIR` to `.env`
- Delete old application files before extracting new ZIP

✅ **DO:**
- Backup images before deployment
- Set correct cPanel username in `UPLOADS_DIR` path
- Test existing images display after deployment
- Monitor logs for first 24 hours
- Keep deployment backups for 30 days

---

## Success Indicators

After deployment, verify:

```bash
# 1. App is running
pm2 status | grep app | grep online

# 2. Persistent directory is being used
pm2 logs app | grep "UPLOADS_DIR.*persistent"

# 3. Images exist on server
[ $(ls ~/persistent_uploads/prod_* 2>/dev/null | wc -l) -gt 0 ] && echo "✓ Images found"

# 4. Website accessible
curl -s -o /dev/null -w "%{http_code}" https://ropenix.co.ke

# 5. Product images display
curl -s https://ropenix.co.ke/store | grep -q /uploads/prod && echo "✓ Images rendering"
```

All should return success → Deployment complete! 🎉

---

## Support

**Check logs first:**
```bash
pm2 logs app | tail -50
```

**Common issues:**
- Path wrong in `.env` → Fix path, `pm2 restart app`
- Directory doesn't exist → Create: `mkdir -p /home/USERNAME/persistent_uploads`
- Permission denied → `chmod 755 ~/persistent_uploads`
- Old files missing → Restore from backup: `tar -xzf ~/backups/uploads-*.tar.gz`
