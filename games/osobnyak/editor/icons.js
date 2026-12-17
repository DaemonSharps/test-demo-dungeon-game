(function(){
const lines={
 parts:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM13 18l5-5 5 5-5 5Z',
 chain:'M10 14l4-4M7 10l-2 2a5 5 0 0 0 7 7l2-2M10 7l2-2a5 5 0 0 1 7 7l-2 2',
 points:'M8 5a3 3 0 1 1-6 0 3 3 0 1 1 6 0ZM22 7a3 3 0 1 1-6 0 3 3 0 1 1 6 0ZM14 19a3 3 0 1 1-6 0 3 3 0 1 1 6 0ZM6 8l4 8m3 0 5-6M8 5l8 1',
 onion:'M14 12a6 6 0 1 1-12 0 6 6 0 1 1 12 0ZM22 12a6 6 0 1 1-12 0 6 6 0 1 1 12 0Z',
 raise:'M5 13l7-7 7 7m-7-7v14',lower:'M5 11l7 7 7-7m-7 7V4',
 top:'M5 3h14M5 14l7-7 7 7m-7-7v14',bottom:'M5 21h14M5 10l7 7 7-7m-7 7V3',
 grip:'M9 5h.3M9 12h.3M9 19h.3M15 5h.3M15 12h.3M15 19h.3',
 pen:'M4 20l5-1L21 7l-4-4L5 15zM14 6l4 4',
 undo:'M9 5 3 11l6 6M4 11h10q7 0 7 8',
 redo:'M15 5l6 6-6 6m5-6H10q-7 0-7 8',
 plus:'M12 5v14M5 12h14',close:'M6 6l12 12M6 18 18 6',
 folder:'M3 19V5h7l3 3h7v3M3 19h16l3-8H6z',
 save:'M4 3h13l4 4v14H3V3zm3 18v-8h10v8M8 3v5h7V3',
 download:'M12 3v12M7 10l5 5 5-5M4 15v5h16v-5',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM9.3 9a2.8 2.8 0 1 1 4.5 2.1Q12 12.2 12 14m0 3h.01',
 freeze:'M5 8V5h3m8 0h3v3m0 8v3h-3M8 19H5v-3M10 9v6m4-6v6',
 joint:'M9 17a3 3 0 1 1-6 0 3 3 0 1 1 6 0ZM21 7a3 3 0 1 1-6 0 3 3 0 1 1 6 0ZM8 14l7-7m1 3-7 7',
 move:'M2 12h20m-3-3 3 3-3 3M5 9l-3 3 3 3m7-13v20M9 5l3-3 3 3M9 19l3 3 3-3',
 eye:'M2 12Q12 -3 22 12Q12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
 layers:'M12 2l10 5-10 5L2 7zM2 12l10 5 10-5M2 17l10 5 10-5',
 full:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
 reset:'M4 4v6h6M5 9a8 8 0 1 1 0 7',
 prev:'M5 5v14M19 5 8 12l11 7z',next:'M19 5v14M5 5l11 7-11 7z',
 play:'M7 4v16l13-8z',pause:'M7 5h3v14H7zM14 5h3v14h-3z',
 loop:'M4 11V9q0-3 3-3h13l-3-3m3 3-3 3M20 13v2q0 3-3 3H4l3 3m-3-3 3-3',
 diamond:'M12 2l10 10-10 10L2 12zM9 12h6m-3-3v6',
 copy:'M9 9h12v12H9zM15 5V3H3v12h2',
 paste:'M8 5H5v16h14V5h-3M8 3h8v4H8zM9 12h6m-6 4h4',
 bin:'M3 6h18M9 6V3h6v3m3 0-1 15H7L6 6m4 4v7m4-7v7'
}
globalThis.icon=k=>'<svg width="20" height="20" viewBox="0 0 24 24" fill="'+(['play','pause'].includes(k)?'currentColor':'none')+'" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+lines[k]+'"/></svg>'
for(const el of document.querySelectorAll('i[data-icon]'))el.innerHTML=icon(el.dataset.icon)
})()
