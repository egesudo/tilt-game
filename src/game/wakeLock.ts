interface Sentinel {
  released: boolean;
  release(): Promise<void>;
}

interface WakeLockNavigator {
  wakeLock?: { request(type: 'screen'): Promise<Sentinel> };
}

/** Keeps the screen on while playing: gyro-only play has no touches to stop the display dimming. */
export class ScreenAwake {
  private sentinel: Sentinel | null = null;
  private wanted = false;

  private readonly onVisibility = () => {
    if (this.wanted && this.doc.visibilityState === 'visible') void this.acquire();
  };

  constructor(
    private readonly nav: WakeLockNavigator = navigator as unknown as WakeLockNavigator,
    private readonly doc: Pick<Document, 'visibilityState' | 'addEventListener' | 'removeEventListener'> = document,
  ) {
    doc.addEventListener('visibilitychange', this.onVisibility);
  }

  private async acquire(): Promise<void> {
    if (!this.nav.wakeLock || (this.sentinel && !this.sentinel.released)) return;
    try {
      this.sentinel = await this.nav.wakeLock.request('screen');
    } catch {
      // Denied (battery saver, unsupported context): the game simply runs without it.
    }
  }

  async enable(): Promise<void> {
    this.wanted = true;
    await this.acquire();
  }

  disable(): void {
    this.wanted = false;
    void this.sentinel?.release();
    this.sentinel = null;
  }

  dispose(): void {
    this.disable();
    this.doc.removeEventListener('visibilitychange', this.onVisibility);
  }
}
