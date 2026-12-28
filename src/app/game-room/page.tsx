'use client';

import { useState, useEffect, useRef, useMemo } from 'react';
import {
  Tv,
  Image as ImageIcon,
  Map,
  Sparkles,
  Moon,
  Sun,
  Check,
  Sliders,
  AlertCircle,
  Calendar,
  Clock,
  Users,
  Wifi,
  WifiOff,
  ExternalLink,
  ShieldCheck,
  Settings2,
  RefreshCw,
  Info,
  Dice5,
  Volume2,
  X,
  Radio,
  Cast,
  Wrench,
  Grid,
  Layers,
  UploadCloud,
  Play,
  CheckCircle2,
  Lock,
  Globe,
  ChevronDown,
  ChevronUp,
  Plus,
  Trash2,
  Pencil,
  ZoomIn,
} from 'lucide-react';
import { GAME_ROOM_PRESETS, INITIAL_GAME_ROOM_STATUS } from '@/lib/member-data';
import { GameRoomPreset, GameRoomDisplayStatus, GameRoomMediaItem } from '@/lib/types';
import {
  fetchGameRoomMedia,
  fetchGameRoomPresets,
  deleteGameRoomPreset,
  normalizeNfcTapCard,
} from '@/lib/neon';
import { useDevMode } from '@/context/DevModeContext';
import { useAuth } from '@/context/AuthContext';
import { ScreenMirrorModal } from '@/components/game-room/ScreenMirrorModal';
import { MediaLibraryManager } from '@/components/game-room/MediaLibraryManager';
import { GridCalibrationCard } from '@/components/game-room/GridCalibrationCard';
import { HubspaceSettingsCard } from '@/components/game-room/HubspaceSettingsCard';
import { PresetCreatorCard } from '@/components/game-room/PresetCreatorCard';
import { CustomPresetModal } from '@/components/game-room/CustomPresetModal';
import {
  TableMapControlsCard,
  TableMapViewportState,
} from '@/components/game-room/TableMapControlsCard';

// Server Preset Mapping (translates app preset IDs to the Mini PC server preset IDs)
const PRESET_TO_SERVER_ID: Record<string, string> = {
  archmage: 'study',
  study: 'study',
  thunderstorm: 'storm',
  storm: 'storm',
  hearthside: 'tavern',
  tavern: 'tavern',
  crypt: 'dungeon',
  dungeon: 'dungeon',
  dragon: 'combat',
  combat: 'combat',
  feywild: 'feywild',
  blackout: 'blackout',
};

// URL Sanitizer: extracts base origin (e.g. "https://192.168.12.108:8088") even if user pastes "/spellbook"
function sanitizeGameRoomUrl(raw: string): string {
  if (!raw) return '';
  let clean = raw.trim();
  if (!/^https?:\/\//i.test(clean)) {
    clean = 'https://' + clean;
  }
  try {
    const u = new URL(clean);
    return `${u.protocol}//${u.host}`;
  } catch (_) {
    return clean.replace(/\/spellbook.*$/i, '').replace(/\/api\/.*$/i, '').replace(/\/+$/, '');
  }
}

// Helper to convert HTTP/HTTPS server origin to WS/WSS URL
function getWebSocketUrl(rawHttpUrl: string): string {
  const clean = sanitizeGameRoomUrl(rawHttpUrl);
  if (!clean) return '';
  return clean.replace(/^http:/i, 'ws:').replace(/^https:/i, 'wss:') + '/ws';
}

// Daily Rental Slots on Neon One
const RENTAL_SLOTS = [
  {
    id: 'afternoon',
    timeLabel: '3:00 PM – 6:00 PM',
    title: 'Immersive Game Room Rental (3 PM - 6 PM)',
    tag: 'Afternoon Session',
    duration: '3 Hours',
    description:
      'Perfect for mid-day one-shots, board game clubs, worldbuilding prep, or after-school tabletop campaigns.',
    eventUrl:
      'https://socialmedium.app.neoncrm.com/nx/portal/neonevents/events?path=%2Fportal%2Fevents%2F61747',
    badgeColor: 'bg-amber-500/10 text-amber-800 border-amber-300',
    iconColor: 'text-amber-600',
  },
  {
    id: 'evening',
    timeLabel: '7:00 PM – 10:00 PM',
    title: 'Immersive Game Room Rental (7 PM - 10 PM)',
    tag: 'Prime Evening',
    duration: '3 Hours',
    description:
      'Prime time slot for weekly tabletop campaigns, climactic boss fights, and late-night immersive role-playing.',
    eventUrl:
      'https://socialmedium.app.neoncrm.com/nx/portal/neonevents/events?path=%2Fportal%2Fevents%2F61749',
    badgeColor: 'bg-[#344ea2]/10 text-[#344ea2] border-[#344ea2]/30',
    iconColor: 'text-[#344ea2]',
  },
];

