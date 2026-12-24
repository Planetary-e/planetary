const paths={
 apps:'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM17 14v6m-3-3h6',
 rail:'M5 4h14a2 2 0 012 2v12a2 2 0 01-2 2H5a2 2 0 01-2-2V6a2 2 0 012-2M9 4v16',
 plus:'M12 5v14M5 12h14', search:'M18 10.5a7.5 7.5 0 11-15 0 7.5 7.5 0 0115 0M16 16l5 5',
 home:'M3 9.5l8-6a1.7 1.7 0 012 0l8 6V19a2 2 0 01-2 2h-4v-7H9v7H5a2 2 0 01-2-2Z',
 people:'M16 21v-2a5 5 0 00-5-5H7a5 5 0 00-5 5v2M13 7a4 4 0 11-8 0 4 4 0 018 0M17 3.5a3.7 3.7 0 010 7.1M22 21v-2a5 5 0 00-4-4.9',
 book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
 lock:'M6 10h12a1.5 1.5 0 011.5 1.5v8A1.5 1.5 0 0118 21H6a1.5 1.5 0 01-1.5-1.5v-8A1.5 1.5 0 016 10M8 10V7a4 4 0 118 0v3M12 14v3',
 up:'M12 20V4m-7 7 7-7 7 7',close:'M5 5l14 14M19 5L5 19',right:'M9 5l7 7-7 7',
 sun:'M17 12a5 5 0 11-10 0 5 5 0 0110 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5m11-11L19 5',
 flower:'M12 12C-1 0 25 0 12 12C24-1 24 25 12 12C25 24-1 24 12 12C0 25 0-1 12 12Z',
 box:'M12 2L3 7v10l9 5 9-5V7L12 2M3 7l9 5 9-5M12 12v10M7.5 4.5l9 5',
 leaf:'M5 19C0 4 13 7 21 3c0 12-3 19-16 16ZM3 22l12-12',
 plan:'M9 5H5a2 2 0 00-2 2v13a1 1 0 001 1h16a1 1 0 001-1V7a2 2 0 00-2-2h-4M9 3h6v4H9zM7 12l1 1 2-2m3 1h4m-10 5 1 1 2-2m3 1h4',
 mail:'M3.5 5h17A1.5 1.5 0 0122 6.5v11a1.5 1.5 0 01-1.5 1.5h-17A1.5 1.5 0 012 17.5v-11A1.5 1.5 0 013.5 5ZM2.5 6l9.5 7L21.5 6',
 send:'M21 3L3 10l7.5 3.5L14 21zM10.5 13.5L21 3',
 cal:'M5 5h14a2 2 0 012 2v12a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2M7 3v4m10-4v4M3 10h18m-12 5h3m-3 2h1',
 doc:'M6 3h8l5 5v13H5V3h1m8 0v6h5M9 13h6m-6 4h4',
 check:'M5 12l5 5 9-10', back:'M20 12H4m7-7-7 7 7 7', menu:'M3 6h18M3 12h14M3 18h18',
 gear:'M10 2h4l.7 2.4 2 .9 2.2-1.1 2.5 3.3-1.5 2 .4 2.2 1.9 1.3-1.3 4-2.4.1-1.6 1.6-.1 2.2-4 1.2-1.2-1.9-2.3-.3-2 1.4-3.1-2.7.9-2.1-.9-2-2.2-.8v-3.6l2.2-.8 1-2-.9-2 3.1-2.5 2.2 1.2zM15.5 12a3.5 3.5 0 11-7 0 3.5 3.5 0 017 0',
 sliders:'M3 7h3m5 0h10M3 17h10m5 0h3M11 7a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0m7 10a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0',
 file:'M3 7a2 2 0 012-2h5l2 2h7a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2Z',
 note:'M15 5l4 4M5 15l12-12a2 2 0 013 0l1 1a2 2 0 010 3L9 19l-6 2Z'
}

export type Glyph=keyof typeof paths
export function Mark(){return <svg className="logo" viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="2.35" aria-hidden="true"><circle cx="20" cy="20" r="13"/><ellipse cx="20" cy="20" rx="20" ry="6.8" transform="rotate(-36 20 20)"/><circle cx="32.5" cy="8" r="3" fill="currentColor"/></svg>}
export function SymbolIcon({name}:{name:Glyph}){
  return <svg className="i" aria-hidden="true" viewBox="0 0 24 24"><path d={paths[name]}/></svg>
}
