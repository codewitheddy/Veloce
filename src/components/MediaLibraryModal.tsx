/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Shopify-Style Media Library & File Picker Modal
 * Supports:
 * - Browsing all uploaded files on the local server (/uploads/)
 * - Search by filename, extension, and product associations
 * - Filter by usage ("All", "Used in Products", "Unused / Safe to delete")
 * - Filter by type (WebP, PNG, JPG, etc.) and file size
 * - Sort by newest, oldest, largest, smallest, name
 * - Direct file upload and drag-and-drop within the modal with instant WebP compression
 * - Batch deletion of unused/orphaned files to clean up server storage
 * - Single and multi-select modes with instant insertion into product forms
 * 
 * Adheres strictly to Zero-Bold rule: maximum font weight is font-medium (500).
 */

import React, { useState, useEffect, useMemo, useRef, DragEvent, ChangeEvent } from 'react';
import {
  X,
  Upload,
  Search,
  Trash2,
  Check,
  CheckSquare,
  Square,
  Filter,
  RefreshCw,
  Eye,
  SlidersHorizontal,
  ArrowUpDown,
  Image as ImageIcon,
  AlertTriangle,
  Info,
  CheckCircle2,
  HardDrive,
  FileImage,
  Loader2,
  AlertCircle
} from 'lucide-react';
import { compressImageClientSide } from '../utils/imageUtils';
import { getStoredAuthToken } from '../utils/authTokens';

export interface MediaLibraryItem {
  id: string;
  filename: string;
  name: string;
  url: string;
  thumbnailUrl: string;
  size: number;
  createdAt: string;
  extension: string;
  usedInProducts: string[];
  usedInProductIds: string[];
  isUsed: boolean;
}

export interface MediaLibraryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (selectedUrls: string[]) => void;
  multiple?: boolean;
  initialSelectedUrls?: string[];
  title?: string;
}

type UsageFilter = 'all' | 'used' | 'unused';
type FormatFilter = 'all' | 'webp' | 'png' | 'jpg';
type SizeFilter = 'all' | 'small' | 'medium' | 'large';
type SortOption = 'newest' | 'oldest' | 'largest' | 'smallest' | 'name_asc';

