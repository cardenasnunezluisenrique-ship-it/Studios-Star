import { AppNotificationTarget } from '../types/letter';

export type PermissionStateValue = 'granted' | 'denied' | 'prompt' | 'unsupported';

export interface StoragePermissionSnapshot {
  status: PermissionStateValue;
  persisted: boolean;
  usageBytes: number | null;
  quotaBytes: number | null;
}

export interface DevicePermissionsSnapshot {
  notifications: PermissionStateValue;
  camera: PermissionStateValue;
  storage: StoragePermissionSnapshot;
}

declare global {
  interface Window {
    StudiosStarNative?: {
      saveBase64File?: (dataUrl: string, mime: string, name: string) => void;
      requestAppPermissions?: () => void;
    };
  }
}

const READ_NOTIFS_KEY = 'ss_read_notif_ids_v1';
const DISMISSED_PERM_BANNER_KEY = 'ss_perm_banner_dismissed_v1';
const STORAGE_REQUESTED_KEY = 'ss_storage_perm_requested_v1';

export function mapBrowserNotificationPermission(
  raw: NotificationPermission | undefined
): PermissionStateValue {
  if (raw === 'granted') return 'granted';
  if (raw === 'denied') return 'denied';
  if (raw === 'default') return 'prompt';
  return 'unsupported';
}

export async function getDevicePermissionsSnapshot(): Promise<DevicePermissionsSnapshot> {
  // 1. Notifications
  const notifications: PermissionStateValue =
    typeof window !== 'undefined' && 'Notification' in window
      ? mapBrowserNotificationPermission(Notification.permission)
      : 'unsupported';

  // 2. Camera
  let camera: PermissionStateValue =
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)
      ? 'prompt'
      : 'unsupported';

  if (
    camera !== 'unsupported' &&
    typeof navigator !== 'undefined' &&
    navigator.permissions?.query
  ) {
    try {
      const res = await navigator.permissions.query({ name: 'camera' as PermissionName });
      if (res.state === 'granted' || res.state === 'denied' || res.state === 'prompt') {
        camera = res.state;
      }
    } catch {
      // Some WebViews do not expose 'camera' in Permissions API
    }
  }

  // 3. Persistent Storage & Quota
  let persisted = false;
  let usageBytes: number | null = null;
  let quotaBytes: number | null = null;
  let storageStatus: PermissionStateValue = 'unsupported';

  if (typeof navigator !== 'undefined' && navigator.storage) {
    storageStatus = 'prompt';
    try {
      if (typeof navigator.storage.persisted === 'function') {
        persisted = await navigator.storage.persisted();
      }
    } catch {
      // Ignore WebView storage errors
    }
    try {
      if (typeof navigator.storage.estimate === 'function') {
        const est = await navigator.storage.estimate();
        usageBytes = typeof est.usage === 'number' ? est.usage : null;
        quotaBytes = typeof est.quota === 'number' ? est.quota : null;
      }
    } catch {
      // Ignore quota estimation errors
    }

    if (persisted) {
      storageStatus = 'granted';
    } else {
      try {
        if (localStorage.getItem(STORAGE_REQUESTED_KEY) === '1' && quotaBytes !== null && quotaBytes > 0) {
          storageStatus = 'granted';
        }
      } catch {
        // Ignore
      }
    }
  }

  return {
    notifications,
    camera,
    storage: {
      status: storageStatus,
      persisted,
      usageBytes,
      quotaBytes,
    },
  };
}

export function triggerAndroidNativePermissions(): void {
  try {
    window.StudiosStarNative?.requestAppPermissions?.();
  } catch {
    // Web browser or older APK bridge
  }
}

export async function requestNotificationPermission(): Promise<PermissionStateValue> {
  triggerAndroidNativePermissions();
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  try {
    const res = await Notification.requestPermission();
    return mapBrowserNotificationPermission(res);
  } catch {
    return mapBrowserNotificationPermission(Notification.permission);
  }
}

