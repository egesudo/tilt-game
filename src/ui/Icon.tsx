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
import pencil from 'lucide-static/icons/pencil.svg?raw';
import undo from 'lucide-static/icons/undo-2.svg?raw';
import redo from 'lucide-static/icons/redo-2.svg?raw';
import alert from 'lucide-static/icons/triangle-alert.svg?raw';
import trash from 'lucide-static/icons/trash-2.svg?raw';
import rotateCw from 'lucide-static/icons/rotate-cw.svg?raw';
import sliders from 'lucide-static/icons/sliders-horizontal.svg?raw';

const ICONS = { mountain, check, pause, play, rotateCcw, settings, crosshair, smartphone, hand, arrowRight, x, star, route, lock, arrowLeft, layoutGrid, trophy, pencil, undo, redo, alert, trash, rotateCw, sliders } as const;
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
