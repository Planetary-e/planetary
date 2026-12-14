export function Icon({ name, size = 20 }: { name: string; size?: number }) {
  const paths: Record<string, React.ReactNode> = {
    arrow: <><path d="M4 12h15m-6-6 6 6-6 6" /></>,
    chevron: <path d="m9 6 6 6-6 6" />,
    lock: <><rect x="5" y="10" width="14" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2" /></>,
    globe: <><circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/></>,
    mail: <><rect x="3" y="5" width="18" height="14" rx="3" /><path d="m4 7 8 6 8-6" /></>,
    help: <><circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 1 1 3 3v1m0 3h.01"/></>,
    check: <path d="m5 12 4 4 10-10" />,
    search: <><circle cx="10" cy="10" r="5.5"/><path d="m14 14 5 5"/></>,
    people: <><circle cx="9" cy="7" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2m2-16a3 3 0 0 1 0 6m4 10v-2a6 6 0 0 0-3-5"/></>,
    book: <><path d="M6 4h13v16H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm-2 13h15M8 8h7m-7 4h4"/></>,
  }
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>
}

export function PlanetMark() {
  return <svg aria-hidden="true" width="33" height="33" viewBox="0 0 40 40" fill="none">
    <circle cx="20" cy="20" r="12" stroke="currentColor" strokeWidth="2"/>
    <ellipse cx="20" cy="20" rx="19" ry="6.5" transform="rotate(-36 20 20)" stroke="currentColor" strokeWidth="2"/>
    <circle cx="31" cy="9" r="3.2" fill="currentColor"/>
  </svg>
}