export async function requestCameraPermission(): Promise<PermissionStateValue> {
  triggerAndroidNativePermissions();
  if (
    typeof navigator === 'undefined' ||
    !navigator.mediaDevices ||
    !navigator.mediaDevices.getUserMedia
  ) {
    return 'unsupported';
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
    stream.getTracks().forEach((track) => track.stop());
    return 'granted';
  } catch (err) {
    const name = err instanceof DOMException ? err.name : '';
    if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
      return 'denied';
    }
    return 'prompt';
  }
}

export async function requestStoragePermission(): Promise<StoragePermissionSnapshot> {
  triggerAndroidNativePermissions();
  if (typeof navigator === 'undefined' || !navigator.storage) {
    return {
      status: 'unsupported',
      persisted: false,
      usageBytes: null,
      quotaBytes: null,
    };
  }

  let persisted = false;
  let usageBytes: number | null = null;
  let quotaBytes: number | null = null;

  try {
    if (typeof navigator.storage.persist === 'function') {
      persisted = await navigator.storage.persist();
    } else if (typeof navigator.storage.persisted === 'function') {
      persisted = await navigator.storage.persisted();
    }
  } catch {
    // Ignore persist failure in sandboxed iframes
  }

  try {
    if (typeof navigator.storage.estimate === 'function') {
      const est = await navigator.storage.estimate();
      usageBytes = typeof est.usage === 'number' ? est.usage : null;
      quotaBytes = typeof est.quota === 'number' ? est.quota : null;
    }
  } catch {
    // Ignore estimate failure
  }

  try {
    localStorage.setItem(STORAGE_REQUESTED_KEY, '1');
  } catch {
    // Ignore
  }

  const status: PermissionStateValue =
    persisted || (quotaBytes !== null && quotaBytes > 0) ? 'granted' : 'prompt';

  return {
    status,
    persisted,
    usageBytes,
    quotaBytes,
  };
}

export async function requestAllDevicePermissions(): Promise<DevicePermissionsSnapshot> {
  triggerAndroidNativePermissions();
  const notifications = await requestNotificationPermission();
  const camera = await requestCameraPermission();
  const storage = await requestStoragePermission();
  return { notifications, camera, storage };
}

export async function dispatchDeviceNotification(
  title: string,
  body: string,
  targetSection: AppNotificationTarget = 'inicio'
): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;

  const cleanTitle = title.trim().slice(0, 120) || 'Studios Star';
  const cleanBody = body.trim().slice(0, 400);

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(cleanTitle, {
          body: cleanBody,
          icon: '/pwa-192x192.png',
          badge: '/pwa-192x192.png',
          tag: `ss-notif-${Date.now()}`,
          data: { targetSection },
        });
        return true;
      }
    }
  } catch {
    // Fallback to Notification constructor below
  }

  try {
    new Notification(cleanTitle, {
      body: cleanBody,
      icon: '/pwa-192x192.png',
    });
    return true;
  } catch {
    return false;
  }
}

export function formatStorageBytes(bytes: number | null): string {
  if (bytes === null || !Number.isFinite(bytes) || bytes < 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function loadReadNotificationIds(): Set<string> {
  try {
    const raw = localStorage.getItem(READ_NOTIFS_KEY);
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? new Set(arr.filter((v) => typeof v === 'string')) : new Set();
  } catch {
    return new Set();
  }
}

export function saveReadNotificationIds(ids: Set<string>): void {
  try {
    localStorage.setItem(READ_NOTIFS_KEY, JSON.stringify(Array.from(ids).slice(-120)));
  } catch {
    // Ignore storage write errors
  }
}

export function isPermissionsPromptDismissed(): boolean {
  try {
    return localStorage.getItem(DISMISSED_PERM_BANNER_KEY) === '1';
  } catch {
    return false;
  }
}

export function dismissPermissionsPrompt(): void {
  try {
    localStorage.setItem(DISMISSED_PERM_BANNER_KEY, '1');
  } catch {
    // Ignore storage write errors
  }
}
