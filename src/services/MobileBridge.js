import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { StatusBar, Style } from '@capacitor/status-bar';
import { App } from '@capacitor/app';

/**
 * Native Mobile Bridge:
 * Wraps Capacitor Android/iOS APIs (Haptics, Immersive StatusBar, Back Button, Lifecycle)
 * with graceful Web fallbacks so the exact same build runs cleanly on Mobile Native & Web/Playables.
 */
export class MobileBridge {
  constructor() {
    this.isNative = Capacitor.isNativePlatform();
    this.hapticsEnabled = true;
  }

  async init({ onBackButton, onAppPause } = {}) {
    if (!this.isNative) return;

    try {
      await StatusBar.setStyle({ style: Style.Dark });
      await StatusBar.setOverlaysWebView({ overlay: true });
      await StatusBar.hide();
    } catch {
      // Non-critical on platforms where StatusBar hide is restricted
    }

    try {
      App.addListener('backButton', () => {
        if (onBackButton) onBackButton();
      });
      App.addListener('appStateChange', ({ isActive }) => {
        if (!isActive && onAppPause) onAppPause();
      });
    } catch {
      // Ignore if listener unavailable
    }
  }

  hapticLight() {
    if (!this.hapticsEnabled) return;
    if (this.isNative) {
      Haptics.impact({ style: ImpactStyle.Light }).catch(() => {});
    } else if (navigator.vibrate) {
      navigator.vibrate(8);
    }
  }

  hapticSnap() {
    if (!this.hapticsEnabled) return;
    if (this.isNative) {
      Haptics.selectionChanged().catch(() => {});
    }
  }

  hapticPlace() {
    if (!this.hapticsEnabled) return;
    if (this.isNative) {
      Haptics.impact({ style: ImpactStyle.Medium }).catch(() => {});
    } else if (navigator.vibrate) {
      navigator.vibrate(14);
    }
  }

  hapticHeavy() {
    if (!this.hapticsEnabled) return;
    if (this.isNative) {
      Haptics.impact({ style: ImpactStyle.Heavy }).catch(() => {});
    } else if (navigator.vibrate) {
      navigator.vibrate([22, 16, 26]);
    }
  }

  hapticWarning() {
    if (!this.hapticsEnabled) return;
    if (this.isNative) {
      Haptics.notification({ type: NotificationType.Warning }).catch(() => {});
    } else if (navigator.vibrate) {
      navigator.vibrate([18, 30, 18]);
    }
  }
}
