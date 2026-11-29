'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  Sparkles,
  Sliders,
  Tv,
  Map,
  ImageIcon,
  X,
  Lock,
  Globe,
  Check,
  AlertCircle,
  Pencil,
} from 'lucide-react';
import { GameRoomPreset, GameRoomMediaItem } from '@/lib/types';
import { saveGameRoomPreset } from '@/lib/neon';

export interface CustomPresetModalProps {
  isOpen: boolean;
  onClose: () => void;
  onPresetSaved: (preset: GameRoomPreset) => void;
  mediaItems?: GameRoomMediaItem[];
  cardId?: string | null;
  userName?: string | null;
  presetToEdit?: GameRoomPreset | null;
}

const QUICK_COLORS = [
  { name: 'Warm Amber', hex: '#f59e0b', tag: 'Candlelight' },
  { name: 'Arcane Blue', hex: '#38bdf8', tag: 'Electric Blue' },
  { name: 'Eerie Emerald', hex: '#10b981', tag: 'Toxic Glow' },
  { name: 'Crimson Dragon', hex: '#ef4444', tag: 'Dragon Flame' },
  { name: 'Mystic Purple', hex: '#a855f7', tag: 'Void Magic' },
  { name: 'Fire Hearth', hex: '#f16622', tag: 'Tavern Glow' },
  { name: 'Cold Moonlight', hex: '#94a3b8', tag: 'Dim Fog' },
];

const PRESET_TAGS = ['Combat', 'Tavern', 'Dungeon', 'Social', 'Exploration', 'Horror', 'Custom'];

// Built-in standard room scenes and media
export const STANDARD_TABLE_MAPS = [
  { title: 'The Arcane Library Map', url: '/static/media/tables/library.svg', icon: '🗺️' },
  { title: 'Tavern Main Hall Map', url: '/static/media/tables/tavern.svg', icon: '🍻' },
  { title: 'Volcanic Caldera Arena', url: '/static/media/tables/volcano.svg', icon: '🌋' },
  { title: 'Tomb of the Kings Map', url: '/static/media/tables/crypt.svg', icon: '💀' },
  { title: 'Flooded Crypt Map', url: '/static/media/tables/crypt.svg', icon: '🌊' },
  { title: 'Fey Crossroads Map', url: '/static/media/tables/fey.svg', icon: '🌿' },
  { title: 'Shroud of Mystery Fog', url: '', icon: '🌫️' },
];

export const STANDARD_WINDOW_SCENES = [
  { title: 'Rain on Castle Glass', url: '', icon: '🌧️' },
  { title: 'Midnight Tempest & Gale', url: '', icon: '⚡' },
  { title: 'Tavern Village Sunset', url: '', icon: '🌇' },
  { title: 'Dungeon Iron Bars', url: '', icon: '🏰' },
  { title: 'Inferno Skies & Embers', url: '', icon: '🔥' },
  { title: 'Enchanted Wisp Forest', url: '', icon: '🧚' },
  { title: 'Void of Night', url: '', icon: '🌌' },
];

export const STANDARD_FRAME_PORTRAITS = [
  { title: 'Archmage Ignis (Wise Wizard)', url: '/static/media/frames/archmage.svg', icon: '🧙' },
  { title: 'Barnaby the Barkeep', url: '/static/media/frames/barkeep.svg', icon: '🍺' },
  { title: 'Lord Malakor (Lich)', url: '/static/media/frames/lich.svg', icon: '👁️' },
  { title: 'Crypt Guardian (Skeleton)', url: '/static/media/frames/skeleton.svg', icon: '💀' },
  { title: 'Vermithrax the Red Dragon', url: '/static/media/frames/dragon.svg', icon: '🐉' },
  { title: 'Queen Titania (Summer Court)', url: '/static/media/frames/fey.svg', icon: '🧚' },
  { title: 'Shadows / Unseen Stalker', url: '', icon: '🗡️' },
];

