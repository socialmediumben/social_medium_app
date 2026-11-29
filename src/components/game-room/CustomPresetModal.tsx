'use client';

import React, { useState } from 'react';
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
  CheckCircle2,
  AlertCircle,
  Plus,
} from 'lucide-react';
import { GameRoomPreset, GameRoomMediaItem } from '@/lib/types';
import { saveGameRoomPreset } from '@/lib/neon';

interface CustomPresetModalProps {
  isOpen: boolean;
  onClose: () => void;
  onPresetSaved: (preset: GameRoomPreset) => void;
  mediaItems?: GameRoomMediaItem[];
  cardId?: string | null;
  userName?: string | null;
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

export function CustomPresetModal({
  isOpen,
  onClose,
  onPresetSaved,
  mediaItems = [],
  cardId,
  userName,
}: CustomPresetModalProps) {
  const [name, setName] = useState('');
  const [tag, setTag] = useState('Combat');
  const [description, setDescription] = useState('');
  const [lightingHex, setLightingHex] = useState('#f59e0b');
  const [lightingName, setLightingName] = useState('Warm Amber (Candlelight)');
  const [brightness, setBrightness] = useState(85);

  // Displays
  const [selectedTableMediaId, setSelectedTableMediaId] = useState<string>('');
  const [customTableTitle, setCustomTableTitle] = useState('Dungeon Battlemap');
  const [customTableUrl, setCustomTableUrl] = useState('');

  const [selectedWindowMediaId, setSelectedWindowMediaId] = useState<string>('');
  const [customWindowTitle, setCustomWindowTitle] = useState('Rainy Mist on Window');
  const [customWindowUrl, setCustomWindowUrl] = useState('');

  const [selectedFrameMediaId, setSelectedFrameMediaId] = useState<string>('');
  const [customFrameTitle, setCustomFrameTitle] = useState('NPC Portrait');
  const [customFrameUrl, setCustomFrameUrl] = useState('');

  // Privacy
  const [visibility, setVisibility] = useState<'public' | 'private'>('public');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  // Filter media by target screen for quick picking
  const tableMediaOptions = mediaItems.filter((m) => m.type === 'map' || m.targetScreen === 'table');
  const windowMediaOptions = mediaItems.filter((m) => m.type === 'video' || m.targetScreen === 'window');
  const frameMediaOptions = mediaItems.filter((m) => m.type === 'portrait' || m.type === 'image' || m.targetScreen === 'frame');

  const handleTableMediaSelect = (mediaId: string) => {
    setSelectedTableMediaId(mediaId);
    const found = mediaItems.find((m) => m.id === mediaId || m.fileId === mediaId);
    if (found) {
      setCustomTableTitle(found.title);
      setCustomTableUrl(found.url);
    }
  };

  const handleWindowMediaSelect = (mediaId: string) => {
    setSelectedWindowMediaId(mediaId);
    const found = mediaItems.find((m) => m.id === mediaId || m.fileId === mediaId);
    if (found) {
      setCustomWindowTitle(found.title);
      setCustomWindowUrl(found.url);
    }
  };

  const handleFrameMediaSelect = (mediaId: string) => {
    setSelectedFrameMediaId(mediaId);
    const found = mediaItems.find((m) => m.id === mediaId || m.fileId === mediaId);
    if (found) {
      setCustomFrameTitle(found.title);
      setCustomFrameUrl(found.url);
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

    const generatedId = `custom_${Date.now()}_${name.trim().toLowerCase().replace(/[^a-z0-9]/g, '_')}`;

    const newPresetPayload: Partial<GameRoomPreset> = {
      id: generatedId,
      name: name.trim(),
      tag,
      description: description.trim() || `Custom 1-touch preset created by ${userName || 'Member'}.`,
      lightingName: lightingName || 'Custom Chamber Lighting',
      lightingHex,
      brightness,
      tableMedia: customTableTitle || 'Table Battlemap',
      tableMediaUrl: customTableUrl || undefined,
      windowMedia: customWindowTitle || 'Window Atmosphere',
      windowMediaUrl: customWindowUrl || undefined,
      frameMedia: customFrameTitle || 'Picture Frame',
      frameMediaUrl: customFrameUrl || undefined,
      cardId: cardId || '',
      uploaderName: userName || 'Member',
      visibility,
      isCustom: true,
      createdAt: new Date().toISOString(),
    };

    const res = await saveGameRoomPreset(newPresetPayload);
    setIsSubmitting(false);

    if (res.success && res.preset) {
      onPresetSaved(res.preset);
      onClose();
    } else {
      setError(res.error || 'Failed to save preset.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-xl w-full border border-stone-200 shadow-2xl overflow-hidden my-8 animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="p-6 bg-gradient-to-r from-stone-900 to-stone-800 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/20 text-amber-400 flex items-center justify-center">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-fredoka text-lg font-bold text-white">Create Custom Room Preset</h3>
              <p className="text-xs text-stone-300">
                1-touch atmospheric room scene for lighting, battlemaps & screen atmosphere.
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
        <form onSubmit={handleSubmit} className="p-6 space-y-5 max-h-[75vh] overflow-y-auto text-xs">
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
                className="w-full px-3 py-2.5 rounded-xl border border-stone-200 text-xs text-stone-900 focus:outline-hidden focus:ring-2 focus:ring-amber-500 font-semibold bg-white"
              >
                {PRESET_TAGS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Description */}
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

          {/* 2. Chamber Lighting */}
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

          {/* 3. Screen Displays Configuration */}
          <div className="space-y-3">
            <span className="font-bold text-stone-700 uppercase tracking-wider block">
              Display Screens & Media
            </span>

            {/* Tabletop Battlemap */}
            <div className="p-3.5 rounded-2xl bg-stone-50 border border-stone-200 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-stone-800 flex items-center gap-1.5">
                  <Map className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Tabletop Projector Battlemap</span>
                </span>
                {customTableUrl && (
                  <span className="text-[10px] text-emerald-700 font-bold bg-emerald-100 px-2 py-0.5 rounded-full">
                    ✓ Linked Map
                  </span>
                )}
              </div>

              {tableMediaOptions.length > 0 ? (
                <div>
                  <label className="text-[10px] font-bold text-stone-500 uppercase block mb-1">
                    Select From Uploaded Battlemaps:
                  </label>
                  <select
                    value={selectedTableMediaId}
                    onChange={(e) => handleTableMediaSelect(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-white font-semibold text-stone-800"
                  >
                    <option value="">-- Manual / Default Map Title --</option>
                    {tableMediaOptions.map((item) => (
                      <option key={item.id} value={item.id}>
                        🗺️ {item.title} {item.uploaderName ? `(by ${item.uploaderName})` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}

              <input
                type="text"
                value={customTableTitle}
                onChange={(e) => setCustomTableTitle(e.target.value)}
                placeholder="Tabletop map title (e.g. Arcane Catacombs)"
                className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-white text-xs"
              />
            </div>

            {/* Window 53" TV */}
            <div className="p-3.5 rounded-2xl bg-stone-50 border border-stone-200 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-stone-800 flex items-center gap-1.5">
                  <Tv className="w-3.5 h-3.5 text-blue-600" />
                  <span>53&quot; Window TV Atmosphere</span>
                </span>
                {customWindowUrl && (
                  <span className="text-[10px] text-blue-700 font-bold bg-blue-100 px-2 py-0.5 rounded-full">
                    ✓ Linked Scene
                  </span>
                )}
              </div>

              {windowMediaOptions.length > 0 ? (
                <div>
                  <label className="text-[10px] font-bold text-stone-500 uppercase block mb-1">
                    Select From Uploaded Videos/Scenes:
                  </label>
                  <select
                    value={selectedWindowMediaId}
                    onChange={(e) => handleWindowMediaSelect(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-white font-semibold text-stone-800"
                  >
                    <option value="">-- Manual / Default Scene Title --</option>
                    {windowMediaOptions.map((item) => (
                      <option key={item.id} value={item.id}>
                        📺 {item.title}
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}

              <input
                type="text"
                value={customWindowTitle}
                onChange={(e) => setCustomWindowTitle(e.target.value)}
                placeholder="Window scene title (e.g. Gothic Rain & Mist)"
                className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-white text-xs"
              />
            </div>

            {/* Picture Frame */}
            <div className="p-3.5 rounded-2xl bg-stone-50 border border-stone-200 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-stone-800 flex items-center gap-1.5">
                  <ImageIcon className="w-3.5 h-3.5 text-purple-600" />
                  <span>Picture Frame NPC / Crest</span>
                </span>
                {customFrameUrl && (
                  <span className="text-[10px] text-purple-700 font-bold bg-purple-100 px-2 py-0.5 rounded-full">
                    ✓ Linked Portrait
                  </span>
                )}
              </div>

              {frameMediaOptions.length > 0 ? (
                <div>
                  <label className="text-[10px] font-bold text-stone-500 uppercase block mb-1">
                    Select From Uploaded Portraits:
                  </label>
                  <select
                    value={selectedFrameMediaId}
                    onChange={(e) => handleFrameMediaSelect(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-white font-semibold text-stone-800"
                  >
                    <option value="">-- Manual / Default Portrait Title --</option>
                    {frameMediaOptions.map((item) => (
                      <option key={item.id} value={item.id}>
                        🖼️ {item.title}
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}

              <input
                type="text"
                value={customFrameTitle}
                onChange={(e) => setCustomFrameTitle(e.target.value)}
                placeholder="Frame portrait title (e.g. Tavern Barkeep)"
                className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-white text-xs"
              />
            </div>
          </div>

          {/* 4. Privacy & Audience (Just like Media!) */}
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
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              <span>{isSubmitting ? 'Saving Preset...' : 'Save & Register Preset'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
