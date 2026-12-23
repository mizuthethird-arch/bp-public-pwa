const lines = (...paths: string[]) => (
  <g fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    {paths.map((path) => (
      <path key={path} d={path} />
    ))}
  </g>
)

const ICONS = {
  back: lines('m12 19-7-7 7-7', 'M19 12H5'),
  cutlery: lines(
    'M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2',
    'M7 2v20',
    'M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7',
  ),
  glass: lines('M8 22h8M12 15v7M12 15a5 5 0 0 0 5-5c0-2-.5-4-2-8H9c-1.5 4-2 6-2 8a5 5 0 0 0 5 5Z'),
  people: lines(
    'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2',
    'M9 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8',
    'M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8',
  ),
  user: (
    <>
      <g
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"></path>
        <circle cx="12" cy="7" r="4"></circle>
      </g>
    </>
  ),
  external: (
    <>
      <g
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M15 3h6v6"></path>
        <path d="M10 14 21 3"></path>
        <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path>
      </g>
    </>
  ),
  phone: (
    <>
      <g
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path>
      </g>
    </>
  ),
  pin: (
    <>
      <g
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"></path>
        <circle cx="12" cy="10" r="3"></circle>
      </g>
    </>
  ),
  terrace: (
    <>
      <g
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M22 12a10.06 10.06 1 0 0-20 0Z"></path>
        <path d="M12 12v8a2 2 0 0 0 4 0"></path>
        <path d="M12 2v1"></path>
      </g>
    </>
  ),
  wifi: (
    <>
      <g
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M12 20h.01"></path>
        <path d="M2 8.82a15 15 0 0 1 20 0"></path>
        <path d="M5 12.859a10 10 0 0 1 14 0"></path>
        <path d="M8.5 16.429a5 5 0 0 1 7 0"></path>
      </g>
    </>
  ),
  accessible: (
    <>
      <g
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M13 4h3a2 2 0 0 1 2 2v14"></path>
        <path d="M2 20h3"></path>
        <path d="M13 20h9"></path>
        <path d="M10 12v.01"></path>
        <path d="M13 4.562v16.157a1 1 0 0 1-1.242.97L5 20V5.562a2 2 0 0 1 1.515-1.94l4-1A2 2 0 0 1 13 4.561Z"></path>
      </g>
    </>
  ),
  check: (
    <>
      <g
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M20 6 9 17l-5-5"></path>
      </g>
    </>
  ),
  filter: (
    <>
      <g
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M22 3H2l8 9.5V19l4 2v-8.5Z"></path>
      </g>
    </>
  ),
  ban: (
    <>
      <g
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <circle cx="12" cy="12" r="10"></circle>
        <path d="m4.9 4.9 14.2 14.2"></path>
      </g>
    </>
  ),
  close: (
    <>
      <g
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M18 6 6 18M6 6l12 12"></path>
      </g>
    </>
  ),
  info: (
    <>
      <g
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <circle cx="12" cy="12" r="10"></circle>
        <path d="M12 16v-4M12 8h.01"></path>
      </g>
    </>
  ),
  warning: (
    <>
      <g
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"></path>
        <path d="M12 9v4M12 17h.01"></path>
      </g>
    </>
  ),
}

export type ArtIcon = keyof typeof ICONS

/** One icon of the design set for the prerendered pages, which cannot load svg files. */
export function LineIcon({ name, small = false }: { name: ArtIcon; small?: boolean }) {
  return (
    <svg
      className={small ? 'ico-s' : 'ico'}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {ICONS[name]}
    </svg>
  )
}

