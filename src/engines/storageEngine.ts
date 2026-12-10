import { useEffect, useState } from 'react';
import type { StudioProject } from '../types/studio';

const DB_NAME = 'framepulse_studio_db';
const DB_VERSION = 1;
const STORE_PROJECTS = 'projects';
const STORE_SNAPSHOTS = 'snapshots';
const OPFS_SNAPSHOT_FILE = 'vocalsnap-recovery.json';

async function saveProjectToOpfs(project: StudioProject): Promise<boolean> {
  try {
    if (typeof navigator === 'undefined' || !navigator.storage?.getDirectory) return false;
    const root = await navigator.storage.getDirectory();
    const handle = await root.getFileHandle(OPFS_SNAPSHOT_FILE, { create: true });
    const writable = await handle.createWritable();
    await writable.write(JSON.stringify(project));
    await writable.close();
    return true;
  } catch {
    return false;
  }
}

async function loadProjectFromOpfs(): Promise<StudioProject | null> {
  try {
    if (typeof navigator === 'undefined' || !navigator.storage?.getDirectory) return null;
    const root = await navigator.storage.getDirectory();
    const handle = await root.getFileHandle(OPFS_SNAPSHOT_FILE);
    const file = await handle.getFile();
    const text = await file.text();
    const parsed = JSON.parse(text) as StudioProject;
    return parsed && parsed.clips ? parsed : null;
  } catch {
    return null;
  }
}

export function isOpfsSupported(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.storage?.getDirectory === 'function';
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_PROJECTS)) {
        db.createObjectStore(STORE_PROJECTS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_SNAPSHOTS)) {
        db.createObjectStore(STORE_SNAPSHOTS, { keyPath: 'snapshotId' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

const LATEST_ID_KEY = 'vocalsnap_latest_project_id';

export async function saveProjectLocal(project: StudioProject): Promise<void> {
  await saveProjectToOpfs(project);
  try {
    localStorage.setItem(LATEST_ID_KEY, project.id);
  } catch {
    // ignore storage access issues
  }
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction([STORE_PROJECTS, STORE_SNAPSHOTS], 'readwrite');
      tx.objectStore(STORE_PROJECTS).put(project);
      tx.objectStore(STORE_SNAPSHOTS).put({
        snapshotId: `latest-${project.id}`,
        projectId: project.id,
        savedAt: new Date().toISOString(),
        project,
      });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    try {
      localStorage.setItem(`framepulse_project_${project.id}`, JSON.stringify(project));
    } catch {
      // ignore quota limits
    }
  }
}

export async function loadProjectLocal(projectId?: string): Promise<StudioProject | null> {
  let targetId = projectId;
  if (!targetId) {
    try {
      targetId = localStorage.getItem(LATEST_ID_KEY) || undefined;
    } catch {
      targetId = undefined;
    }
  }

  try {
    const db = await openDb();
    if (targetId) {
      const byId = await new Promise<StudioProject | null>((resolve) => {
        const tx = db.transaction(STORE_PROJECTS, 'readonly');
        const req = tx.objectStore(STORE_PROJECTS).get(targetId);
        req.onsuccess = () => resolve((req.result as StudioProject) || null);
        req.onerror = () => resolve(null);
      });
      if (byId) return byId;
    }

    const latestSnap = await new Promise<StudioProject | null>((resolve) => {
      const tx = db.transaction(STORE_SNAPSHOTS, 'readonly');
      const req = tx.objectStore(STORE_SNAPSHOTS).getAll();
      req.onsuccess = () => {
        const rows = (req.result as { savedAt: string; projectId: string; project: StudioProject }[]) || [];
        const userRows = rows
          .filter((r) => r.project && r.projectId !== 'sample-creator-project')
          .sort((a, b) => (b.savedAt || '').localeCompare(a.savedAt || ''));
        resolve(userRows[0]?.project ?? null);
      };
      req.onerror = () => resolve(null);
    });
    if (latestSnap) return latestSnap;
  } catch {
    // try OPFS / localStorage next
  }

  const fromOpfs = await loadProjectFromOpfs();
  if (fromOpfs) return fromOpfs;

  if (targetId) {
    try {
      const raw = localStorage.getItem(`framepulse_project_${targetId}`);
      return raw ? (JSON.parse(raw) as StudioProject) : null;
    } catch {
      return null;
    }
  }
  return null;
}

export function downloadTextFile(filename: string, content: string, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(isStandalone);

    const ua = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(ua));

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const handleInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  const install = async () => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      setDeferredPrompt(null);
      return true;
    }
    return false;
  };

  return {
    isInstallable: !!deferredPrompt,
    isInstalled,
    isIOS,
    install,
  };
}
