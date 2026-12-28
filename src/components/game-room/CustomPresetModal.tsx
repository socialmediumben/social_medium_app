'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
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
  Upload,
  Film,
  Loader2,
  Trash2,
  Lightbulb,
  RotateCcw,
  Pipette,
  Grid,
  Hexagon,
  Square,
  LayoutGrid,
} from 'lucide-react';
import { GameRoomPreset, GameRoomMediaItem } from '@/lib/types';
import { saveGameRoomPreset, uploadGameRoomMedia, normalizeNfcTapCard } from '@/lib/neon';
import {
  optimizeGameRoomMediaFile,
  formatFileSize,
  cleanMediaTitleFromFilename,
} from '@/lib/gameroom-media';
import {
  LightingColorWheel,
  describeLightColorName,
  normalizeHex,
} from '@/components/game-room/LightingColorWheel';

export interface CustomPresetModalProps {
  isOpen: boolean;
  onClose: () => void;
  onPresetSaved: (preset: GameRoomPreset) => void;
  onMediaUploaded?: (items: GameRoomMediaItem[]) => void;
  mediaItems?: GameRoomMediaItem[];
  cardId?: string | null;
  userName?: string | null;
  presetToEdit?: GameRoomPreset | null;
  serverUrl?: string;
  wsRef?: React.MutableRefObject<WebSocket | null>;
  isConnected?: boolean;
  currentRoomLighting?: {
    power: boolean;
    brightness: number;
    color: string;
  };
}

type ScreenSlot = 'table' | 'window' | 'frame';

interface StagedUpload {
  file: File;
  previewUrl: string | null;
  isVideo: boolean;
  title: string;
  error?: string | null;
}

const QUICK_COLORS = [
  { name: 'Warm Amber', hex: '#f59e0b', tag: 'Candlelight' },
  { name: 'Forest Green', hex: '#22c55e', tag: 'Canopy' },
  { name: 'Arcane Blue', hex: '#38bdf8', tag: 'Electric Blue' },
  { name: 'Crimson Dragon', hex: '#ef4444', tag: 'Dragon Flame' },
  { name: 'Mystic Purple', hex: '#a855f7', tag: 'Void Magic' },
  { name: 'Fire Hearth', hex: '#f16622', tag: 'Tavern Glow' },
  { name: 'Warm White', hex: '#fff4d6', tag: 'Daylight' },
  { name: 'Cold Moonlight', hex: '#94a3b8', tag: 'Dim Fog' },
];

const PRESET_TAGS = ['Combat', 'Tavern', 'Dungeon', 'Social', 'Exploration', 'Horror', 'Custom'];

const GRID_COLOR_OPTIONS = [
  { label: 'Gold', value: 'rgba(255, 215, 0, 0.35)', swatch: '#facc15' },
  { label: 'White', value: 'rgba(255, 255, 255, 0.42)', swatch: '#ffffff' },
  { label: 'Dark', value: 'rgba(15, 23, 42, 0.45)', swatch: '#1e293b' },
  { label: 'Emerald', value: 'rgba(52, 211, 153, 0.42)', swatch: '#34d399' },
  { label: 'Cyan', value: 'rgba(56, 189, 248, 0.42)', swatch: '#38bdf8' },
  { label: 'Crimson', value: 'rgba(248, 113, 113, 0.45)', swatch: '#f87171' },
];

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

const SCREEN_SUFFIX: Record<ScreenSlot, string> = {
  table: 'Map',
  window: 'Window',
  frame: 'Frame',
};

interface InitialMediaSelection {
  selectKey: string;
  title: string;
  url: string;
}

function resolveInitialScreenSelection(
  slot: ScreenSlot,
  presetToEdit: GameRoomPreset | null,
  mediaItems: GameRoomMediaItem[],
  slotMediaItems: GameRoomMediaItem[]
): InitialMediaSelection {
  const builtins =
    slot === 'table'
      ? STANDARD_TABLE_MAPS
      : slot === 'window'
      ? STANDARD_WINDOW_SCENES
      : STANDARD_FRAME_PORTRAITS;
  const fallback = builtins[0];

  if (presetToEdit) {
    const rawTitle =
      slot === 'table'
        ? presetToEdit.tableMedia || ''
        : slot === 'window'
        ? presetToEdit.windowMedia || ''
        : presetToEdit.frameMedia || '';
    const rawUrl =
      slot === 'table'
        ? presetToEdit.tableMediaUrl || ''
        : slot === 'window'
        ? presetToEdit.windowMediaUrl || ''
        : presetToEdit.frameMediaUrl || '';

    const matchedMedia = mediaItems.find(
      (m) => (rawUrl && m.url === rawUrl) || (rawTitle && m.title === rawTitle)
    );
    if (matchedMedia) {
      return {
        selectKey: `custom:${matchedMedia.id || matchedMedia.fileId}`,
        title: matchedMedia.title,
        url: matchedMedia.url,
      };
    }

    const matchedBuiltin = builtins.find((b) => b.title === rawTitle);
    if (matchedBuiltin) {
      return {
        selectKey: `builtin:${matchedBuiltin.title}`,
        title: matchedBuiltin.title,
        url: matchedBuiltin.url || '',
      };
    }

    if (rawTitle || rawUrl) {
      return {
        selectKey: 'manual',
        title: rawTitle,
        url: rawUrl,
      };
    }
  } else if (slotMediaItems.length > 0) {
    const first = slotMediaItems[0];
    return {
      selectKey: `custom:${first.id || first.fileId}`,
      title: first.title,
      url: first.url,
    };
  }

  return {
    selectKey: `builtin:${fallback.title}`,
    title: fallback.title,
    url: fallback.url || '',
  };
}

function buildCustomPresetId(presetName: string): string {
  const slug = presetName.trim().toLowerCase().replace(/[^a-z0-9]/g, '_');
  return `custom_${Date.now()}_${slug}`;
}

export function CustomPresetModal(props: CustomPresetModalProps) {
  if (!props.isOpen) return null;
  const modalKey = props.presetToEdit?.id ? `edit:${props.presetToEdit.id}` : 'create';
  return <CustomPresetModalInner key={modalKey} {...props} />;
}

