import pause from 'lucide-static/icons/pause.svg?raw';
import play from 'lucide-static/icons/play.svg?raw';
import rotateCcw from 'lucide-static/icons/rotate-ccw.svg?raw';
import settings from 'lucide-static/icons/settings.svg?raw';
import crosshair from 'lucide-static/icons/crosshair.svg?raw';
import smartphone from 'lucide-static/icons/smartphone.svg?raw';
import hand from 'lucide-static/icons/hand.svg?raw';
import arrowRight from 'lucide-static/icons/arrow-right.svg?raw';
import x from 'lucide-static/icons/x.svg?raw';
import star from 'lucide-static/icons/star.svg?raw';
import route from 'lucide-static/icons/route.svg?raw';
import lock from 'lucide-static/icons/lock.svg?raw';
import arrowLeft from 'lucide-static/icons/arrow-left.svg?raw';
import layoutGrid from 'lucide-static/icons/layout-grid.svg?raw';
import mountain from 'lucide-static/icons/mountain.svg?raw';
import check from 'lucide-static/icons/check.svg?raw';
import trophy from 'lucide-static/icons/trophy.svg?raw';

const ICONS = { mountain, check, pause, play, rotateCcw, settings, crosshair, smartphone, hand, arrowRight, x, star, route, lock, arrowLeft, layoutGrid, trophy } as const;
export type IconName = keyof typeof ICONS;

const sized = (svg: string, size: number) =>
  svg
    .replace(/<!--[\s\S]*?-->/, '')
    .replace(/\swidth="24"/, ` width="${size}"`)
    .replace(/\sheight="24"/, ` height="${size}"`);

export function Icon({ name, size = 24 }: { name: IconName; size?: number }) {
  return (
    <span
      class="icon"
      aria-hidden="true"
      style={{ width: size, height: size }}
      dangerouslySetInnerHTML={{ __html: sized(ICONS[name], size) }}
    />
  );
}
