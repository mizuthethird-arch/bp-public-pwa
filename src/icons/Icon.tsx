import check from './check.svg?raw'
import circleX from './circle-x.svg?raw'
import flame from './flame.svg?raw'
import lock from './lock.svg?raw'
import mapPin from './map-pin.svg?raw'
import shoppingBag from './shopping-bag.svg?raw'
import star from './star.svg?raw'
import wifiOff from './wifi-off.svg?raw'
import x from './x.svg?raw'

const ICONS = {
  check,
  'circle-x': circleX,
  flame,
  lock,
  'map-pin': mapPin,
  'shopping-bag': shoppingBag,
  star,
  'wifi-off': wifiOff,
  x,
}

export type IconName = keyof typeof ICONS

/** One icon of the design set, drawn in the text color. */
export function Icon({ name, small = false }: { name: IconName; small?: boolean }) {
  return (
    <span
      className={small ? 'ico-s' : 'ico'}
      aria-hidden="true"
      style={{ display: 'inline-flex' }}
      dangerouslySetInnerHTML={{ __html: ICONS[name] }}
    />
  )
}
