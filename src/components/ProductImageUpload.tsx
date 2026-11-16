import React, { useState, useRef } from 'react';
import { Upload, Image as ImageIcon, X, Link as LinkIcon, RotateCcw, Cloud, Loader2, FolderOpen } from 'lucide-react';
import { uploadImageToCloudinary, isCloudinaryUrl, getOptimizedCloudinaryUrl } from '../lib/cloudinary';
import MediaLibraryModal from './MediaLibraryModal';

interface ProductImageUploadProps {
  value: string;
  onChange: (value: string) => void;
  label?: string;
  defaultPlaceholder?: string;
  productContext?: {
    name: string;
    category: string;
    description: string;
  };
}

export default function ProductImageUpload({
  value,
  onChange,
  label = 'Product Image',
  defaultPlaceholder,
  productContext
}: ProductImageUploadProps) {
  const [isDragActive, setIsDragActive] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isMediaLibraryOpen, setIsMediaLibraryOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Parse if it is a Cloudinary URL, base64 or a general web URL
  const isCloudinary = isCloudinaryUrl(value);
  const isBase64 = value.startsWith('data:image/');

  const handleFile = async (file: File) => {
    setError(null);
    setUploadNotice(null);

    const isValidImage =
      (file.type && file.type.startsWith('image/')) ||
      /\.(jpe?g|png|webp|gif|svg|heic|heif|avif)$/i.test(file.name || '');

    if (!isValidImage) {
      setError('Please select a valid image file (PNG, JPG, WebP, HEIC, GIF, AVIF)');
      return;
    }

    if (file.size > 20 * 1024 * 1024) {
      setError('This file is larger than 20MB. Please upload a smaller image.');
      return;
    }

    setIsUploading(true);

    try {
      // 1. Upload to Cloudinary (or automatic local compression fallback)
      const uploadResult = await uploadImageToCloudinary(file, {
        folder: 'veloce_products',
        tags: ['product', productContext?.category || 'catalog', 'storefront'],
      });

      if (uploadResult.success && uploadResult.url) {
        onChange(uploadResult.url);
        setUploadNotice('Image saved locally as optimized WebP.');
      } else {
        setError(uploadResult.error || 'Failed to process image upload.');
      }
    } catch (err: any) {
      console.warn('[ProductImageUpload Error]:', err);
      setError('Could not process upload. Please try again.');
    } finally {
      setIsUploading(false);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragActive(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragActive(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragActive(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      handleFile(e.target.files[0]);
    }
  };

  const [urlInput, setUrlInput] = useState(isBase64 ? '' : value);

  // Sync internal urlInput when value prop changes externally
  React.useEffect(() => {
    setUrlInput(isBase64 ? '' : value);
  }, [value, isBase64]);

  const handleApplyUrl = () => {
    if (urlInput.trim()) {
      const cleanUrl = urlInput.trim();
      const optimizedUrl = getOptimizedCloudinaryUrl(cleanUrl);
      onChange(optimizedUrl);
      setUrlInput(optimizedUrl);
    }
  };

  const clearImage = () => {
    onChange('');
    setUrlInput('');
    setUploadNotice(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleRestorePlaceholder = () => {
    if (defaultPlaceholder) {
      onChange(defaultPlaceholder);
      setUrlInput(defaultPlaceholder);
    }
  };

  return (
    <div className="w-full flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <label className="text-[10px] font-medium text-gray-400 dark:text-gray-500 uppercase tracking-wider">
          {label}
        </label>
        <div className="flex items-center gap-2">
          {defaultPlaceholder && value !== defaultPlaceholder && (
            <button
              type="button"
              onClick={handleRestorePlaceholder}
              className="inline-flex items-center gap-1 text-[9px] font-medium text-indigo-650 dark:text-indigo-400 hover:underline cursor-pointer"
              title="Restore initial photo placeholder"
            >
              <RotateCcw className="h-2.5 w-2.5" /> Use Placeholders
            </button>
          )}
          <button
            type="button"
            onClick={() => setIsMediaLibraryOpen(true)}
            className="inline-flex items-center gap-1 text-[9px] font-medium text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
            title="Browse uploaded images from server"
          >
            <FolderOpen className="h-2.5 w-2.5" /> Media Library
          </button>
        </div>
      </div>

      {/* Main Drag-and-Drop and Preview Container */}
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`relative flex flex-col items-center justify-center rounded-lg border-2 border-dashed p-4 text-center transition-all min-h-[140px] ${
          isDragActive
            ? 'border-indigo-500 bg-indigo-50/40 dark:bg-indigo-950/25 scale-[0.99]'
            : 'border-gray-200 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-900/30 hover:bg-gray-50 dark:hover:bg-gray-900/50'
        }`}
      >
        <input
          type="file"
          ref={fileInputRef}
          onChange={handleFileChange}
          accept="image/*,.heic,.heif,.png,.jpg,.jpeg,.webp"
          className="hidden"
          id={`product-image-uploader-${label.replace(/\s+/g, '-').toLowerCase()}`}
        />

        {isUploading ? (
          <div className="flex flex-col items-center justify-center py-4 gap-2 animate-in fade-in">
            <div className="p-3 bg-emerald-50 dark:bg-emerald-950/60 rounded-full border border-emerald-200 dark:border-emerald-800">
              <Loader2 className="h-6 w-6 text-emerald-600 dark:text-emerald-400 animate-spin" />
            </div>
            <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
              Uploading &amp; Compressing WebP...
            </p>
            <p className="text-[10px] text-gray-400 dark:text-gray-500">
              Storing on local server with immutable caching
            </p>
          </div>
        ) : value ? (
          <div className="flex flex-col items-center gap-3 w-full animate-in fade-in duration-200">
            {/* Image Preview Container */}
            <div className="relative group max-w-xs rounded border border-gray-150 dark:border-gray-800 overflow-hidden bg-white dark:bg-gray-950 shadow-xs">
              <img
                src={value}
                alt="Product preview"
                className="max-h-24 w-auto object-contain mx-auto mix-blend-normal"
                referrerPolicy="no-referrer"
                onError={() => {
                  setError('The image link is invalid, broken, or blocked by CORS policies.');
                }}
              />
              <button
                type="button"
                onClick={clearImage}
                className="absolute top-1 right-1 rounded-full bg-red-600 hover:bg-red-700 text-white p-1 shadow-md transition-all opacity-90 hover:scale-105 cursor-pointer"
                title="Discard picture"
              >
                <X className="h-3 w-3" />
              </button>
            </div>

            <div className="flex flex-col items-center gap-1.5">
              <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-medium bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300">
                {value.includes('/uploads/') ? (
                  <>
                    <ImageIcon className="h-3 w-3 text-emerald-500" />
                    <span className="font-medium text-emerald-600 dark:text-emerald-400">Self-Hosted WebP Active</span>
                  </>
                ) : isBase64 ? (
                  <span>✓ Locally compressed document active</span>
                ) : (
                  <span>✓ Web photo address linked</span>
                )}
              </div>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsMediaLibraryOpen(true)}
                  className="text-[10px] font-medium text-indigo-650 dark:text-indigo-400 hover:underline cursor-pointer flex items-center gap-1"
                >
                  <FolderOpen className="h-3 w-3" /> Choose from Library
                </button>
                <span className="text-gray-300 dark:text-gray-700 text-xs">•</span>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="text-[10px] font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 underline cursor-pointer"
                >
                  Upload different file
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-2">
            <div className="mb-2 rounded-full bg-white dark:bg-gray-950 p-2.5 text-gray-400 shadow-5xs border border-gray-150 dark:border-gray-850">
              <Upload className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
            </div>
            
            <div className="flex flex-wrap items-center justify-center gap-2 mb-1.5">
              <button
                type="button"
                onClick={() => setIsMediaLibraryOpen(true)}
                className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-medium flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors"
              >
                <ImageIcon className="h-3.5 w-3.5" /> Choose from Library
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-3 py-1.5 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-medium flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors"
              >
                <Upload className="h-3.5 w-3.5" /> Upload File
              </button>
            </div>

            <p className="text-[10px] text-gray-500 dark:text-gray-400 font-medium">
              or drag & drop image here
            </p>
            <p className="text-[9px] text-gray-400 dark:text-gray-500 mt-0.5 font-sans">
              PNG, JPG, SVG, WebP, AVIF • Auto WebP Compression
            </p>
          </div>
        )}
      </div>

      {/* Manual Input for Direct Links */}
      <div className="flex flex-col gap-1 mt-1">
        <div className="flex items-center gap-1.5 text-[9px] text-gray-400 dark:text-gray-500 font-mono font-medium uppercase tracking-wider px-0.5">
          <LinkIcon className="h-3 w-3" /> Or web direct address URL
        </div>
        <div className="flex items-center gap-1.5">
          <input
            type="text"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            onBlur={() => {
              if (urlInput.trim() && urlInput.trim() !== value) {
                handleApplyUrl();
              }
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleApplyUrl();
              }
            }}
            placeholder={isBase64 ? 'Using local uploaded image file...' : 'Enter https:// images.unsplash.com or res.cloudinary.com...'}
            className="h-8 flex-1 rounded border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 px-2.5 text-xs text-gray-700 dark:text-gray-300 font-mono focus:ring-1 focus:ring-indigo-500 focus:outline-none placeholder-gray-300 dark:placeholder-gray-700"
          />
          {urlInput.trim() !== value && (
            <button
              type="button"
              onClick={handleApplyUrl}
              className="h-8 px-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded text-xs font-medium transition-all cursor-pointer shadow-3xs"
            >
              Apply
            </button>
          )}
        </div>
      </div>

      {uploadNotice && (
        <p className="text-[10px] font-medium text-emerald-600 dark:text-emerald-400 leading-tight">
          ✓ {uploadNotice}
        </p>
      )}

      {error && (
        <p className="text-[10px] font-medium text-red-600 dark:text-red-400 mt-1 animate-pulse leading-tight">
          {error}
        </p>
      )}

      {/* Shopify-Style Media Library Modal */}
      <MediaLibraryModal
        isOpen={isMediaLibraryOpen}
        onClose={() => setIsMediaLibraryOpen(false)}
        onSelect={(urls) => {
          if (urls.length > 0) {
            onChange(urls[0]);
            setUploadNotice('Image selected from server media library.');
          }
        }}
        multiple={false}
        initialSelectedUrls={value ? [value] : []}
        title="Select file"
      />
    </div>
  );
}
