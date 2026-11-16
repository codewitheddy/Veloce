/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  Ruler, 
  Save, 
  RotateCcw, 
  Plus, 
  Trash2, 
  ArrowUp, 
  ArrowDown, 
  Eye, 
  CheckCircle2, 
  AlertCircle,
  Sparkles,
  Columns,
  Edit2,
  X,
  HelpCircle
} from 'lucide-react';
import { useSiteSettings } from '../context/SiteSettingsContext';
import { 
  SizeGuideSettings, 
  SizeGuideMeasurementRow, 
  SizeGuideMenRow, 
  SizeGuideTrouserRow,
  SizeGuideColumnDef,
  SizeGuideCustomInstruction
} from '../types/siteSettings';
import { 
  DEFAULT_SIZE_GUIDE_SETTINGS, 
  DEFAULT_WOMEN_COLUMNS, 
  DEFAULT_MEN_COLUMNS 
} from '../services/siteSettingsApi';
import { SizeGuide } from './ui/FashionComponents';

type ActiveDepartment = 'women' | 'men' | 'trousers' | 'instructions';

const POPULAR_COLUMN_SUGGESTIONS = [
  { label: 'Sleeve Length', key: 'sleeve', tip: 'Measure from the shoulder seam along the outer arm down to the wrist bone.' },
  { label: 'Shoulder Width', key: 'shoulder', tip: 'Measure horizontally across the back from the edge of one shoulder bone to the other.' },
  { label: 'Across Back', key: 'across_back', tip: 'Measure across the back at midpoint between armpit seams.' },
  { label: 'Garment Length', key: 'length', tip: 'Measure from the highest point of the shoulder seam straight down to the bottom hemline.' },
  { label: 'Bicep', key: 'bicep', tip: 'Measure around the fullest part of the upper arm muscle.' },
  { label: 'Thigh', key: 'thigh', tip: 'Measure around the fullest circumference of the upper thigh.' },
  { label: 'Armhole', key: 'armhole', tip: 'Measure around the armpit curve where the sleeve connects to the body.' },
  { label: 'Collar / Neck', key: 'collar', tip: 'Measure around the base of the neck where the collar sits.' },
  { label: 'Inseam', key: 'inseam', tip: 'Measure from the inner crotch seam down to the ankle hem.' },
];