export function CustomPresetModal({
  isOpen,
  onClose,
  onPresetSaved,
  mediaItems = [],
  cardId,
  userName,
  presetToEdit = null,
}: CustomPresetModalProps) {
  const isEditing = Boolean(presetToEdit && presetToEdit.id);

  // Form State
  const [name, setName] = useState('');
  const [tag, setTag] = useState('Combat');
  const [description, setDescription] = useState('');
  const [lightingHex, setLightingHex] = useState('#f59e0b');
  const [lightingName, setLightingName] = useState('Warm Amber (Candlelight)');
  const [brightness, setBrightness] = useState(85);

  // Displays State
  const [tableSelectKey, setTableSelectKey] = useState<string>('builtin:The Arcane Library Map');
  const [customTableTitle, setCustomTableTitle] = useState('The Arcane Library Map');
  const [customTableUrl, setCustomTableUrl] = useState('/static/media/tables/library.svg');

  const [windowSelectKey, setWindowSelectKey] = useState<string>('builtin:Rain on Castle Glass');
  const [customWindowTitle, setCustomWindowTitle] = useState('Rain on Castle Glass');
  const [customWindowUrl, setCustomWindowUrl] = useState('');

  const [frameSelectKey, setFrameSelectKey] = useState<string>('builtin:Archmage Ignis (Wise Wizard)');
  const [customFrameTitle, setCustomFrameTitle] = useState('Archmage Ignis (Wise Wizard)');
  const [customFrameUrl, setCustomFrameUrl] = useState('/static/media/frames/archmage.svg');

  // Privacy State
  const [visibility, setVisibility] = useState<'public' | 'private'>('public');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Group mediaItems into categories
  const customTableMaps = useMemo(() => {
    return mediaItems.filter((m) => m.type === 'map' || m.targetScreen === 'table');
  }, [mediaItems]);

  const customWindowScenes = useMemo(() => {
    return mediaItems.filter((m) => m.type === 'video' || m.targetScreen === 'window');
  }, [mediaItems]);

  const customFramePortraits = useMemo(() => {
    return mediaItems.filter((m) => m.type === 'portrait' || m.type === 'image' || m.targetScreen === 'frame');
  }, [mediaItems]);

  const otherMediaItems = useMemo(() => {
    return mediaItems.filter((m) => {
      const isKnown = (
        (m.type === 'map' || m.targetScreen === 'table') ||
        (m.type === 'video' || m.targetScreen === 'window') ||
        (m.type === 'portrait' || m.type === 'image' || m.targetScreen === 'frame')
      );
      return !isKnown;
    });
  }, [mediaItems]);

  // Synchronize form when opening or when presetToEdit changes
  useEffect(() => {
    if (!isOpen) return;

    if (presetToEdit) {
      setName(presetToEdit.name || '');
      setTag(presetToEdit.tag || 'Combat');
      setDescription(presetToEdit.description || '');
      setLightingHex(presetToEdit.lightingHex || '#f59e0b');
      setLightingName(presetToEdit.lightingName || 'Warm Amber');
      setBrightness(presetToEdit.brightness ?? 85);
      setVisibility(presetToEdit.visibility || 'public');

      // 1. Resolve Table Media
      const tableTitle = presetToEdit.tableMedia || '';
      const tableUrl = presetToEdit.tableMediaUrl || '';
      const matchedTableMedia = mediaItems.find(
        (m) => (tableUrl && m.url === tableUrl) || (tableTitle && m.title === tableTitle)
      );
      const matchedBuiltinTable = STANDARD_TABLE_MAPS.find((b) => b.title === tableTitle);

      if (matchedTableMedia) {
        const key = `custom:${matchedTableMedia.id || matchedTableMedia.fileId}`;
        setTableSelectKey(key);
        setCustomTableTitle(matchedTableMedia.title);
        setCustomTableUrl(matchedTableMedia.url);
      } else if (matchedBuiltinTable) {
        setTableSelectKey(`builtin:${matchedBuiltinTable.title}`);
        setCustomTableTitle(matchedBuiltinTable.title);
        setCustomTableUrl(matchedBuiltinTable.url || '');
      } else if (tableTitle || tableUrl) {
        setTableSelectKey('manual');
        setCustomTableTitle(tableTitle);
        setCustomTableUrl(tableUrl);
      } else {
        setTableSelectKey('builtin:The Arcane Library Map');
        setCustomTableTitle('The Arcane Library Map');
        setCustomTableUrl('/static/media/tables/library.svg');
      }

      // 2. Resolve Window Media
      const windowTitle = presetToEdit.windowMedia || '';
      const windowUrl = presetToEdit.windowMediaUrl || '';
      const matchedWindowMedia = mediaItems.find(
        (m) => (windowUrl && m.url === windowUrl) || (windowTitle && m.title === windowTitle)
      );
      const matchedBuiltinWindow = STANDARD_WINDOW_SCENES.find((b) => b.title === windowTitle);

      if (matchedWindowMedia) {
        const key = `custom:${matchedWindowMedia.id || matchedWindowMedia.fileId}`;
        setWindowSelectKey(key);
        setCustomWindowTitle(matchedWindowMedia.title);
        setCustomWindowUrl(matchedWindowMedia.url);
      } else if (matchedBuiltinWindow) {
        setWindowSelectKey(`builtin:${matchedBuiltinWindow.title}`);
        setCustomWindowTitle(matchedBuiltinWindow.title);
        setCustomWindowUrl(matchedBuiltinWindow.url || '');
      } else if (windowTitle || windowUrl) {
        setWindowSelectKey('manual');
        setCustomWindowTitle(windowTitle);
        setCustomWindowUrl(windowUrl);
      } else {
        setWindowSelectKey('builtin:Rain on Castle Glass');
        setCustomWindowTitle('Rain on Castle Glass');
        setCustomWindowUrl('');
      }

      // 3. Resolve Frame Media
      const frameTitle = presetToEdit.frameMedia || '';
      const frameUrl = presetToEdit.frameMediaUrl || '';
      const matchedFrameMedia = mediaItems.find(
        (m) => (frameUrl && m.url === frameUrl) || (frameTitle && m.title === frameTitle)
      );
      const matchedBuiltinFrame = STANDARD_FRAME_PORTRAITS.find((b) => b.title === frameTitle);

      if (matchedFrameMedia) {
        const key = `custom:${matchedFrameMedia.id || matchedFrameMedia.fileId}`;
        setFrameSelectKey(key);
        setCustomFrameTitle(matchedFrameMedia.title);
        setCustomFrameUrl(matchedFrameMedia.url);
      } else if (matchedBuiltinFrame) {
        setFrameSelectKey(`builtin:${matchedBuiltinFrame.title}`);
        setCustomFrameTitle(matchedBuiltinFrame.title);
        setCustomFrameUrl(matchedBuiltinFrame.url || '');
      } else if (frameTitle || frameUrl) {
        setFrameSelectKey('manual');
        setCustomFrameTitle(frameTitle);
        setCustomFrameUrl(frameUrl);
      } else {
        setFrameSelectKey('builtin:Archmage Ignis (Wise Wizard)');
        setCustomFrameTitle('Archmage Ignis (Wise Wizard)');
        setCustomFrameUrl('/static/media/frames/archmage.svg');
      }
    } else {
      // Create Mode Initial Values
      setName('');
      setTag('Combat');
      setDescription('');
      setLightingHex('#f59e0b');
      setLightingName('Warm Amber (Candlelight)');
      setBrightness(85);
      setVisibility('public');

      // Default Table Selection
      if (customTableMaps.length > 0) {
        const first = customTableMaps[0];
        setTableSelectKey(`custom:${first.id || first.fileId}`);
        setCustomTableTitle(first.title);
        setCustomTableUrl(first.url);
      } else {
        setTableSelectKey('builtin:The Arcane Library Map');
        setCustomTableTitle('The Arcane Library Map');
        setCustomTableUrl('/static/media/tables/library.svg');
      }

      // Default Window Selection
      if (customWindowScenes.length > 0) {
        const first = customWindowScenes[0];
        setWindowSelectKey(`custom:${first.id || first.fileId}`);
        setCustomWindowTitle(first.title);
        setCustomWindowUrl(first.url);
      } else {
        setWindowSelectKey('builtin:Rain on Castle Glass');
        setCustomWindowTitle('Rain on Castle Glass');
        setCustomWindowUrl('');
      }

      // Default Frame Selection
      if (customFramePortraits.length > 0) {
        const first = customFramePortraits[0];
        setFrameSelectKey(`custom:${first.id || first.fileId}`);
        setCustomFrameTitle(first.title);
        setCustomFrameUrl(first.url);
      } else {
        setFrameSelectKey('builtin:Archmage Ignis (Wise Wizard)');
        setCustomFrameTitle('Archmage Ignis (Wise Wizard)');
        setCustomFrameUrl('/static/media/frames/archmage.svg');
      }
    }

    setError(null);
  }, [isOpen, presetToEdit, mediaItems, customTableMaps, customWindowScenes, customFramePortraits]);

  if (!isOpen) return null;

  // Dropdown Handlers
  const handleTableChange = (value: string) => {
    setTableSelectKey(value);
    if (value.startsWith('builtin:')) {
      const title = value.replace('builtin:', '');
      const item = STANDARD_TABLE_MAPS.find((b) => b.title === title);
      setCustomTableTitle(title);
      setCustomTableUrl(item?.url || '');
    } else if (value.startsWith('custom:')) {
      const mediaId = value.replace('custom:', '');
      const item = mediaItems.find((m) => m.id === mediaId || m.fileId === mediaId);
      if (item) {
        setCustomTableTitle(item.title);
        setCustomTableUrl(item.url);
      }
    }
  };

  const handleWindowChange = (value: string) => {
    setWindowSelectKey(value);
    if (value.startsWith('builtin:')) {
      const title = value.replace('builtin:', '');
      const item = STANDARD_WINDOW_SCENES.find((b) => b.title === title);
      setCustomWindowTitle(title);
      setCustomWindowUrl(item?.url || '');
    } else if (value.startsWith('custom:')) {
      const mediaId = value.replace('custom:', '');
      const item = mediaItems.find((m) => m.id === mediaId || m.fileId === mediaId);
      if (item) {
        setCustomWindowTitle(item.title);
        setCustomWindowUrl(item.url);
      }
    }
  };

  const handleFrameChange = (value: string) => {
    setFrameSelectKey(value);
    if (value.startsWith('builtin:')) {
      const title = value.replace('builtin:', '');
      const item = STANDARD_FRAME_PORTRAITS.find((b) => b.title === title);
      setCustomFrameTitle(title);
      setCustomFrameUrl(item?.url || '');
    } else if (value.startsWith('custom:')) {
      const mediaId = value.replace('custom:', '');
      const item = mediaItems.find((m) => m.id === mediaId || m.fileId === mediaId);
      if (item) {
        setCustomFrameTitle(item.title);
        setCustomFrameUrl(item.url);
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Please provide a name for your preset.');
      return;
    }

    setIsSubmitting(true);
    setError(null);

    const targetId = presetToEdit?.id || `custom_${Date.now()}_${name.trim().toLowerCase().replace(/[^a-z0-9]/g, '_')}`;

    const presetPayload: Partial<GameRoomPreset> = {
      id: targetId,
      name: name.trim(),
      tag,
      description: description.trim() || `Custom 1-touch preset created by ${userName || 'Member'}.`,
      lightingName: lightingName || 'Custom Chamber Lighting',
      lightingHex,
      brightness,
      tableMedia: customTableTitle || 'The Arcane Library Map',
      tableMediaUrl: customTableUrl || undefined,
      windowMedia: customWindowTitle || 'Rain on Castle Glass',
      windowMediaUrl: customWindowUrl || undefined,
      frameMedia: customFrameTitle || 'Archmage Ignis (Wise Wizard)',
      frameMediaUrl: customFrameUrl || undefined,
      cardId: presetToEdit?.cardId || cardId || '',
      uploaderName: presetToEdit?.uploaderName || userName || 'Member',
      visibility,
      isCustom: true,
      createdAt: presetToEdit?.createdAt || new Date().toISOString(),
    };

    const res = await saveGameRoomPreset(presetPayload);
    setIsSubmitting(false);

    if (res.success && res.preset) {
      onPresetSaved(res.preset);
      onClose();
    } else {
      setError(res.error || 'Failed to save preset.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-xl w-full border border-stone-200 shadow-2xl overflow-hidden my-6 animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="p-5 sm:p-6 bg-gradient-to-r from-stone-900 to-stone-800 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-2xl flex items-center justify-center ${
              isEditing ? 'bg-blue-500/20 text-blue-400' : 'bg-amber-500/20 text-amber-400'
            }`}>
              {isEditing ? <Pencil className="w-5 h-5" /> : <Sparkles className="w-5 h-5" />}
            </div>
            <div>
              <h3 className="font-fredoka text-lg font-bold text-white">
                {isEditing ? 'Edit Custom Preset' : 'Create Custom Room Preset'}
              </h3>
              <p className="text-xs text-stone-300">
                {isEditing
                  ? 'Update lighting, display media, and privacy settings.'
                  : '1-touch atmospheric room scene for lighting, battlemaps & screen atmosphere.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-stone-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-5 max-h-[75vh] overflow-y-auto text-xs">
          {error && (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 flex items-center gap-2 font-medium">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* 1. Preset Name & Tag */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2 space-y-1">
              <label className="font-bold text-stone-700 uppercase tracking-wider block">
                Preset Name *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Village Ambush, Dragon Lair, Tavern Brawl"
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-xs text-stone-900 focus:outline-hidden focus:ring-2 focus:ring-amber-500 font-semibold"
              />
            </div>

            <div className="space-y-1">
              <label className="font-bold text-stone-700 uppercase tracking-wider block">
                Category Tag
              </label>
              <select
                value={tag}
                onChange={(e) => setTag(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-stone-200 text-xs text-stone-900 focus:outline-hidden focus:ring-2 focus:ring-amber-500 font-semibold bg-white cursor-pointer"
              >
                {PRESET_TAGS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Encounter Description / Notes */}
          <div className="space-y-1">
            <label className="font-bold text-stone-700 uppercase tracking-wider block">
              Encounter Notes / Flavor
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Thunder claps outside as the party breaches the temple doors."
              className="w-full px-3.5 py-2 rounded-xl border border-stone-200 text-xs text-stone-900 focus:outline-hidden focus:ring-2 focus:ring-amber-500"
            />
          </div>

          {/* 2. Chamber Lighting & Atmosphere */}
          <div className="p-4 rounded-2xl bg-amber-50/50 border border-amber-200/80 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-bold text-amber-950 flex items-center gap-1.5 uppercase tracking-wider">
                <Sliders className="w-3.5 h-3.5 text-amber-600" />
                <span>Smart Chamber Lighting</span>
              </span>
              <div className="flex items-center gap-2">
                <span
                  className="w-4 h-4 rounded-full border border-white shadow-xs inline-block"
                  style={{ backgroundColor: lightingHex }}
                />
                <span className="text-[11px] font-mono font-bold text-stone-600">{lightingHex}</span>
              </div>
            </div>

            {/* Quick Color Swatches */}
            <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
              {QUICK_COLORS.map((qc) => {
                const isSelected = lightingHex.toLowerCase() === qc.hex.toLowerCase();
                return (
                  <button
                    key={qc.hex}
                    type="button"
                    onClick={() => {
                      setLightingHex(qc.hex);
                      setLightingName(qc.name);
                    }}
                    className={`p-2 rounded-xl border flex flex-col items-center gap-1 cursor-pointer transition-all ${
                      isSelected
                        ? 'border-amber-500 bg-white shadow-xs ring-2 ring-amber-400/40'
                        : 'border-stone-200/80 bg-white/70 hover:bg-white'
                    }`}
                  >
                    <div
                      className="w-5 h-5 rounded-full shadow-xs border border-black/10 flex items-center justify-center text-white"
                      style={{ backgroundColor: qc.hex }}
                    >
                      {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                    </div>
                    <span className="text-[9px] font-semibold text-stone-700 truncate w-full text-center">
                      {qc.name.split(' ')[0]}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Brightness Slider */}
            <div className="flex items-center justify-between gap-3 pt-1">
              <span className="text-[11px] text-stone-600 font-semibold">Brightness: {brightness}%</span>
              <input
                type="range"
                min={10}
                max={100}
                step={5}
                value={brightness}
                onChange={(e) => setBrightness(Number(e.target.value))}
                className="flex-1 accent-amber-500 cursor-pointer"
              />
            </div>
          </div>

          {/* 3. Screen Displays Configuration (Dropdowns from Existing Media) */}
          <div className="space-y-4">
            <div>
              <span className="font-bold text-stone-700 uppercase tracking-wider block">
                Display Screens & Media Selection
              </span>
              <p className="text-[11px] text-stone-500">
                Choose the battlemap, window ambiance, and portrait art for each room device.
              </p>
            </div>

            {/* A) Tabletop Projector Battlemap */}
            <div className="p-4 rounded-2xl bg-stone-50 border border-stone-200 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-stone-800 flex items-center gap-1.5 text-xs">
                  <Map className="w-4 h-4 text-emerald-600" />
                  <span>Tabletop Projector Battlemap</span>
                </span>
                {tableSelectKey.startsWith('custom:') && (
                  <span className="text-[10px] text-emerald-700 font-bold bg-emerald-100 px-2 py-0.5 rounded-full">
                    ✓ Uploaded Custom Map
                  </span>
                )}
                {tableSelectKey.startsWith('builtin:') && (
                  <span className="text-[10px] text-stone-600 font-bold bg-stone-200 px-2 py-0.5 rounded-full">
                    Built-in Map
                  </span>
                )}
              </div>

              {/* Table Dropdown Selector */}
              <select
                value={tableSelectKey}
                onChange={(e) => handleTableChange(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 bg-white font-semibold text-stone-800 text-xs shadow-2xs focus:ring-2 focus:ring-emerald-500 focus:outline-hidden cursor-pointer"
              >
                {/* 1. Uploaded Battlemaps */}
                <optgroup label="🗺️ Uploaded Custom Battlemaps">
                  {customTableMaps.map((item) => (
                    <option key={`custom:${item.id || item.fileId}`} value={`custom:${item.id || item.fileId}`}>
                      🗺️ {item.title} {item.uploaderName ? `(by ${item.uploaderName})` : ''}
                    </option>
                  ))}
                  {customTableMaps.length === 0 && (
                    <option disabled value="">(No custom battlemaps uploaded yet)</option>
                  )}
                </optgroup>

                {/* 2. Built-in Maps */}
                <optgroup label="✨ Standard Chamber Battlemaps">
                  {STANDARD_TABLE_MAPS.map((bm) => (
                    <option key={`builtin:${bm.title}`} value={`builtin:${bm.title}`}>
                      {bm.icon} {bm.title}
                    </option>
                  ))}
                </optgroup>

                {/* 3. Other Uploaded Media */}
                {otherMediaItems.length > 0 && (
                  <optgroup label="📁 Other Uploaded Media">
                    {otherMediaItems.map((item) => (
                      <option key={`custom:${item.id || item.fileId}`} value={`custom:${item.id || item.fileId}`}>
                        📄 {item.title} ({item.type})
                      </option>
                    ))}
                  </optgroup>
                )}

                {/* 4. Manual Custom */}
                <optgroup label="⚙️ Custom / Manual Entry">
                  <option value="manual">✏️ Type Custom Title / URL...</option>
                </optgroup>
              </select>

              {/* Manual Input Fallback */}
              {tableSelectKey === 'manual' ? (
                <div className="space-y-2 pt-1 border-t border-stone-200">
                  <input
                    type="text"
                    value={customTableTitle}
                    onChange={(e) => setCustomTableTitle(e.target.value)}
                    placeholder="Enter Custom Battlemap Title"
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 bg-white text-xs"
                    required
                  />
                  <input
                    type="text"
                    value={customTableUrl}
                    onChange={(e) => setCustomTableUrl(e.target.value)}
                    placeholder="Custom Map URL (optional direct image/stream link)"
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 bg-white text-xs"
                  />
                </div>
              ) : (
                <div className="text-[11px] text-stone-500 flex items-center justify-between px-1">
                  <span className="truncate">Active: <strong className="text-stone-800">{customTableTitle}</strong></span>
                  {customTableUrl && (
                    <span className="text-[10px] text-emerald-600 font-mono font-medium">✓ Linked</span>
                  )}
                </div>
              )}
            </div>

            {/* B) 53" Window TV Atmosphere */}
            <div className="p-4 rounded-2xl bg-stone-50 border border-stone-200 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-stone-800 flex items-center gap-1.5 text-xs">
                  <Tv className="w-4 h-4 text-blue-600" />
                  <span>53&quot; Window TV Atmosphere</span>
                </span>
                {windowSelectKey.startsWith('custom:') && (
                  <span className="text-[10px] text-blue-700 font-bold bg-blue-100 px-2 py-0.5 rounded-full">
                    ✓ Uploaded Video Loop
                  </span>
                )}
                {windowSelectKey.startsWith('builtin:') && (
                  <span className="text-[10px] text-stone-600 font-bold bg-stone-200 px-2 py-0.5 rounded-full">
                    Built-in Atmosphere
                  </span>
                )}
              </div>

              {/* Window Dropdown Selector */}
              <select
                value={windowSelectKey}
                onChange={(e) => handleWindowChange(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 bg-white font-semibold text-stone-800 text-xs shadow-2xs focus:ring-2 focus:ring-blue-500 focus:outline-hidden cursor-pointer"
              >
                {/* 1. Uploaded Window Scenes */}
                <optgroup label="📺 Uploaded Video Loops & Atmosphere">
                  {customWindowScenes.map((item) => (
                    <option key={`custom:${item.id || item.fileId}`} value={`custom:${item.id || item.fileId}`}>
                      📺 {item.title} {item.uploaderName ? `(by ${item.uploaderName})` : ''}
                    </option>
                  ))}
                  {customWindowScenes.length === 0 && (
                    <option disabled value="">(No custom window loops uploaded yet)</option>
                  )}
                </optgroup>

                {/* 2. Built-in Atmospheres */}
                <optgroup label="✨ Standard Window Atmospheres">
                  {STANDARD_WINDOW_SCENES.map((ws) => (
                    <option key={`builtin:${ws.title}`} value={`builtin:${ws.title}`}>
                      {ws.icon} {ws.title}
                    </option>
                  ))}
                </optgroup>

                {/* 3. Other Uploaded Media */}
                {otherMediaItems.length > 0 && (
                  <optgroup label="📁 Other Uploaded Media">
                    {otherMediaItems.map((item) => (
                      <option key={`custom:${item.id || item.fileId}`} value={`custom:${item.id || item.fileId}`}>
                        📄 {item.title} ({item.type})
                      </option>
                    ))}
                  </optgroup>
                )}

                {/* 4. Manual Custom */}
                <optgroup label="⚙️ Custom / Manual Entry">
                  <option value="manual">✏️ Type Custom Title / URL...</option>
                </optgroup>
              </select>

              {/* Manual Input Fallback */}
              {windowSelectKey === 'manual' ? (
                <div className="space-y-2 pt-1 border-t border-stone-200">
                  <input
                    type="text"
                    value={customWindowTitle}
                    onChange={(e) => setCustomWindowTitle(e.target.value)}
                    placeholder="Enter Custom Window Scene Title"
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 bg-white text-xs"
                    required
                  />
                  <input
                    type="text"
                    value={customWindowUrl}
                    onChange={(e) => setCustomWindowUrl(e.target.value)}
                    placeholder="Custom Video URL (optional MP4 or WebM link)"
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 bg-white text-xs"
                  />
                </div>
              ) : (
                <div className="text-[11px] text-stone-500 flex items-center justify-between px-1">
                  <span className="truncate">Active: <strong className="text-stone-800">{customWindowTitle}</strong></span>
                  {customWindowUrl && (
                    <span className="text-[10px] text-blue-600 font-mono font-medium">✓ Linked</span>
                  )}
                </div>
              )}
            </div>

            {/* C) Picture Frame NPC / Crest */}
            <div className="p-4 rounded-2xl bg-stone-50 border border-stone-200 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-stone-800 flex items-center gap-1.5 text-xs">
                  <ImageIcon className="w-4 h-4 text-purple-600" />
                  <span>Picture Frame NPC / Crest Art</span>
                </span>
                {frameSelectKey.startsWith('custom:') && (
                  <span className="text-[10px] text-purple-700 font-bold bg-purple-100 px-2 py-0.5 rounded-full">
                    ✓ Uploaded Portrait
                  </span>
                )}
                {frameSelectKey.startsWith('builtin:') && (
                  <span className="text-[10px] text-stone-600 font-bold bg-stone-200 px-2 py-0.5 rounded-full">
                    Built-in Portrait
                  </span>
                )}
              </div>

              {/* Frame Dropdown Selector */}
              <select
                value={frameSelectKey}
                onChange={(e) => handleFrameChange(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 bg-white font-semibold text-stone-800 text-xs shadow-2xs focus:ring-2 focus:ring-purple-500 focus:outline-hidden cursor-pointer"
              >
                {/* 1. Uploaded Portraits */}
                <optgroup label="🖼️ Uploaded Portraits & Crests">
                  {customFramePortraits.map((item) => (
                    <option key={`custom:${item.id || item.fileId}`} value={`custom:${item.id || item.fileId}`}>
                      🖼️ {item.title} {item.uploaderName ? `(by ${item.uploaderName})` : ''}
                    </option>
                  ))}
                  {customFramePortraits.length === 0 && (
                    <option disabled value="">(No custom portraits uploaded yet)</option>
                  )}
                </optgroup>

                {/* 2. Built-in Portraits */}
                <optgroup label="✨ Standard Frame Portraits">
                  {STANDARD_FRAME_PORTRAITS.map((fp) => (
                    <option key={`builtin:${fp.title}`} value={`builtin:${fp.title}`}>
                      {fp.icon} {fp.title}
                    </option>
                  ))}
                </optgroup>

                {/* 3. Other Uploaded Media */}
                {otherMediaItems.length > 0 && (
                  <optgroup label="📁 Other Uploaded Media">
                    {otherMediaItems.map((item) => (
                      <option key={`custom:${item.id || item.fileId}`} value={`custom:${item.id || item.fileId}`}>
                        📄 {item.title} ({item.type})
                      </option>
                    ))}
                  </optgroup>
                )}

                {/* 4. Manual Custom */}
                <optgroup label="⚙️ Custom / Manual Entry">
                  <option value="manual">✏️ Type Custom Title / URL...</option>
                </optgroup>
              </select>

              {/* Manual Input Fallback */}
              {frameSelectKey === 'manual' ? (
                <div className="space-y-2 pt-1 border-t border-stone-200">
                  <input
                    type="text"
                    value={customFrameTitle}
                    onChange={(e) => setCustomFrameTitle(e.target.value)}
                    placeholder="Enter Custom Portrait Title"
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 bg-white text-xs"
                    required
                  />
                  <input
                    type="text"
                    value={customFrameUrl}
                    onChange={(e) => setCustomFrameUrl(e.target.value)}
                    placeholder="Custom Portrait Image URL (optional)"
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 bg-white text-xs"
                  />
                </div>
              ) : (
                <div className="text-[11px] text-stone-500 flex items-center justify-between px-1">
                  <span className="truncate">Active: <strong className="text-stone-800">{customFrameTitle}</strong></span>
                  {customFrameUrl && (
                    <span className="text-[10px] text-purple-600 font-mono font-medium">✓ Linked</span>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* 4. Privacy & Audience */}
          <div className="space-y-2 pt-1 border-t border-stone-100">
            <label className="font-bold text-stone-700 uppercase tracking-wider block">
              Privacy & Audience
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setVisibility('public')}
                className={`p-3 rounded-2xl border text-left flex items-start gap-2.5 transition-all cursor-pointer ${
                  visibility === 'public'
                    ? 'border-[#344ea2] bg-blue-50/60 ring-2 ring-[#344ea2]/20'
                    : 'border-stone-200 bg-white hover:bg-stone-50'
                }`}
              >
                <div
                  className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 ${
                    visibility === 'public' ? 'bg-[#344ea2] text-white' : 'bg-stone-100 text-stone-500'
                  }`}
                >
                  <Globe className="w-4 h-4" />
                </div>
                <div>
                  <span className="font-bold text-stone-900 block leading-tight">Everyone (Public)</span>
                  <p className="text-[10px] text-stone-500 mt-0.5 leading-tight">
                    Saved in the Game Room library for all makerspace players & DMs.
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setVisibility('private')}
                className={`p-3 rounded-2xl border text-left flex items-start gap-2.5 transition-all cursor-pointer ${
                  visibility === 'private'
                    ? 'border-amber-500 bg-amber-50/60 ring-2 ring-amber-400/20'
                    : 'border-stone-200 bg-white hover:bg-stone-50'
                }`}
              >
                <div
                  className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 ${
                    visibility === 'private' ? 'bg-amber-600 text-white' : 'bg-stone-100 text-stone-500'
                  }`}
                >
                  <Lock className="w-4 h-4" />
                </div>
                <div>
                  <span className="font-bold text-stone-900 block leading-tight">Just Me (Private)</span>
                  <p className="text-[10px] text-stone-500 mt-0.5 leading-tight">
                    Only visible when your card / account is active in the app.
                  </p>
                </div>
              </button>
            </div>
          </div>

          {/* Footer Actions */}
          <div className="pt-3 border-t border-stone-100 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2.5 rounded-xl border border-stone-200 font-bold text-stone-600 hover:bg-stone-100 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !name.trim()}
              className="px-6 py-2.5 rounded-xl bg-[#344ea2] hover:bg-[#283c7e] disabled:opacity-50 text-white font-bold text-xs flex items-center gap-1.5 shadow-md transition-transform active:scale-95 cursor-pointer"
            >
              {isEditing ? <Pencil className="w-3.5 h-3.5 text-amber-300" /> : <Sparkles className="w-3.5 h-3.5 text-amber-300" />}
              <span>{isSubmitting ? 'Saving Preset...' : isEditing ? 'Save Changes' : 'Save & Register Preset'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