export default function GameRoomPage() {
  const { isDevMode } = useDevMode();
  const { activeCardId, member } = useAuth();
  const currentUserName = member?.preferredName || member?.name || null;

  // Navigation: Main Tabs ('remote' vs 'media' vs 'reservations')
  const [mainTab, setMainTab] = useState<'remote' | 'media' | 'reservations'>('remote');

  // Sub-tabs under Live Remote ('presets' | 'displays' | 'lights' | 'media' | 'devtools')
  const [remoteSubTab, setRemoteSubTab] = useState<'presets' | 'displays' | 'lights' | 'media' | 'devtools'>('presets');

  // Controller State
  const [activePreset, setActivePreset] = useState<GameRoomPreset>(GAME_ROOM_PRESETS[0]);
  const [customPresets, setCustomPresets] = useState<GameRoomPreset[]>([]);
  const [presetFilter, setPresetFilter] = useState<'all' | 'official' | 'mine' | 'public'>('all');
  const [isCustomPresetModalOpen, setIsCustomPresetModalOpen] = useState<boolean>(false);
  const [editingPreset, setEditingPreset] = useState<GameRoomPreset | null>(null);
  const [isLoadingPresets, setIsLoadingPresets] = useState<boolean>(false);
  const [displayStatus, setDisplayStatus] = useState<GameRoomDisplayStatus>(INITIAL_GAME_ROOM_STATUS);
  const [brightness, setBrightness] = useState<number>(85);
  const [liveLightColor, setLiveLightColor] = useState<string>(GAME_ROOM_PRESETS[0].lightingHex);
  const [isBlackout, setIsBlackout] = useState<boolean>(false);
  const [triggerNotice, setTriggerNotice] = useState<string | null>(null);

  // Network / Server Connection State (Default to the Makerspace Mini PC IP)
  const DEFAULT_CONTROLLER_URL = 'https://192.168.12.108:8088';
  const [serverUrl, setServerUrl] = useState<string>(DEFAULT_CONTROLLER_URL);
  const [isConfigOpen, setIsConfigOpen] = useState<boolean>(false);
  const [tempUrl, setTempUrl] = useState<string>(DEFAULT_CONTROLLER_URL);
  const [connectionStatus, setConnectionStatus] = useState<'unknown' | 'connected' | 'offline'>('unknown');
  const [isCheckingConnection, setIsCheckingConnection] = useState<boolean>(false);
  const [lastCheckError, setLastCheckError] = useState<string | null>(null);
  const [showSetupInstructions, setShowSetupInstructions] = useState<boolean>(false);

  // Screen Mirroring State
  const [isMirrorModalOpen, setIsMirrorModalOpen] = useState<boolean>(false);
  const [activeMirrorScreen, setActiveMirrorScreen] = useState<'table' | 'window' | 'frame' | null>(null);

  // Hardware / Server State
  const [hubspaceConfig, setHubspaceConfig] = useState<{ enabled: boolean; username: string }>({
    enabled: false,
    username: '',
  });
  const [availableDevices, setAvailableDevices] = useState<any[]>([]);
  const [tableGridSize, setTableGridSize] = useState<number>(22);
  const [tableGridShape, setTableGridShape] = useState<'square' | 'hex'>('square');
  const [tableViewport, setTableViewport] = useState<TableMapViewportState>({
    zoom: 1.0,
    panX: 0,
    panY: 0,
    fit: 'cover',
    borderEnabled: false,
    borderSize: 12,
  });
  const [tableMapSrc, setTableMapSrc] = useState<string>('');
  const [isQuickMapControlsOpen, setIsQuickMapControlsOpen] = useState<boolean>(false);
  const lastViewportWsSentRef = useRef<number>(0);

  // Modal for Embedding Game Room Online Reservation Portal
  const [activeEmbedUrl, setActiveEmbedUrl] = useState<string | null>(null);
  const [activeEmbedTitle, setActiveEmbedTitle] = useState<string>('');

  // WebSocket Reference & Reconnect Backoff
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<any>(null);
  const wsRetryCountRef = useRef<number>(0);

  // Cloud Custom Media State (Battlemaps, Scenes, Portraits)
  const [customMediaList, setCustomMediaList] = useState<GameRoomMediaItem[]>([]);
  const [isLoadingCustomMedia, setIsLoadingCustomMedia] = useState<boolean>(false);

  const loadCustomMedia = async (refresh: boolean = false) => {
    setIsLoadingCustomMedia(true);
    try {
      const items = await fetchGameRoomMedia(activeCardId || undefined, refresh, isDevMode);
      setCustomMediaList(items);
    } catch (err) {
      console.warn('Error loading custom media in GameRoomPage:', err);
    } finally {
      setIsLoadingCustomMedia(false);
    }
  };

  const loadCustomPresets = async () => {
    setIsLoadingPresets(true);
    try {
      const presets = await fetchGameRoomPresets(activeCardId || undefined, isDevMode);
      setCustomPresets(presets);
    } catch (err) {
      console.warn('Error loading custom presets in GameRoomPage:', err);
    } finally {
      setIsLoadingPresets(false);
    }
  };

  useEffect(() => {
    loadCustomMedia(false);
    loadCustomPresets();
  }, [activeCardId, isDevMode]);

  const cleanUserCard = useMemo(() => {
    return activeCardId ? normalizeNfcTapCard(activeCardId) || activeCardId : '';
  }, [activeCardId]);

  const allPresets = useMemo(() => {
    return [...GAME_ROOM_PRESETS, ...customPresets];
  }, [customPresets]);

  const filteredPresets = useMemo(() => {
    if (presetFilter === 'official') {
      return GAME_ROOM_PRESETS;
    }
    if (presetFilter === 'mine') {
      if (!cleanUserCard) return [];
      const norm = normalizeNfcTapCard(cleanUserCard) || cleanUserCard;
      return customPresets.filter((p) => {
        const tokens = (p.cardId || '').split(/[,;\s]+/).map((t) => normalizeNfcTapCard(t.trim()) || t.trim());
        return tokens.includes(cleanUserCard) || tokens.includes(norm) || p.cardId === cleanUserCard || p.cardId === norm;
      });
    }
    if (presetFilter === 'public') {
      return customPresets.filter((p) => p.visibility !== 'private');
    }
    return allPresets;
  }, [presetFilter, allPresets, customPresets, cleanUserCard]);

  const myCustomPresetCount = useMemo(() => {
    if (!cleanUserCard) return 0;
    const norm = normalizeNfcTapCard(cleanUserCard) || cleanUserCard;
    return customPresets.filter((p) => {
      const tokens = (p.cardId || '').split(/[,;\s]+/).map((t) => normalizeNfcTapCard(t.trim()) || t.trim());
      return tokens.includes(cleanUserCard) || tokens.includes(norm) || p.cardId === cleanUserCard || p.cardId === norm;
    }).length;
  }, [customPresets, cleanUserCard]);

  const publicCustomPresetCount = useMemo(() => {
    return customPresets.filter((p) => p.visibility !== 'private').length;
  }, [customPresets]);

  // Screen-specific categorized custom media
  const customTableMaps = useMemo(() => {
    return customMediaList.filter((m) => m.targetScreen === 'table' || m.type === 'map');
  }, [customMediaList]);

  const otherTableMedia = useMemo(() => {
    return customMediaList.filter((m) => m.targetScreen !== 'table' && m.type !== 'map');
  }, [customMediaList]);

  const customWindowScenes = useMemo(() => {
    return customMediaList.filter((m) => m.targetScreen === 'window' || m.type === 'video');
  }, [customMediaList]);

  const otherWindowMedia = useMemo(() => {
    return customMediaList.filter((m) => m.targetScreen !== 'window' && m.type !== 'video');
  }, [customMediaList]);

  const customFramePortraits = useMemo(() => {
    return customMediaList.filter((m) => m.targetScreen === 'frame' || m.type === 'portrait' || m.type === 'image');
  }, [customMediaList]);

  const otherFrameMedia = useMemo(() => {
    return customMediaList.filter((m) => m.targetScreen !== 'frame' && m.type !== 'portrait' && m.type !== 'image');
  }, [customMediaList]);

  const [showOtherWindow, setShowOtherWindow] = useState<boolean>(false);
  const [showOtherFrame, setShowOtherFrame] = useState<boolean>(false);
  const [showOtherTable, setShowOtherTable] = useState<boolean>(false);
  const [activeCustomMedia, setActiveCustomMedia] = useState<{ table?: string; window?: string; frame?: string }>({});

  useEffect(() => {
    if (remoteSubTab === 'displays') {
      loadCustomMedia(false);
    }
  }, [remoteSubTab]);

  // Map friendly window scene titles / short keys to display.js canvas effect_type IDs
  const resolveWindowEffectType = (raw: string): string => {
    const key = raw.trim().toLowerCase();
    const map: Record<string, string> = {
      rain: 'rain_storm',
      'rain on castle glass': 'rain_storm',
      tempest: 'heavy_storm',
      storm: 'heavy_storm',
      'midnight tempest & gale': 'heavy_storm',
      sunset: 'sunset_town',
      'tavern village sunset': 'sunset_town',
      dungeon: 'dungeon_cell',
      'dungeon iron bars': 'dungeon_cell',
      inferno: 'fire_sky',
      'inferno skies & embers': 'fire_sky',
      fey: 'fairy_wisps',
      'enchanted wisp forest': 'fairy_wisps',
      night: 'night_stars',
      'void of night': 'night_stars',
    };
    return map[key] || raw;
  };

  // Preset Cast Handlers
  const castWindowPreset = (title: string, effectType: string, showMullions: boolean = true) => {
    setActiveCustomMedia((prev) => ({ ...prev, window: undefined }));
    setDisplayStatus((prev) => ({
      ...prev,
      windowTv: { online: true, currentScene: title },
    }));
    const payload = {
      type: 'canvas_effect',
      effect_type: resolveWindowEffectType(effectType),
      title,
      src: '',
      show_mullions: showMullions,
    };
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ action: 'STOP_MIRROR', screen: 'window' }));
      wsRef.current.send(JSON.stringify({ action: 'SET_DISPLAY', screen: 'window', display: payload }));
    }
    if (serverUrl) {
      const cleanUrl = sanitizeGameRoomUrl(serverUrl);
      fetch(`${cleanUrl}/api/mirror/stop/window`, { method: 'POST' }).catch(() => {});
      fetch(`${cleanUrl}/api/display/window`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }).catch((err) => console.warn('Cast window preset error:', err));
    }
    setTriggerNotice(`✨ Cast preset '${title}' onto 53" Window TV!`);
    setTimeout(() => setTriggerNotice(null), 3500);
  };

  const castFramePreset = (title: string, src: string) => {
    setActiveCustomMedia((prev) => ({ ...prev, frame: undefined }));
    setDisplayStatus((prev) => ({
      ...prev,
      pictureFrame: { online: true, currentScene: title },
    }));
    const payload = { type: 'portrait', src, title, show_ornate_border: false };
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ action: 'STOP_MIRROR', screen: 'frame' }));
      wsRef.current.send(JSON.stringify({ action: 'SET_DISPLAY', screen: 'frame', display: payload }));
    }
    if (serverUrl) {
      const cleanUrl = sanitizeGameRoomUrl(serverUrl);
      fetch(`${cleanUrl}/api/mirror/stop/frame`, { method: 'POST' }).catch(() => {});
      fetch(`${cleanUrl}/api/display/frame`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }).catch((err) => console.warn('Cast frame preset error:', err));
    }
    setTriggerNotice(`✨ Cast preset '${title}' onto Picture Frame!`);
    setTimeout(() => setTriggerNotice(null), 3500);
  };

  // Sync tabletop viewport state (zoom, pan, fit, white border, map preview URL) from server payload
  const syncTableDisplayFromServer = (
    tableDisplay: any,
    borderEnabledFallback?: boolean,
    borderSizeFallback?: number
  ) => {
    if (!tableDisplay && borderEnabledFallback === undefined && borderSizeFallback === undefined) return;
    if (tableDisplay?.src !== undefined) {
      setTableMapSrc(tableDisplay.src || '');
    }
    setTableViewport((prev) => ({
      zoom:
        tableDisplay?.map_zoom !== undefined && !isNaN(Number(tableDisplay.map_zoom))
          ? Number(tableDisplay.map_zoom)
          : prev.zoom,
      panX:
        tableDisplay?.map_pan_x !== undefined && !isNaN(Number(tableDisplay.map_pan_x))
          ? Number(tableDisplay.map_pan_x)
          : prev.panX,
      panY:
        tableDisplay?.map_pan_y !== undefined && !isNaN(Number(tableDisplay.map_pan_y))
          ? Number(tableDisplay.map_pan_y)
          : prev.panY,
      fit: tableDisplay?.map_fit === 'contain' ? 'contain' : tableDisplay?.map_fit === 'cover' ? 'cover' : prev.fit,
      borderEnabled:
        tableDisplay?.map_border_enabled !== undefined
          ? Boolean(tableDisplay.map_border_enabled)
          : borderEnabledFallback !== undefined
          ? Boolean(borderEnabledFallback)
          : prev.borderEnabled,
      borderSize:
        tableDisplay?.map_border_size !== undefined && !isNaN(Number(tableDisplay.map_border_size))
          ? Number(tableDisplay.map_border_size)
          : borderSizeFallback !== undefined
          ? Number(borderSizeFallback)
          : prev.borderSize,
    }));
  };

  // Dispatch Tabletop Map Zoom, Pan, Fit & White Border updates live to the Game Room controller
  const handleUpdateTableViewport = (
    next: TableMapViewportState,
    options: { persist?: boolean } = {}
  ) => {
    const persist = options.persist !== false;
    setTableViewport(next);

    const payload = {
      map_zoom: next.zoom,
      map_pan_x: next.panX,
      map_pan_y: next.panY,
      map_fit: next.fit,
      map_border_enabled: next.borderEnabled,
      map_border_size: next.borderSize,
      persist,
    };

    const now = Date.now();
    const shouldSendWs = persist || now - lastViewportWsSentRef.current >= 45;
    if (shouldSendWs) {
      lastViewportWsSentRef.current = now;
      const ws = wsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ action: 'SET_DISPLAY', screen: 'table', display: payload }));
      }
    }

    if (persist && serverUrl && connectionStatus === 'connected') {
      const cleanUrl = sanitizeGameRoomUrl(serverUrl);
      fetch(`${cleanUrl}/api/display/table`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }).catch((err) => console.warn('[Game Room] Failed to update table viewport:', err));
    }
  };

  const resolvedTablePreviewUrl = useMemo(() => {
    if (!tableMapSrc) return null;
    if (/^(https?:|data:|blob:)/i.test(tableMapSrc)) return tableMapSrc;
    if (tableMapSrc.startsWith('/') && connectionStatus === 'connected' && serverUrl) {
      return `${sanitizeGameRoomUrl(serverUrl)}${tableMapSrc}`;
    }
    return null;
  }, [tableMapSrc, connectionStatus, serverUrl]);

  const castTablePreset = (title: string, src: string) => {
    setActiveCustomMedia((prev) => ({ ...prev, table: undefined }));
    setTableMapSrc(src);
    setTableViewport((prev) => ({ ...prev, zoom: 1.0, panX: 0, panY: 0 }));
    setDisplayStatus((prev) => ({
      ...prev,
      tableProjector: { online: true, currentScene: title },
    }));
    const payload = {
      type: 'map',
      src,
      title,
      grid_enabled: true,
      map_zoom: 1.0,
      map_pan_x: 0,
      map_pan_y: 0,
      map_fit: tableViewport.fit,
      map_border_enabled: tableViewport.borderEnabled,
      map_border_size: tableViewport.borderSize,
    };
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ action: 'STOP_MIRROR', screen: 'table' }));
      wsRef.current.send(JSON.stringify({ action: 'SET_DISPLAY', screen: 'table', display: payload }));
    }
    if (serverUrl) {
      const cleanUrl = sanitizeGameRoomUrl(serverUrl);
      fetch(`${cleanUrl}/api/mirror/stop/table`, { method: 'POST' }).catch(() => {});
      fetch(`${cleanUrl}/api/display/table`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }).catch((err) => console.warn('Cast table preset error:', err));
    }
    setTriggerNotice(`✨ Cast preset '${title}' onto Tabletop Projector!`);
    setTimeout(() => setTriggerNotice(null), 3500);
  };

  // Shared Screen Casting Handler
  const castMediaToScreen = async (
    screen: 'table' | 'window' | 'frame',
    title: string,
    src: string,
    type: string = 'map',
    mediaId?: string,
    overrides?: {
      gridEnabled?: boolean;
      gridShape?: 'square' | 'hex';
      gridColor?: string;
      whiteBorder?: boolean | null;
      showMullions?: boolean;
    }
  ) => {
    setActiveCustomMedia((prev) => ({ ...prev, [screen]: mediaId || src }));

    const nextBorderEnabled =
      typeof overrides?.whiteBorder === 'boolean' ? overrides.whiteBorder : tableViewport.borderEnabled;

    if (screen === 'table') {
      setTableMapSrc(src);
      setTableViewport((prev) => ({
        ...prev,
        zoom: 1.0,
        panX: 0,
        panY: 0,
        borderEnabled: nextBorderEnabled,
      }));
      if (overrides?.gridShape) {
        setTableGridShape(overrides.gridShape);
      }
    }

    setDisplayStatus((prev) => ({
      ...prev,
      ...(screen === 'table' ? { tableProjector: { online: true, currentScene: title } } : {}),
      ...(screen === 'window' ? { windowTv: { online: true, currentScene: title } } : {}),
      ...(screen === 'frame' ? { pictureFrame: { online: true, currentScene: title } } : {}),
    }));

    const isVideo = type === 'video' || src.match(/\.(mp4|webm)$/i);
    let directSrc = src;
    if (isVideo && !directSrc.endsWith('.mp4') && !directSrc.endsWith('.webm')) {
      directSrc += '#video.mp4';
    }

    let payload: any = {};
    if (screen === 'table') {
      payload = {
        type: 'map',
        title,
        src: directSrc,
        grid_enabled: overrides?.gridEnabled !== undefined ? overrides.gridEnabled : true,
        grid_shape: overrides?.gridShape || tableGridShape,
        ...(overrides?.gridColor ? { grid_color: overrides.gridColor } : {}),
        map_zoom: 1.0,
        map_pan_x: 0,
        map_pan_y: 0,
        map_fit: tableViewport.fit,
        map_border_enabled: nextBorderEnabled,
        map_border_size: tableViewport.borderSize,
      };
    } else if (screen === 'window') {
      payload = {
        type: isVideo ? 'video' : 'image',
        title,
        src: directSrc,
        ...(overrides?.showMullions !== undefined ? { show_mullions: overrides.showMullions } : {}),
      };
    } else if (screen === 'frame') {
      payload = {
        type: 'portrait',
        title,
        src: directSrc,
        show_ornate_border: false,
      };
    }

    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ action: 'STOP_MIRROR', screen }));
      ws.send(JSON.stringify({ action: 'SET_DISPLAY', screen, display: payload }));
    }

    const screenLabel =
      screen === 'table' ? 'Tabletop Projector' : screen === 'window' ? '53" Window TV' : 'Picture Frame';

    if (serverUrl) {
      const cleanUrl = sanitizeGameRoomUrl(serverUrl);
      try {
        fetch(`${cleanUrl}/api/mirror/stop/${screen}`, { method: 'POST' }).catch(() => {});
        const res = await fetch(`${cleanUrl}/api/display/${screen}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        if (res.ok) {
          setTriggerNotice(`✨ Cast '${title}' onto ${screenLabel}!`);
        } else {
          setTriggerNotice(`⚠️ Controller returned HTTP ${res.status}`);
        }
      } catch (err: any) {
        console.warn('Cast error:', err);
        setTriggerNotice(`✨ Cast '${title}' onto ${screenLabel} (Sent to room displays)`);
      }
    } else {
      setTriggerNotice(`✨ Cast '${title}' onto ${screenLabel}!`);
    }
    setTimeout(() => setTriggerNotice(null), 3500);
  };

  // Load configured server URL from localStorage
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const savedUrl = localStorage.getItem('sm_game_room_server_url');
      if (savedUrl) {
        const sanitized = sanitizeGameRoomUrl(savedUrl);
        setServerUrl(sanitized);
        setTempUrl(sanitized);
      }
    }
  }, []);

  // Safe WebSocket Connection - ONLY initiates when HTTP probe confirms connection
  useEffect(() => {
    let isMounted = true;

    // Do NOT connect WebSocket if offline, unverified, or cert not yet trusted
    if (connectionStatus !== 'connected') {
      if (wsRef.current) {
        try {
          wsRef.current.close();
        } catch (_) {}
        wsRef.current = null;
      }
      return;
    }

    const connectWs = () => {
      const wsUrl = getWebSocketUrl(serverUrl);
      if (!wsUrl || !isMounted) return;

      // Bound reconnect attempts to prevent Chromium ERR_TOO_MANY_RETRIES (-375)
      if (wsRetryCountRef.current >= 3) {
        console.warn('[Game Room] Max WS reconnect attempts (3) reached. Halting automatic retries.');
        setConnectionStatus('offline');
        return;
      }

      try {
        const ws = new WebSocket(wsUrl);
        wsRef.current = ws;

        ws.onopen = () => {
          if (!isMounted) return;
          wsRetryCountRef.current = 0; // Reset retry counter on clean open
          setConnectionStatus('connected');

          // Send Grimoire Handshake
          ws.send(
            JSON.stringify({
              action: 'HANDSHAKE',
              client_type: 'spellbook',
              version: '1.3.9',
            })
          );
        };

        ws.onmessage = (event) => {
          if (!isMounted) return;
          try {
            const msg = JSON.parse(event.data);

            if (msg.event === 'HANDSHAKE_ACK' || msg.event === 'STATE_UPDATE' || msg.event === 'SCENE_CHANGED') {
              const state = msg.state || msg.current_state;
              if (state) {
                if (state.lighting?.brightness !== undefined) {
                  setBrightness(state.lighting.brightness);
                }
                if (state.lighting?.color) {
                  setLiveLightColor(state.lighting.color);
                }
                if (state.lighting?.power !== undefined) {
                  setIsBlackout(state.lighting.power === false);
                }
                if (state.scene_id) {
                  const matched = GAME_ROOM_PRESETS.find(
                    (p) => PRESET_TO_SERVER_ID[p.id] === state.scene_id || p.id === state.scene_id
                  );
                  if (matched) {
                    setActivePreset(matched);
                    setIsBlackout(matched.id === 'blackout');
                  }
                }
                if (state.displays) {
                  setDisplayStatus({
                    windowTv: {
                      online: true,
                      currentScene: state.displays.window?.title || state.displays.window?.type || 'Scenic Window',
                    },
                    pictureFrame: {
                      online: true,
                      currentScene: state.displays.frame?.title || 'Art Portrait',
                    },
                    tableProjector: {
                      online: true,
                      currentScene: state.displays.table?.title || 'Tactical Battlemap',
                    },
                  });
                  syncTableDisplayFromServer(
                    state.displays.table,
                    msg.table_border_enabled,
                    msg.table_border_size
                  );
                }
              }

              if (msg.hubspace) {
                setHubspaceConfig({
                  enabled: !!msg.hubspace.enabled,
                  username: msg.hubspace.username || '',
                });
              }
              if (msg.available_devices) {
                setAvailableDevices(msg.available_devices);
              }
              if (msg.table_grid_size) {
                setTableGridSize(msg.table_grid_size);
              }
              if (msg.table_grid_shape) {
                setTableGridShape(msg.table_grid_shape);
              }
            } else if (msg.event === 'DISPLAY_UPDATED') {
              if (msg.screen === 'table' && msg.display) {
                if (msg.display.title) {
                  setDisplayStatus((prev) => ({
                    ...prev,
                    tableProjector: { online: true, currentScene: msg.display.title },
                  }));
                }
                syncTableDisplayFromServer(
                  msg.display,
                  msg.table_border_enabled,
                  msg.table_border_size
                );
              } else if (msg.screen === 'window' && msg.display?.title) {
                setDisplayStatus((prev) => ({
                  ...prev,
                  windowTv: { online: true, currentScene: msg.display.title },
                }));
              } else if (msg.screen === 'frame' && msg.display?.title) {
                setDisplayStatus((prev) => ({
                  ...prev,
                  pictureFrame: { online: true, currentScene: msg.display.title },
                }));
              }
            } else if (msg.event === 'LIGHTING_UPDATED' && msg.lighting) {
              if (msg.lighting.brightness !== undefined) {
                setBrightness(msg.lighting.brightness);
              }
              if (msg.lighting.color) {
                setLiveLightColor(msg.lighting.color);
              }
              if (msg.lighting.power !== undefined) {
                setIsBlackout(msg.lighting.power === false);
              }
            } else if (msg.event === 'MIRROR_STATUS') {
              if (msg.active) {
                setActiveMirrorScreen(msg.screen);
              } else {
                setActiveMirrorScreen(null);
              }
            } else if (msg.event === 'STOP_MIRROR') {
              if (msg.screen === 'all' || msg.screen === activeMirrorScreen) {
                setActiveMirrorScreen(null);
              }
            }
          } catch (_) {}
        };

        ws.onclose = () => {
          if (!isMounted) return;
          wsRef.current = null;
          wsRetryCountRef.current++;

          if (wsRetryCountRef.current < 3) {
            const backoffMs = 2500 * wsRetryCountRef.current;
            reconnectTimeoutRef.current = setTimeout(() => {
              if (isMounted) connectWs();
            }, backoffMs);
          } else {
            console.warn('[Game Room] WS disconnected. Pausing retries until user manually retests.');
          }
        };

        ws.onerror = () => {
          // Handled gracefully in onclose
        };
      } catch (_) {}
    };

    connectWs();

    // Heartbeat PING interval (every 15s)
    const pingInterval = setInterval(() => {
      const ws = wsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ action: 'PING' }));
      }
    }, 15000);

    return () => {
      isMounted = false;
      clearInterval(pingInterval);
      if (reconnectTimeoutRef.current) clearTimeout(reconnectTimeoutRef.current);
      if (wsRef.current) {
        try {
          wsRef.current.close();
        } catch (_) {}
        wsRef.current = null;
      }
    };
  }, [serverUrl, connectionStatus]);

  // Ping Game Room Server to check Wi-Fi connection
  const checkServerConnection = async (targetUrl = serverUrl) => {
    setIsCheckingConnection(true);
    setLastCheckError(null);
    wsRetryCountRef.current = 0; // Reset WS retry budget on manual probe
    setLastCheckError(null);

    const cleanUrl = sanitizeGameRoomUrl(targetUrl);
    if (!cleanUrl) {
      setIsCheckingConnection(false);
      return;
    }

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3500);

      const response = await fetch(`${cleanUrl}/api/state`, {
        method: 'GET',
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      });

      clearTimeout(timeoutId);

      if (response.ok) {
        const stateData = await response.json();
        setConnectionStatus('connected');
        setTriggerNotice('Connected to Makerspace Game Room Server!');

        if (stateData.hubspace) {
          setHubspaceConfig({
            enabled: !!stateData.hubspace.enabled,
            username: stateData.hubspace.username || '',
          });
        }
        if (stateData.available_devices) {
          setAvailableDevices(stateData.available_devices);
        }
        if (stateData.table_grid_size) {
          setTableGridSize(stateData.table_grid_size);
        }
        if (stateData.table_grid_shape) {
          setTableGridShape(stateData.table_grid_shape);
        }

        // Sync local display and preset state from server if available
        if (stateData.current_state) {
          const current = stateData.current_state;
          if (current.lighting?.brightness !== undefined) {
            setBrightness(current.lighting.brightness);
          }
          if (current.lighting?.color) {
            setLiveLightColor(current.lighting.color);
          }
          if (current.scene_id) {
            const matched = GAME_ROOM_PRESETS.find(
              (p) => PRESET_TO_SERVER_ID[p.id] === current.scene_id || p.id === current.scene_id
            );
            if (matched) {
              setActivePreset(matched);
              setIsBlackout(matched.id === 'blackout');
            }
          }
          if (current.displays) {
            setDisplayStatus({
              windowTv: {
                online: true,
                currentScene: current.displays.window?.title || current.displays.window?.type || 'Scenic Window',
              },
              pictureFrame: {
                online: true,
                currentScene: current.displays.frame?.title || 'Art Portrait',
              },
              tableProjector: {
                online: true,
                currentScene: current.displays.table?.title || 'Tactical Battlemap',
              },
            });
            syncTableDisplayFromServer(
              current.displays.table,
              stateData.table_border_enabled,
              stateData.table_border_size
            );
          }
        }
      } else {
        setConnectionStatus('offline');
        setLastCheckError(`Server returned HTTP ${response.status}`);
      }
    } catch (err: any) {
      setConnectionStatus('offline');
      setLastCheckError(err.message || 'Cannot reach server on local network');
    } finally {
      setIsCheckingConnection(false);
    }
  };

  // Perform initial ping check on mount
  useEffect(() => {
    checkServerConnection(serverUrl);
  }, [serverUrl]);

  // Save server URL
  const handleSaveServerUrl = () => {
    const sanitized = sanitizeGameRoomUrl(tempUrl);
    setServerUrl(sanitized);
    setTempUrl(sanitized);
    if (typeof window !== 'undefined') {
      localStorage.setItem('sm_game_room_server_url', sanitized);
    }
    setIsConfigOpen(false);
    checkServerConnection(sanitized);
  };

  // Dispatch Scene Preset to Live Server
  const handleSelectPreset = async (preset: GameRoomPreset) => {
    setActivePreset(preset);
    const blackoutMode = preset.id === 'blackout';
    setIsBlackout(blackoutMode);
    setDisplayStatus({
      windowTv: { online: true, currentScene: preset.windowMedia },
      pictureFrame: { online: true, currentScene: preset.frameMedia },
      tableProjector: { online: true, currentScene: preset.tableMedia },
    });

    const isBuiltInPreset = GAME_ROOM_PRESETS.some((p) => p.id === preset.id);
    const presetShowMullions = preset.showWindowMullions !== false;
    const presetGridEnabled = preset.tableGridEnabled !== false;
    const presetGridShape = preset.tableGridShape || tableGridShape;
    const presetGridColor = preset.tableGridColor;
    const presetWhiteBorder = preset.tableWhiteBorder;

    // If preset defines custom media URLs (or is a custom preset with overlays), cast them to the physical screens
    if (preset.tableMediaUrl) {
      castMediaToScreen('table', preset.tableMedia, preset.tableMediaUrl, 'map', undefined, {
        gridEnabled: presetGridEnabled,
        gridShape: presetGridShape,
        gridColor: presetGridColor,
        whiteBorder: presetWhiteBorder,
      });
    } else if (!isBuiltInPreset) {
      // Custom preset using a fog/no-URL table — still apply its grid & border overlay settings
      const nextBorderEnabled =
        typeof presetWhiteBorder === 'boolean' ? presetWhiteBorder : tableViewport.borderEnabled;
      setTableGridShape(presetGridShape);
      setTableViewport((prev) => ({ ...prev, borderEnabled: nextBorderEnabled }));
      const tableOverlayPayload = {
        type: 'map',
        title: preset.tableMedia,
        src: '',
        grid_enabled: presetGridEnabled,
        grid_shape: presetGridShape,
        ...(presetGridColor ? { grid_color: presetGridColor } : {}),
        map_border_enabled: nextBorderEnabled,
        map_border_size: tableViewport.borderSize,
      };
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ action: 'SET_DISPLAY', screen: 'table', display: tableOverlayPayload }));
      }
      if (serverUrl) {
        const cleanUrl = sanitizeGameRoomUrl(serverUrl);
        fetch(`${cleanUrl}/api/display/table`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(tableOverlayPayload),
        }).catch(() => {});
      }
    }

    if (preset.windowMediaUrl) {
      const isVid = Boolean(preset.windowMediaUrl.match(/\.(mp4|webm)$/i));
      castMediaToScreen(
        'window',
        preset.windowMedia,
        preset.windowMediaUrl,
        isVid ? 'video' : 'window',
        undefined,
        { showMullions: presetShowMullions }
      );
    } else if (!isBuiltInPreset && preset.windowMedia) {
      // Custom preset using a built-in window atmosphere — cast its weather effect + window frame toggle
      castWindowPreset(preset.windowMedia, preset.windowMedia, presetShowMullions);
    }

    if (preset.frameMediaUrl) {
      castMediaToScreen('frame', preset.frameMedia, preset.frameMediaUrl, 'frame');
    }

    setTriggerNotice(`Loaded: ${preset.name}`);
    setTimeout(() => setTriggerNotice(null), 3000);

    // Call local server if configured
    const targetBrightness = preset.brightness ?? (blackoutMode ? 0 : 85);
    const targetColor = preset.lightingHex || '#f59e0b';
    setLiveLightColor(targetColor);
    if (!isBuiltInPreset) {
      setBrightness(targetBrightness);
    }

    if (serverUrl) {
      const cleanUrl = sanitizeGameRoomUrl(serverUrl);
      if (!isBuiltInPreset) {
        // Custom presets live in cloud storage, so dispatch their lighting directly via /api/lighting
        // Always include effect: 'none' so any previous scene's effect loop (fire/lightning/candle) stops cleanly
        const lightPayload = {
          power: !blackoutMode,
          brightness: blackoutMode ? 0 : targetBrightness,
          color: targetColor,
          effect: 'none',
        };
        try {
          const res = await fetch(`${cleanUrl}/api/lighting`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(lightPayload),
          });
          if (res.ok) {
            setConnectionStatus('connected');
            setTriggerNotice(`Room Displays & Lights Updated: ${preset.name}`);
          } else {
            setTriggerNotice(`Controller status: HTTP ${res.status}`);
          }
        } catch (e: any) {
          if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify({ action: 'SET_LIGHTS', lighting: lightPayload }));
            setTriggerNotice(`Room Displays & Lights Updated: ${preset.name}`);
          } else {
            console.warn('[Game Room] Failed to apply custom preset lighting:', e);
            setConnectionStatus('offline');
          }
        }
      } else {
        const serverPresetId = PRESET_TO_SERVER_ID[preset.id] || preset.id;
        try {
          const res = await fetch(`${cleanUrl}/api/scene`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id: serverPresetId }),
          });
          if (res.ok) {
            setConnectionStatus('connected');
            setTriggerNotice(`Room Displays Updated: ${preset.name}`);
          } else {
            setTriggerNotice(`Controller status: HTTP ${res.status}`);
          }
        } catch (e: any) {
          console.warn('[Game Room] Failed to reach local controller:', e);
          setConnectionStatus('offline');
        }
      }
    }
  };

  // Create / Edit Custom Preset Open Handlers
  const handleOpenCreatePreset = () => {
    setEditingPreset(null);
    setIsCustomPresetModalOpen(true);
  };

  const handleOpenEditPreset = (preset: GameRoomPreset, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingPreset(preset);
    setIsCustomPresetModalOpen(true);
  };

  // Delete Custom Preset Handler
  const handleDeleteCustomPreset = async (preset: GameRoomPreset, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm(`Are you sure you want to delete custom preset "${preset.name}"?`)) return;
    const ok = await deleteGameRoomPreset(preset.id);
    if (ok) {
      setCustomPresets((prev) => prev.filter((p) => p.id !== preset.id));
      setTriggerNotice(`Preset "${preset.name}" removed from library.`);
      setTimeout(() => setTriggerNotice(null), 3000);
    } else {
      alert('Could not delete preset. Please try again.');
    }
  };

  // Toggle Blackout Mode
  const handleToggleBlackout = async () => {
    if (!isBlackout) {
      const blackoutPreset = GAME_ROOM_PRESETS.find((p) => p.id === 'blackout') || GAME_ROOM_PRESETS[6];
      setActivePreset(blackoutPreset);
      setIsBlackout(true);
      setTriggerNotice('Chamber lights extinguished (Blackout).');

      if (serverUrl) {
        try {
          const cleanUrl = sanitizeGameRoomUrl(serverUrl);
          await fetch(`${cleanUrl}/api/scene`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id: 'blackout' }),
          });
        } catch (_) {}
      }
    } else {
      const normalPreset = GAME_ROOM_PRESETS[0];
      setActivePreset(normalPreset);
      setIsBlackout(false);
      setTriggerNotice('Chamber lights restored.');

      if (serverUrl) {
        try {
          const cleanUrl = sanitizeGameRoomUrl(serverUrl);
          await fetch(`${cleanUrl}/api/scene`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id: 'study' }),
          });
        } catch (_) {}
      }
    }
    setTimeout(() => setTriggerNotice(null), 3000);
  };

  // Dispatch Master Brightness to Live Server
  const handleBrightnessChange = async (newVal: number) => {
    setBrightness(newVal);
    if (serverUrl && connectionStatus === 'connected') {
      try {
        const cleanUrl = sanitizeGameRoomUrl(serverUrl);
        await fetch(`${cleanUrl}/api/lighting`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            power: !isBlackout,
            brightness: isBlackout ? 0 : newVal,
          }),
        });
      } catch (_) {}
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-stone-900 via-stone-800 to-stone-900 p-6 sm:p-7 rounded-3xl text-white shadow-lg border border-stone-800">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-[#f16622] uppercase tracking-wider mb-1">
            <span>📜</span>
            <span>The Wizard's Grimoire • v1.3.9</span>
            {isDevMode && (
              <span className="bg-amber-500/20 text-amber-300 text-[10px] px-2 py-0.5 rounded-full border border-amber-500/30 font-mono">
                🛠️ Dev Mode Active
              </span>
            )}
          </div>
          <h1 className="font-fredoka text-2xl sm:text-3xl font-bold text-white mb-1">
            D&D Game Room Remote & Rentals
          </h1>
          <p className="text-stone-300 text-xs sm:text-sm max-w-2xl leading-relaxed">
            Local smart controller for displays, overhead battlemaps, and lighting when on the makerspace Wi-Fi, or reserve your 3-hour tabletop session.
          </p>
        </div>

        {/* Action Buttons in Banner */}
        {mainTab === 'remote' && (
          <div className="flex items-center gap-2 shrink-0">
            {/* Screen Casting Trigger */}
            <button
              onClick={() => setIsMirrorModalOpen(true)}
              className={`px-3.5 py-2.5 rounded-xl font-semibold text-xs transition-all flex items-center gap-2 cursor-pointer shadow-md ${
                activeMirrorScreen
                  ? 'bg-red-600 hover:bg-red-700 text-white animate-pulse'
                  : 'bg-stone-800 hover:bg-stone-700 text-stone-200 border border-stone-700'
              }`}
              title="Cast your laptop screen or window to tabletop projector or TVs"
            >
              <Radio className={`w-4 h-4 ${activeMirrorScreen ? 'text-white' : 'text-[#f16622]'}`} />
              <span>{activeMirrorScreen ? '🔴 Live Mirroring' : '🖥️ Cast Screen'}</span>
            </button>

            {/* Quick Blackout Action */}
            <button
              onClick={handleToggleBlackout}
              className={`px-3.5 py-2.5 rounded-xl font-semibold text-xs transition-all flex items-center gap-2 cursor-pointer shadow-md ${
                isBlackout
                  ? 'bg-amber-500 hover:bg-amber-600 text-white'
                  : 'bg-black/60 hover:bg-black text-white border border-white/20'
              }`}
            >
              {isBlackout ? (
                <>
                  <Sun className="w-4 h-4 text-amber-200" />
                  <span>Restore Lights</span>
                </>
              ) : (
                <>
                  <Moon className="w-4 h-4 text-stone-300" />
                  <span>🌑 Blackout</span>
                </>
              )}
            </button>
          </div>
        )}
      </div>

      {/* Main Top Navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-stone-200 pb-2 overflow-x-auto">
        <button
          onClick={() => setMainTab('remote')}
          className={`py-2.5 px-5 rounded-2xl font-bold text-sm transition-all flex items-center gap-2 cursor-pointer shrink-0 ${
            mainTab === 'remote'
              ? 'bg-[#344ea2] text-white shadow-md'
              : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
          }`}
        >
          <Wifi className="w-4 h-4" />
          <span>🎮 Live Room Remote</span>
          {connectionStatus === 'connected' && (
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse ml-1" />
          )}
        </button>

        <button
          onClick={() => setMainTab('media')}
          className={`py-2.5 px-5 rounded-2xl font-bold text-sm transition-all flex items-center gap-2 cursor-pointer shrink-0 ${
            mainTab === 'media'
              ? 'bg-[#344ea2] text-white shadow-md'
              : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
          }`}
        >
          <Map className="w-4 h-4" />
          <span>🗺️ Media Library</span>
        </button>

        <button
          onClick={() => setMainTab('reservations')}
          className={`py-2.5 px-5 rounded-2xl font-bold text-sm transition-all flex items-center gap-2 cursor-pointer shrink-0 ${
            mainTab === 'reservations'
              ? 'bg-[#f16622] text-white shadow-md'
              : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
          }`}
        >
          <Calendar className="w-4 h-4" />
          <span>📅 Reserve Game Room</span>
          <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-white/20 text-white font-semibold">
            2 Slots Daily
          </span>
        </button>
      </div>

      {/* Notice Toast */}
      {triggerNotice && (
        <div className="p-3 rounded-xl bg-stone-900 text-amber-300 border border-amber-500/30 text-xs flex items-center gap-2 font-mono shadow-md animate-fade-in">
          <Sparkles className="w-4 h-4 text-amber-400" />
          <span>{triggerNotice}</span>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 1: LIVE ROOM REMOTE (Wi-Fi Connected)                                 */}
      {/* ========================================================================= */}
      {mainTab === 'remote' && (
        <div className="space-y-6">
          {/* Wi-Fi & Local Server Connection */}
          {connectionStatus === 'connected' ? (
            /* Clean, slim 1-line bar when connected (no bulky instructions) */
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-4 py-2.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-950 shadow-xs">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                <span className="font-bold">Connected to Makerspace Wi-Fi</span>
                <span className="font-mono text-[11px] text-emerald-700 hidden sm:inline">• {serverUrl}</span>
              </div>
              <div className="flex items-center gap-1.5 self-end sm:self-auto">
                <button
                  type="button"
                  onClick={() => setIsConfigOpen(!isConfigOpen)}
                  className="py-1 px-2.5 rounded-lg bg-white hover:bg-emerald-100 border border-emerald-200 text-emerald-900 font-semibold text-[11px] transition-colors flex items-center gap-1 cursor-pointer"
                  title="Configure IP address"
                >
                  <Settings2 className="w-3 h-3 text-emerald-700" />
                  <span>Configure IP</span>
                </button>
                <a
                  href={`${sanitizeGameRoomUrl(serverUrl)}/spellbook`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="py-1 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-[11px] transition-colors flex items-center gap-1 cursor-pointer"
                  title="Open direct DM Spellbook UI"
                >
                  <ExternalLink className="w-3 h-3" />
                  <span>Spellbook</span>
                </a>
              </div>
            </div>
          ) : (
            /* Standby Card with collapsible instructions */
            <div className="p-4 sm:p-5 rounded-2xl bg-white border border-stone-200 shadow-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                    <WifiOff className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-stone-900">
                        Makerspace Wi-Fi Controller (Standby)
                      </span>
                      <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-stone-100 text-stone-600">
                        ○ Standby / Simulator
                      </span>
                    </div>
                    <div className="text-xs text-stone-500 font-mono mt-0.5">
                      Server: {serverUrl}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => checkServerConnection()}
                    disabled={isCheckingConnection}
                    className="py-1.5 px-3 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 font-semibold text-xs transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                    title="Ping local game room server"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isCheckingConnection ? 'animate-spin' : ''}`} />
                    <span>{isCheckingConnection ? 'Testing...' : 'Test Connection'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsConfigOpen(!isConfigOpen)}
                    className="py-1.5 px-3 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 font-semibold text-xs transition-colors flex items-center gap-1.5 cursor-pointer"
                  >
                    <Settings2 className="w-3.5 h-3.5" />
                    <span>Configure IP</span>
                  </button>

                  <a
                    href={`${sanitizeGameRoomUrl(serverUrl)}/spellbook`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="py-1.5 px-3 rounded-xl bg-[#344ea2]/10 hover:bg-[#344ea2]/20 text-[#344ea2] font-semibold text-xs transition-colors flex items-center gap-1.5 cursor-pointer"
                    title="Open direct DM Spellbook UI"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Open Spellbook</span>
                  </a>
                </div>
              </div>

              {/* Offline Notice with Collapsible Instructions */}
              <div className="mt-4 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Info className="w-4 h-4 text-amber-700 shrink-0" />
                    <span className="font-semibold text-amber-950">
                      Running in Offline Simulator Mode
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowSetupInstructions(!showSetupInstructions)}
                    className="text-xs font-bold text-[#344ea2] hover:underline cursor-pointer"
                  >
                    {showSetupInstructions ? 'Hide Setup Steps ▲' : 'Show Setup Steps ▼'}
                  </button>
                </div>
                <p className="text-amber-800 text-[11px] leading-relaxed">
                  Controls work in virtual simulator mode. To control physical room displays & lights, connect to <strong>Social Medium Wi-Fi</strong>.
                </p>

                {showSetupInstructions && (
                  <div className="mt-2.5 pt-2.5 border-t border-amber-200/80 p-3 rounded-xl bg-white/80 space-y-2 text-xs">
                    <div className="font-bold text-amber-950 uppercase tracking-wide text-[10px]">
                      First Time Connecting a New Phone or Laptop?
                    </div>
                    <ol className="list-decimal pl-4 space-y-1 text-amber-900 text-[11px] leading-relaxed">
                      <li>
                        Confirm device is connected to <strong>Makerspace Wi-Fi</strong> (not mobile data).
                      </li>
                      <li>
                        Tap{' '}
                        <a
                          href={`${sanitizeGameRoomUrl(serverUrl)}/spellbook`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-bold underline text-[#344ea2] hover:text-[#2b4085]"
                        >
                          Trust Local Security Certificate ↗
                        </a>{' '}
                        &rarr; Advanced &rarr; Proceed to 192.168.12.108.
                      </li>
                      <li>
                        Return here and tap <strong>Test Connection</strong>.
                      </li>
                    </ol>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Collapsible IP Configuration Form (Available in both states) */}
          {isConfigOpen && (
            <div className="p-4 rounded-2xl bg-white border border-stone-200 shadow-xs space-y-3">
              <div className="text-xs font-semibold text-stone-800">
                Game Room Controller Mini PC URL / IP:
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={tempUrl}
                  onChange={(e) => setTempUrl(e.target.value)}
                  placeholder="e.g. https://192.168.12.108:8088"
                  className="flex-1 px-3 py-2 rounded-xl border border-stone-300 font-mono text-xs focus:outline-hidden focus:border-[#3bc0cd] focus:ring-2 focus:ring-[#3bc0cd]/20"
                />
                <button
                  type="button"
                  onClick={handleSaveServerUrl}
                  className="py-2 px-4 rounded-xl bg-[#344ea2] hover:bg-[#2b4085] text-white font-bold text-xs cursor-pointer"
                >
                  Save & Reconnect
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTempUrl('https://192.168.12.108:8088');
                    setServerUrl('https://192.168.12.108:8088');
                    if (typeof window !== 'undefined') {
                      localStorage.setItem('sm_game_room_server_url', 'https://192.168.12.108:8088');
                    }
                    setIsConfigOpen(false);
                    checkServerConnection('https://192.168.12.108:8088');
                  }}
                  className="py-2 px-3 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 font-semibold text-xs cursor-pointer"
                >
                  Reset Default
                </button>
              </div>
              {lastCheckError && (
                <p className="text-[11px] text-red-600 font-mono">
                  Last probe status: {lastCheckError}
                </p>
              )}
            </div>
          )}

          {/* Connected Displays Status Bar */}
          <div className="p-4 rounded-2xl bg-stone-900 text-stone-300 border border-stone-800 shadow-md">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="text-[11px] font-semibold text-stone-400 uppercase tracking-wider">
                Physical Room Displays Status
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                {remoteSubTab !== 'displays' && (
                  <button
                    type="button"
                    onClick={() => setIsQuickMapControlsOpen((prev) => !prev)}
                    className={`py-1 px-2.5 rounded-lg text-xs font-semibold border transition-colors flex items-center gap-1.5 cursor-pointer ${
                      isQuickMapControlsOpen || tableViewport.borderEnabled || tableViewport.zoom !== 1
                        ? 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-500'
                        : 'bg-stone-800 hover:bg-stone-700 text-emerald-300 border-stone-700'
                    }`}
                    title="Zoom, pan, or toggle the white table border on the overhead map"
                  >
                    <ZoomIn className="w-3.5 h-3.5" />
                    <span>
                      Map Zoom &amp; Border
                      {tableViewport.borderEnabled ? ' (Border ON)' : tableViewport.zoom !== 1 ? ` (${Math.round(tableViewport.zoom * 100)}%)` : ''}
                    </span>
                    {isQuickMapControlsOpen ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setIsMirrorModalOpen(true)}
                  className="py-1 px-2.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-xs font-semibold text-[#f16622] border border-stone-700 transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <Cast className="w-3.5 h-3.5" />
                  <span>{activeMirrorScreen ? 'Mirroring Active' : 'Cast Screen'}</span>
                </button>
                <div className="text-[11px] font-mono text-stone-400">
                  Theme: <span className="text-amber-400 font-semibold">{activePreset.name}</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              {/* Window TV */}
              <div className="p-3 rounded-xl bg-stone-800/80 border border-stone-700/60 flex items-center justify-between">
                <div className="flex items-center gap-2.5 truncate">
                  <Tv className="w-4 h-4 text-[#38bdf8] shrink-0" />
                  <div className="truncate">
                    <div className="font-semibold text-stone-200 flex items-center gap-1.5">
                      <span>53" Window TV</span>
                      {activeMirrorScreen === 'window' && (
                        <span className="text-[9px] bg-red-600 text-white font-mono px-1.5 py-0.2 rounded-full uppercase">
                          Mirrored
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] text-stone-400 truncate">
                      {activeMirrorScreen === 'window' ? 'Active Screen Stream' : displayStatus.windowTv.currentScene}
                    </div>
                  </div>
                </div>
                <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0 ml-2" title="Active" />
              </div>

              {/* Picture Frame */}
              <div className="p-3 rounded-xl bg-stone-800/80 border border-stone-700/60 flex items-center justify-between">
                <div className="flex items-center gap-2.5 truncate">
                  <ImageIcon className="w-4 h-4 text-amber-400 shrink-0" />
                  <div className="truncate">
                    <div className="font-semibold text-stone-200 flex items-center gap-1.5">
                      <span>Picture Frame</span>
                      {activeMirrorScreen === 'frame' && (
                        <span className="text-[9px] bg-red-600 text-white font-mono px-1.5 py-0.2 rounded-full uppercase">
                          Mirrored
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] text-stone-400 truncate">
                      {activeMirrorScreen === 'frame' ? 'Active Screen Stream' : displayStatus.pictureFrame.currentScene}
                    </div>
                  </div>
                </div>
                <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0 ml-2" title="Active" />
              </div>

              {/* Tabletop Projector */}
              <div className="p-3 rounded-xl bg-stone-800/80 border border-stone-700/60 flex items-center justify-between">
                <div className="flex items-center gap-2.5 truncate">
                  <Map className="w-4 h-4 text-emerald-400 shrink-0" />
                  <div className="truncate">
                    <div className="font-semibold text-stone-200 flex items-center gap-1.5">
                      <span>Table Projector</span>
                      {activeMirrorScreen === 'table' && (
                        <span className="text-[9px] bg-red-600 text-white font-mono px-1.5 py-0.2 rounded-full uppercase">
                          Mirrored
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] text-stone-400 truncate">
                      {activeMirrorScreen === 'table' ? 'Active Screen Stream' : displayStatus.tableProjector.currentScene}
                    </div>
                  </div>
                </div>
                <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0 ml-2" title="Active" />
              </div>
            </div>
          </div>

          {/* Quick Tabletop Map Zoom, Pan & White Border Drawer (accessible from any sub-tab) */}
          {isQuickMapControlsOpen && remoteSubTab !== 'displays' && (
            <div className="animate-fade-in">
              <TableMapControlsCard
                viewport={tableViewport}
                mapTitle={displayStatus.tableProjector.currentScene}
                mapPreviewUrl={resolvedTablePreviewUrl}
                isConnected={connectionStatus === 'connected'}
                onUpdateViewport={handleUpdateTableViewport}
                compact
              />
            </div>
          )}

          {/* Remote Sub-Tabs */}
          <div className="flex items-center gap-2 border-b border-stone-200 pb-2 overflow-x-auto">
            <button
              onClick={() => setRemoteSubTab('presets')}
              className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer shrink-0 ${
                remoteSubTab === 'presets'
                  ? 'bg-[#344ea2] text-white shadow-xs'
                  : 'text-stone-600 hover:text-stone-900 hover:bg-stone-100'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>✨ Arcane Presets ({allPresets.length})</span>
            </button>

            <button
              onClick={() => setRemoteSubTab('displays')}
              className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer shrink-0 ${
                remoteSubTab === 'displays'
                  ? 'bg-[#344ea2] text-white shadow-xs'
                  : 'text-stone-600 hover:text-stone-900 hover:bg-stone-100'
              }`}
            >
              <Tv className="w-3.5 h-3.5" />
              <span>🔮 Screen Overrides</span>
            </button>

            <button
              onClick={() => setRemoteSubTab('lights')}
              className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer shrink-0 ${
                remoteSubTab === 'lights'
                  ? 'bg-[#344ea2] text-white shadow-xs'
                  : 'text-stone-600 hover:text-stone-900 hover:bg-stone-100'
              }`}
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>🕯️ Chamber Lights</span>
            </button>

            <button
              onClick={() => setRemoteSubTab('media')}
              className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer shrink-0 ${
                remoteSubTab === 'media'
                  ? 'bg-[#344ea2] text-white shadow-xs'
                  : 'text-stone-600 hover:text-stone-900 hover:bg-stone-100'
              }`}
            >
              <Map className="w-3.5 h-3.5" />
              <span>🗺️ Media Library</span>
            </button>

            {/* Developer Mode Sub-Tab */}
            {isDevMode && (
              <button
                onClick={() => setRemoteSubTab('devtools')}
                className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer shrink-0 ${
                  remoteSubTab === 'devtools'
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'text-amber-800 bg-amber-500/10 hover:bg-amber-500/20'
                }`}
              >
                <Wrench className="w-3.5 h-3.5" />
                <span>🛠️ Developer Studio</span>
              </button>
            )}
          </div>

          {/* Sub-Tab 1: Arcane Presets Grid */}
          {remoteSubTab === 'presets' && (
            <div className="space-y-4">
              {/* Presets Filter & Action Bar */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-white border border-stone-200 shadow-xs">
                {/* Filter Pills */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
                  <button
                    type="button"
                    onClick={() => setPresetFilter('all')}
                    className={`py-1.5 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 ${
                      presetFilter === 'all'
                        ? 'bg-[#344ea2] text-white shadow-xs'
                        : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                    }`}
                  >
                    All ({allPresets.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setPresetFilter('official')}
                    className={`py-1.5 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 ${
                      presetFilter === 'official'
                        ? 'bg-[#344ea2] text-white shadow-xs'
                        : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                    }`}
                  >
                    ✨ Official ({GAME_ROOM_PRESETS.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setPresetFilter('mine')}
                    className={`py-1.5 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 ${
                      presetFilter === 'mine'
                        ? 'bg-[#344ea2] text-white shadow-xs'
                        : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                    }`}
                  >
                    👤 My Presets ({myCustomPresetCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => setPresetFilter('public')}
                    className={`py-1.5 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 ${
                      presetFilter === 'public'
                        ? 'bg-[#344ea2] text-white shadow-xs'
                        : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                    }`}
                  >
                    🌐 Community ({publicCustomPresetCount})
                  </button>
                </div>

                {/* Create Custom Preset Button */}
                <button
                  type="button"
                  onClick={handleOpenCreatePreset}
                  className="py-2 px-4 rounded-xl bg-gradient-to-r from-[#344ea2] to-[#f16622] hover:opacity-95 text-white font-bold text-xs transition-all shadow-xs flex items-center gap-1.5 cursor-pointer shrink-0 justify-center"
                >
                  <Plus className="w-4 h-4" />
                  <span>Create Custom Preset</span>
                </button>
              </div>

              {/* Grid of Presets */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredPresets.length === 0 ? (
                  <div className="col-span-full p-8 rounded-2xl border border-dashed border-stone-300 text-center space-y-3 bg-stone-50">
                    <Sparkles className="w-8 h-8 text-amber-500 mx-auto" />
                    <p className="text-sm font-bold text-stone-700">No presets found in this view.</p>
                    <p className="text-xs text-stone-500 max-w-sm mx-auto">
                      {presetFilter === 'mine'
                        ? "You haven't forged any personal presets yet. Tap below to create your first!"
                        : "Craft your own custom combination of lighting, window atmosphere, portrait art, and battlemaps."}
                    </p>
                    <button
                      type="button"
                      onClick={handleOpenCreatePreset}
                      className="inline-flex items-center gap-1.5 py-2 px-4 rounded-xl bg-[#344ea2] hover:bg-[#2b4085] text-white font-bold text-xs shadow-xs cursor-pointer transition-colors"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Craft New Preset</span>
                    </button>
                  </div>
                ) : (
                  filteredPresets.map((preset) => {
                    const isCurrent = activePreset.id === preset.id;
                    const isOwner = Boolean(
                      cleanUserCard &&
                      preset.cardId &&
                      (preset.cardId === cleanUserCard || preset.cardId.includes(cleanUserCard))
                    );
                    const canManage = preset.isCustom && (isOwner || isDevMode);

                    return (
                      <div
                        key={preset.id}
                        onClick={() => handleSelectPreset(preset)}
                        className={`p-5 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between text-left relative overflow-hidden ${
                          isCurrent
                            ? 'bg-stone-900 text-white border-amber-400 shadow-md ring-2 ring-amber-400/20'
                            : 'bg-white text-stone-800 border-stone-200 hover:border-[#3bc0cd] hover:shadow-xs'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between mb-2 gap-2">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span
                                className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                                  isCurrent
                                    ? 'bg-amber-400/20 text-amber-300 border border-amber-400/30'
                                    : 'bg-stone-100 text-stone-600'
                                }`}
                              >
                                {preset.tag}
                              </span>

                              {preset.isCustom && (
                                <span
                                  className={`text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full flex items-center gap-1 ${
                                    preset.visibility === 'private'
                                      ? isCurrent
                                        ? 'bg-stone-800 text-stone-300 border border-stone-700'
                                        : 'bg-stone-100 text-stone-600 border border-stone-200'
                                      : isCurrent
                                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                                        : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  }`}
                                >
                                  {preset.visibility === 'private' ? (
                                    <>
                                      <Lock className="w-2.5 h-2.5" />
                                      <span>Just Me</span>
                                    </>
                                  ) : (
                                    <>
                                      <Globe className="w-2.5 h-2.5" />
                                      <span>Community</span>
                                    </>
                                  )}
                                </span>
                              )}
                            </div>

                            {/* Lighting Color Indicator Orb & Actions */}
                            <div className="flex items-center gap-1.5 text-[11px] font-mono shrink-0">
                              <span
                                className="w-3.5 h-3.5 rounded-full border border-black/20 shadow-xs"
                                style={{ backgroundColor: preset.lightingHex }}
                                title={`Chamber Light: ${preset.lightingName}`}
                              />
                              {canManage && (
                                <div className="flex items-center gap-0.5">
                                  <button
                                    type="button"
                                    onClick={(e) => handleOpenEditPreset(preset, e)}
                                    className={`p-1 rounded-lg transition-colors cursor-pointer ${
                                      isCurrent
                                        ? 'text-stone-300 hover:text-white hover:bg-stone-800'
                                        : 'text-stone-400 hover:text-[#344ea2] hover:bg-blue-50'
                                    }`}
                                    title="Edit custom preset"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={(e) => handleDeleteCustomPreset(preset, e)}
                                    className={`p-1 rounded-lg transition-colors cursor-pointer ${
                                      isCurrent
                                        ? 'text-stone-400 hover:text-red-400 hover:bg-stone-800'
                                        : 'text-stone-400 hover:text-red-600 hover:bg-red-50'
                                    }`}
                                    title="Delete custom preset"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>

                          <h3 className="font-fredoka text-lg font-bold mb-1">
                            {preset.name}
                          </h3>

                          {preset.uploaderName && preset.isCustom && (
                            <p className={`text-[10px] font-medium mb-1.5 ${isCurrent ? 'text-amber-300/80' : 'text-[#f16622]'}`}>
                              By {preset.uploaderName}
                            </p>
                          )}

                          <p
                            className={`text-xs leading-relaxed mb-4 ${
                              isCurrent ? 'text-stone-300' : 'text-stone-500'
                            }`}
                          >
                            {preset.description}
                          </p>
                        </div>

                        <div
                          className={`pt-3 border-t text-[11px] space-y-1 ${
                            isCurrent
                              ? 'border-stone-800 text-stone-400'
                              : 'border-stone-100 text-stone-500'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span>🪟 Window:</span>
                            <span className="font-medium truncate max-w-[150px]">
                              {preset.windowMedia}
                            </span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span>🖼️ Frame:</span>
                            <span className="font-medium truncate max-w-[150px]">
                              {preset.frameMedia}
                            </span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span>🗺️ Map:</span>
                            <span className="font-medium truncate max-w-[150px]">
                              {preset.tableMedia}
                            </span>
                          </div>
                          {preset.isCustom && (
                            <div className="flex items-center gap-1 flex-wrap pt-1.5">
                              {preset.tableGridEnabled === false ? (
                                <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-md ${isCurrent ? 'bg-stone-800 text-stone-300' : 'bg-stone-100 text-stone-600'}`}>
                                  No Grid
                                </span>
                              ) : preset.tableGridShape === 'hex' ? (
                                <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-md ${isCurrent ? 'bg-emerald-500/20 text-emerald-300' : 'bg-emerald-50 text-emerald-700'}`}>
                                  ⬡ Hex Grid
                                </span>
                              ) : (
                                <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-md ${isCurrent ? 'bg-stone-800 text-stone-300' : 'bg-stone-100 text-stone-600'}`}>
                                  ⏹ Square Grid
                                </span>
                              )}
                              {preset.showWindowMullions === false && (
                                <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-md ${isCurrent ? 'bg-blue-500/20 text-blue-300' : 'bg-blue-50 text-blue-700'}`}>
                                  No Window Frame
                                </span>
                              )}
                              {preset.tableWhiteBorder === true && (
                                <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-md ${isCurrent ? 'bg-amber-400/20 text-amber-200' : 'bg-amber-50 text-amber-800'}`}>
                                  White Border
                                </span>
                              )}
                            </div>
                          )}
                        </div>

                        {isCurrent && (
                          <div className="mt-3 flex items-center justify-center gap-1.5 py-1.5 rounded-xl bg-amber-400/15 text-amber-300 text-xs font-semibold">
                            <Check className="w-3.5 h-3.5" />
                            <span>Active Scene</span>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* Sub-Tab 2: Screen Overrides */}
          {remoteSubTab === 'displays' && (
            <div className="space-y-6">
              {/* Screen Overrides & Cloud Media Header Bar */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-gradient-to-r from-[#344ea2]/10 via-[#f16622]/5 to-transparent border border-[#344ea2]/20">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#344ea2] text-white flex items-center justify-center shrink-0 shadow-xs">
                    <Layers className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="font-bold text-sm text-stone-900 flex items-center gap-2">
                      <span>Physical Screen Overrides</span>
                      <span className="text-[10px] bg-[#344ea2]/15 text-[#344ea2] font-semibold px-2 py-0.5 rounded-full">
                        {customMediaList.length} Cloud Media Loaded
                      </span>
                    </div>
                    <p className="text-xs text-stone-500">
                      Cast your uploaded battlemaps, dynamic scenes, and portraits directly onto the chamber screens.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => loadCustomMedia(true)}
                    disabled={isLoadingCustomMedia}
                    className="py-1.5 px-3 rounded-xl bg-white hover:bg-stone-50 border border-stone-200 text-stone-700 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60 shadow-2xs"
                    title="Refresh media from cloud database"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isLoadingCustomMedia ? 'animate-spin' : ''}`} />
                    <span>{isLoadingCustomMedia ? 'Refreshing...' : 'Refresh Media'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMainTab('media')}
                    className="py-1.5 px-3 rounded-xl bg-[#f16622] hover:bg-[#d95516] text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
                    title="Upload new battlemap or portrait"
                  >
                    <UploadCloud className="w-3.5 h-3.5" />
                    <span>Upload New Media</span>
                  </button>
                </div>
              </div>

              {/* Live Tabletop Map Zoom, Pan & Optional White Border Controls */}
              <TableMapControlsCard
                viewport={tableViewport}
                mapTitle={displayStatus.tableProjector.currentScene}
                mapPreviewUrl={resolvedTablePreviewUrl}
                isConnected={connectionStatus === 'connected'}
                onUpdateViewport={handleUpdateTableViewport}
              />

              {/* 3 Physical Screens Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                {/* 1. 53" Window TV */}
                <div className="p-5 rounded-2xl bg-white border border-stone-200 shadow-xs flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <span className="font-semibold text-sm text-stone-900 flex items-center gap-1.5">
                        <Tv className="w-4 h-4 text-[#38bdf8]" />
                        53" Window TV
                      </span>
                      <span className="text-[10px] uppercase font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">
                        Active
                      </span>
                    </div>
                    <div className="text-xs text-stone-500 mb-1.5 font-medium">Current Window Atmosphere:</div>
                    <div className="p-3 rounded-xl bg-stone-50 border border-stone-200 font-medium text-xs text-stone-800 mb-4 flex items-center justify-between">
                      <span className="truncate">{displayStatus.windowTv.currentScene}</span>
                      <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0 ml-2" />
                    </div>

                    {/* Custom Uploaded Window Media */}
                    <div className="mb-4">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-bold text-stone-900 flex items-center gap-1.5">
                          <UploadCloud className="w-3.5 h-3.5 text-[#344ea2]" />
                          <span>Custom Window Media ({customWindowScenes.length})</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => setMainTab('media')}
                          className="text-[11px] text-[#f16622] hover:underline font-semibold flex items-center gap-1 cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                          <span>Upload</span>
                        </button>
                      </div>

                      {customWindowScenes.length > 0 ? (
                        <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                          {customWindowScenes.map((item: GameRoomMediaItem) => {
                            const itemKey = item.id || item.fileId || item.url;
                            const isCurrent = activeCustomMedia.window
                              ? activeCustomMedia.window === itemKey
                              : displayStatus.windowTv.currentScene === item.title;
                            return (
                              <div
                                key={itemKey}
                                className={`p-2.5 rounded-xl border transition-all flex items-center justify-between gap-2.5 ${
                                  isCurrent
                                    ? 'bg-emerald-50/70 border-emerald-400 shadow-2xs'
                                    : 'bg-stone-50 hover:bg-stone-100/80 border-stone-200'
                                }`}
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <div className="w-10 h-10 rounded-lg overflow-hidden bg-stone-200 shrink-0 border border-stone-300 relative flex items-center justify-center">
                                    {item.url ? (
                                      <img
                                        src={item.url}
                                        alt={item.title}
                                        className="w-full h-full object-cover"
                                        crossOrigin="anonymous"
                                        onError={(e) => {
                                          (e.target as HTMLElement).style.display = 'none';
                                        }}
                                      />
                                    ) : (
                                      <Tv className="w-5 h-5 text-stone-500" />
                                    )}
                                  </div>
                                  <div className="min-w-0">
                                    <div className="font-semibold text-xs text-stone-900 truncate flex items-center gap-1.5">
                                      <span className="truncate">{item.title}</span>
                                      {item.visibility === 'private' ? (
                                        <span className="text-[9px] text-amber-700 bg-amber-100/70 px-1 py-0.2 rounded font-medium shrink-0">
                                          <Lock className="w-2.5 h-2.5 inline mr-0.5" />Me
                                        </span>
                                      ) : (
                                        <span className="text-[9px] text-emerald-700 bg-emerald-100/70 px-1 py-0.2 rounded font-medium shrink-0">
                                          <Globe className="w-2.5 h-2.5 inline mr-0.5" />All
                                        </span>
                                      )}
                                    </div>
                                    <div className="text-[10px] text-stone-500 truncate">
                                      {item.uploaderName ? `By ${item.uploaderName}` : 'Custom Scene'}
                                    </div>
                                  </div>
                                </div>

                                <div className="shrink-0 flex items-center gap-1.5">
                                  {isCurrent && (
                                    <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-1 rounded-lg flex items-center gap-1 shrink-0">
                                      <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                      <span>Active</span>
                                    </span>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => castMediaToScreen('window', item.title, item.url, item.type, itemKey)}
                                    className={`py-1 px-2.5 rounded-lg text-white font-semibold text-[11px] transition-colors flex items-center gap-1 cursor-pointer shadow-2xs ${
                                      isCurrent
                                        ? 'bg-[#2b4085] hover:bg-[#1e2d5f]'
                                        : 'bg-[#344ea2] hover:bg-[#2b4085]'
                                    }`}
                                    title={isCurrent ? "Re-cast onto 53\" Window TV" : "Cast onto 53\" Window TV"}
                                  >
                                    <Play className="w-3 h-3 fill-current" />
                                    <span>{isCurrent ? 'Re-cast' : 'Cast'}</span>
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="p-3 rounded-xl bg-stone-50 border border-dashed border-stone-300 text-center space-y-1">
                          <div className="text-xs text-stone-500">No custom window scenes uploaded yet.</div>
                          <button
                            type="button"
                            onClick={() => setMainTab('media')}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#f16622] hover:underline cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                            <span>Upload a Scene</span>
                          </button>
                        </div>
                      )}

                      {/* Expandable Other Uploads */}
                      {otherWindowMedia.length > 0 && (
                        <div className="mt-2">
                          <button
                            type="button"
                            onClick={() => setShowOtherWindow((prev) => !prev)}
                            className="text-[11px] font-semibold text-stone-500 hover:text-stone-800 flex items-center gap-1 transition-colors cursor-pointer"
                          >
                            {showOtherWindow ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                            <span>{showOtherWindow ? 'Hide other media' : `Show all uploaded media (${otherWindowMedia.length})`}</span>
                          </button>
                          {showOtherWindow && (
                            <div className="mt-2 space-y-2 max-h-48 overflow-y-auto pr-1">
                              {otherWindowMedia.map((item: GameRoomMediaItem) => (
                                <div
                                  key={item.id || item.fileId}
                                  className="p-2 rounded-xl bg-stone-50 border border-stone-200 flex items-center justify-between gap-2 text-xs"
                                >
                                  <div className="truncate min-w-0">
                                    <div className="font-semibold truncate text-stone-800">{item.title}</div>
                                    <div className="text-[10px] text-stone-400 capitalize">{item.type}</div>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => castMediaToScreen('window', item.title, item.url, item.type)}
                                    className="py-1 px-2 rounded-lg bg-stone-200 hover:bg-stone-300 text-stone-800 font-semibold text-[10px] shrink-0 cursor-pointer"
                                  >
                                    Cast to Window
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Standard Weather Presets */}
                    <div className="pt-3 border-t border-stone-200">
                      <div className="text-xs font-bold text-stone-700 mb-2">Chamber Atmosphere Presets:</div>
                      <div className="space-y-1.5 text-xs">
                        <button
                          onClick={() => castWindowPreset('Rain on Castle Glass', 'rain')}
                          className="w-full text-left p-2 rounded-lg hover:bg-stone-100 text-stone-700 transition-colors cursor-pointer flex items-center justify-between"
                        >
                          <span>🌧️ Rain on Castle Glass</span>
                          {displayStatus.windowTv.currentScene === 'Rain on Castle Glass' && (
                            <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded">Active</span>
                          )}
                        </button>
                        <button
                          onClick={() => castWindowPreset('Midnight Tempest & Gale', 'tempest')}
                          className="w-full text-left p-2 rounded-lg hover:bg-stone-100 text-stone-700 transition-colors cursor-pointer flex items-center justify-between"
                        >
                          <span>⚡ Midnight Tempest & Gale</span>
                          {displayStatus.windowTv.currentScene === 'Midnight Tempest & Gale' && (
                            <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded">Active</span>
                          )}
                        </button>
                        <button
                          onClick={() => castWindowPreset('Tavern Village Sunset', 'sunset')}
                          className="w-full text-left p-2 rounded-lg hover:bg-stone-100 text-stone-700 transition-colors cursor-pointer flex items-center justify-between"
                        >
                          <span>🌇 Tavern Village Sunset</span>
                          {displayStatus.windowTv.currentScene === 'Tavern Village Sunset' && (
                            <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded">Active</span>
                          )}
                        </button>
                        <button
                          onClick={() => castWindowPreset('Inferno Skies & Embers', 'inferno')}
                          className="w-full text-left p-2 rounded-lg hover:bg-stone-100 text-stone-700 transition-colors cursor-pointer flex items-center justify-between"
                        >
                          <span>🔥 Inferno Skies & Embers</span>
                          {displayStatus.windowTv.currentScene === 'Inferno Skies & Embers' && (
                            <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded">Active</span>
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* 2. Picture Frame */}
                <div className="p-5 rounded-2xl bg-white border border-stone-200 shadow-xs flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <span className="font-semibold text-sm text-stone-900 flex items-center gap-1.5">
                        <ImageIcon className="w-4 h-4 text-amber-500" />
                        Picture Frame
                      </span>
                      <span className="text-[10px] uppercase font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">
                        Active
                      </span>
                    </div>
                    <div className="text-xs text-stone-500 mb-1.5 font-medium">Current Portrait:</div>
                    <div className="p-3 rounded-xl bg-stone-50 border border-stone-200 font-medium text-xs text-stone-800 mb-4 flex items-center justify-between">
                      <span className="truncate">{displayStatus.pictureFrame.currentScene}</span>
                      <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0 ml-2" />
                    </div>

                    {/* Custom Uploaded Portraits */}
                    <div className="mb-4">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-bold text-stone-900 flex items-center gap-1.5">
                          <UploadCloud className="w-3.5 h-3.5 text-amber-600" />
                          <span>Custom Portraits ({customFramePortraits.length})</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => setMainTab('media')}
                          className="text-[11px] text-[#f16622] hover:underline font-semibold flex items-center gap-1 cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                          <span>Upload</span>
                        </button>
                      </div>

                      {customFramePortraits.length > 0 ? (
                        <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                          {customFramePortraits.map((item: GameRoomMediaItem) => {
                            const itemKey = item.id || item.fileId || item.url;
                            const isCurrent = activeCustomMedia.frame
                              ? activeCustomMedia.frame === itemKey
                              : displayStatus.pictureFrame.currentScene === item.title;
                            return (
                              <div
                                key={itemKey}
                                className={`p-2.5 rounded-xl border transition-all flex items-center justify-between gap-2.5 ${
                                  isCurrent
                                    ? 'bg-emerald-50/70 border-emerald-400 shadow-2xs'
                                    : 'bg-stone-50 hover:bg-stone-100/80 border-stone-200'
                                }`}
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <div className="w-10 h-10 rounded-lg overflow-hidden bg-stone-200 shrink-0 border border-stone-300 relative flex items-center justify-center">
                                    {item.url ? (
                                      <img
                                        src={item.url}
                                        alt={item.title}
                                        className="w-full h-full object-cover"
                                        crossOrigin="anonymous"
                                        onError={(e) => {
                                          (e.target as HTMLElement).style.display = 'none';
                                        }}
                                      />
                                    ) : (
                                      <ImageIcon className="w-5 h-5 text-stone-500" />
                                    )}
                                  </div>
                                  <div className="min-w-0">
                                    <div className="font-semibold text-xs text-stone-900 truncate flex items-center gap-1.5">
                                      <span className="truncate">{item.title}</span>
                                      {item.visibility === 'private' ? (
                                        <span className="text-[9px] text-amber-700 bg-amber-100/70 px-1 py-0.2 rounded font-medium shrink-0">
                                          <Lock className="w-2.5 h-2.5 inline mr-0.5" />Me
                                        </span>
                                      ) : (
                                        <span className="text-[9px] text-emerald-700 bg-emerald-100/70 px-1 py-0.2 rounded font-medium shrink-0">
                                          <Globe className="w-2.5 h-2.5 inline mr-0.5" />All
                                        </span>
                                      )}
                                    </div>
                                    <div className="text-[10px] text-stone-500 truncate">
                                      {item.uploaderName ? `By ${item.uploaderName}` : 'Custom Portrait'}
                                    </div>
                                  </div>
                                </div>

                                <div className="shrink-0 flex items-center gap-1.5">
                                  {isCurrent && (
                                    <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-1 rounded-lg flex items-center gap-1 shrink-0">
                                      <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                      <span>Active</span>
                                    </span>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => castMediaToScreen('frame', item.title, item.url, item.type, itemKey)}
                                    className={`py-1 px-2.5 rounded-lg text-white font-semibold text-[11px] transition-colors flex items-center gap-1 cursor-pointer shadow-2xs ${
                                      isCurrent
                                        ? 'bg-amber-700 hover:bg-amber-800'
                                        : 'bg-amber-600 hover:bg-amber-700'
                                    }`}
                                    title={isCurrent ? "Re-cast onto Picture Frame" : "Cast onto Picture Frame"}
                                  >
                                    <Play className="w-3 h-3 fill-current" />
                                    <span>{isCurrent ? 'Re-cast' : 'Cast'}</span>
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="p-3 rounded-xl bg-stone-50 border border-dashed border-stone-300 text-center space-y-1">
                          <div className="text-xs text-stone-500">No custom portraits uploaded yet.</div>
                          <button
                            type="button"
                            onClick={() => setMainTab('media')}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#f16622] hover:underline cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                            <span>Upload a Portrait</span>
                          </button>
                        </div>
                      )}

                      {/* Expandable Other Uploads */}
                      {otherFrameMedia.length > 0 && (
                        <div className="mt-2">
                          <button
                            type="button"
                            onClick={() => setShowOtherFrame((prev) => !prev)}
                            className="text-[11px] font-semibold text-stone-500 hover:text-stone-800 flex items-center gap-1 transition-colors cursor-pointer"
                          >
                            {showOtherFrame ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                            <span>{showOtherFrame ? 'Hide other media' : `Show all uploaded media (${otherFrameMedia.length})`}</span>
                          </button>
                          {showOtherFrame && (
                            <div className="mt-2 space-y-2 max-h-48 overflow-y-auto pr-1">
                              {otherFrameMedia.map((item: GameRoomMediaItem) => (
                                <div
                                  key={item.id || item.fileId}
                                  className="p-2 rounded-xl bg-stone-50 border border-stone-200 flex items-center justify-between gap-2 text-xs"
                                >
                                  <div className="truncate min-w-0">
                                    <div className="font-semibold truncate text-stone-800">{item.title}</div>
                                    <div className="text-[10px] text-stone-400 capitalize">{item.type}</div>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => castMediaToScreen('frame', item.title, item.url, item.type)}
                                    className="py-1 px-2 rounded-lg bg-stone-200 hover:bg-stone-300 text-stone-800 font-semibold text-[10px] shrink-0 cursor-pointer"
                                  >
                                    Cast to Frame
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Standard Frame Presets */}
                    <div className="pt-3 border-t border-stone-200">
                      <div className="text-xs font-bold text-stone-700 mb-2">Chamber Portrait Presets:</div>
                      <div className="space-y-1.5 text-xs">
                        <button
                          onClick={() => castFramePreset('Archmage Ignis (Wise Wizard)', '/static/media/frames/archmage.svg')}
                          className="w-full text-left p-2 rounded-lg hover:bg-stone-100 text-stone-700 transition-colors cursor-pointer flex items-center justify-between"
                        >
                          <span>🧙 Archmage Ignis</span>
                          {displayStatus.pictureFrame.currentScene === 'Archmage Ignis (Wise Wizard)' && (
                            <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded">Active</span>
                          )}
                        </button>
                        <button
                          onClick={() => castFramePreset('Barnaby the Barkeep', '/static/media/frames/barkeep.svg')}
                          className="w-full text-left p-2 rounded-lg hover:bg-stone-100 text-stone-700 transition-colors cursor-pointer flex items-center justify-between"
                        >
                          <span>🍺 Barnaby the Barkeep</span>
                          {displayStatus.pictureFrame.currentScene === 'Barnaby the Barkeep' && (
                            <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded">Active</span>
                          )}
                        </button>
                        <button
                          onClick={() => castFramePreset('Vermithrax the Red Dragon', '/static/media/frames/dragon.svg')}
                          className="w-full text-left p-2 rounded-lg hover:bg-stone-100 text-stone-700 transition-colors cursor-pointer flex items-center justify-between"
                        >
                          <span>🐉 Vermithrax the Red Dragon</span>
                          {displayStatus.pictureFrame.currentScene === 'Vermithrax the Red Dragon' && (
                            <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded">Active</span>
                          )}
                        </button>
                        <button
                          onClick={() => castFramePreset('Queen Titania (Summer Court)', '/static/media/frames/fey.svg')}
                          className="w-full text-left p-2 rounded-lg hover:bg-stone-100 text-stone-700 transition-colors cursor-pointer flex items-center justify-between"
                        >
                          <span>🧚 Queen Titania</span>
                          {displayStatus.pictureFrame.currentScene === 'Queen Titania (Summer Court)' && (
                            <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded">Active</span>
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* 3. Tabletop Projector */}
                <div className="p-5 rounded-2xl bg-white border border-stone-200 shadow-xs flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <span className="font-semibold text-sm text-stone-900 flex items-center gap-1.5">
                        <Map className="w-4 h-4 text-emerald-500" />
                        Table Projector
                      </span>
                      <span className="text-[10px] uppercase font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">
                        Active
                      </span>
                    </div>
                    <div className="text-xs text-stone-500 mb-1.5 font-medium">Current Tabletop Map:</div>
                    <div className="p-3 rounded-xl bg-stone-50 border border-stone-200 font-medium text-xs text-stone-800 mb-4 flex items-center justify-between">
                      <span className="truncate">{displayStatus.tableProjector.currentScene}</span>
                      <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0 ml-2" />
                    </div>

                    {/* Custom Uploaded Battlemaps */}
                    <div className="mb-4">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-bold text-stone-900 flex items-center gap-1.5">
                          <UploadCloud className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Custom Battlemaps ({customTableMaps.length})</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => setMainTab('media')}
                          className="text-[11px] text-[#f16622] hover:underline font-semibold flex items-center gap-1 cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                          <span>Upload</span>
                        </button>
                      </div>

                      {customTableMaps.length > 0 ? (
                        <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                          {customTableMaps.map((item: GameRoomMediaItem) => {
                            const itemKey = item.id || item.fileId || item.url;
                            const isCurrent = activeCustomMedia.table
                              ? activeCustomMedia.table === itemKey
                              : displayStatus.tableProjector.currentScene === item.title;
                            return (
                              <div
                                key={itemKey}
                                className={`p-2.5 rounded-xl border transition-all flex items-center justify-between gap-2.5 ${
                                  isCurrent
                                    ? 'bg-emerald-50/70 border-emerald-400 shadow-2xs'
                                    : 'bg-stone-50 hover:bg-stone-100/80 border-stone-200'
                                }`}
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <div className="w-10 h-10 rounded-lg overflow-hidden bg-stone-200 shrink-0 border border-stone-300 relative flex items-center justify-center">
                                    {item.url ? (
                                      <img
                                        src={item.url}
                                        alt={item.title}
                                        className="w-full h-full object-cover"
                                        crossOrigin="anonymous"
                                        onError={(e) => {
                                          (e.target as HTMLElement).style.display = 'none';
                                        }}
                                      />
                                    ) : (
                                      <Map className="w-5 h-5 text-stone-500" />
                                    )}
                                  </div>
                                  <div className="min-w-0">
                                    <div className="font-semibold text-xs text-stone-900 truncate flex items-center gap-1.5">
                                      <span className="truncate">{item.title}</span>
                                      {item.visibility === 'private' ? (
                                        <span className="text-[9px] text-amber-700 bg-amber-100/70 px-1 py-0.2 rounded font-medium shrink-0">
                                          <Lock className="w-2.5 h-2.5 inline mr-0.5" />Me
                                        </span>
                                      ) : (
                                        <span className="text-[9px] text-emerald-700 bg-emerald-100/70 px-1 py-0.2 rounded font-medium shrink-0">
                                          <Globe className="w-2.5 h-2.5 inline mr-0.5" />All
                                        </span>
                                      )}
                                    </div>
                                    <div className="text-[10px] text-stone-500 truncate">
                                      {item.uploaderName ? `By ${item.uploaderName}` : 'Custom Battlemap'}
                                    </div>
                                  </div>
                                </div>

                                <div className="shrink-0 flex items-center gap-1.5">
                                  {isCurrent && (
                                    <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-1 rounded-lg flex items-center gap-1 shrink-0">
                                      <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                      <span>Active</span>
                                    </span>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => castMediaToScreen('table', item.title, item.url, item.type, itemKey)}
                                    className={`py-1 px-2.5 rounded-lg text-white font-semibold text-[11px] transition-colors flex items-center gap-1 cursor-pointer shadow-2xs ${
                                      isCurrent
                                        ? 'bg-emerald-700 hover:bg-emerald-800'
                                        : 'bg-emerald-600 hover:bg-emerald-700'
                                    }`}
                                    title={isCurrent ? "Re-cast onto Tabletop Projector" : "Cast onto Tabletop Projector"}
                                  >
                                    <Play className="w-3 h-3 fill-current" />
                                    <span>{isCurrent ? 'Re-cast' : 'Cast'}</span>
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="p-3 rounded-xl bg-stone-50 border border-dashed border-stone-300 text-center space-y-1">
                          <div className="text-xs text-stone-500">No custom battlemaps uploaded yet.</div>
                          <button
                            type="button"
                            onClick={() => setMainTab('media')}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#f16622] hover:underline cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                            <span>Upload a Battlemap</span>
                          </button>
                        </div>
                      )}

                      {/* Expandable Other Uploads */}
                      {otherTableMedia.length > 0 && (
                        <div className="mt-2">
                          <button
                            type="button"
                            onClick={() => setShowOtherTable((prev) => !prev)}
                            className="text-[11px] font-semibold text-stone-500 hover:text-stone-800 flex items-center gap-1 transition-colors cursor-pointer"
                          >
                            {showOtherTable ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                            <span>{showOtherTable ? 'Hide other media' : `Show all uploaded media (${otherTableMedia.length})`}</span>
                          </button>
                          {showOtherTable && (
                            <div className="mt-2 space-y-2 max-h-48 overflow-y-auto pr-1">
                              {otherTableMedia.map((item: GameRoomMediaItem) => (
                                <div
                                  key={item.id || item.fileId}
                                  className="p-2 rounded-xl bg-stone-50 border border-stone-200 flex items-center justify-between gap-2 text-xs"
                                >
                                  <div className="truncate min-w-0">
                                    <div className="font-semibold truncate text-stone-800">{item.title}</div>
                                    <div className="text-[10px] text-stone-400 capitalize">{item.type}</div>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => castMediaToScreen('table', item.title, item.url, item.type)}
                                    className="py-1 px-2 rounded-lg bg-stone-200 hover:bg-stone-300 text-stone-800 font-semibold text-[10px] shrink-0 cursor-pointer"
                                  >
                                    Cast to Table
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Standard Table Presets */}
                    <div className="pt-3 border-t border-stone-200">
                      <div className="text-xs font-bold text-stone-700 mb-2">Chamber Battlemap Presets:</div>
                      <div className="space-y-1.5 text-xs">
                        <button
                          onClick={() => castTablePreset('The Arcane Library Map', '/static/media/tables/library.svg')}
                          className="w-full text-left p-2 rounded-lg hover:bg-stone-100 text-stone-700 transition-colors cursor-pointer flex items-center justify-between"
                        >
                          <span>🗺️ The Arcane Library Map</span>
                          {displayStatus.tableProjector.currentScene === 'The Arcane Library Map' && (
                            <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded">Active</span>
                          )}
                        </button>
                        <button
                          onClick={() => castTablePreset('Tavern Main Hall Map', '/static/media/tables/tavern.svg')}
                          className="w-full text-left p-2 rounded-lg hover:bg-stone-100 text-stone-700 transition-colors cursor-pointer flex items-center justify-between"
                        >
                          <span>🍻 Tavern Main Hall Map</span>
                          {displayStatus.tableProjector.currentScene === 'Tavern Main Hall Map' && (
                            <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded">Active</span>
                          )}
                        </button>
                        <button
                          onClick={() => castTablePreset('Volcanic Caldera Arena', '/static/media/tables/volcano.svg')}
                          className="w-full text-left p-2 rounded-lg hover:bg-stone-100 text-stone-700 transition-colors cursor-pointer flex items-center justify-between"
                        >
                          <span>🌋 Volcanic Caldera Arena</span>
                          {displayStatus.tableProjector.currentScene === 'Volcanic Caldera Arena' && (
                            <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded">Active</span>
                          )}
                        </button>
                        <button
                          onClick={() => castTablePreset('Flooded Crypt Map', '/static/media/tables/crypt.svg')}
                          className="w-full text-left p-2 rounded-lg hover:bg-stone-100 text-stone-700 transition-colors cursor-pointer flex items-center justify-between"
                        >
                          <span>🌊 Flooded Crypt Map</span>
                          {displayStatus.tableProjector.currentScene === 'Flooded Crypt Map' && (
                            <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded">Active</span>
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Sub-Tab 3: Chamber Smart Lights */}
          {remoteSubTab === 'lights' && (
            <div className="p-6 rounded-2xl bg-white border border-stone-200 shadow-xs max-w-xl mx-auto space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-fredoka text-lg font-bold text-stone-900">
                    Chamber Smart Lights
                  </h2>
                  <p className="text-stone-500 text-xs">
                    Controls ceiling lights and ambient Hubspace smart light strips.
                  </p>
                </div>
                <div
                  className="w-10 h-10 rounded-2xl border border-stone-300 shadow-xs transition-colors"
                  style={{ backgroundColor: isBlackout ? '#000000' : liveLightColor }}
                  title="Live chamber light color"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-xs font-semibold text-stone-700 mb-2">
                  <span>Master Brightness</span>
                  <span className="font-mono">{isBlackout ? '0%' : `${brightness}%`}</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  disabled={isBlackout}
                  value={isBlackout ? 0 : brightness}
                  onChange={(e) => handleBrightnessChange(Number(e.target.value))}
                  className="w-full accent-[#f16622] cursor-pointer"
                />
              </div>

              <div className="p-4 rounded-xl bg-stone-50 border border-stone-200 text-xs space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-stone-500">Ambiance Mode:</span>
                  <span className="font-semibold text-stone-800">{activePreset.lightingName}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-stone-500">Preset Theme:</span>
                  <span className="font-mono font-medium text-stone-700">{activePreset.name}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-stone-500">Hubspace Integration:</span>
                  <span className="font-semibold text-emerald-700">
                    {hubspaceConfig.enabled ? 'Auto-Synced (Live)' : 'Simulator Mode'}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Sub-Tab 4: Custom Media Library (Google Drive & Sheets Cloud Sync) */}
          {remoteSubTab === 'media' && (
            <div className="space-y-6 animate-fade-in">
              <MediaLibraryManager
                serverUrl={serverUrl}
                wsRef={wsRef}
                cardId={activeCardId}
                userName={currentUserName}
                isDevMode={isDevMode}
                onDisplayChanged={(screen, title) => {
                  setDisplayStatus((prev) => ({
                    ...prev,
                    ...(screen === 'table' ? { tableProjector: { online: true, currentScene: title } } : {}),
                    ...(screen === 'window' ? { windowTv: { online: true, currentScene: title } } : {}),
                    ...(screen === 'frame' ? { pictureFrame: { online: true, currentScene: title } } : {}),
                  }));
                }}
                onMediaUpdated={() => loadCustomMedia(true)}
                onNotification={(msg) => {
                  setTriggerNotice(msg);
                  setTimeout(() => setTriggerNotice(null), 3500);
                }}
              />
            </div>
          )}

          {/* Sub-Tab 5: Developer Mode Studio */}
          {remoteSubTab === 'devtools' && isDevMode && (
            <div className="space-y-6 animate-fade-in">
              {/* Media Library Manager */}
              <MediaLibraryManager
                serverUrl={serverUrl}
                wsRef={wsRef}
                cardId={activeCardId}
                userName={currentUserName}
                isDevMode={isDevMode}
                onDisplayChanged={(screen, title) => {
                  setDisplayStatus((prev) => ({
                    ...prev,
                    ...(screen === 'table' ? { tableProjector: { online: true, currentScene: title } } : {}),
                    ...(screen === 'window' ? { windowTv: { online: true, currentScene: title } } : {}),
                    ...(screen === 'frame' ? { pictureFrame: { online: true, currentScene: title } } : {}),
                  }));
                }}
                onMediaUpdated={() => loadCustomMedia(true)}
                onNotification={(msg) => {
                  setTriggerNotice(msg);
                  setTimeout(() => setTriggerNotice(null), 3500);
                }}
              />

              {/* Grid Calibration */}
              <GridCalibrationCard
                serverUrl={serverUrl}
                wsRef={wsRef}
                initialGridSize={tableGridSize}
                initialGridShape={tableGridShape}
                onNotification={(msg) => {
                  setTriggerNotice(msg);
                  setTimeout(() => setTriggerNotice(null), 3500);
                }}
              />

              {/* Hubspace Smart Fixtures & Settings */}
              <HubspaceSettingsCard
                serverUrl={serverUrl}
                hubspaceConfig={hubspaceConfig}
                availableDevices={availableDevices}
                onRefreshState={() => checkServerConnection()}
                onNotification={(msg) => {
                  setTriggerNotice(msg);
                  setTimeout(() => setTriggerNotice(null), 3500);
                }}
              />

              {/* Preset Creator */}
              <PresetCreatorCard
                serverUrl={serverUrl}
                wsRef={wsRef}
                onPresetSaved={() => checkServerConnection()}
                onNotification={(msg) => {
                  setTriggerNotice(msg);
                  setTimeout(() => setTriggerNotice(null), 3500);
                }}
              />
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: CUSTOM MEDIA LIBRARY (Google Drive & Sheets Cloud Sync)            */}
      {/* ========================================================================= */}
      {mainTab === 'media' && (
        <div className="space-y-6 animate-fade-in">
          <MediaLibraryManager
            serverUrl={serverUrl}
            wsRef={wsRef}
            cardId={activeCardId}
            userName={currentUserName}
            isDevMode={isDevMode}
            onDisplayChanged={(screen, title) => {
              setDisplayStatus((prev) => ({
                ...prev,
                ...(screen === 'table' ? { tableProjector: { online: true, currentScene: title } } : {}),
                ...(screen === 'window' ? { windowTv: { online: true, currentScene: title } } : {}),
                ...(screen === 'frame' ? { pictureFrame: { online: true, currentScene: title } } : {}),
              }));
            }}
            onMediaUpdated={() => loadCustomMedia(true)}
            onNotification={(msg) => {
              setTriggerNotice(msg);
              setTimeout(() => setTriggerNotice(null), 3500);
            }}
          />
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 3: RESERVE GAME ROOM (Neon One Rental Booking)                         */}
      {/* ========================================================================= */}
      {mainTab === 'reservations' && (
        <div className="space-y-6">
          {/* Reservation Intro Banner */}
          <div className="p-6 rounded-3xl bg-gradient-to-br from-amber-500/10 via-orange-500/5 to-transparent border border-amber-500/20 shadow-xs">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/15 text-amber-900 text-xs font-bold uppercase tracking-wider mb-2">
                <Dice5 className="w-3.5 h-3.5 text-amber-700" />
                <span>Private Room Rentals</span>
              </span>
              <h2 className="font-fredoka text-xl sm:text-2xl font-bold text-stone-900 mb-2">
                Book the Immersive Game Room
              </h2>
              <p className="text-stone-600 text-xs sm:text-sm leading-relaxed">
                Rent our dedicated tabletop gaming studio for your next D&D campaign, tabletop miniature battle, or board game night. Each 3-hour session includes full access to the overhead projector, custom digital screens, and smart atmospheric lighting.
              </p>
            </div>
          </div>

          {/* Daily Rental Time Slots */}
          <div className="space-y-3">
            <h3 className="font-fredoka text-lg font-bold text-stone-900 flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#f16622]" />
              <span>Available Daily Rental Slots</span>
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {RENTAL_SLOTS.map((slot) => (
                <div
                  key={slot.id}
                  className="p-6 rounded-3xl bg-white border border-stone-200 shadow-sm hover:shadow-md transition-all flex flex-col justify-between text-left relative overflow-hidden"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <span
                        className={`text-xs font-bold uppercase tracking-wider px-3 py-1 rounded-full border ${slot.badgeColor}`}
                      >
                        {slot.tag}
                      </span>
                      <div className="flex items-center gap-1 text-xs text-stone-500 font-semibold">
                        <Clock className="w-3.5 h-3.5" />
                        <span>{slot.duration}</span>
                      </div>
                    </div>

                    <h4 className="font-fredoka text-xl font-bold text-stone-900 mb-1.5">
                      {slot.title}
                    </h4>

                    <div className="inline-flex items-center gap-1.5 font-mono text-sm font-bold text-[#f16622] mb-3">
                      <span>⏰ {slot.timeLabel}</span>
                    </div>

                    <p className="text-stone-600 text-xs sm:text-sm leading-relaxed mb-6 font-roboto">
                      {slot.description}
                    </p>
                  </div>

                  <div className="space-y-2 pt-4 border-t border-stone-100">
                    <a
                      href={slot.eventUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-[#f16622] to-[#e05511] hover:from-[#e05511] hover:to-[#c44405] text-white font-bold text-xs transition-all flex items-center justify-center gap-2 shadow-sm hover:shadow-md cursor-pointer"
                    >
                      <span>Book Session Online</span>
                      <ExternalLink className="w-4 h-4" />
                    </a>

                    <button
                      type="button"
                      onClick={() => {
                        setActiveEmbedUrl(slot.eventUrl);
                        setActiveEmbedTitle(slot.title);
                      }}
                      className="w-full py-2.5 px-4 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 font-semibold text-xs transition-colors flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <span>Preview In-App Sign-Up</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Included Amenities & Hardware */}
          <div className="p-6 rounded-3xl bg-white border border-stone-200 shadow-xs space-y-4">
            <h3 className="font-fredoka text-lg font-bold text-stone-900 flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-600" />
              <span>What's Included With Every Rental</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
              <div className="p-4 rounded-2xl bg-stone-50 border border-stone-200/80">
                <div className="font-bold text-stone-900 text-sm mb-1 flex items-center gap-2">
                  <Map className="w-4 h-4 text-emerald-600" />
                  <span>Overhead Battlemap Projector</span>
                </div>
                <p className="text-stone-600 leading-relaxed">
                  High-definition ceiling-mounted projector projecting directly onto the tabletop with calibrated 1-inch tactical grid support. Connects to Roll20, Foundry VTT, Owlbear Rodeo, or static maps.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-stone-50 border border-stone-200/80">
                <div className="font-bold text-stone-900 text-sm mb-1 flex items-center gap-2">
                  <Tv className="w-4 h-4 text-[#38bdf8]" />
                  <span>53" Castle Window Display</span>
                </div>
                <p className="text-stone-600 leading-relaxed">
                  Wall-mounted scenic display designed as a gothic castle window arch with dynamic procedural weather: rain storms, blizzard, tavern sunsets, and lightning effects.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-stone-50 border border-stone-200/80">
                <div className="font-bold text-stone-900 text-sm mb-1 flex items-center gap-2">
                  <ImageIcon className="w-4 h-4 text-amber-500" />
                  <span>Picture Frame Screen</span>
                </div>
                <p className="text-stone-600 leading-relaxed">
                  Digital portrait display for NPC portraits, monster art, animated creatures, and player handouts to immerse your group in the adventure.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-stone-50 border border-stone-200/80">
                <div className="font-bold text-stone-900 text-sm mb-1 flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-[#f16622]" />
                  <span>Atmospheric Smart Lighting</span>
                </div>
                <p className="text-stone-600 leading-relaxed">
                  Ceiling spots and ambient smart light strips integrated with Hubspace. One-touch candle flicker, thunder lightning strobes, combat alerts, and stealth blackout.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-stone-50 border border-stone-200/80">
                <div className="font-bold text-stone-900 text-sm mb-1 flex items-center gap-2">
                  <Volume2 className="w-4 h-4 text-purple-600" />
                  <span>Chamber Audio & Ambiance</span>
                </div>
                <p className="text-stone-600 leading-relaxed">
                  Surround sound setup ready for background music playlists, ambient tavern chatter, crackling fires, and battle audio cues.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-stone-50 border border-stone-200/80">
                <div className="font-bold text-stone-900 text-sm mb-1 flex items-center gap-2">
                  <Users className="w-4 h-4 text-[#344ea2]" />
                  <span>Seating for Up to 8 Players</span>
                </div>
                <p className="text-stone-600 leading-relaxed">
                  Spacious gaming table accommodating up to 8 players comfortably with plenty of room for character sheets, dice trays, books, and laptops.
                </p>
              </div>
            </div>
          </div>

          {/* Policies & Guidelines */}
          <div className="p-5 rounded-2xl bg-stone-100/70 border border-stone-200 text-stone-600 text-xs space-y-2">
            <div className="font-bold text-stone-800 text-sm flex items-center gap-2">
              <Info className="w-4 h-4 text-stone-500" />
              <span>Rental Guidelines & Makerspace Etiquette</span>
            </div>
            <ul className="list-disc pl-5 space-y-1 leading-relaxed">
              <li>Reservations are confirmed immediately through your member account.</li>
              <li>Please arrive 5–10 minutes early to configure your digital maps and sound.</li>
              <li>Food and lidded drinks are welcome (coasters and side tables are provided).</li>
              <li>Please leave the room clean, restore standard lighting, and pack up all miniatures before the conclusion of your 3-hour session.</li>
            </ul>
          </div>
        </div>
      )}

      {/* Custom Game Room Preset Creator & Editor Modal */}
      <CustomPresetModal
        isOpen={isCustomPresetModalOpen}
        onClose={() => {
          setIsCustomPresetModalOpen(false);
          setEditingPreset(null);
        }}
        onPresetSaved={(savedPreset) => {
          setCustomPresets((prev) => {
            const exists = prev.some((p) => p.id === savedPreset.id);
            if (exists) {
              return prev.map((p) => (p.id === savedPreset.id ? savedPreset : p));
            }
            return [savedPreset, ...prev];
          });
          if (activePreset.id === savedPreset.id) {
            setActivePreset(savedPreset);
          }
          setTriggerNotice(`Arcane Preset "${savedPreset.name}" ${editingPreset ? 'updated' : 'saved'}!`);
          setTimeout(() => setTriggerNotice(null), 3500);
        }}
        onMediaUploaded={(newItems) => {
          if (!newItems || newItems.length === 0) return;
          setCustomMediaList((prev) => {
            const existingKeys = new Set(prev.map((m) => m.id || m.fileId || m.url));
            const uniqueNew = newItems.filter((item) => !existingKeys.has(item.id || item.fileId || item.url));
            return [...uniqueNew, ...prev];
          });
        }}
        mediaItems={customMediaList}
        cardId={activeCardId}
        userName={currentUserName}
        presetToEdit={editingPreset}
        serverUrl={sanitizeGameRoomUrl(serverUrl)}
        wsRef={wsRef}
        isConnected={connectionStatus === 'connected'}
        currentRoomLighting={{
          power: !isBlackout,
          brightness: isBlackout ? 0 : brightness,
          color: liveLightColor || activePreset.lightingHex || '#f59e0b',
        }}
      />

      {/* Screen Mirroring Modal */}
      <ScreenMirrorModal
        isOpen={isMirrorModalOpen}
        onClose={() => setIsMirrorModalOpen(false)}
        serverUrl={serverUrl}
        wsRef={wsRef}
        activeMirrorScreen={activeMirrorScreen}
        setActiveMirrorScreen={setActiveMirrorScreen}
        onNotification={(msg) => {
          setTriggerNotice(msg);
          setTimeout(() => setTriggerNotice(null), 3500);
        }}
      />

      {/* Embedded Neon One Portal Modal */}
      {activeEmbedUrl && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 animate-fade-in">
          <div className="bg-white rounded-3xl max-w-4xl w-full max-h-[92vh] flex flex-col overflow-hidden shadow-2xl border border-stone-200">
            {/* Modal Header */}
            <div className="p-4 sm:p-5 border-b border-stone-200 flex items-center justify-between bg-stone-50">
              <div className="truncate mr-4">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#f16622] block">
                  Game Room Online Reservation
                </span>
                <h3 className="font-fredoka text-base sm:text-lg font-bold text-stone-900 truncate">
                  {activeEmbedTitle}
                </h3>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={activeEmbedUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="py-1.5 px-3 rounded-xl bg-[#344ea2] hover:bg-[#2b4085] text-white font-bold text-xs transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <span>Open Reservation Window</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>

                <button
                  type="button"
                  onClick={() => setActiveEmbedUrl(null)}
                  className="p-1.5 rounded-xl bg-stone-200 hover:bg-stone-300 text-stone-700 transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Embedded Iframe Container with Fallback */}
            <div className="flex-1 bg-stone-100 relative min-h-[450px]">
              <div className="p-3 bg-amber-50 text-amber-900 border-b border-amber-200 text-xs flex items-center justify-between gap-2">
                <span>
                  💡 If browser security restricts in-frame booking, click <strong>"Open Reservation Window"</strong> above.
                </span>
                <a
                  href={activeEmbedUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline font-bold text-amber-900 shrink-0"
                >
                  Direct Link ↗
                </a>
              </div>

              <iframe
                src={activeEmbedUrl}
                title={activeEmbedTitle}
                className="w-full h-full min-h-[500px] border-none"
                allow="payment; camera; microphone"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
