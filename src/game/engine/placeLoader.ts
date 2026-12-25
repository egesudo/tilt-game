import type { PlaceId } from '../places/places';

/**
 * Loads the chosen place's images and hands over only the latest choice: a load that finishes after
 * another place was chosen (or after dispose) is dropped and freed. A failed load shows nothing, so
 * the board keeps whatever backdrop it has; choosing the place again retries.
 */
export class PlaceLoader<A> {
  private want: PlaceId | null = null;
  private current: PlaceId | null = null;
  private token = 0;
  private disposed = false;

  constructor(
    private readonly load: (id: PlaceId) => Promise<A>,
    private readonly ready: (id: PlaceId, assets: A) => void,
    private readonly drop: (assets: A) => void,
  ) {}

  /** The place on screen, or null while only the flat backdrop shows. */
  get shown(): PlaceId | null {
    return this.current;
  }

  choose(id: PlaceId): void {
    if (this.disposed || id === this.want) return;
    this.want = id;
    const t = ++this.token;
    this.load(id).then(
      (a) => {
        if (this.disposed || t !== this.token) return this.drop(a);
        this.current = id;
        this.ready(id, a);
      },
      () => {
        if (t === this.token) this.want = this.current;
      },
    );
  }

  /** Back to the flat backdrop: nothing shown, and a load in flight is dropped when it lands. */
  clear(): void {
    this.want = null;
    this.current = null;
    this.token++;
  }

  dispose(): void {
    this.disposed = true;
    this.token++;
  }
}