export function VenueArt() {
  return <svg className="venue-art" width="530" height="310" viewBox="0 0 530 310" role="img" aria-label="Illustration of neighbors gathering outside a community hall">
    <defs>
      <pattern id="print-grain" width="7" height="7" patternUnits="userSpaceOnUse"><circle cx="1" cy="2" r=".65" fill="#284637" opacity=".17"/><circle cx="4" cy="5" r=".4" fill="#284637" opacity=".15"/></pattern>
      <pattern id="wood" width="12" height="12" patternUnits="userSpaceOnUse"><path d="M0 4h12" stroke="#5d7659" opacity=".19"/></pattern>
    </defs>
    <path d="M48 211C15 151 56 65 124 39c46-18 83 5 131-2 74-11 138-35 188 20 51 57 43 159-17 203-37 27-85 28-139 20-40-6-86 12-132 5-57-10-88-29-107-74Z" fill="#e6e9ce"/>
    <path d="M48 211C15 151 56 65 124 39c46-18 83 5 131-2 74-11 138-35 188 20 51 57 43 159-17 203-37 27-85 28-139 20-40-6-86 12-132 5-57-10-88-29-107-74Z" fill="url(#print-grain)"/>
    <circle cx="373" cy="79" r="34" fill="#edaa73"/>
    <path d="M53 230c25-26 60-37 115-28 55 10 92 20 145 9 59-13 115-16 154 12-21 56-94 72-180 57-40-6-86 12-132 5-42-7-72-23-102-55Z" fill="#a7b895"/>
    <path d="M53 230c25-26 60-37 115-28 55 10 92 20 145 9 59-13 115-16 154 12-21 56-94 72-180 57-40-6-86 12-132 5-42-7-72-23-102-55Z" fill="url(#print-grain)"/>
    <path d="M57 225c87 17 111 18 174 8 67-10 130-16 206-1m-356 18c47 10 85 11 123 7m207-11c-39-5-69-5-97-2" stroke="#718a6a" strokeWidth="1.5" fill="none"/>
    <path d="M247 221c-1 14 7 20 30 25 25 6 33 16 31 25l49 8c0-25-38-38-65-44-13-3-18-9-18-17z" fill="#f2dfb6"/>
    <g stroke="#294b3b" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M159 224v-91l51-36 53 36v91z" fill="#f4dfb6"/>
      <path d="M263 224v-91l99-4v92z" fill="#e5c896"/>
      <path d="M263 224v-91l99-4v92z" fill="url(#wood)" stroke="none"/>
      <path d="m151 138 59-54 62 54-12 5-50-43-48 43z" fill="#58785b"/>
      <path d="m210 84 108 1 55 46-101 7z" fill="#789474"/>
      <path d="m226 89 53 44m-35-44 53 42m-35-42 54 41m-35-41 54 40m-33-40 51 39" stroke="#46694f" strokeWidth="1.2"/>
      <path d="M195 224v-42a15 15 0 1 1 30 0v42z" fill="#557a62"/>
      <path d="M200 225v-42a10 10 0 1 1 20 0v42" fill="#7f9d79" strokeWidth="1"/>
      <path d="M217 201h.1" strokeWidth="3"/>
      <circle cx="210" cy="139" r="10" fill="#a0ae83"/>
      <path d="M200 139h20m-10-10v20" strokeWidth="1.4"/>
      <path d="M173 171h12v22h-12zm62 0h12v22h-12z" fill="#8da887"/>
      <path d="M173 182h12m50 0h12" strokeWidth="1"/>
      <path d="M277 167h20v30h-20zm45-2h20v30h-20z" fill="#a0ae83"/>
      <path d="M277 182h20m25-2h20m-55-13v30m45-32v30" strokeWidth="1"/>
      <path d="M155 225h202m-163 0-6 5h45l-6-5"/>
      <path d="M85 220v-66m0 31 15-15m-15 5-11-9" fill="none"/>
      <path d="M84 178c-19 8-32-3-27-16-12-11 0-23 11-24-2-13 8-20 19-16 12-7 24 4 23 13 13 0 20 14 12 23 4 13-13 21-27 17" fill="#749372"/>
      <path d="M85 184v-38m0 23 13-12m-13 7-11-9" fill="none"/>
      <path d="M427 225v-61m0 37-13-12m13 4 11-13" fill="none"/>
      <path d="M424 194c-16 2-29-8-22-20-4-10 6-19 13-19 0-13 10-16 18-11 11 0 20 11 17 20 12 10 6 23-5 25" fill="#829e7b"/>
      <path d="M427 198v-35m0 23 11-11m-11 8-9-8" fill="none"/>
    </g>
    <g fill="none" stroke="#2c4537" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="125" cy="209" r="6" fill="#b27051"/>
      <path d="M120 208c-1-8 9-9 12-4l-3 3" fill="#2c4537"/>
      <path d="M119 240l2-22c4-3 10-2 13 1l4 15-8 4 2 5z" fill="#d68b66"/>
      <path d="m130 223 8 10 6-2m-22 8-3 15-4 4m15-19 3 16 5 3"/>
      <circle cx="148" cy="208" r="6" fill="#e7b38f"/>
      <path d="M142 208c-1-7 9-9 12-3l-1 3-7-2" fill="#2c4537"/>
      <path d="m142 239 1-20c4-3 10-2 13 1l4 20z" fill="#8ea98f"/>
      <path d="m146 222-3 10-8-2m10 9-1 15-4 5m15-20 2 15 5 3"/>
      <circle cx="384" cy="203" r="6" fill="#9c5e47"/>
      <path d="M378 203c-1-8 10-10 13-3l-7 1-4 4" fill="#2c4537"/>
      <path d="m379 232-1-18c3-3 10-4 13-1l6 17-11 6z" fill="#e8b873"/>
      <path d="m390 216 5 8 7-5m-20 14-2 15-5 4m14-20 3 14 5 4"/>
      <path d="M389 219c-2-8-8-10-12-6l-3 12 4 5 7-2z" fill="#7c9677"/>
    </g>
    <g stroke="#42654e" strokeWidth="1.5" strokeLinecap="round" fill="none">
      <path d="M467 145q6-5 12 0 5-6 11-4M108 99q4-5 9-2 3-5 8-4m6-13q5-4 9 0 4-5 9-3M77 245q0-7-5-10m5 10 4-6m25 29q3-8-3-11m3 11 6-5m240-2q3-7 0-11m0 11 6-6m73-6q1-6-4-9m4 9 5-6m-248 21 3-6m-3 6-3-7"/>
    </g>
    <g fill="#f7e3a9"><circle cx="83" cy="119" r="2"/><circle cx="70" cy="150" r="2"/><circle cx="101" cy="142" r="2"/><circle cx="407" cy="172" r="2"/><circle cx="437" cy="160" r="2"/><circle cx="445" cy="176" r="2"/><circle cx="364" cy="246" r="2"/></g>
  </svg>
}
