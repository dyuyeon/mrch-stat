import { useEffect, useMemo, useState } from 'react';
import type { Sermon, SermonsDataset } from '../types';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const SEEN_UPDATE_KEY = 'mrch_seen_updated_at';
const NOTIFIED_UPDATE_KEY = 'mrch_notified_updated_at';

export function usePwaAndUpdates(sermonsData: SermonsDataset | null) {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(() =>
    typeof window !== 'undefined' &&
    (window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as { standalone?: boolean }).standalone === true)
  );
  const [showInstallGuide, setShowInstallGuide] = useState(false);
  const [notifPermission, setNotifPermission] = useState<NotificationPermission>(() =>
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'default'
  );
  const [showUpdateBanner, setShowUpdateBanner] = useState(false);
  const [showRecentModal, setShowRecentModal] = useState(false);

  // Register Service Worker
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    const base = import.meta.env.BASE_URL || './';
    navigator.serviceWorker
      .register(`${base}sw.js`)
      .then(async reg => {
        // Attempt periodic sync registration if browser supports it & permission granted
        if ('periodicSync' in reg && Notification.permission === 'granted') {
          try {
            const pSync = (reg as unknown as { periodicSync: { register: (tag: string, opts: { minInterval: number }) => Promise<void> } }).periodicSync;
            await pSync.register('weekly-sermon-check', {
              minInterval: 24 * 60 * 60 * 1000,
            });
          } catch {
            // Periodic sync not granted or unsupported
          }
        }
      })
      .catch(() => {});
  }, []);

  // Capture PWA install prompt
  useEffect(() => {
    function onBeforeInstall(e: Event) {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    }
    function onAppInstalled() {
      setIsInstalled(true);
      setDeferredPrompt(null);
      setShowInstallGuide(false);
    }
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  // Compute sermons from the latest 7 days
  const recentWeekSermons: Sermon[] = useMemo(() => {
    if (!sermonsData || sermonsData.sermons.length === 0) return [];
    const dated = sermonsData.sermons.filter(s => s.date);
    if (dated.length === 0) return sermonsData.sermons.slice(0, 10);
    const newestDate = dated[0].date;
    const newestMs = new Date(`${newestDate}T00:00:00+09:00`).getTime();
    const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
    return dated.filter(s => {
      const ms = new Date(`${s.date}T00:00:00+09:00`).getTime();
      return newestMs - ms <= sevenDaysMs;
    });
  }, [sermonsData]);

  // Check if updatedAt is newer than last seen
  useEffect(() => {
    if (!sermonsData?.updatedAt) return;
    const seen = localStorage.getItem(SEEN_UPDATE_KEY);
    if (seen !== sermonsData.updatedAt) {
      setShowUpdateBanner(true);

      // Fire native OS notification if user opted in and we haven't notified for this updatedAt yet
      const lastNotified = localStorage.getItem(NOTIFIED_UPDATE_KEY);
      if (
        'Notification' in window &&
        Notification.permission === 'granted' &&
        lastNotified !== sermonsData.updatedAt &&
        seen // Only fire OS push on subsequent updates, not first-ever page load
      ) {
        localStorage.setItem(NOTIFIED_UPDATE_KEY, sermonsData.updatedAt);
        try {
          new Notification('명륜교회 말씀 아카이브', {
            body: `지난 주 설교 말씀 ${recentWeekSermons.length}편이 업데이트되었습니다. 확인해보세요!`,
            icon: `${import.meta.env.BASE_URL || './'}icons/icon-192.png`,
          });
        } catch {
          // Some mobile browsers require ServiceWorkerRegistration.showNotification
          navigator.serviceWorker?.ready.then(reg => {
            reg.showNotification('명륜교회 말씀 아카이브', {
              body: `지난 주 설교 말씀 ${recentWeekSermons.length}편이 업데이트되었습니다. 확인해보세요!`,
              icon: `${import.meta.env.BASE_URL || './'}icons/icon-192.png`,
            });
          }).catch(() => {});
        }
      }
    }
  }, [sermonsData?.updatedAt, recentWeekSermons.length]);

  function dismissUpdateBanner() {
    setShowUpdateBanner(false);
    if (sermonsData?.updatedAt) {
      localStorage.setItem(SEEN_UPDATE_KEY, sermonsData.updatedAt);
    }
  }

  function openRecentModal() {
    setShowRecentModal(true);
    setShowUpdateBanner(false);
    if (sermonsData?.updatedAt) {
      localStorage.setItem(SEEN_UPDATE_KEY, sermonsData.updatedAt);
    }
  }

  async function handleInstallClick() {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setIsInstalled(true);
      }
      setDeferredPrompt(null);
    } else {
      setShowInstallGuide(true);
    }
  }

  async function handleEnableNotifications() {
    if (!('Notification' in window)) {
      alert('이 브라우저에서는 푸시 알림을 지원하지 않습니다. 상단 업데이트 배너로 안내해드립니다.');
      return;
    }
    const perm = await Notification.requestPermission();
    setNotifPermission(perm);
    if (perm === 'granted') {
      if (sermonsData?.updatedAt) {
        localStorage.setItem(NOTIFIED_UPDATE_KEY, sermonsData.updatedAt);
      }
      try {
        const reg = await navigator.serviceWorker?.ready;
        if (reg) {
          await reg.showNotification('명륜교회 말씀 아카이브', {
            body: '주간 설교 업데이트 알림이 켜졌습니다! 매주 새 설교가 올라오면 알려드릴게요.',
            icon: `${import.meta.env.BASE_URL || './'}icons/icon-192.png`,
          });
          if ('periodicSync' in reg) {
            const pSync = (reg as unknown as { periodicSync: { register: (tag: string, opts: { minInterval: number }) => Promise<void> } }).periodicSync;
            await pSync.register('weekly-sermon-check', {
              minInterval: 24 * 60 * 60 * 1000,
            }).catch(() => {});
          }
        }
      } catch {
        // fallback
      }
    }
  }

  return {
    isInstalled,
    canDirectInstall: Boolean(deferredPrompt),
    showInstallGuide,
    setShowInstallGuide,
    handleInstallClick,
    notifPermission,
    handleEnableNotifications,
    showUpdateBanner,
    dismissUpdateBanner,
    showRecentModal,
    setShowRecentModal,
    openRecentModal,
    recentWeekSermons,
  };
}