export default function AdminSizeGuideEditor() {
  const { settings, updateSection, refreshSettings } = useSiteSettings();
  const [activeTab, setActiveTab] = useState<ActiveDepartment>('women');
  
  // Local state for the editable size guide configuration
  const [chartData, setChartData] = useState<SizeGuideSettings>(() => {
    const raw = settings.size_guide || DEFAULT_SIZE_GUIDE_SETTINGS;
    return {
      ...raw,
      womenColumns: raw.womenColumns && raw.womenColumns.length > 0 ? raw.womenColumns : DEFAULT_WOMEN_COLUMNS,
      menColumns: raw.menColumns && raw.menColumns.length > 0 ? raw.menColumns : DEFAULT_MEN_COLUMNS,
      customInstructions: raw.customInstructions || [],
    };
  });

  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  // Column addition modal state
  const [isAddColumnOpen, setIsAddColumnOpen] = useState(false);
  const [newColumnName, setNewColumnName] = useState('');
  const [newColumnDepartment, setNewColumnDepartment] = useState<'women' | 'men'>('women');
  const [newColumnDefaultValue, setNewColumnDefaultValue] = useState('');
  const [newColumnInstructionTip, setNewColumnInstructionTip] = useState('');

  // Custom instruction state
  const [newInstructionTitle, setNewInstructionTitle] = useState('');
  const [newInstructionText, setNewInstructionText] = useState('');
  const [isAddInstructionOpen, setIsAddInstructionOpen] = useState(false);

  // Synchronize if site settings reload
  useEffect(() => {
    if (settings.size_guide && !hasUnsavedChanges) {
      setChartData({
        ...settings.size_guide,
        womenColumns: settings.size_guide.womenColumns && settings.size_guide.womenColumns.length > 0 
          ? settings.size_guide.womenColumns 
          : DEFAULT_WOMEN_COLUMNS,
        menColumns: settings.size_guide.menColumns && settings.size_guide.menColumns.length > 0 
          ? settings.size_guide.menColumns 
          : DEFAULT_MEN_COLUMNS,
        customInstructions: settings.size_guide.customInstructions || [],
      });
    }
  }, [settings.size_guide, hasUnsavedChanges]);

  // Helper to get active columns
  const activeWomenColumns: SizeGuideColumnDef[] = chartData.womenColumns || DEFAULT_WOMEN_COLUMNS;
  const activeMenColumns: SizeGuideColumnDef[] = chartData.menColumns || DEFAULT_MEN_COLUMNS;

  // Auto-formatter helper: if user enters raw number e.g. "32", convert to '32" | 81cm'
  const autoFormatDualUnits = (rawVal: string): string => {
    const trimmed = (rawVal || '').trim();
    const match = trimmed.match(/^(\d+(\.\d+)?)$/);
    if (match) {
      const inches = parseFloat(match[1]);
      const cm = Math.round(inches * 2.54);
      return `${inches}" | ${cm}cm`;
    }
    return rawVal;
  };

  // Add a new column to either women or men table
  const handleConfirmAddColumn = () => {
    if (!newColumnName.trim()) return;

    const slug = newColumnName
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '');

    const finalKey = slug || `col_${Date.now()}`;
    const newColDef: SizeGuideColumnDef = {
      key: finalKey,
      label: newColumnName.trim(),
      isCustom: true,
    };

    if (newColumnDepartment === 'women') {
      // Check if key already exists
      if (activeWomenColumns.some((c) => c.key === finalKey)) {
        setErrorMessage(`Column with key "${finalKey}" already exists.`);
        return;
      }

      setChartData((prev) => {
        const nextCols = [...(prev.womenColumns || DEFAULT_WOMEN_COLUMNS), newColDef];
        const nextRows = prev.women.map((r) => ({
          ...r,
          [finalKey]: newColumnDefaultValue.trim() ? autoFormatDualUnits(newColumnDefaultValue.trim()) : '',
        }));
        
        let nextCustomInstructions = prev.customInstructions || [];
        if (newColumnInstructionTip.trim()) {
          nextCustomInstructions = [
            ...nextCustomInstructions,
            { id: finalKey, title: newColumnName.trim(), text: newColumnInstructionTip.trim() }
          ];
        }

        return { ...prev, womenColumns: nextCols, women: nextRows, customInstructions: nextCustomInstructions };
      });
    } else {
      if (activeMenColumns.some((c) => c.key === finalKey)) {
        setErrorMessage(`Column with key "${finalKey}" already exists.`);
        return;
      }

      setChartData((prev) => {
        const nextCols = [...(prev.menColumns || DEFAULT_MEN_COLUMNS), newColDef];
        const nextRows = prev.men.map((r) => ({
          ...r,
          [finalKey]: newColumnDefaultValue.trim() ? autoFormatDualUnits(newColumnDefaultValue.trim()) : '',
        }));

        let nextCustomInstructions = prev.customInstructions || [];
        if (newColumnInstructionTip.trim()) {
          nextCustomInstructions = [
            ...nextCustomInstructions,
            { id: finalKey, title: newColumnName.trim(), text: newColumnInstructionTip.trim() }
          ];
        }

        return { ...prev, menColumns: nextCols, men: nextRows, customInstructions: nextCustomInstructions };
      });
    }

    setHasUnsavedChanges(true);
    setIsAddColumnOpen(false);
    setNewColumnName('');
    setNewColumnDefaultValue('');
    setNewColumnInstructionTip('');
  };

  // Delete a column
  const handleDeleteColumn = (department: 'women' | 'men', columnKey: string, columnLabel: string) => {
    if (window.confirm(`Delete the "${columnLabel}" column? This will remove all measurements stored in this column.`)) {
      setChartData((prev) => {
        const nextInstructions = (prev.customInstructions || []).filter(
          (ci) => ci.id !== columnKey && ci.title.toLowerCase() !== columnLabel.toLowerCase()
        );
        if (department === 'women') {
          const nextCols = (prev.womenColumns || DEFAULT_WOMEN_COLUMNS).filter((c) => c.key !== columnKey);
          const nextRows = prev.women.map((r) => {
            const copy = { ...r };
            delete copy[columnKey];
            return copy;
          });
          return { ...prev, womenColumns: nextCols, women: nextRows, customInstructions: nextInstructions };
        } else {
          const nextCols = (prev.menColumns || DEFAULT_MEN_COLUMNS).filter((c) => c.key !== columnKey);
          const nextRows = prev.men.map((r) => {
            const copy = { ...r };
            delete copy[columnKey];
            return copy;
          });
          return { ...prev, menColumns: nextCols, men: nextRows, customInstructions: nextInstructions };
        }
      });
      setHasUnsavedChanges(true);
    }
  };

  // Helper to update a row value for any column key
  const handleUpdateRowCell = (
    department: 'women' | 'men',
    rowIndex: number,
    fieldKey: string,
    value: string
  ) => {
    setChartData((prev) => {
      if (department === 'women') {
        const updated = [...prev.women];
        updated[rowIndex] = { ...updated[rowIndex], [fieldKey]: value };
        return { ...prev, women: updated };
      } else {
        const updated = [...prev.men];
        updated[rowIndex] = { ...updated[rowIndex], [fieldKey]: value };
        return { ...prev, men: updated };
      }
    });
    setHasUnsavedChanges(true);
  };

  // Row addition
  const handleAddRow = (department: 'women' | 'men') => {
    setChartData((prev) => {
      if (department === 'women') {
        const cols = prev.womenColumns || DEFAULT_WOMEN_COLUMNS;
        const newRow: SizeGuideMeasurementRow = {};
        cols.forEach((col) => {
          if (col.key === 'uk') newRow[col.key] = 'New Size';
          else if (col.key === 'us') newRow[col.key] = 'US Size';
          else if (col.key === 'eu') newRow[col.key] = 'EU Size';
          else newRow[col.key] = '34" | 86cm';
        });
        return { ...prev, women: [...prev.women, newRow] };
      } else {
        const cols = prev.menColumns || DEFAULT_MEN_COLUMNS;
        const newRow: SizeGuideMenRow = {};
        cols.forEach((col) => {
          if (col.key === 'uk') newRow[col.key] = 'New (40)';
          else if (col.key === 'us') newRow[col.key] = 'New (40)';
          else if (col.key === 'eu') newRow[col.key] = 'New (50)';
          else newRow[col.key] = '38" | 97cm';
        });
        return { ...prev, men: [...prev.men, newRow] };
      }
    });
    setHasUnsavedChanges(true);
  };

  const handleDeleteRow = (department: 'women' | 'men', index: number) => {
    setChartData((prev) => ({
      ...prev,
      [department]: prev[department].filter((_, i) => i !== index),
    }));
    setHasUnsavedChanges(true);
  };

  const handleMoveRow = (department: 'women' | 'men', index: number, direction: 'up' | 'down') => {
    setChartData((prev) => {
      const updated = [...prev[department]];
      const targetIndex = direction === 'up' ? index - 1 : index + 1;
      if (targetIndex < 0 || targetIndex >= updated.length) return prev;
      const temp = updated[index];
      updated[index] = updated[targetIndex];
      updated[targetIndex] = temp;
      return { ...prev, [department]: updated };
    });
    setHasUnsavedChanges(true);
  };

  // Trouser length methods
  const handleUpdateTrouserRow = (index: number, field: keyof SizeGuideTrouserRow, value: string) => {
    setChartData((prev) => {
      const updated = [...prev.trousers];
      updated[index] = { ...updated[index], [field]: value };
      return { ...prev, trousers: updated };
    });
    setHasUnsavedChanges(true);
  };

  const handleAddTrouserRow = () => {
    setChartData((prev) => ({
      ...prev,
      trousers: [
        ...prev.trousers,
        { length: 'Extra Long', measurement: '33" | 84cm' }
      ]
    }));
    setHasUnsavedChanges(true);
  };

  const handleDeleteTrouserRow = (index: number) => {
    setChartData((prev) => ({
      ...prev,
      trousers: prev.trousers.filter((_, i) => i !== index)
    }));
    setHasUnsavedChanges(true);
  };

  // Instruction handlers
  const handleUpdateInstruction = (field: keyof SizeGuideSettings['instructions'], value: string) => {
    setChartData((prev) => ({
      ...prev,
      instructions: {
        ...prev.instructions,
        [field]: value
      }
    }));
    setHasUnsavedChanges(true);
  };

  const handleAddCustomInstruction = () => {
    if (!newInstructionTitle.trim() || !newInstructionText.trim()) return;
    const newInst: SizeGuideCustomInstruction = {
      id: `inst_${Date.now()}`,
      title: newInstructionTitle.trim(),
      text: newInstructionText.trim(),
    };
    setChartData((prev) => ({
      ...prev,
      customInstructions: [...(prev.customInstructions || []), newInst],
    }));
    setNewInstructionTitle('');
    setNewInstructionText('');
    setIsAddInstructionOpen(false);
    setHasUnsavedChanges(true);
  };

  const handleDeleteCustomInstruction = (id: string) => {
    setChartData((prev) => ({
      ...prev,
      customInstructions: (prev.customInstructions || []).filter((item) => item.id !== id),
    }));
    setHasUnsavedChanges(true);
  };

  // Reset to factory defaults
  const handleResetDefaults = () => {
    if (window.confirm('Reset all size guide charts, custom columns, and instructions back to factory defaults? Any unsaved edits will be discarded.')) {
      setChartData({
        ...DEFAULT_SIZE_GUIDE_SETTINGS,
        womenColumns: DEFAULT_WOMEN_COLUMNS,
        menColumns: DEFAULT_MEN_COLUMNS,
        customInstructions: [],
      });
      setHasUnsavedChanges(true);
    }
  };

  // Save changes
  const handleSaveChanges = async () => {
    setIsSaving(true);
    setErrorMessage(null);
    setSaveSuccess(false);

    try {
      const payload: SizeGuideSettings = {
        ...chartData,
        updated_at: new Date().toISOString()
      };

      await updateSection('size_guide' as any, payload as any);

      if (typeof window !== 'undefined') {
        localStorage.setItem('ropenix_size_guide_settings', JSON.stringify(payload));
        window.dispatchEvent(new CustomEvent('ropenix_size_guide_updated', { detail: { data: payload } }));
      }

      setHasUnsavedChanges(false);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 4000);
      await refreshSettings();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to save size guide configuration.';
      setErrorMessage(msg);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden font-sans">
      {/* Header Banner */}
      <div className="p-6 border-b border-slate-150 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4 bg-gradient-to-r from-slate-50 to-indigo-50/30 dark:from-slate-900 dark:to-indigo-950/20">
        <div className="flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-indigo-100 dark:bg-indigo-900/60 flex items-center justify-center text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5">
            <Ruler className="w-5 h-5 stroke-[1.5]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-medium text-slate-900 dark:text-white">
                Dynamic Size Guide &amp; Fit Editor
              </h2>
              <span className="px-2 py-0.5 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-[10px] font-mono font-medium rounded-full border border-indigo-200 dark:border-indigo-800">
                CUSTOM COLUMNS &amp; STORE SYNC
              </span>
            </div>
            <p className="text-xs font-normal text-slate-500 dark:text-slate-400 mt-1 max-w-2xl leading-relaxed">
              Add custom measurement columns (such as <strong>Sleeve</strong>, <strong>Shoulder</strong>, <strong>Bicep</strong>, or <strong>Across Back</strong>), configure dual inches/cm measurements, and customize fitting guides.
            </p>
          </div>
        </div>

        {/* Global Action CTAs */}
        <div className="flex items-center gap-2 shrink-0 self-end md:self-auto">
          <button
            type="button"
            onClick={() => setIsPreviewOpen(true)}
            className="px-3.5 py-2 bg-white dark:bg-slate-800 border border-slate-250 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-medium transition-all shadow-2xs flex items-center gap-1.5 cursor-pointer"
            title="Preview how customers view this modal"
          >
            <Eye className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 stroke-[1.5]" />
            <span>Preview Modal</span>
          </button>

          <button
            type="button"
            onClick={handleResetDefaults}
            className="px-3.5 py-2 bg-white dark:bg-slate-800 border border-slate-250 dark:border-slate-700 hover:bg-rose-50 dark:hover:bg-rose-950/30 hover:border-rose-300 text-slate-700 dark:text-slate-300 hover:text-rose-600 rounded-xl text-xs font-medium transition-all shadow-2xs flex items-center gap-1.5 cursor-pointer"
            title="Reset to factory size charts"
          >
            <RotateCcw className="w-3.5 h-3.5 stroke-[1.5]" />
            <span>Reset Defaults</span>
          </button>

          <button
            type="button"
            onClick={handleSaveChanges}
            disabled={isSaving}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-xl text-xs font-medium transition-all shadow-sm flex items-center gap-1.5 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5 stroke-[1.5]" />
            <span>{isSaving ? 'Saving Changes...' : 'Save Size Charts'}</span>
          </button>
        </div>
      </div>

      {/* Save Success Banner */}
      {saveSuccess && (
        <div className="mx-6 mt-4 p-3 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 rounded-xl flex items-center gap-2 text-emerald-800 dark:text-emerald-200 text-xs font-normal animate-in fade-in duration-200">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>Size guide configuration updated and broadcasted to customer storefront modals successfully.</span>
        </div>
      )}

      {/* Error Alert */}
      {errorMessage && (
        <div className="mx-6 mt-4 p-3 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 rounded-xl flex items-center gap-2 text-rose-800 dark:text-rose-200 text-xs font-normal">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{errorMessage}</span>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            className="ml-auto text-xs text-rose-500 hover:text-rose-700 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Navigation Sub-Tabs Bar */}
      <div className="flex border-b border-slate-150 dark:border-slate-800 px-6 pt-3 bg-slate-50/50 dark:bg-slate-900/50 overflow-x-auto scrollbar-none gap-2">
        <button
          type="button"
          onClick={() => setActiveTab('women')}
          className={`pb-3 px-3 text-xs font-medium transition-all border-b-2 cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
            activeTab === 'women'
              ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <span>Women&apos;s Sizing</span>
          <span className="px-1.5 py-0.5 rounded-full text-[10px] font-mono bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
            {chartData.women.length} sizes · {activeWomenColumns.length} cols
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('men')}
          className={`pb-3 px-3 text-xs font-medium transition-all border-b-2 cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
            activeTab === 'men'
              ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <span>Men&apos;s Sizing</span>
          <span className="px-1.5 py-0.5 rounded-full text-[10px] font-mono bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
            {chartData.men.length} sizes · {activeMenColumns.length} cols
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('trousers')}
          className={`pb-3 px-3 text-xs font-medium transition-all border-b-2 cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
            activeTab === 'trousers'
              ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <span>Trousers Inseam</span>
          <span className="px-1.5 py-0.5 rounded-full text-[10px] font-mono bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
            {chartData.trousers.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('instructions')}
          className={`pb-3 px-3 text-xs font-medium transition-all border-b-2 cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
            activeTab === 'instructions'
              ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <span>Instructions &amp; Concierge</span>
          {(chartData.customInstructions || []).length > 0 && (
            <span className="px-1.5 py-0.5 rounded-full text-[10px] font-mono bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800">
              +{(chartData.customInstructions || []).length} custom
            </span>
          )}
        </button>
      </div>

      {/* Main Tab View Contents */}
      <div className="p-6">
        {/* ========================================================================= */}
        {/* TAB 1: WOMEN'S SIZE CHART */}
        {/* ========================================================================= */}
        {activeTab === 'women' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-medium text-slate-900 dark:text-white flex items-center gap-2">
                  <span>Women&apos;s Editorial Size &amp; Body Measurements</span>
                  <span className="text-2xs font-mono font-normal text-slate-500 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-md">
                    {activeWomenColumns.length} columns active
                  </span>
                </h3>
                <p className="text-xs font-normal text-slate-500 dark:text-slate-400 mt-0.5">
                  Values support dual format (e.g. <code className="px-1 py-0.5 bg-slate-100 dark:bg-slate-800 rounded font-mono text-[11px]">31&quot; | 79cm</code>). Type a bare number like <code className="px-1 py-0.5 bg-slate-100 dark:bg-slate-800 rounded font-mono text-[11px]">32</code> to auto-convert.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setNewColumnDepartment('women');
                    setIsAddColumnOpen(true);
                  }}
                  className="px-3 py-1.5 bg-white dark:bg-slate-800 hover:bg-slate-50 text-slate-700 dark:text-slate-200 border border-slate-250 dark:border-slate-700 rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs"
                >
                  <Columns className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 stroke-[1.5]" />
                  <span>+ Add Column (e.g. Sleeve, Shoulder)</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleAddRow('women')}
                  className="px-3 py-1.5 bg-indigo-50 dark:bg-indigo-950/50 hover:bg-indigo-100 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 rounded-lg text-xs font-medium transition-colors flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <Plus className="w-3.5 h-3.5 stroke-[1.5]" />
                  <span>Add Size Row</span>
                </button>
              </div>
            </div>

            {/* Active Columns Pill Bar with Clear Delete (X) Actions */}
            <div className="flex flex-wrap items-center gap-1.5 p-2 bg-slate-50 dark:bg-slate-850/60 rounded-xl border border-slate-200 dark:border-slate-800 text-xs">
              <span className="text-[11px] font-normal text-slate-500 uppercase tracking-wide mr-1">Active Columns:</span>
              {activeWomenColumns.map((col) => {
                const isDeletable = col.key !== 'uk' && col.key !== 'us' && col.key !== 'eu';
                return (
                  <span
                    key={col.key}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 text-xs font-normal shadow-2xs"
                  >
                    <span>{col.label}</span>
                    {isDeletable ? (
                      <button
                        type="button"
                        onClick={() => handleDeleteColumn('women', col.key, col.label)}
                        title={`Delete "${col.label}" column`}
                        className="text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 p-0.5 rounded transition-colors cursor-pointer"
                        aria-label={`Delete ${col.label} column`}
                      >
                        <X className="w-3.5 h-3.5 stroke-[2]" />
                      </button>
                    ) : (
                      <span className="text-[9.5px] text-slate-400 font-mono">fixed</span>
                    )}
                  </span>
                );
              })}
            </div>

            <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
              <table className="w-full text-left text-xs min-w-[720px]">
                <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400 font-mono text-[11px] border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    {activeWomenColumns.map((col) => {
                      const isDeletable = col.key !== 'uk' && col.key !== 'us' && col.key !== 'eu';
                      return (
                        <th key={col.key} className="py-2.5 px-3 uppercase tracking-wider font-normal whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <span>{col.label}</span>
                            {isDeletable && (
                              <button
                                type="button"
                                onClick={() => handleDeleteColumn('women', col.key, col.label)}
                                title={`Delete "${col.label}" column`}
                                className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-slate-200/80 hover:bg-rose-100 dark:bg-slate-700 dark:hover:bg-rose-950/60 text-slate-400 hover:text-rose-600 transition-colors cursor-pointer"
                                aria-label={`Delete ${col.label} column`}
                              >
                                <X className="w-2.5 h-2.5 stroke-[2]" />
                              </button>
                            )}
                          </div>
                        </th>
                      );
                    })}
                    <th className="py-2.5 px-3 text-right uppercase tracking-wider font-normal">ACTIONS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-150 dark:divide-slate-800">
                  {chartData.women.map((row, idx) => (
                    <tr key={`women-${idx}`} className="hover:bg-slate-50/60 dark:hover:bg-slate-850/40 transition-colors">
                      {activeWomenColumns.map((col) => {
                        const val = row[col.key] || '';
                        const isSizeCodeCol = col.key === 'uk' || col.key === 'us' || col.key === 'eu';
                        return (
                          <td key={col.key} className="p-2">
                            <input
                              type="text"
                              value={val}
                              onBlur={(e) => {
                                if (!isSizeCodeCol) {
                                  handleUpdateRowCell('women', idx, col.key, autoFormatDualUnits(e.target.value));
                                }
                              }}
                              onChange={(e) => handleUpdateRowCell('women', idx, col.key, e.target.value)}
                              placeholder={isSizeCodeCol ? col.label : 'e.g. 33" | 84cm'}
                              className={`px-2 py-1 bg-white dark:bg-slate-800 border border-slate-250 dark:border-slate-700 rounded-md text-xs focus:ring-1 focus:ring-indigo-500 focus:outline-none ${
                                isSizeCodeCol
                                  ? 'w-24 font-medium'
                                  : 'w-32 font-normal font-mono'
                              }`}
                            />
                          </td>
                        );
                      })}
                      <td className="p-2 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleMoveRow('women', idx, 'up')}
                            disabled={idx === 0}
                            title="Move up"
                            className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMoveRow('women', idx, 'down')}
                            disabled={idx === chartData.women.length - 1}
                            title="Move down"
                            className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteRow('women', idx)}
                            title="Delete row"
                            className="p-1 text-slate-400 hover:text-rose-600 disabled:opacity-30 cursor-pointer ml-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 2: MEN'S SIZE CHART */}
        {/* ========================================================================= */}
        {activeTab === 'men' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-medium text-slate-900 dark:text-white flex items-center gap-2">
                  <span>Men&apos;s Tailoring &amp; Ready-to-Wear Size Conversions</span>
                  <span className="text-2xs font-mono font-normal text-slate-500 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-md">
                    {activeMenColumns.length} columns active
                  </span>
                </h3>
                <p className="text-xs font-normal text-slate-500 dark:text-slate-400 mt-0.5">
                  Includes chest, waist, hip, collar, and any custom measurements (sleeve, shoulder, length). Type numbers to auto-format.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setNewColumnDepartment('men');
                    setIsAddColumnOpen(true);
                  }}
                  className="px-3 py-1.5 bg-white dark:bg-slate-800 hover:bg-slate-50 text-slate-700 dark:text-slate-200 border border-slate-250 dark:border-slate-700 rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs"
                >
                  <Columns className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 stroke-[1.5]" />
                  <span>+ Add Column (e.g. Sleeve, Shoulder)</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleAddRow('men')}
                  className="px-3 py-1.5 bg-indigo-50 dark:bg-indigo-950/50 hover:bg-indigo-100 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 rounded-lg text-xs font-medium transition-colors flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <Plus className="w-3.5 h-3.5 stroke-[1.5]" />
                  <span>Add Size Row</span>
                </button>
              </div>
            </div>

            {/* Active Columns Pill Bar with Clear Delete (X) Actions */}
            <div className="flex flex-wrap items-center gap-1.5 p-2 bg-slate-50 dark:bg-slate-850/60 rounded-xl border border-slate-200 dark:border-slate-800 text-xs">
              <span className="text-[11px] font-normal text-slate-500 uppercase tracking-wide mr-1">Active Columns:</span>
              {activeMenColumns.map((col) => {
                const isDeletable = col.key !== 'uk' && col.key !== 'us' && col.key !== 'eu';
                return (
                  <span
                    key={col.key}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 text-xs font-normal shadow-2xs"
                  >
                    <span>{col.label}</span>
                    {isDeletable ? (
                      <button
                        type="button"
                        onClick={() => handleDeleteColumn('men', col.key, col.label)}
                        title={`Delete "${col.label}" column`}
                        className="text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 p-0.5 rounded transition-colors cursor-pointer"
                        aria-label={`Delete ${col.label} column`}
                      >
                        <X className="w-3.5 h-3.5 stroke-[2]" />
                      </button>
                    ) : (
                      <span className="text-[9.5px] text-slate-400 font-mono">fixed</span>
                    )}
                  </span>
                );
              })}
            </div>

            <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
              <table className="w-full text-left text-xs min-w-[780px]">
                <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400 font-mono text-[11px] border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    {activeMenColumns.map((col) => {
                      const isDeletable = col.key !== 'uk' && col.key !== 'us' && col.key !== 'eu';
                      return (
                        <th key={col.key} className="py-2.5 px-3 uppercase tracking-wider font-normal whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <span>{col.label}</span>
                            {isDeletable && (
                              <button
                                type="button"
                                onClick={() => handleDeleteColumn('men', col.key, col.label)}
                                title={`Delete "${col.label}" column`}
                                className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-slate-200/80 hover:bg-rose-100 dark:bg-slate-700 dark:hover:bg-rose-950/60 text-slate-400 hover:text-rose-600 transition-colors cursor-pointer"
                                aria-label={`Delete ${col.label} column`}
                              >
                                <X className="w-2.5 h-2.5 stroke-[2]" />
                              </button>
                            )}
                          </div>
                        </th>
                      );
                    })}
                    <th className="py-2.5 px-3 text-right uppercase tracking-wider font-normal">ACTIONS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-150 dark:divide-slate-800">
                  {chartData.men.map((row, idx) => (
                    <tr key={`men-${idx}`} className="hover:bg-slate-50/60 dark:hover:bg-slate-850/40 transition-colors">
                      {activeMenColumns.map((col) => {
                        const val = row[col.key] || '';
                        const isSizeCodeCol = col.key === 'uk' || col.key === 'us' || col.key === 'eu';
                        return (
                          <td key={col.key} className="p-2">
                            <input
                              type="text"
                              value={val}
                              onBlur={(e) => {
                                if (!isSizeCodeCol) {
                                  handleUpdateRowCell('men', idx, col.key, autoFormatDualUnits(e.target.value));
                                }
                              }}
                              onChange={(e) => handleUpdateRowCell('men', idx, col.key, e.target.value)}
                              placeholder={isSizeCodeCol ? col.label : 'e.g. 38" | 97cm'}
                              className={`px-2 py-1 bg-white dark:bg-slate-800 border border-slate-250 dark:border-slate-700 rounded-md text-xs focus:ring-1 focus:ring-indigo-500 focus:outline-none ${
                                isSizeCodeCol
                                  ? 'w-24 font-medium'
                                  : 'w-28 font-normal font-mono'
                              }`}
                            />
                          </td>
                        );
                      })}
                      <td className="p-2 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleMoveRow('men', idx, 'up')}
                            disabled={idx === 0}
                            title="Move up"
                            className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMoveRow('men', idx, 'down')}
                            disabled={idx === chartData.men.length - 1}
                            title="Move down"
                            className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteRow('men', idx)}
                            title="Delete row"
                            className="p-1 text-slate-400 hover:text-rose-600 disabled:opacity-30 cursor-pointer ml-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 3: TROUSERS INSEAM LENGTH */}
        {/* ========================================================================= */}
        {activeTab === 'trousers' && (
          <div className="space-y-4 max-w-2xl">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-medium text-slate-900 dark:text-white">
                  Recommended Trousers &amp; Slacks Inseam Length
                </h3>
                <p className="text-xs font-normal text-slate-500 dark:text-slate-400 mt-0.5">
                  Body measurement from inner thigh / crotch to lower ankle.
                </p>
              </div>
              <button
                type="button"
                onClick={handleAddTrouserRow}
                className="px-3 py-1.5 bg-indigo-50 dark:bg-indigo-950/50 hover:bg-indigo-100 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 rounded-lg text-xs font-medium transition-colors flex items-center gap-1 cursor-pointer shrink-0"
              >
                <Plus className="w-3.5 h-3.5 stroke-[1.5]" />
                <span>Add Inseam Length</span>
              </button>
            </div>

            <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400 font-mono text-[11px] border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="py-2.5 px-3">RECOMMENDED LENGTH LABEL</th>
                    <th className="py-2.5 px-3">INSIDE LEG TO ANKLE (DUAL UNITS)</th>
                    <th className="py-2.5 px-3 text-right">ACTION</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-150 dark:divide-slate-800">
                  {chartData.trousers.map((row, idx) => (
                    <tr key={`trouser-${idx}`} className="hover:bg-slate-50/60 dark:hover:bg-slate-850/40 transition-colors">
                      <td className="p-2">
                        <input
                          type="text"
                          value={row.length}
                          onChange={(e) => handleUpdateTrouserRow(idx, 'length', e.target.value)}
                          placeholder="e.g. Regular"
                          className="w-40 px-2 py-1 bg-white dark:bg-slate-800 border border-slate-250 dark:border-slate-700 rounded-md text-xs font-medium focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                        />
                      </td>
                      <td className="p-2">
                        <input
                          type="text"
                          value={row.measurement}
                          onBlur={(e) => handleUpdateTrouserRow(idx, 'measurement', autoFormatDualUnits(e.target.value))}
                          onChange={(e) => handleUpdateTrouserRow(idx, 'measurement', e.target.value)}
                          placeholder="e.g. 29&quot; | 74cm"
                          className="w-48 px-2 py-1 bg-white dark:bg-slate-800 border border-slate-250 dark:border-slate-700 rounded-md text-xs font-normal font-mono focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                        />
                      </td>
                      <td className="p-2 text-right">
                        <button
                          type="button"
                          onClick={() => handleDeleteTrouserRow(idx)}
                          title="Delete row"
                          className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 4: INSTRUCTIONS & CONCIERGE TEXT */}
        {/* ========================================================================= */}
        {activeTab === 'instructions' && (
          <div className="space-y-6 max-w-3xl">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-medium text-slate-900 dark:text-white">
                  Customer Measuring Instructions &amp; Concierge Support
                </h3>
                <p className="text-xs font-normal text-slate-500 dark:text-slate-400 mt-0.5">
                  These numbered guide prompts are displayed on the right column of the interactive mannequin modal.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsAddInstructionOpen(true)}
                className="px-3 py-1.5 bg-indigo-50 dark:bg-indigo-950/50 hover:bg-indigo-100 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 rounded-lg text-xs font-medium transition-colors flex items-center gap-1 cursor-pointer shrink-0"
              >
                <Plus className="w-3.5 h-3.5 stroke-[1.5]" />
                <span>+ Add Measuring Tip (e.g. Sleeve / Shoulder)</span>
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4">
              {/* 1. Bust */}
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  1. Bust Measuring Instruction
                </label>
                <input
                  type="text"
                  value={chartData.instructions.bust}
                  onChange={(e) => handleUpdateInstruction('bust', e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-250 dark:border-slate-700 rounded-xl text-xs font-normal focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                />
              </div>

              {/* 2. Waist */}
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  2. Waist Measuring Instruction
                </label>
                <input
                  type="text"
                  value={chartData.instructions.waist}
                  onChange={(e) => handleUpdateInstruction('waist', e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-250 dark:border-slate-700 rounded-xl text-xs font-normal focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                />
              </div>

              {/* 3. Hips */}
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  3. Hips Measuring Instruction
                </label>
                <input
                  type="text"
                  value={chartData.instructions.hips}
                  onChange={(e) => handleUpdateInstruction('hips', e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-250 dark:border-slate-700 rounded-xl text-xs font-normal focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                />
              </div>

              {/* 4. Inside Leg */}
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  4. Inside Leg Measuring Instruction
                </label>
                <input
                  type="text"
                  value={chartData.instructions.insideLeg}
                  onChange={(e) => handleUpdateInstruction('insideLeg', e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-250 dark:border-slate-700 rounded-xl text-xs font-normal focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                />
              </div>

              {/* Custom Added Instructions (e.g. Sleeve, Shoulder) */}
              {(chartData.customInstructions || []).map((ci, index) => (
                <div key={ci.id} className="p-3.5 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-indigo-600 dark:text-indigo-400 flex items-center gap-1.5">
                      <HelpCircle className="w-3.5 h-3.5 stroke-[1.5]" />
                      <span>{4 + index + 1}. {ci.title} Measuring Guidance</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDeleteCustomInstruction(ci.id)}
                      className="text-xs text-slate-400 hover:text-rose-600 cursor-pointer flex items-center gap-1"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Remove</span>
                    </button>
                  </div>
                  <input
                    type="text"
                    value={ci.text}
                    onChange={(e) => {
                      const updated = (chartData.customInstructions || []).map((item) =>
                        item.id === ci.id ? { ...item, text: e.target.value } : item
                      );
                      setChartData((prev) => ({ ...prev, customInstructions: updated }));
                      setHasUnsavedChanges(true);
                    }}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-250 dark:border-slate-700 rounded-lg text-xs font-normal focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                  />
                </div>
              ))}

              {/* Concierge Support Email & Phone */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Concierge Support Email
                  </label>
                  <input
                    type="email"
                    value={chartData.instructions.conciergeEmail}
                    onChange={(e) => handleUpdateInstruction('conciergeEmail', e.target.value)}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-250 dark:border-slate-700 rounded-xl text-xs font-normal focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Concierge WhatsApp / Phone
                  </label>
                  <input
                    type="text"
                    value={chartData.instructions.conciergePhone}
                    onChange={(e) => handleUpdateInstruction('conciergePhone', e.target.value)}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-250 dark:border-slate-700 rounded-xl text-xs font-normal focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                  />
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Add Column Dialog Modal */}
      {isAddColumnOpen && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl relative animate-in zoom-in-95 duration-200 space-y-4">
            <button
              type="button"
              onClick={() => setIsAddColumnOpen(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-indigo-100 dark:bg-indigo-900/60 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
                <Columns className="w-4 h-4 stroke-[1.5]" />
              </div>
              <div>
                <h3 className="text-sm font-medium text-slate-900 dark:text-white">
                  Add New Measurement Column
                </h3>
                <p className="text-xs font-normal text-slate-500">
                  Target Table: <span className="font-medium text-indigo-600 dark:text-indigo-400">{newColumnDepartment === 'women' ? "Women's Sizing Chart" : "Men's Sizing Chart"}</span>
                </p>
              </div>
            </div>

            {/* Target Table Selector */}
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Target Department:
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setNewColumnDepartment('women')}
                  className={`py-1.5 px-3 rounded-xl border text-xs font-medium transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                    newColumnDepartment === 'women'
                      ? 'bg-indigo-50 dark:bg-indigo-950/60 border-indigo-400 text-indigo-700 dark:text-indigo-300 ring-1 ring-indigo-500/30'
                      : 'bg-white dark:bg-slate-800 border-slate-250 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50'
                  }`}
                >
                  <span>Women&apos;s Chart</span>
                  <span className="text-[10px] font-mono px-1.5 py-0.2 rounded-full bg-slate-100 dark:bg-slate-700">
                    {activeWomenColumns.length} cols
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setNewColumnDepartment('men')}
                  className={`py-1.5 px-3 rounded-xl border text-xs font-medium transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                    newColumnDepartment === 'men'
                      ? 'bg-indigo-50 dark:bg-indigo-950/60 border-indigo-400 text-indigo-700 dark:text-indigo-300 ring-1 ring-indigo-500/30'
                      : 'bg-white dark:bg-slate-800 border-slate-250 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50'
                  }`}
                >
                  <span>Men&apos;s Chart</span>
                  <span className="text-[10px] font-mono px-1.5 py-0.2 rounded-full bg-slate-100 dark:bg-slate-700">
                    {activeMenColumns.length} cols
                  </span>
                </button>
              </div>
            </div>

            {/* Quick Pick Presets - High Contrast Dropdown & Chips */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-medium text-slate-900 dark:text-slate-100">
                  Popular Quick Picks:
                </label>
                <span className="text-[10.5px] text-slate-500 font-normal">
                  Select a preset below or click a badge:
                </span>
              </div>

              {/* Direct Select Dropdown */}
              <select
                value={newColumnName}
                onChange={(e) => {
                  const selected = POPULAR_COLUMN_SUGGESTIONS.find((s) => s.label === e.target.value);
                  if (selected) {
                    setNewColumnName(selected.label);
                    setNewColumnInstructionTip(selected.tip);
                  } else {
                    setNewColumnName(e.target.value);
                  }
                }}
                className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-xl text-xs font-medium text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              >
                <option value="">-- Click here to choose a standard measurement --</option>
                {POPULAR_COLUMN_SUGGESTIONS.map((preset) => (
                  <option key={preset.key} value={preset.label}>
                    {preset.label}
                  </option>
                ))}
              </select>

              {/* High-Contrast Badges */}
              <div className="flex flex-wrap gap-1.5 pt-1 max-h-36 overflow-y-auto">
                {POPULAR_COLUMN_SUGGESTIONS.map((preset) => {
                  const isSelected = newColumnName.toLowerCase() === preset.label.toLowerCase();
                  return (
                    <button
                      key={preset.key}
                      type="button"
                      onClick={() => {
                        setNewColumnName(preset.label);
                        setNewColumnInstructionTip(preset.tip);
                      }}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all border cursor-pointer flex items-center gap-1.5 ${
                        isSelected
                          ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                          : 'bg-slate-50 hover:bg-indigo-50 text-slate-800 hover:text-indigo-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-750 border-slate-300 dark:border-slate-600 shadow-2xs'
                      }`}
                    >
                      <Plus className={`w-3 h-3 ${isSelected ? 'text-white' : 'text-indigo-600 dark:text-indigo-400'}`} />
                      <span>{preset.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Column Label Input */}
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Column Header Label (Customizable)
              </label>
              <input
                type="text"
                value={newColumnName}
                onChange={(e) => setNewColumnName(e.target.value)}
                placeholder="e.g. Sleeve Length or Shoulder Width"
                className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-xl text-xs font-medium text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              />
            </div>

            {/* Default Value Input */}
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Default Sample Value (Optional)
              </label>
              <input
                type="text"
                value={newColumnDefaultValue}
                onChange={(e) => setNewColumnDefaultValue(e.target.value)}
                placeholder="e.g. 24&quot; | 61cm"
                className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-xl text-xs font-normal font-mono text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              />
            </div>

            {/* Instruction Tip */}
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Customer Measuring Guidance (Auto-filled from pick)
              </label>
              <input
                type="text"
                value={newColumnInstructionTip}
                onChange={(e) => setNewColumnInstructionTip(e.target.value)}
                placeholder="e.g. Measure from shoulder seam to wrist bone."
                className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-xl text-xs font-normal text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              />
            </div>

            {/* Actions */}
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsAddColumnOpen(false)}
                className="px-3.5 py-1.5 rounded-lg border border-slate-250 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmAddColumn}
                disabled={!newColumnName.trim()}
                className="px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-medium cursor-pointer shadow-xs"
              >
                Insert Column
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Custom Instruction Dialog */}
      {isAddInstructionOpen && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl relative animate-in zoom-in-95 duration-200 space-y-4">
            <button
              type="button"
              onClick={() => setIsAddInstructionOpen(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-indigo-100 dark:bg-indigo-900/60 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
                <HelpCircle className="w-4 h-4 stroke-[1.5]" />
              </div>
              <div>
                <h3 className="text-sm font-medium text-slate-900 dark:text-white">
                  Add Measurement Guide Prompt
                </h3>
                <p className="text-xs font-normal text-slate-500">
                  Adds advice to the customer instructions pane.
                </p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Body Part / Measurement Name
              </label>
              <input
                type="text"
                value={newInstructionTitle}
                onChange={(e) => setNewInstructionTitle(e.target.value)}
                placeholder="e.g. Sleeve or Shoulder Width"
                className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-250 dark:border-slate-700 rounded-xl text-xs font-medium focus:ring-1 focus:ring-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Measurement Instructions
              </label>
              <textarea
                rows={3}
                value={newInstructionText}
                onChange={(e) => setNewInstructionText(e.target.value)}
                placeholder="e.g. Measure from the tip of the shoulder across the outer curve of the elbow to the wrist bone."
                className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-250 dark:border-slate-700 rounded-xl text-xs font-normal focus:ring-1 focus:ring-indigo-500 focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsAddInstructionOpen(false)}
                className="px-3.5 py-1.5 rounded-lg border border-slate-250 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleAddCustomInstruction}
                disabled={!newInstructionTitle.trim() || !newInstructionText.trim()}
                className="px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-medium cursor-pointer shadow-xs"
              >
                Add Tip
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Live Preview Modal Overlay */}
      {isPreviewOpen && (
        <SizeGuide
          open={isPreviewOpen}
          onClose={() => setIsPreviewOpen(false)}
          productName="Preview: Ropenix Atelier Garment"
          categoryName="Fashion & Ready-to-Wear"
          initialGender={activeTab === 'men' ? 'men' : 'women'}
        />
      )}
    </div>
  );
}
