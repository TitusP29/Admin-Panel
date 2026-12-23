import React, { useRef, useState } from 'react';
import { ChevronDown, ChevronUp, ImagePlus, Trash2 } from 'lucide-react';
import { BANNER_GALLERY } from '../../data/seedData';
import { SafeImage } from './StatusText';

interface BannerImageInputProps {
  label: string;
  value: string;
  onChange: (nextValue: string) => void;
  previewAlt?: string;
}

const ALLOWED_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/gif',
]);
const MAX_FILE_BYTES = 2 * 1024 * 1024; // 2 MB

function isValidUrlDraft(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('/')) return true;
  if (/^https?:\/\//i.test(trimmed)) return true;
  if (/^data:image\/(png|jpe?g|webp|gif);base64,/i.test(trimmed)) return true;
  return false;
}

export const BannerImageInput: React.FC<BannerImageInputProps> = ({
  label,
  value,
  onChange,
  previewAlt = 'Banner preview',
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showPresets, setShowPresets] = useState(false);

  const isUploadedDataUrl = value.startsWith('data:image/');

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!ALLOWED_TYPES.has(file.type.toLowerCase())) {
      setError('Please upload a PNG, JPG, WebP, or GIF image.');
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setError('Image is too large. Please keep banner uploads under 2 MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setError(null);
        onChange(reader.result);
      } else {
        setError('Could not read the selected image file.');
      }
    };
    reader.onerror = () => {
      setError('Could not read the selected image file.');
    };
    reader.readAsDataURL(file);
  };

  const handleUrlChange = (next: string) => {
    if (!isValidUrlDraft(next)) {
      setError('Use an https://, http://, or / image path (or upload a file).');
    } else {
      setError(null);
    }
    onChange(next);
  };

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
          {label}
        </label>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            <ImagePlus className="h-3.5 w-3.5" />
            Upload image
          </button>
          {value && (
            <button
              type="button"
              onClick={() => {
                setError(null);
                onChange('');
              }}
              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-lg text-slate-500 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
              title="Remove banner image"
            >
              <Trash2 className="h-3 w-3" />
              Remove
            </button>
          )}
        </div>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        onChange={handleFileChange}
        className="hidden"
      />

      {value ? (
        <div className="rounded-lg overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950">
          <SafeImage
            src={value}
            alt={previewAlt}
            className="h-24 w-full object-cover"
            fallbackTitle="Invalid or unreachable image URL"
          />
        </div>
      ) : (
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="w-full h-20 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 flex flex-col items-center justify-center gap-1 text-slate-500 dark:text-slate-400 hover:border-blue-600 hover:text-blue-700 dark:hover:text-blue-400 transition-colors"
        >
          <ImagePlus className="h-4 w-4" />
          <span className="text-[11px] font-medium">
            Click to upload your own banner (PNG, JPG, WebP, GIF · max 2 MB)
          </span>
        </button>
      )}

      <div>
        <input
          type="text"
          value={isUploadedDataUrl ? '' : value}
          onChange={(e) => handleUrlChange(e.target.value)}
          placeholder={
            isUploadedDataUrl
              ? 'Custom image uploaded — paste a URL here to replace it'
              : 'Or paste an image URL (https://...)'
          }
          className="w-full px-3 py-1.5 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
        />
      </div>

      {error && (
        <p className="text-[11px] text-red-600 dark:text-red-400">{error}</p>
      )}

      <div>
        <button
          type="button"
          onClick={() => setShowPresets((prev) => !prev)}
          className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
        >
          {showPresets ? (
            <ChevronUp className="h-3.5 w-3.5" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" />
          )}
          {showPresets ? 'Hide built-in presets' : 'Optional: pick a built-in preset'}
        </button>
        {showPresets && (
          <div className="grid grid-cols-3 gap-2 mt-2">
            {BANNER_GALLERY.map((g) => (
              <button
                key={g.url}
                type="button"
                onClick={() => {
                  setError(null);
                  onChange(g.url);
                }}
                className={`rounded-md overflow-hidden border-2 transition-colors ${
                  value === g.url
                    ? 'border-blue-700'
                    : 'border-transparent hover:border-slate-300 dark:hover:border-slate-700'
                }`}
                title={g.label}
              >
                <SafeImage
                  src={g.url}
                  alt={g.label}
                  className="h-14 w-full object-cover"
                />
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