function CustomPresetModalInner({
  onClose,
  onPresetSaved,
  onMediaUploaded,
  mediaItems = [],
  cardId,
  userName,
  presetToEdit = null,
  serverUrl,
  wsRef,
  isConnected = false,
  currentRoomLighting,
}: CustomPresetModalProps) {
  const isEditing = Boolean(presetToEdit && presetToEdit.id);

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
      const isKnown =
        m.type === 'map' ||
        m.targetScreen === 'table' ||
        m.type === 'video' ||
        m.targetScreen === 'window' ||
        m.type === 'portrait' ||
        m.type === 'image' ||
        m.targetScreen === 'frame';
      return !isKnown;
    });
  }, [mediaItems]);

  // Form State (initialized cleanly on mount; mediaItems refreshes never reset user input)
  const [name, setName] = useState(() => presetToEdit?.name || '');
  const [tag, setTag] = useState(() => presetToEdit?.tag || 'Combat');
  const [description, setDescription] = useState(() => presetToEdit?.description || '');
  const [lightingHex, setLightingHex] = useState(() => presetToEdit?.lightingHex || '#f59e0b');
  const [hexInput, setHexInput] = useState(() => presetToEdit?.lightingHex || '#f59e0b');
  const [lightingName, setLightingName] = useState(() => presetToEdit?.lightingName || 'Warm Amber (Candlelight)');
  const [brightness, setBrightness] = useState(() => presetToEdit?.brightness ?? 85);
  const [isPreviewingLights, setIsPreviewingLights] = useState(false);
  const [hasPreviewedLights, setHasPreviewedLights] = useState(false);
  const [lightPreviewFeedback, setLightPreviewFeedback] = useState<{
    type: 'success' | 'info' | 'error';
    text: string;
  } | null>(null);
  const nativeColorInputRef = useRef<HTMLInputElement | null>(null);

  // Displays State
  const initialTable = resolveInitialScreenSelection('table', presetToEdit, mediaItems, customTableMaps);
  const initialWindow = resolveInitialScreenSelection('window', presetToEdit, mediaItems, customWindowScenes);
  const initialFrame = resolveInitialScreenSelection('frame', presetToEdit, mediaItems, customFramePortraits);

  const [tableSelectKey, setTableSelectKey] = useState<string>(() => initialTable.selectKey);
  const [customTableTitle, setCustomTableTitle] = useState(() => initialTable.title);
  const [customTableUrl, setCustomTableUrl] = useState(() => initialTable.url);

  const [windowSelectKey, setWindowSelectKey] = useState<string>(() => initialWindow.selectKey);
  const [customWindowTitle, setCustomWindowTitle] = useState(() => initialWindow.title);
  const [customWindowUrl, setCustomWindowUrl] = useState(() => initialWindow.url);

  const [frameSelectKey, setFrameSelectKey] = useState<string>(() => initialFrame.selectKey);
  const [customFrameTitle, setCustomFrameTitle] = useState(() => initialFrame.title);
  const [customFrameUrl, setCustomFrameUrl] = useState(() => initialFrame.url);

  // Per-Preset Display Overlay Options
  const [showWindowMullions, setShowWindowMullions] = useState<boolean>(() =>
    presetToEdit?.showWindowMullions !== undefined ? Boolean(presetToEdit.showWindowMullions) : true
  );
  const [tableGridEnabled, setTableGridEnabled] = useState<boolean>(() =>
    presetToEdit?.tableGridEnabled !== undefined ? Boolean(presetToEdit.tableGridEnabled) : true
  );
  const [tableGridShape, setTableGridShape] = useState<'square' | 'hex'>(() =>
    presetToEdit?.tableGridShape === 'hex' ? 'hex' : 'square'
  );
  const [tableGridColor, setTableGridColor] = useState<string>(
    () => presetToEdit?.tableGridColor || 'rgba(255, 215, 0, 0.35)'
  );
  const [tableWhiteBorder, setTableWhiteBorder] = useState<boolean | null>(() =>
    typeof presetToEdit?.tableWhiteBorder === 'boolean' ? presetToEdit.tableWhiteBorder : null
  );

  // Inline Staged Art Uploads per Screen
  const [stagedUploads, setStagedUploads] = useState<Partial<Record<ScreenSlot, StagedUpload>>>({});
  const [dragOverSlot, setDragOverSlot] = useState<ScreenSlot | null>(null);
  const tableFileInputRef = useRef<HTMLInputElement | null>(null);
  const windowFileInputRef = useRef<HTMLInputElement | null>(null);
  const frameFileInputRef = useRef<HTMLInputElement | null>(null);

  // Privacy State
  const [visibility, setVisibility] = useState<'public' | 'private'>(() => presetToEdit?.visibility || 'public');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitStatus, setSubmitStatus] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  const stagedUrlsRef = useRef<string[]>([]);

  // Cleanup object URLs on unmount
  useEffect(() => {
    return () => {
      stagedUrlsRef.current.forEach((u) => {
        try {
          URL.revokeObjectURL(u);
        } catch {
          // ignore
        }
      });
      stagedUrlsRef.current = [];
    };
  }, []);

  // Lighting Color & Live Preview Handlers
  const applySelectedLightColor = (nextHex: string, nextName?: string) => {
    const clean = normalizeHex(nextHex) || nextHex;
    setLightingHex(clean);
    setHexInput(clean);
    setLightingName(nextName || describeLightColorName(clean));
  };

  const handleHexInputChange = (raw: string) => {
    setHexInput(raw);
    const normalized = normalizeHex(raw);
    if (normalized) {
      setLightingHex(normalized);
      setLightingName(describeLightColorName(normalized));
    }
  };

  const dispatchLightingCommand = async (payload: {
    power: boolean;
    brightness: number;
    color: string;
    effect?: string;
  }): Promise<{ ok: boolean; via: 'live' | 'offline'; detail?: string }> => {
    const cleanPayload = {
      ...payload,
      effect: payload.effect ?? 'none',
    };

    // Send a single authoritative command (HTTP first so we get verified status, WS fallback if HTTP fails)
    if (serverUrl) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 3500);
        const res = await fetch(`${serverUrl}/api/lighting`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(cleanPayload),
          signal: controller.signal,
        });
        clearTimeout(timeoutId);
        if (res.ok) {
          return { ok: true, via: 'live' };
        }
        return {
          ok: false,
          via: 'offline',
          detail: `Controller returned HTTP ${res.status}`,
        };
      } catch {
        // Fall back to open WebSocket if HTTP timed out or failed
      }
    }

    const ws = wsRef?.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      try {
        ws.send(JSON.stringify({ action: 'SET_LIGHTS', lighting: cleanPayload }));
        return { ok: true, via: 'live' };
      } catch {
        // ignore
      }
    }

    return { ok: false, via: 'offline', detail: 'Could not reach Game Room Wi-Fi controller' };
  };

  const handlePreviewLights = async () => {
    setIsPreviewingLights(true);
    setLightPreviewFeedback(null);

    const result = await dispatchLightingCommand({
      power: true,
      brightness,
      color: lightingHex,
      effect: 'none',
    });

    setIsPreviewingLights(false);
    if (result.ok) {
      setHasPreviewedLights(true);
      setLightPreviewFeedback({
        type: 'success',
        text: `Room lights updated to ${lightingName} (${lightingHex.toUpperCase()}) at ${brightness}%!`,
      });
    } else {
      setLightPreviewFeedback({
        type: 'info',
        text: 'Not connected to Makerspace Wi-Fi — showing simulated room glow preview.',
      });
    }
  };

  const handleRestoreLights = async () => {
    if (!currentRoomLighting) return;
    setIsPreviewingLights(true);
    const result = await dispatchLightingCommand({
      ...currentRoomLighting,
      effect: 'none',
    });
    setIsPreviewingLights(false);
    setHasPreviewedLights(false);
    if (result.ok) {
      setLightPreviewFeedback({
        type: 'info',
        text: 'Restored room lights to previous active scene.',
      });
    }
  };

  // Stage an inline art upload for a given screen slot
  const handleStageFile = (slot: ScreenSlot, file: File | null | undefined) => {
    if (!file) return;
    const isVideo = file.type.startsWith('video/') || /\.(mp4|webm)$/i.test(file.name);
    if (slot !== 'window' && isVideo) {
      setError(`Only images (PNG, JPG, WebP) can be uploaded to the ${slot === 'table' ? 'Tabletop Map' : 'Picture Frame'}.`);
      return;
    }

    setError(null);
    const previewUrl = isVideo ? null : URL.createObjectURL(file);
    if (previewUrl) {
      stagedUrlsRef.current.push(previewUrl);
    }

    const trimmedPreset = name.trim();
    const cleanedFilename = cleanMediaTitleFromFilename(file.name);
    const suggestedTitle = trimmedPreset
      ? `${trimmedPreset} ${SCREEN_SUFFIX[slot]}`
      : cleanedFilename || `Custom ${SCREEN_SUFFIX[slot]}`;

    setStagedUploads((prev) => {
      const existing = prev[slot];
      if (existing?.previewUrl) {
        try {
          URL.revokeObjectURL(existing.previewUrl);
        } catch {
          // ignore
        }
      }
      return {
        ...prev,
        [slot]: {
          file,
          previewUrl,
          isVideo,
          title: suggestedTitle,
          error: null,
        },
      };
    });
  };

  const handleClearStagedFile = (slot: ScreenSlot) => {
    setStagedUploads((prev) => {
      const existing = prev[slot];
      if (existing?.previewUrl) {
        try {
          URL.revokeObjectURL(existing.previewUrl);
        } catch {
          // ignore
        }
      }
      const next = { ...prev };
      delete next[slot];
      return next;
    });
    const ref =
      slot === 'table' ? tableFileInputRef : slot === 'window' ? windowFileInputRef : frameFileInputRef;
    if (ref.current) ref.current.value = '';
  };

  const handleStagedTitleChange = (slot: ScreenSlot, newTitle: string) => {
    setStagedUploads((prev) => {
      const current = prev[slot];
      if (!current) return prev;
      return {
        ...prev,
        [slot]: { ...current, title: newTitle },
      };
    });
  };

  // Drag-and-drop handlers per screen card
  const handleSlotDragOver = (slot: ScreenSlot, e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (dragOverSlot !== slot) setDragOverSlot(slot);
  };

  const handleSlotDragLeave = (slot: ScreenSlot, e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (dragOverSlot === slot) setDragOverSlot(null);
  };

  const handleSlotDrop = (slot: ScreenSlot, e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOverSlot(null);
    const droppedFile = e.dataTransfer.files?.[0];
    if (droppedFile) handleStageFile(slot, droppedFile);
  };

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

  const stagedCount = (['table', 'window', 'frame'] as ScreenSlot[]).filter((s) => Boolean(stagedUploads[s])).length;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Please provide a name for your preset.');
      return;
    }

    setIsSubmitting(true);
    setError(null);

    let resolvedTableTitle = customTableTitle;
    let resolvedTableUrl = customTableUrl;
    let resolvedWindowTitle = customWindowTitle;
    let resolvedWindowUrl = customWindowUrl;
    let resolvedFrameTitle = customFrameTitle;
    let resolvedFrameUrl = customFrameUrl;

    // 1. Upload any staged inline artwork files first (in parallel)
    const slotsToUpload = (['table', 'window', 'frame'] as ScreenSlot[]).filter((s) => Boolean(stagedUploads[s]));

    if (slotsToUpload.length > 0) {
      setSubmitStatus(
        `Uploading ${slotsToUpload.length} artwork file${slotsToUpload.length > 1 ? 's' : ''} to library...`
      );
      const effectiveCardId = (cardId ? normalizeNfcTapCard(cardId) || cardId : '') || 'guest';
      const effectiveName = userName || (cardId ? 'Member' : 'Guest');

      const uploadResults = await Promise.all(
        slotsToUpload.map(async (slot) => {
          const staged = stagedUploads[slot]!;
          try {
            const { dataUrl, mimeType } = await optimizeGameRoomMediaFile(staged.file);
            const mediaType: 'map' | 'video' | 'image' | 'portrait' =
              slot === 'table'
                ? 'map'
                : slot === 'window'
                ? staged.isVideo
                  ? 'video'
                  : 'image'
                : 'portrait';

            const finalTitle =
              staged.title.trim() || `${name.trim()} ${SCREEN_SUFFIX[slot]}`;

            const res = await uploadGameRoomMedia({
              cardId: effectiveCardId,
              uploaderName: effectiveName,
              title: finalTitle,
              type: mediaType,
              targetScreen: slot,
              visibility,
              fileData: dataUrl,
              fileName: staged.file.name,
              mimeType,
            });

            if (res.success && res.item) {
              return { slot, ok: true as const, item: res.item };
            }
            return { slot, ok: false as const, error: res.error || `Failed to upload ${SCREEN_SUFFIX[slot]} art.` };
          } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : 'Unexpected upload error';
            return { slot, ok: false as const, error: msg };
          }
        })
      );

      const succeededItems: GameRoomMediaItem[] = [];
      const failedErrors: string[] = [];

      for (const result of uploadResults) {
        if (result.ok) {
          succeededItems.push(result.item);
          const itemKey = `custom:${result.item.id || result.item.fileId}`;
          if (result.slot === 'table') {
            resolvedTableTitle = result.item.title;
            resolvedTableUrl = result.item.url;
            setTableSelectKey(itemKey);
            setCustomTableTitle(result.item.title);
            setCustomTableUrl(result.item.url);
          } else if (result.slot === 'window') {
            resolvedWindowTitle = result.item.title;
            resolvedWindowUrl = result.item.url;
            setWindowSelectKey(itemKey);
            setCustomWindowTitle(result.item.title);
            setCustomWindowUrl(result.item.url);
          } else if (result.slot === 'frame') {
            resolvedFrameTitle = result.item.title;
            resolvedFrameUrl = result.item.url;
            setFrameSelectKey(itemKey);
            setCustomFrameTitle(result.item.title);
            setCustomFrameUrl(result.item.url);
          }
          handleClearStagedFile(result.slot);
        } else {
          failedErrors.push(`${SCREEN_SUFFIX[result.slot]}: ${result.error}`);
        }
      }

      if (succeededItems.length > 0) {
        onMediaUploaded?.(succeededItems);
      }

      if (failedErrors.length > 0) {
        setError(`Could not upload all art files (${failedErrors.join(' • ')}). Any succeeded files are already linked — try saving again.`);
        setIsSubmitting(false);
        setSubmitStatus('');
        return;
      }
    }

    // 2. Save the Custom Preset
    setSubmitStatus('Saving preset...');
    const targetId = presetToEdit?.id || buildCustomPresetId(name);

    const presetPayload: Partial<GameRoomPreset> = {
      id: targetId,
      name: name.trim(),
      tag,
      description: description.trim() || `Custom 1-touch preset created by ${userName || 'Member'}.`,
      lightingName: lightingName || 'Custom Chamber Lighting',
      lightingHex,
      brightness,
      tableMedia: resolvedTableTitle || 'The Arcane Library Map',
      tableMediaUrl: resolvedTableUrl || undefined,
      windowMedia: resolvedWindowTitle || 'Rain on Castle Glass',
      windowMediaUrl: resolvedWindowUrl || undefined,
      frameMedia: resolvedFrameTitle || 'Archmage Ignis (Wise Wizard)',
      frameMediaUrl: resolvedFrameUrl || undefined,
      showWindowMullions,
      tableGridEnabled,
      tableGridShape,
      tableGridColor,
      tableWhiteBorder,
      cardId: presetToEdit?.cardId || cardId || '',
      uploaderName: presetToEdit?.uploaderName || userName || 'Member',
      visibility,
      isCustom: true,
      createdAt: presetToEdit?.createdAt || new Date().toISOString(),
    };

    const res = await saveGameRoomPreset(presetPayload);
    setIsSubmitting(false);
    setSubmitStatus('');

    if (res.success && res.preset) {
      onPresetSaved(res.preset);
      onClose();
    } else {
      setError(res.error || 'Failed to save preset.');
    }
  };

  // Helper to render the staged upload preview box inside each screen section
  const renderStagedPreview = (slot: ScreenSlot, accentColor: 'emerald' | 'blue' | 'purple') => {
    const staged = stagedUploads[slot];
    if (!staged) return null;

    const accentBorder =
      accentColor === 'emerald'
        ? 'border-emerald-300 bg-emerald-50/70'
        : accentColor === 'blue'
        ? 'border-blue-300 bg-blue-50/70'
        : 'border-purple-300 bg-purple-50/70';

    const ringColor =
      accentColor === 'emerald'
        ? 'focus:ring-emerald-500'
        : accentColor === 'blue'
        ? 'focus:ring-blue-500'
        : 'focus:ring-purple-500';

    return (
      <div className={`p-3 rounded-xl border ${accentBorder} flex items-center gap-3`}>
        <div className="w-16 h-16 rounded-xl overflow-hidden bg-stone-900 border border-black/10 shrink-0 flex items-center justify-center relative">
          {staged.previewUrl ? (
            <img
              src={staged.previewUrl}
              alt={staged.title}
              className="w-full h-full object-cover"
            />
          ) : (
            <Film className="w-6 h-6 text-blue-300" />
          )}
        </div>
        <div className="flex-1 min-w-0 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-stone-600 truncate">
              New Upload • {staged.file.name} ({formatFileSize(staged.file.size)})
            </span>
            <button
              type="button"
              onClick={() => handleClearStagedFile(slot)}
              disabled={isSubmitting}
              className="text-[10px] font-bold text-red-600 hover:text-red-700 flex items-center gap-1 shrink-0 cursor-pointer disabled:opacity-50"
              title="Remove staged upload and choose existing media instead"
            >
              <Trash2 className="w-3 h-3" />
              <span>Remove</span>
            </button>
          </div>
          <input
            type="text"
            value={staged.title}
            onChange={(e) => handleStagedTitleChange(slot, e.target.value)}
            disabled={isSubmitting}
            placeholder={`e.g. ${name.trim() || 'Forest'} ${SCREEN_SUFFIX[slot]}`}
            className={`w-full px-2.5 py-1.5 rounded-lg border border-stone-300 bg-white text-xs font-semibold text-stone-900 focus:outline-hidden focus:ring-2 ${ringColor}`}
          />
          <p className="text-[10px] text-stone-500">
            Will upload to Media Library ({visibility === 'private' ? 'Just Me' : 'Everyone'}) and link when you save.
          </p>
        </div>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-2xl w-full border border-stone-200 shadow-2xl overflow-hidden my-6 animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="p-5 sm:p-6 bg-gradient-to-r from-stone-900 to-stone-800 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div
              className={`w-10 h-10 rounded-2xl flex items-center justify-center ${
                isEditing ? 'bg-blue-500/20 text-blue-400' : 'bg-amber-500/20 text-amber-400'
              }`}
            >
              {isEditing ? <Pencil className="w-5 h-5" /> : <Sparkles className="w-5 h-5" />}
            </div>
            <div>
              <h3 className="font-fredoka text-lg font-bold text-white">
                {isEditing ? 'Edit Custom Preset' : 'Create Custom Room Preset'}
              </h3>
              <p className="text-xs text-stone-300">
                {isEditing
                  ? 'Update lighting, display media, or upload new artwork directly.'
                  : 'Pick existing media or upload a Battlemap, Window Scene & Frame Art all at once.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-stone-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-5 max-h-[78vh] overflow-y-auto text-xs">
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
                placeholder="e.g. Forest Ambush, Dragon Lair, Tavern Brawl"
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
              placeholder="e.g. Mist drifts between towering pine trees as wolves circle the clearing."
              className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-xs text-stone-900 focus:outline-hidden focus:ring-2 focus:ring-amber-500"
            />
          </div>

          {/* 2. Chamber Lighting & Atmosphere */}
          <div className="p-4 rounded-2xl bg-amber-50/50 border border-amber-200/80 space-y-4">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="font-bold text-amber-950 flex items-center gap-1.5 uppercase tracking-wider">
                <Sliders className="w-3.5 h-3.5 text-amber-600" />
                <span>Smart Chamber Lighting</span>
              </span>
              <div className="flex items-center gap-2">
                <span
                  className="w-4 h-4 rounded-full border border-white shadow-xs inline-block"
                  style={{ backgroundColor: lightingHex }}
                />
                <span className="text-[11px] font-semibold text-stone-700">{lightingName}</span>
                <span className="text-[11px] font-mono font-bold text-stone-500">
                  {lightingHex.toUpperCase()}
                </span>
              </div>
            </div>

            {/* Color Wheel + Quick Palette & Hex Controls */}
            <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4">
              {/* Interactive Full-Spectrum Color Wheel */}
              <div className="flex flex-col items-center gap-2 shrink-0">
                <LightingColorWheel
                  hex={lightingHex}
                  size={156}
                  onChange={(nextHex, autoName) => applySelectedLightColor(nextHex, autoName)}
                />
                <span className="text-[10px] text-stone-500 font-medium">
                  Drag wheel for any color
                </span>
              </div>

              {/* Right Column: Quick Swatches + Hex / Native Picker + Brightness */}
              <div className="flex-1 w-full space-y-3">
                {/* Quick Mood Swatches */}
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500 block mb-1.5">
                    Quick Mood Presets
                  </span>
                  <div className="grid grid-cols-4 gap-1.5">
                    {QUICK_COLORS.map((qc) => {
                      const isSelected = lightingHex.toLowerCase() === qc.hex.toLowerCase();
                      const isVeryLight = qc.hex.toLowerCase() === '#fff4d6';
                      return (
                        <button
                          key={qc.hex}
                          type="button"
                          onClick={() => applySelectedLightColor(qc.hex, qc.name)}
                          className={`p-1.5 rounded-xl border flex flex-col items-center gap-1 cursor-pointer transition-all ${
                            isSelected
                              ? 'border-amber-500 bg-white shadow-xs ring-2 ring-amber-400/40'
                              : 'border-stone-200/80 bg-white/75 hover:bg-white'
                          }`}
                        >
                          <div
                            className="w-5 h-5 rounded-full shadow-xs border border-black/15 flex items-center justify-center"
                            style={{ backgroundColor: qc.hex }}
                          >
                            {isSelected && (
                              <Check
                                className={`w-3 h-3 stroke-[3] ${
                                  isVeryLight ? 'text-stone-800' : 'text-white'
                                }`}
                              />
                            )}
                          </div>
                          <span className="text-[9px] font-semibold text-stone-700 truncate w-full text-center">
                            {qc.name.split(' ')[0]}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Exact Hex & Native Color Picker */}
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <span className="text-[10px] font-bold text-stone-400 uppercase absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none">
                      HEX
                    </span>
                    <input
                      type="text"
                      value={hexInput}
                      onChange={(e) => handleHexInputChange(e.target.value)}
                      onBlur={() => setHexInput(lightingHex)}
                      placeholder="#22c55e"
                      maxLength={7}
                      className="w-full pl-10 pr-2.5 py-1.5 rounded-xl border border-stone-300 bg-white font-mono text-xs font-bold text-stone-800 focus:outline-hidden focus:ring-2 focus:ring-amber-500"
                    />
                  </div>

                  <input
                    ref={nativeColorInputRef}
                    type="color"
                    value={lightingHex}
                    onChange={(e) => applySelectedLightColor(e.target.value)}
                    className="sr-only"
                    aria-label="System color picker"
                  />
                  <button
                    type="button"
                    onClick={() => nativeColorInputRef.current?.click()}
                    className="px-2.5 py-1.5 rounded-xl border border-stone-300 bg-white hover:bg-stone-50 text-stone-700 font-semibold text-[11px] flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
                    title="Open native color picker / eyedropper"
                  >
                    <Pipette className="w-3.5 h-3.5 text-amber-600" />
                    <span>Picker</span>
                  </button>
                </div>

                {/* Brightness Slider */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-stone-600 font-semibold">Brightness</span>
                    <span className="font-mono font-bold text-stone-800">{brightness}%</span>
                  </div>
                  <input
                    type="range"
                    min={10}
                    max={100}
                    step={5}
                    value={brightness}
                    onChange={(e) => setBrightness(Number(e.target.value))}
                    className="w-full accent-amber-500 cursor-pointer"
                  />
                </div>
              </div>
            </div>

            {/* Live Room Glow Preview + Physical Bulb Preview Button */}
            <div className="p-3 rounded-xl bg-stone-900 text-white border border-stone-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 relative overflow-hidden">
              {/* Ambient Glow Simulation Backdrop */}
              <div
                className="absolute inset-0 pointer-events-none transition-all duration-300"
                style={{
                  background: `radial-gradient(circle at 20% 50%, ${lightingHex}, transparent 70%)`,
                  opacity: Math.max(0.18, (brightness / 100) * 0.65),
                }}
              />

              <div className="relative z-10 flex items-center gap-2.5 min-w-0">
                <div
                  className="w-8 h-8 rounded-full shrink-0 border-2 border-white/80 flex items-center justify-center transition-all duration-200"
                  style={{
                    backgroundColor: lightingHex,
                    boxShadow: `0 0 ${Math.round(8 + (brightness / 100) * 18)}px ${lightingHex}`,
                  }}
                >
                  <Lightbulb className="w-4 h-4 text-stone-950/80" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white truncate">
                    {lightingName} • {brightness}%
                  </div>
                  <div className="text-[10px] text-stone-300 truncate">
                    {isConnected
                      ? 'Ready to test live on Game Room smart lights'
                      : 'Simulated glow (connect to Makerspace Wi-Fi for live bulbs)'}
                  </div>
                </div>
              </div>

              <div className="relative z-10 flex items-center gap-2 shrink-0">
                {hasPreviewedLights && currentRoomLighting && (
                  <button
                    type="button"
                    onClick={handleRestoreLights}
                    disabled={isPreviewingLights}
                    className="px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-stone-200 font-bold text-[11px] flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50"
                    title="Restore the room lights back to what was active before previewing"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Restore</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handlePreviewLights}
                  disabled={isPreviewingLights}
                  className="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-xs flex items-center gap-1.5 shadow-md transition-all active:scale-95 cursor-pointer disabled:opacity-60"
                  title="Send this color and brightness to the Game Room lights right now"
                >
                  {isPreviewingLights ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Lightbulb className="w-3.5 h-3.5" />
                  )}
                  <span>{isPreviewingLights ? 'Sending...' : 'Preview Lights'}</span>
                </button>
              </div>
            </div>

            {lightPreviewFeedback && (
              <div
                className={`px-3 py-2 rounded-xl text-[11px] font-medium flex items-center gap-1.5 ${
                  lightPreviewFeedback.type === 'success'
                    ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                    : lightPreviewFeedback.type === 'error'
                    ? 'bg-red-50 border border-red-200 text-red-700'
                    : 'bg-white border border-amber-200 text-amber-900'
                }`}
              >
                <Lightbulb className="w-3.5 h-3.5 shrink-0" />
                <span>{lightPreviewFeedback.text}</span>
              </div>
            )}
          </div>

          {/* 3. Screen Displays Configuration (Select Existing OR Upload New Art Inline) */}
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <span className="font-bold text-stone-700 uppercase tracking-wider block">
                  Display Screens &amp; Artwork
                </span>
                <p className="text-[11px] text-stone-500">
                  Choose from your library or upload new art right here (drag &amp; drop onto any screen card).
                </p>
              </div>
              {stagedCount > 0 && (
                <span className="text-[10px] font-bold bg-[#344ea2] text-white px-2.5 py-1 rounded-full shrink-0">
                  {stagedCount} new file{stagedCount > 1 ? 's' : ''} queued
                </span>
              )}
            </div>

            {/* A) Tabletop Projector Battlemap */}
            <div
              onDragOver={(e) => handleSlotDragOver('table', e)}
              onDragLeave={(e) => handleSlotDragLeave('table', e)}
              onDrop={(e) => handleSlotDrop('table', e)}
              className={`p-4 rounded-2xl border space-y-2.5 transition-colors ${
                dragOverSlot === 'table'
                  ? 'bg-emerald-50 border-emerald-400 border-dashed ring-2 ring-emerald-300/40'
                  : 'bg-stone-50 border-stone-200'
              }`}
            >
              <input
                ref={tableFileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleStageFile('table', e.target.files?.[0])}
              />
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="font-bold text-stone-800 flex items-center gap-1.5 text-xs">
                  <Map className="w-4 h-4 text-emerald-600" />
                  <span>Tabletop Projector Battlemap</span>
                </span>
                <div className="flex items-center gap-2">
                  {stagedUploads.table ? (
                    <span className="text-[10px] text-emerald-800 font-bold bg-emerald-200/80 px-2 py-0.5 rounded-full">
                      ⬆ Ready to Upload
                    </span>
                  ) : tableSelectKey.startsWith('custom:') ? (
                    <span className="text-[10px] text-emerald-700 font-bold bg-emerald-100 px-2 py-0.5 rounded-full">
                      ✓ Library Map
                    </span>
                  ) : tableSelectKey.startsWith('builtin:') ? (
                    <span className="text-[10px] text-stone-600 font-bold bg-stone-200 px-2 py-0.5 rounded-full">
                      Built-in Map
                    </span>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => tableFileInputRef.current?.click()}
                    disabled={isSubmitting}
                    className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] flex items-center gap-1 shadow-2xs transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <Upload className="w-3 h-3" />
                    <span>{stagedUploads.table ? 'Replace File' : 'Upload Map'}</span>
                  </button>
                </div>
              </div>

              {stagedUploads.table ? (
                renderStagedPreview('table', 'emerald')
              ) : (
                <>
                  {/* Table Dropdown Selector */}
                  <select
                    value={tableSelectKey}
                    onChange={(e) => handleTableChange(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 bg-white font-semibold text-stone-800 text-xs shadow-2xs focus:ring-2 focus:ring-emerald-500 focus:outline-hidden cursor-pointer"
                  >
                    <optgroup label="🗺️ Uploaded Custom Battlemaps">
                      {customTableMaps.map((item) => (
                        <option key={`custom:${item.id || item.fileId}`} value={`custom:${item.id || item.fileId}`}>
                          🗺️ {item.title} {item.uploaderName ? `(by ${item.uploaderName})` : ''}
                        </option>
                      ))}
                      {customTableMaps.length === 0 && (
                        <option disabled value="">
                          (No custom battlemaps uploaded yet)
                        </option>
                      )}
                    </optgroup>

                    <optgroup label="✨ Standard Chamber Battlemaps">
                      {STANDARD_TABLE_MAPS.map((bm) => (
                        <option key={`builtin:${bm.title}`} value={`builtin:${bm.title}`}>
                          {bm.icon} {bm.title}
                        </option>
                      ))}
                    </optgroup>

                    {otherMediaItems.length > 0 && (
                      <optgroup label="📁 Other Uploaded Media">
                        {otherMediaItems.map((item) => (
                          <option key={`custom:${item.id || item.fileId}`} value={`custom:${item.id || item.fileId}`}>
                            📄 {item.title} ({item.type})
                          </option>
                        ))}
                      </optgroup>
                    )}

                    <optgroup label="⚙️ Custom / Manual Entry">
                      <option value="manual">✏️ Type Custom Title / URL...</option>
                    </optgroup>
                  </select>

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
                      <span className="truncate">
                        Active: <strong className="text-stone-800">{customTableTitle}</strong>
                      </span>
                      {customTableUrl && (
                        <span className="text-[10px] text-emerald-600 font-mono font-medium">✓ Linked</span>
                      )}
                    </div>
                  )}
                </>
              )}

              {/* Tabletop Overlay Settings: Grid Lines (Square / Hex + Color) & Optional White Border */}
              <div className="pt-2.5 mt-1 border-t border-stone-200/80 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Grid className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span className="font-bold text-stone-800 text-[11px]">Tactical Grid Overlay</span>
                    <span className="text-[10px] text-stone-500 hidden sm:inline">
                      ({tableGridEnabled ? (tableGridShape === 'hex' ? 'Hexagon' : 'Square') : 'Hidden'})
                    </span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={tableGridEnabled}
                    onClick={() => setTableGridEnabled((prev) => !prev)}
                    className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                      tableGridEnabled ? 'bg-emerald-600' : 'bg-stone-300'
                    }`}
                  >
                    <span
                      className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition-transform ${
                        tableGridEnabled ? 'translate-x-4.5' : 'translate-x-0.5'
                      }`}
                    />
                  </button>
                </div>

                {tableGridEnabled && (
                  <div className="p-2.5 rounded-xl bg-white border border-stone-200 space-y-2.5">
                    {/* Grid Shape Selector */}
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-[11px] font-semibold text-stone-600">Grid Shape</span>
                      <div className="inline-flex rounded-lg bg-stone-100 p-0.5 border border-stone-200">
                        <button
                          type="button"
                          onClick={() => setTableGridShape('square')}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors ${
                            tableGridShape === 'square'
                              ? 'bg-emerald-600 text-white shadow-2xs'
                              : 'text-stone-600 hover:text-stone-900'
                          }`}
                        >
                          <Square className="w-3 h-3" />
                          <span>Square</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setTableGridShape('hex')}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors ${
                            tableGridShape === 'hex'
                              ? 'bg-emerald-600 text-white shadow-2xs'
                              : 'text-stone-600 hover:text-stone-900'
                          }`}
                        >
                          <Hexagon className="w-3 h-3" />
                          <span>Hexagon</span>
                        </button>
                      </div>
                    </div>

                    {/* Grid Line Color Selector */}
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-[11px] font-semibold text-stone-600">Line Color</span>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {GRID_COLOR_OPTIONS.map((opt) => {
                          const active = tableGridColor === opt.value;
                          return (
                            <button
                              key={opt.label}
                              type="button"
                              onClick={() => setTableGridColor(opt.value)}
                              className={`px-2 py-0.5 rounded-lg border text-[10px] font-bold flex items-center gap-1 cursor-pointer transition-all ${
                                active
                                  ? 'border-emerald-600 bg-emerald-50 text-emerald-900 ring-1 ring-emerald-500/30'
                                  : 'border-stone-200 bg-stone-50 text-stone-600 hover:bg-stone-100'
                              }`}
                              title={`${opt.label} grid lines`}
                            >
                              <span
                                className="w-2.5 h-2.5 rounded-full border border-black/20 shrink-0"
                                style={{ backgroundColor: opt.swatch }}
                              />
                              <span>{opt.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

                {/* Optional Default White Table Border */}
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-[11px] font-semibold text-stone-700">
                    White Table Border <span className="text-[10px] text-stone-400 font-normal">(Sheets &amp; Food)</span>
                  </span>
                  <div className="inline-flex rounded-lg bg-white p-0.5 border border-stone-200 text-[10px] font-bold">
                    <button
                      type="button"
                      onClick={() => setTableWhiteBorder(null)}
                      className={`px-2 py-1 rounded-md cursor-pointer transition-colors ${
                        tableWhiteBorder === null ? 'bg-stone-800 text-white' : 'text-stone-600 hover:text-stone-900'
                      }`}
                    >
                      Keep Current
                    </button>
                    <button
                      type="button"
                      onClick={() => setTableWhiteBorder(true)}
                      className={`px-2 py-1 rounded-md cursor-pointer transition-colors ${
                        tableWhiteBorder === true ? 'bg-emerald-600 text-white' : 'text-stone-600 hover:text-stone-900'
                      }`}
                    >
                      Border ON
                    </button>
                    <button
                      type="button"
                      onClick={() => setTableWhiteBorder(false)}
                      className={`px-2 py-1 rounded-md cursor-pointer transition-colors ${
                        tableWhiteBorder === false ? 'bg-amber-600 text-white' : 'text-stone-600 hover:text-stone-900'
                      }`}
                    >
                      Border OFF
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* B) 53" Window TV Atmosphere */}
            <div
              onDragOver={(e) => handleSlotDragOver('window', e)}
              onDragLeave={(e) => handleSlotDragLeave('window', e)}
              onDrop={(e) => handleSlotDrop('window', e)}
              className={`p-4 rounded-2xl border space-y-2.5 transition-colors ${
                dragOverSlot === 'window'
                  ? 'bg-blue-50 border-blue-400 border-dashed ring-2 ring-blue-300/40'
                  : 'bg-stone-50 border-stone-200'
              }`}
            >
              <input
                ref={windowFileInputRef}
                type="file"
                accept="image/*,video/mp4,video/webm"
                className="hidden"
                onChange={(e) => handleStageFile('window', e.target.files?.[0])}
              />
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="font-bold text-stone-800 flex items-center gap-1.5 text-xs">
                  <Tv className="w-4 h-4 text-blue-600" />
                  <span>53&quot; Window TV Atmosphere</span>
                </span>
                <div className="flex items-center gap-2">
                  {stagedUploads.window ? (
                    <span className="text-[10px] text-blue-800 font-bold bg-blue-200/80 px-2 py-0.5 rounded-full">
                      ⬆ Ready to Upload
                    </span>
                  ) : windowSelectKey.startsWith('custom:') ? (
                    <span className="text-[10px] text-blue-700 font-bold bg-blue-100 px-2 py-0.5 rounded-full">
                      ✓ Library Scene
                    </span>
                  ) : windowSelectKey.startsWith('builtin:') ? (
                    <span className="text-[10px] text-stone-600 font-bold bg-stone-200 px-2 py-0.5 rounded-full">
                      Built-in Atmosphere
                    </span>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => windowFileInputRef.current?.click()}
                    disabled={isSubmitting}
                    className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold text-[11px] flex items-center gap-1 shadow-2xs transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <Upload className="w-3 h-3" />
                    <span>{stagedUploads.window ? 'Replace File' : 'Upload Window Art'}</span>
                  </button>
                </div>
              </div>

              {stagedUploads.window ? (
                renderStagedPreview('window', 'blue')
              ) : (
                <>
                  <select
                    value={windowSelectKey}
                    onChange={(e) => handleWindowChange(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 bg-white font-semibold text-stone-800 text-xs shadow-2xs focus:ring-2 focus:ring-blue-500 focus:outline-hidden cursor-pointer"
                  >
                    <optgroup label="📺 Uploaded Video Loops & Atmosphere">
                      {customWindowScenes.map((item) => (
                        <option key={`custom:${item.id || item.fileId}`} value={`custom:${item.id || item.fileId}`}>
                          📺 {item.title} {item.uploaderName ? `(by ${item.uploaderName})` : ''}
                        </option>
                      ))}
                      {customWindowScenes.length === 0 && (
                        <option disabled value="">
                          (No custom window scenes uploaded yet)
                        </option>
                      )}
                    </optgroup>

                    <optgroup label="✨ Standard Window Atmospheres">
                      {STANDARD_WINDOW_SCENES.map((ws) => (
                        <option key={`builtin:${ws.title}`} value={`builtin:${ws.title}`}>
                          {ws.icon} {ws.title}
                        </option>
                      ))}
                    </optgroup>

                    {otherMediaItems.length > 0 && (
                      <optgroup label="📁 Other Uploaded Media">
                        {otherMediaItems.map((item) => (
                          <option key={`custom:${item.id || item.fileId}`} value={`custom:${item.id || item.fileId}`}>
                            📄 {item.title} ({item.type})
                          </option>
                        ))}
                      </optgroup>
                    )}

                    <optgroup label="⚙️ Custom / Manual Entry">
                      <option value="manual">✏️ Type Custom Title / URL...</option>
                    </optgroup>
                  </select>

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
                        placeholder="Custom Image/Video URL (optional PNG, JPG, MP4 or WebM link)"
                        className="w-full px-3 py-2 rounded-xl border border-stone-300 bg-white text-xs"
                      />
                    </div>
                  ) : (
                    <div className="text-[11px] text-stone-500 flex items-center justify-between px-1">
                      <span className="truncate">
                        Active: <strong className="text-stone-800">{customWindowTitle}</strong>
                      </span>
                      {customWindowUrl && (
                        <span className="text-[10px] text-blue-600 font-mono font-medium">✓ Linked</span>
                      )}
                    </div>
                  )}
                </>
              )}

              {/* Window Overlay Setting: Gothic Window Frame (Mullions) */}
              <div className="pt-2.5 mt-1 border-t border-stone-200/80 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 font-bold text-stone-800 text-[11px]">
                    <LayoutGrid className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                    <span>Window Frame Overlay (Panes)</span>
                  </div>
                  <p className="text-[10px] text-stone-500 mt-0.5 leading-snug">
                    {showWindowMullions
                      ? 'Shows the wooden castle window mullions over the 53" TV.'
                      : 'Hidden — full-screen edge-to-edge scenery without window panes.'}
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={showWindowMullions}
                  onClick={() => setShowWindowMullions((prev) => !prev)}
                  className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                    showWindowMullions ? 'bg-blue-600' : 'bg-stone-300'
                  }`}
                >
                  <span
                    className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition-transform ${
                      showWindowMullions ? 'translate-x-4.5' : 'translate-x-0.5'
                    }`}
                  />
                </button>
              </div>
            </div>

            {/* C) Picture Frame NPC / Crest */}
            <div
              onDragOver={(e) => handleSlotDragOver('frame', e)}
              onDragLeave={(e) => handleSlotDragLeave('frame', e)}
              onDrop={(e) => handleSlotDrop('frame', e)}
              className={`p-4 rounded-2xl border space-y-2.5 transition-colors ${
                dragOverSlot === 'frame'
                  ? 'bg-purple-50 border-purple-400 border-dashed ring-2 ring-purple-300/40'
                  : 'bg-stone-50 border-stone-200'
              }`}
            >
              <input
                ref={frameFileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleStageFile('frame', e.target.files?.[0])}
              />
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="font-bold text-stone-800 flex items-center gap-1.5 text-xs">
                  <ImageIcon className="w-4 h-4 text-purple-600" />
                  <span>Picture Frame NPC / Crest Art</span>
                </span>
                <div className="flex items-center gap-2">
                  {stagedUploads.frame ? (
                    <span className="text-[10px] text-purple-800 font-bold bg-purple-200/80 px-2 py-0.5 rounded-full">
                      ⬆ Ready to Upload
                    </span>
                  ) : frameSelectKey.startsWith('custom:') ? (
                    <span className="text-[10px] text-purple-700 font-bold bg-purple-100 px-2 py-0.5 rounded-full">
                      ✓ Library Portrait
                    </span>
                  ) : frameSelectKey.startsWith('builtin:') ? (
                    <span className="text-[10px] text-stone-600 font-bold bg-stone-200 px-2 py-0.5 rounded-full">
                      Built-in Portrait
                    </span>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => frameFileInputRef.current?.click()}
                    disabled={isSubmitting}
                    className="px-2.5 py-1 rounded-lg bg-purple-600 hover:bg-purple-700 text-white font-bold text-[11px] flex items-center gap-1 shadow-2xs transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <Upload className="w-3 h-3" />
                    <span>{stagedUploads.frame ? 'Replace File' : 'Upload Frame Art'}</span>
                  </button>
                </div>
              </div>

              {stagedUploads.frame ? (
                renderStagedPreview('frame', 'purple')
              ) : (
                <>
                  <select
                    value={frameSelectKey}
                    onChange={(e) => handleFrameChange(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 bg-white font-semibold text-stone-800 text-xs shadow-2xs focus:ring-2 focus:ring-purple-500 focus:outline-hidden cursor-pointer"
                  >
                    <optgroup label="🖼️ Uploaded Portraits & Crests">
                      {customFramePortraits.map((item) => (
                        <option key={`custom:${item.id || item.fileId}`} value={`custom:${item.id || item.fileId}`}>
                          🖼️ {item.title} {item.uploaderName ? `(by ${item.uploaderName})` : ''}
                        </option>
                      ))}
                      {customFramePortraits.length === 0 && (
                        <option disabled value="">
                          (No custom portraits uploaded yet)
                        </option>
                      )}
                    </optgroup>

                    <optgroup label="✨ Standard Frame Portraits">
                      {STANDARD_FRAME_PORTRAITS.map((fp) => (
                        <option key={`builtin:${fp.title}`} value={`builtin:${fp.title}`}>
                          {fp.icon} {fp.title}
                        </option>
                      ))}
                    </optgroup>

                    {otherMediaItems.length > 0 && (
                      <optgroup label="📁 Other Uploaded Media">
                        {otherMediaItems.map((item) => (
                          <option key={`custom:${item.id || item.fileId}`} value={`custom:${item.id || item.fileId}`}>
                            📄 {item.title} ({item.type})
                          </option>
                        ))}
                      </optgroup>
                    )}

                    <optgroup label="⚙️ Custom / Manual Entry">
                      <option value="manual">✏️ Type Custom Title / URL...</option>
                    </optgroup>
                  </select>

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
                      <span className="truncate">
                        Active: <strong className="text-stone-800">{customFrameTitle}</strong>
                      </span>
                      {customFrameUrl && (
                        <span className="text-[10px] text-purple-600 font-mono font-medium">✓ Linked</span>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>

          {/* 4. Privacy & Audience */}
          <div className="space-y-2 pt-1 border-t border-stone-100">
            <label className="font-bold text-stone-700 uppercase tracking-wider block">
              Privacy &amp; Audience {stagedCount > 0 && '(Applies to Preset & New Uploads)'}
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
                    Saved in the Game Room library for all makerspace players &amp; DMs.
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
          <div className="pt-3 border-t border-stone-100 flex items-center justify-between gap-3">
            <div className="text-[11px] text-stone-500">
              {submitStatus ? (
                <span className="inline-flex items-center gap-1.5 text-[#344ea2] font-semibold">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>{submitStatus}</span>
                </span>
              ) : stagedCount > 0 ? (
                <span>
                  Will upload <strong>{stagedCount}</strong> new art file{stagedCount > 1 ? 's' : ''} &amp; save preset.
                </span>
              ) : null}
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                className="px-4 py-2.5 rounded-xl border border-stone-200 font-bold text-stone-600 hover:bg-stone-100 transition-colors cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting || !name.trim()}
                className="px-6 py-2.5 rounded-xl bg-[#344ea2] hover:bg-[#283c7e] disabled:opacity-50 text-white font-bold text-xs flex items-center gap-1.5 shadow-md transition-transform active:scale-95 cursor-pointer"
              >
                {isSubmitting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-300" />
                ) : isEditing ? (
                  <Pencil className="w-3.5 h-3.5 text-amber-300" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                )}
                <span>
                  {isSubmitting
                    ? submitStatus || 'Saving...'
                    : stagedCount > 0
                    ? `Upload ${stagedCount} & Save Preset`
                    : isEditing
                    ? 'Save Changes'
                    : 'Save & Register Preset'}
                </span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
