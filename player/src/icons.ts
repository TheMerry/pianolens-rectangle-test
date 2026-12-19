const glyph=(d:string)=>({viewBox:'0 0 24 24',paths:[{d,fill:'none',stroke:'currentColor',strokeWidth:2,strokeLinecap:'round',strokeLinejoin:'round'}]} as const);
export const icons={
  piano:glyph('M4 4h16q2 0 2 2v12q0 2-2 2H4q-2 0-2-2V6q0-2 2-2ZM9 4v16m6-16v16M8 5v8h2V5m4 0v8h2V5'),
  music:glyph('M9 17V6l12-3v11M9 17a3.5 3 0 1 1-7 0 3.5 3 0 1 1 7 0m12-3a3.5 3 0 1 1-7 0 3.5 3 0 1 1 7 0M9 10l12-3'),
  upload:glyph('M12 16V3m-5 5 5-5 5 5M3 15v4q0 2 2 2h14q2 0 2-2v-4'),
  settings:glyph('M3 6h4m4 0h10M3 12h10m4 0h4M3 18h4m4 0h10M11 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0m6 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0m-6 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0'),
  recent:glyph('M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l4 2'),
  play:glyph('M6 3l14 9-14 9Z'),
  loop:glyph('M3 11V9a4 4 0 0 1 4-4h13l-3-3m3 3-3 3M21 13v2a4 4 0 0 1-4 4H4l3 3m-3-3 3-3'),
  listen:glyph('M3 15v-3a9 9 0 0 1 18 0v3M3 13h4v7H5a2 2 0 0 1-2-2Zm18 0h-4v7h2a2 2 0 0 0 2-2Z'),
  star:glyph('M12 2l3 6.5 7 .9-5.2 5 1.4 7L12 18l-6.2 3.4 1.4-7-5.2-5 7-.9Z'),
};