/** The waiter of the logo with the PRAZA band. */
export function Waiter() {
  return (
    <svg className="waiter" viewBox="186 160 400 570" aria-hidden="true">
      <g stroke="#1C1A17" strokeWidth="12" strokeLinejoin="round" strokeLinecap="round">
        <path fill="#E9E1D3" d="M330,640 V585 H420 V640" />
        <path fill="#E9E1D3" d="M300,720 V665 Q300,632 336,632 H476 V720" />
        <path
          fill="#E8892B"
          strokeWidth="10"
          d="M378,650 L344,630 L344,670 Z M378,650 L412,630 L412,670 Z"
        />
        <circle fill="#1C1A17" cx="378" cy="650" r="9" />
      </g>
      <g stroke="#1C1A17" strokeWidth="12" strokeLinejoin="round" strokeLinecap="round">
        <circle fill="#E8892B" cx="380" cy="360" r="180" />
        <g fill="none" strokeWidth="10">
          <path d="M230,360 A150,150 0 0 1 530,360" />
          <path d="M260,360 A120,120 0 0 1 500,360" />
          <path d="M290,360 A90,90 0 0 1 470,360" />
        </g>
        <circle fill="#E9E1D3" cx="240" cy="445" r="26" />
        <path fill="#E9E1D3" d="M240,345 Q330,336 476,306 V600 H310 Q240,600 240,530 Z" />
        <g fill="none" strokeWidth="10">
          <path d="M283,378 L325,372" />
          <path d="M385,366 Q405,354 427,362" />
          <path d="M355,398 V462 H378" />
          <path d="M335,526 Q355,538 375,526" />
        </g>
        <circle fill="#1C1A17" cx="305" cy="404" r="8" />
        <circle fill="#1C1A17" cx="405" cy="400" r="8" />
        <circle fill="#E8892B" stroke="none" cx="296" cy="460" r="18" />
        <path
          fill="#E8892B"
          strokeWidth="10"
          d="M282,500 C292,470 345,470 355,488 C365,470 418,470 428,500 C432,488 444,486 446,496 C440,512 420,512 405,502 C390,496 370,498 355,506 C340,498 320,496 305,502 C290,512 270,512 264,496 C266,486 278,488 282,500 Z"
        />
      </g>
      <g stroke="#1C1A17" strokeWidth="12" strokeLinejoin="round" strokeLinecap="round">
        <path fill="#E9E1D3" d="M217,540 H293 Q293,611 255,621 Q217,611 217,540 Z" />
        <path fill="#E8892B" stroke="none" d="M223,573 H287 Q281,607 255,613 Q229,607 223,573 Z" />
        <path fill="none" d="M255,621 V645" />
        <path fill="#E9E1D3" d="M217,720 V687 H265 V720" />
        <rect fill="#E9E1D3" x="205" y="635" width="72" height="24" rx="12" />
        <rect fill="#E9E1D3" x="205" y="661" width="72" height="24" rx="12" />
      </g>
      <rect fill="#1C1A17" x="476" y="172" width="100" height="556" />
      <g fill="#E8892B" fontFamily="Bungee, sans-serif" fontSize="74" textAnchor="middle">
        <text x="526" y="262">
          P
        </text>
        <text x="526" y="350">
          R
        </text>
        <text x="526" y="438">
          A
        </text>
        <text x="526" y="526">
          Z
        </text>
        <text x="526" y="614">
          A
        </text>
      </g>
      <text
        fill="#E9E1D3"
        x="526"
        y="700"
        textAnchor="middle"
        fontFamily="Bungee, sans-serif"
        fontSize="24"
        letterSpacing="6"
      >
        BAR
      </text>
    </svg>
  )
}

/** The plate drawn where a dish has no photo. */
export function Plate() {
  return (
    <svg width="56" height="56" viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r="26" className="plate-rim" />
      <circle cx="32" cy="32" r="17" className="plate-food" />
      <path d="M24 30c3-4 13-4 16 0M26 36c3 3 9 3 12 0" className="plate-line" />
    </svg>
  )
}

/** The drawn street plan of the Visítanos page. */
export function StreetPlan() {
  return (
    <div className="mapbox" aria-hidden="true">
      <svg width="100%" height="100%" viewBox="0 0 800 380" preserveAspectRatio="none">
        <path
          d="M0 250 L800 170 M140 0 L260 380 M560 0 L500 380"
          stroke="#E9E1D3"
          strokeWidth="22"
        />
        <rect
          x="330"
          y="150"
          width="140"
          height="80"
          fill="#55632A"
          stroke="#1C1A17"
          strokeWidth="2"
        />
      </svg>
      <span className="map-pin">
        <LineIcon name="pin" />
      </span>
    </div>
  )
}