export default function MediaLibraryModal({
  isOpen,
  onClose,
  onSelect,
  multiple = true,
  initialSelectedUrls = [],
  title = 'Select file',
}: MediaLibraryModalProps) {
  const [files, setFiles] = useState<MediaLibraryItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [fetchError, setFetchError] = useState<string | null>(null);

  // Selection state
  const [selectedUrls, setSelectedUrls] = useState<string[]>(initialSelectedUrls);

  // Search & Filtering
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [usageFilter, setUsageFilter] = useState<UsageFilter>('all');
  const [formatFilter, setFormatFilter] = useState<FormatFilter>('all');
  const [sizeFilter, setSizeFilter] = useState<SizeFilter>('all');
  const [sortOption, setSortOption] = useState<SortOption>('newest');

  // Uploading state
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [uploadProgress, setUploadProgress] = useState<string | null>(null);
  const [isModalDragOver, setIsModalDragOver] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Deletion state
  const [isDeleting, setIsDeleting] = useState<boolean>(false);
  const [deleteConfirmation, setDeleteConfirmation] = useState<{
    filenames: string[];
    displayNames: string[];
    hasUsedItems: boolean;
  } | null>(null);
  const [actionNotice, setActionNotice] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);

  // Preview Lightbox
  const [previewItem, setPreviewItem] = useState<MediaLibraryItem | null>(null);

  // Sync initial selection only when modal opens (prevents parent re-renders from resetting picks)
  useEffect(() => {
    if (isOpen) {
      setSelectedUrls(initialSelectedUrls || []);
      fetchLibrary();
    }
  }, [isOpen]);

  // Clear notice after 5 seconds
  useEffect(() => {
    if (actionNotice) {
      const timer = setTimeout(() => setActionNotice(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [actionNotice]);

  // Fetch library from backend
  const fetchLibrary = async () => {
    setIsLoading(true);
    setFetchError(null);
    try {
      const res = await fetch('/api/upload/library');
      if (!res.ok) {
        throw new Error(`Failed to load media library (Status ${res.status})`);
      }
      const data = await res.json();
      if (data.success && Array.isArray(data.files)) {
        setFiles(data.files);
      } else {
        throw new Error(data.error || 'Invalid media library response format.');
      }
    } catch (err: any) {
      console.warn('[MediaLibraryModal] Fetch error:', err);
      setFetchError(err.message || 'Unable to connect to media library on server.');
    } finally {
      setIsLoading(false);
    }
  };

  // Upload helper
  const handleFileUpload = async (uploadedFiles: FileList | File[]) => {
    const validFiles = Array.from(uploadedFiles).filter((f) =>
      f.type.startsWith('image/') || /\.(jpe?g|png|webp|gif|svg|avif)$/i.test(f.name)
    );

    if (validFiles.length === 0) {
      setActionNotice({ type: 'error', text: 'Please choose valid image files (WebP, PNG, JPG, SVG).' });
      return;
    }

    setIsUploading(true);
    setUploadProgress(`Processing ${validFiles.length} file(s)...`);

    const newUploadedUrls: string[] = [];
    let successCount = 0;
    let failCount = 0;
    let lastErrorMessage = '';

    const token = getStoredAuthToken();
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
      headers['x-auth-token'] = token;
    }

    for (let i = 0; i < validFiles.length; i++) {
      const file = validFiles[i];
      setUploadProgress(`Optimizing & uploading ${i + 1} of ${validFiles.length}: ${file.name}`);

      try {
        let base64Data = '';
        try {
          const compressed = await compressImageClientSide(file, 1400, 0.82);
          base64Data = compressed.dataUrl;
        } catch {
          base64Data = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result as string);
            reader.onerror = (e) => reject(e);
            reader.readAsDataURL(file);
          });
        }

        const res = await fetch('/api/upload', {
          method: 'POST',
          headers,
          credentials: 'same-origin',
          body: JSON.stringify({ image: base64Data, prefix: 'prod' }),
        });

        const result = await res.json().catch(() => ({}));
        if (res.ok && result.success && result.url && !String(result.url).startsWith('data:')) {
          successCount++;
          newUploadedUrls.push(result.url);
        } else {
          failCount++;
          lastErrorMessage = result?.error || `Server returned HTTP ${res.status}`;
        }
      } catch (uploadErr: any) {
        console.error('File upload failed:', uploadErr);
        failCount++;
        lastErrorMessage = uploadErr?.message || 'Network or server error';
      }
    }

    setIsUploading(false);
    setUploadProgress(null);

    if (successCount > 0) {
      setActionNotice({
        type: 'success',
        text: failCount > 0
          ? `Uploaded ${successCount} image(s) to server; ${failCount} failed (${lastErrorMessage}).`
          : `Successfully uploaded ${successCount} image(s) as high-performance WebP.`,
      });
      // Refresh library to include the new images
      await fetchLibrary();

      // Automatically select newly uploaded files
      if (multiple) {
        setSelectedUrls((prev) => [...new Set([...prev, ...newUploadedUrls])]);
      } else if (newUploadedUrls.length > 0) {
        setSelectedUrls([newUploadedUrls[0]]);
      }
    } else {
      setActionNotice({
        type: 'error',
        text: `Failed to upload selected file(s)${lastErrorMessage ? `: ${lastErrorMessage}` : '.'}`,
      });
    }
  };

  // Delete helper
  const executeDelete = async (filenames: string[]) => {
    setIsDeleting(true);
    try {
      const res = await fetch('/api/upload/file', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filenames }),
      });
      const data = await res.json();
      if (data.success) {
        setActionNotice({
          type: 'success',
          text: `Permanently deleted ${filenames.length} file(s) from storage.`,
        });
        // Remove deleted files from state and selection
        setFiles((prev) => prev.filter((f) => !filenames.includes(f.filename)));
        setSelectedUrls((prev) =>
          prev.filter((u) => !filenames.some((fn) => u.includes(fn)))
        );
      } else {
        setActionNotice({ type: 'error', text: data.error || 'Failed to delete file(s).' });
      }
    } catch (delErr: any) {
      setActionNotice({ type: 'error', text: delErr.message || 'Error deleting file(s).' });
    } finally {
      setIsDeleting(false);
      setDeleteConfirmation(null);
    }
  };

  // Toggle item selection
  const handleToggleSelect = (item: MediaLibraryItem) => {
    if (multiple) {
      setSelectedUrls((prev) =>
        prev.includes(item.url) ? prev.filter((u) => u !== item.url) : [...prev, item.url]
      );
    } else {
      setSelectedUrls((prev) => (prev.includes(item.url) ? [] : [item.url]));
    }
  };

  // Select all filtered unused files
  const handleSelectAllUnused = () => {
    const unusedUrls = filteredFiles.filter((f) => !f.isUsed).map((f) => f.url);
    if (unusedUrls.length === 0) return;
    setSelectedUrls((prev) => [...new Set([...prev, ...unusedUrls])]);
  };

  // Clear selection
  const handleClearSelection = () => {
    setSelectedUrls([]);
  };

  // Drag and drop handlers on modal body
  const handleDragOver = (e: DragEvent) => {
    e.preventDefault();
    setIsModalDragOver(true);
  };

  const handleDragLeave = (e: DragEvent) => {
    e.preventDefault();
    setIsModalDragOver(false);
  };

  const handleDrop = (e: DragEvent) => {
    e.preventDefault();
    setIsModalDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFileUpload(e.dataTransfer.files);
    }
  };

  // Format bytes helper
  const formatBytes = (bytes: number) => {
    if (!bytes || bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  // Filtered and sorted files
  const filteredFiles = useMemo(() => {
    return files
      .filter((file) => {
        // Usage filter
        if (usageFilter === 'used' && !file.isUsed) return false;
        if (usageFilter === 'unused' && file.isUsed) return false;

        // Format filter
        if (formatFilter !== 'all') {
          const ext = file.extension.toLowerCase();
          if (formatFilter === 'webp' && ext !== 'webp') return false;
          if (formatFilter === 'png' && ext !== 'png') return false;
          if (formatFilter === 'jpg' && !['jpg', 'jpeg'].includes(ext)) return false;
        }

        // Size filter
        if (sizeFilter === 'small' && file.size >= 200 * 1024) return false;
        if (sizeFilter === 'medium' && (file.size < 200 * 1024 || file.size > 1024 * 1024)) return false;
        if (sizeFilter === 'large' && file.size <= 1024 * 1024) return false;

        // Search query
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const matchFilename = file.filename.toLowerCase().includes(q);
          const matchName = file.name.toLowerCase().includes(q);
          const matchProducts = file.usedInProducts.some((p) => p.toLowerCase().includes(q));
          if (!matchFilename && !matchName && !matchProducts) return false;
        }

        return true;
      })
      .sort((a, b) => {
        if (sortOption === 'newest') {
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        }
        if (sortOption === 'oldest') {
          return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
        }
        if (sortOption === 'largest') {
          return b.size - a.size;
        }
        if (sortOption === 'smallest') {
          return a.size - b.size;
        }
        if (sortOption === 'name_asc') {
          return a.name.localeCompare(b.name);
        }
        return 0;
      });
  }, [files, usageFilter, formatFilter, sizeFilter, searchQuery, sortOption]);

  // Calculate selected files that are unused for bulk delete
  const selectedUnusedFiles = useMemo(() => {
    return files.filter((f) => selectedUrls.includes(f.url) && !f.isUsed);
  }, [files, selectedUrls]);

  const selectedUsedFiles = useMemo(() => {
    return files.filter((f) => selectedUrls.includes(f.url) && f.isUsed);
  }, [files, selectedUrls]);

  // Total disk stats
  const totalStats = useMemo(() => {
    const totalBytes = files.reduce((acc, f) => acc + f.size, 0);
    const usedCount = files.filter((f) => f.isUsed).length;
    const unusedCount = files.filter((f) => !f.isUsed).length;
    return {
      totalBytes: formatBytes(totalBytes),
      totalCount: files.length,
      usedCount,
      unusedCount,
    };
  }, [files]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/60 backdrop-blur-xs font-sans animate-in fade-in duration-150"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* Modal Dialog Card */}
      <div className="relative bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden">
        
        {/* Hidden Native File Input */}
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="image/*,.heic,.heif,.png,.jpg,.jpeg,.webp,.gif,.svg,.avif"
          onChange={(e: ChangeEvent<HTMLInputElement>) => {
            if (e.target.files && e.target.files.length > 0) {
              handleFileUpload(e.target.files);
            }
          }}
          className="hidden"
        />

        {/* Modal Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h3 className="text-base font-medium text-slate-900 dark:text-slate-100">
              {title}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Choose existing photos from your server or upload new files.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors cursor-pointer"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Action Toolbar (Search, Sort, Upload) */}
        <div className="px-5 py-3 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between bg-slate-50/50 dark:bg-slate-900/50">
          
          {/* Search files input */}
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search files by name or product..."
              className="w-full h-9 pl-9 pr-8 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-200 placeholder-slate-400 focus:outline-hidden focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 transition-all"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Quick Actions (Sort, Upload, Refresh) */}
          <div className="flex items-center gap-2">
            
            {/* Sort Dropdown */}
            <div className="relative inline-flex items-center">
              <select
                value={sortOption}
                onChange={(e) => setSortOption(e.target.value as SortOption)}
                className="h-9 pl-3 pr-7 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-300 appearance-none cursor-pointer focus:outline-hidden focus:ring-1 focus:ring-indigo-500"
              >
                <option value="newest">Sort: Newest first</option>
                <option value="oldest">Sort: Oldest first</option>
                <option value="largest">Sort: File size (Large to Small)</option>
                <option value="smallest">Sort: File size (Small to Large)</option>
                <option value="name_asc">Sort: Name (A to Z)</option>
              </select>
              <ArrowUpDown className="absolute right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400 pointer-events-none" />
            </div>

            {/* Refresh Library */}
            <button
              type="button"
              onClick={fetchLibrary}
              disabled={isLoading}
              title="Refresh files"
              className="h-9 w-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
            </button>

            {/* Upload File Button */}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploading}
              className="h-9 px-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs disabled:opacity-50"
            >
              {isUploading ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Uploading...</span>
                </>
              ) : (
                <>
                  <Upload className="h-3.5 w-3.5" />
                  <span>Upload file</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Filter Pills Bar (Shopify style) */}
        <div className="px-5 py-2.5 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-2 text-xs">
          
          {/* Usage Filter Pills */}
          <div className="inline-flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg">
            <button
              type="button"
              onClick={() => setUsageFilter('all')}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-all cursor-pointer ${
                usageFilter === 'all'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              All ({totalStats.totalCount})
            </button>
            <button
              type="button"
              onClick={() => setUsageFilter('used')}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-all cursor-pointer ${
                usageFilter === 'used'
                  ? 'bg-white dark:bg-slate-700 text-emerald-700 dark:text-emerald-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              Used in Products ({totalStats.usedCount})
            </button>
            <button
              type="button"
              onClick={() => setUsageFilter('unused')}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-all cursor-pointer ${
                usageFilter === 'unused'
                  ? 'bg-white dark:bg-slate-700 text-amber-700 dark:text-amber-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              Unused ({totalStats.unusedCount})
            </button>
          </div>

          {/* Format Filter Dropdown */}
          <div className="relative inline-flex items-center">
            <select
              value={formatFilter}
              onChange={(e) => setFormatFilter(e.target.value as FormatFilter)}
              className="h-7 pl-2.5 pr-6 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[11px] font-medium text-slate-600 dark:text-slate-300 appearance-none cursor-pointer focus:outline-hidden"
            >
              <option value="all">Type: All formats</option>
              <option value="webp">Type: WebP</option>
              <option value="png">Type: PNG</option>
              <option value="jpg">Type: JPG/JPEG</option>
            </select>
            <SlidersHorizontal className="absolute right-2 top-1/2 -translate-y-1/2 h-3 w-3 text-slate-400 pointer-events-none" />
          </div>

          {/* Size Filter Dropdown */}
          <div className="relative inline-flex items-center">
            <select
              value={sizeFilter}
              onChange={(e) => setSizeFilter(e.target.value as SizeFilter)}
              className="h-7 pl-2.5 pr-6 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[11px] font-medium text-slate-600 dark:text-slate-300 appearance-none cursor-pointer focus:outline-hidden"
            >
              <option value="all">File size: All</option>
              <option value="small">File size: &lt; 200 KB</option>
              <option value="medium">File size: 200 KB - 1 MB</option>
              <option value="large">File size: &gt; 1 MB</option>
            </select>
            <SlidersHorizontal className="absolute right-2 top-1/2 -translate-y-1/2 h-3 w-3 text-slate-400 pointer-events-none" />
          </div>

          {/* Filter Status Reset if filters active */}
          {(searchQuery || usageFilter !== 'all' || formatFilter !== 'all' || sizeFilter !== 'all') && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setUsageFilter('all');
                setFormatFilter('all');
                setSizeFilter('all');
              }}
              className="text-[11px] font-medium text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer ml-auto"
            >
              Reset filters
            </button>
          )}
        </div>

        {/* Action Notice Bar */}
        {actionNotice && (
          <div
            className={`px-5 py-2 text-xs font-medium flex items-center justify-between transition-all ${
              actionNotice.type === 'success'
                ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border-b border-emerald-100 dark:border-emerald-900'
                : actionNotice.type === 'error'
                ? 'bg-rose-50 dark:bg-rose-950/50 text-rose-800 dark:text-rose-300 border-b border-rose-100 dark:border-rose-900'
                : 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-800 dark:text-indigo-300 border-b border-indigo-100 dark:border-indigo-900'
            }`}
          >
            <div className="flex items-center gap-2">
              {actionNotice.type === 'success' ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              ) : actionNotice.type === 'error' ? (
                <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
              ) : (
                <Info className="h-4 w-4 shrink-0 text-indigo-600" />
              )}
              <span>{actionNotice.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setActionNotice(null)}
              className="p-0.5 hover:bg-black/5 rounded cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Upload Progress Indicator */}
        {uploadProgress && (
          <div className="px-5 py-2 bg-indigo-50 dark:bg-indigo-950/60 border-b border-indigo-100 dark:border-indigo-900 text-xs font-medium text-indigo-700 dark:text-indigo-300 flex items-center gap-2">
            <Loader2 className="h-4 w-4 animate-spin shrink-0 text-indigo-600" />
            <span>{uploadProgress}</span>
          </div>
        )}

        {/* Drag-over overlay feedback */}
        {isModalDragOver && (
          <div className="absolute inset-0 z-30 bg-indigo-600/10 backdrop-blur-xs border-2 border-dashed border-indigo-500 rounded-2xl flex flex-col items-center justify-center pointer-events-none animate-in fade-in">
            <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-indigo-100 dark:border-indigo-950 flex flex-col items-center gap-2">
              <Upload className="h-8 w-8 text-indigo-600 animate-bounce" />
              <p className="text-sm font-medium text-slate-800 dark:text-slate-100">
                Drop images anywhere to upload to Media Library
              </p>
              <p className="text-xs text-slate-500">
                Automatic WebP compression & thumbnail generation
              </p>
            </div>
          </div>
        )}

        {/* Main Gallery Area */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 min-h-[320px]">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-20 gap-3">
              <Loader2 className="h-8 w-8 text-indigo-600 animate-spin" />
              <p className="text-xs font-medium text-slate-500">
                Loading media library files...
              </p>
            </div>
          ) : fetchError ? (
            <div className="flex flex-col items-center justify-center py-16 gap-3 text-center">
              <AlertTriangle className="h-8 w-8 text-amber-500" />
              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                Could not load media library
              </p>
              <p className="text-xs text-slate-500 max-w-sm">{fetchError}</p>
              <button
                type="button"
                onClick={fetchLibrary}
                className="mt-2 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-medium cursor-pointer"
              >
                Try Again
              </button>
            </div>
          ) : filteredFiles.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 gap-3 text-center border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-2xl">
              <div className="h-12 w-12 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400">
                <ImageIcon className="h-6 w-6" />
              </div>
              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                No images found matching your filter
              </p>
              <p className="text-xs text-slate-500 max-w-sm">
                Upload new photos or adjust search keywords to view stored assets.
              </p>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="mt-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors shadow-xs"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Upload image from device</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3.5">
              {filteredFiles.map((file) => {
                const isSelected = selectedUrls.includes(file.url);

                return (
                  <div
                    key={file.id}
                    onClick={() => handleToggleSelect(file)}
                    className={`group relative rounded-xl border transition-all cursor-pointer flex flex-col overflow-hidden bg-white dark:bg-slate-850 select-none ${
                      isSelected
                        ? 'border-indigo-600 dark:border-indigo-500 ring-2 ring-indigo-500/20 shadow-sm'
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 shadow-2xs hover:shadow-xs'
                    }`}
                  >
                    {/* Thumbnail Image Box */}
                    <div className="relative aspect-square w-full bg-slate-100/70 dark:bg-slate-900 flex items-center justify-center overflow-hidden">
                      <img
                        src={file.thumbnailUrl || file.url}
                        alt={file.name}
                        loading="lazy"
                        className="w-full h-full object-contain p-1.5 transition-transform duration-200 group-hover:scale-105"
                        onError={(e) => {
                          // Fallback to full url if thumbnail fails
                          const target = e.currentTarget;
                          if (target.src !== file.url) {
                            target.src = file.url;
                          }
                        }}
                      />

                      {/* Checkbox (Top Left) */}
                      <div className="absolute top-2 left-2 z-10">
                        <div
                          className={`w-5 h-5 rounded flex items-center justify-center transition-all ${
                            isSelected
                              ? 'bg-indigo-600 text-white border border-indigo-600 shadow-xs'
                              : 'bg-white/90 dark:bg-slate-900/90 text-transparent border border-slate-300 dark:border-slate-600 group-hover:border-slate-400'
                          }`}
                        >
                          <Check className={`h-3.5 w-3.5 ${isSelected ? 'opacity-100' : 'opacity-0'}`} />
                        </div>
                      </div>

                      {/* Hover Actions (Top Right: Preview Lightbox, Delete if unused) */}
                      <div className="absolute top-2 right-2 z-10 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        
                        {/* Preview button */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setPreviewItem(file);
                          }}
                          title="Preview full size"
                          className="p-1 rounded-md bg-white/95 dark:bg-slate-800/95 text-slate-700 dark:text-slate-300 hover:text-indigo-600 shadow-xs border border-slate-200 dark:border-slate-700 cursor-pointer"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>

                        {/* Delete button (if unused) */}
                        {!file.isUsed ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setDeleteConfirmation({
                                filenames: [file.filename],
                                displayNames: [file.name],
                                hasUsedItems: false,
                              });
                            }}
                            title="Delete unused file"
                            className="p-1 rounded-md bg-white/95 dark:bg-slate-800/95 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 shadow-xs border border-slate-200 dark:border-slate-700 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        ) : (
                          <div
                            title={`Used in ${file.usedInProducts.length} product(s)`}
                            className="p-1 rounded-md bg-emerald-50/95 dark:bg-emerald-950/90 text-emerald-600 border border-emerald-200 dark:border-emerald-800 cursor-default"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          </div>
                        )}
                      </div>

                      {/* Usage Badge Ribbon */}
                      <div className="absolute bottom-1.5 left-1.5 right-1.5 flex items-center justify-between pointer-events-none">
                        <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-white/90 dark:bg-slate-900/90 text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-slate-800/80 uppercase shadow-2xs">
                          {file.extension}
                        </span>

                        {file.isUsed ? (
                          <span
                            title={file.usedInProducts.join(', ')}
                            className="text-[9px] font-medium px-1.5 py-0.5 rounded bg-emerald-500/90 text-white shadow-2xs truncate max-w-[80px]"
                          >
                            Used ({file.usedInProducts.length})
                          </span>
                        ) : (
                          <span className="text-[9px] font-medium px-1.5 py-0.5 rounded bg-amber-500/90 text-white shadow-2xs">
                            Unused
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Card Footer Details */}
                    <div className="p-2 flex flex-col gap-0.5 bg-white dark:bg-slate-850">
                      <span
                        className="text-[11px] font-medium text-slate-800 dark:text-slate-200 truncate"
                        title={file.name}
                      >
                        {file.name}
                      </span>
                      <div className="flex items-center justify-between text-[10px] text-slate-400 font-mono">
                        <span>{formatBytes(file.size)}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Modal Footer (Selection Stats, Batch Actions, Cancel, Done) */}
        <div className="px-5 py-3.5 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 flex flex-col sm:flex-row items-center justify-between gap-3">
          
          {/* Left: Selection info & batch actions */}
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-400">
            <div>
              <span className="font-medium text-slate-900 dark:text-slate-100">
                {selectedUrls.length}
              </span>{' '}
              {selectedUrls.length === 1 ? 'file' : 'files'} selected
            </div>

            {selectedUrls.length > 0 && (
              <button
                type="button"
                onClick={handleClearSelection}
                className="text-[11px] font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 underline cursor-pointer"
              >
                Clear
              </button>
            )}

            {/* If filtered unused files exist and none are selected */}
            {totalStats.unusedCount > 0 && (
              <button
                type="button"
                onClick={handleSelectAllUnused}
                className="text-[11px] font-medium text-amber-600 dark:text-amber-400 hover:underline cursor-pointer"
              >
                Select unused files ({totalStats.unusedCount})
              </button>
            )}

            {/* Bulk Delete Unused Files button */}
            {selectedUnusedFiles.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setDeleteConfirmation({
                    filenames: selectedUnusedFiles.map((f) => f.filename),
                    displayNames: selectedUnusedFiles.map((f) => f.name),
                    hasUsedItems: selectedUsedFiles.length > 0,
                  });
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300 border border-rose-200 dark:border-rose-900 text-xs font-medium cursor-pointer transition-colors"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Delete {selectedUnusedFiles.length} unused from storage</span>
              </button>
            )}
          </div>

          {/* Right: Cancel & Done Buttons */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Cancel
            </button>

            <button
              type="button"
              onClick={() => {
                onSelect(selectedUrls);
                onClose();
              }}
              disabled={selectedUrls.length === 0}
              className="px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium transition-colors cursor-pointer shadow-xs disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {selectedUrls.length > 0
                ? `Done (${selectedUrls.length})`
                : 'Done'}
            </button>
          </div>
        </div>

      </div>

      {/* Lightbox / Preview Sub-Modal */}
      {previewItem && (
        <div
          className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm"
          onClick={() => setPreviewItem(null)}
        >
          <div
            className="relative bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 max-w-2xl w-full max-h-[85vh] flex flex-col gap-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <span className="text-sm font-medium text-slate-800 dark:text-slate-200 truncate">
                {previewItem.name}
              </span>
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 min-h-[250px] max-h-[60vh] flex items-center justify-center bg-slate-100 dark:bg-slate-950 rounded-xl overflow-hidden p-2">
              <img
                src={previewItem.url}
                alt={previewItem.name}
                className="max-h-full max-w-full object-contain"
              />
            </div>

            <div className="flex items-center justify-between text-xs text-slate-500 font-mono">
              <span>{formatBytes(previewItem.size)} • {previewItem.extension}</span>
              <span>{previewItem.isUsed ? `Used in: ${previewItem.usedInProducts.join(', ')}` : 'Unused'}</span>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      {deleteConfirmation && (
        <div
          className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm"
          onClick={() => setDeleteConfirmation(null)}
        >
          <div
            className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 max-w-md w-full shadow-2xl flex flex-col gap-4 animate-in fade-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 text-rose-600">
              <div className="p-2.5 rounded-full bg-rose-50 dark:bg-rose-950/50">
                <AlertTriangle className="h-6 w-6" />
              </div>
              <h4 className="text-base font-medium text-slate-900 dark:text-slate-100">
                Permanently delete {deleteConfirmation.filenames.length} file(s)?
              </h4>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-400">
              This will permanently remove the selected file(s) and their thumbnails from your server storage (
              <span className="font-mono text-slate-800 dark:text-slate-200">public/uploads/</span>).
              This action cannot be undone.
            </p>

            {deleteConfirmation.hasUsedItems && (
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-xs text-amber-800 dark:text-amber-300">
                <p className="font-medium">Note on selected files:</p>
                <p className="mt-0.5">
                  Only the unassigned/unused files will be deleted. Any files currently active on catalog products are preserved for safety.
                </p>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setDeleteConfirmation(null)}
                disabled={isDeleting}
                className="px-4 py-2 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={() => executeDelete(deleteConfirmation.filenames)}
                disabled={isDeleting}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-medium transition-colors cursor-pointer flex items-center gap-1.5"
              >
                {isDeleting ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Deleting...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Confirm Delete</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}

