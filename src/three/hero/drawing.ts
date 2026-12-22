/**
 * The hand-drawn hero: ink lines, flat colour and one crisp shadow tone, written as SVG layers.
 * One unit is a millimetre: x to the viewer's right from the middle of the body, y down, soles at 1800.
 */
import type { OutfitId } from '../../core/visuals'

export interface Look { outfit: OutfitId; skin: string; shemagh: boolean; glasses: boolean; head?: string; cape?: string; weapon?: string; scars: number }
export const BOX = { x: -460, y: 0, w: 920, h: 1820 }
export type Layer = 'back' | 'body' | 'near' | 'far' | 'cheer' | 'head' | 'blink' | 'joy'

const INK = '#2a1b17', HAIR = '#231b1c', HAIR_LIT = '#43363a'
const rgb = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16))
const hex = (c: number[]) => '#' + c.map(v => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('')
const mix = (a: string, b: string, t: number) => { const p = rgb(a), q = rgb(b); return hex(p.map((v, i) => v + (q[i] - v) * t)) }
const dark = (c: string) => mix(c, '#2a1c44', 0.3)

const fill = (d: string, c: string, more = '') => `<path d="${d}" fill="${c}" ${more}/>`
const shape = (d: string, c: string, w = 4) => `<path d="${d}" fill="${c}" stroke="${INK}" stroke-width="${w}"/>`
const line = (d: string, w = 3, c = INK) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}"/>`
const flip = (s: string) => `<g transform="scale(-1,1)">${s}</g>`
const both = (s: string) => s + flip(s)
let n = 0
/** Paints `inner` only inside the outline `d`. */
const inside = (d: string, inner: string) => { const id = 'c' + n++; return `<clipPath id="${id}"><path d="${d}"/></clipPath><g clip-path="url(#${id})">${inner}</g>` }

// ---- head -------------------------------------------------------------------------------------------
const FACE = 'M-93,150 C-98,200 -96,238 -91,264 C-85,302 -54,344 -20,354 Q0,359 20,354 C54,344 85,302 91,264 C96,238 98,200 93,150 C86,96 -86,96 -93,150Z'
const EYE = 'M22,234 C26,220 37,214 49,215 C60,216 66,223 67,232 C63,245 54,249 44,249 C34,249 27,244 22,234Z'
const LID = 'M17,237 C22,218 35,209 50,210 C62,211 70,219 74,230 L68,229 C62,221 57,217 48,217 C38,217 29,223 24,235Z'
const eyes = () => both(fill(EYE, '#fffdf7') + inside(EYE, '<circle cx="45" cy="230" r="16" fill="#4b2d1f"/><circle cx="45" cy="230" r="8.500" fill="#160d0b"/>' + fill('M15,205 H75 V222 Q45,214 15,232Z', 'rgba(60,40,80,.28)')) + fill(LID, INK) + line('M31,202 Q46,195 62,203', 2))
  + '<circle cx="51" cy="224" r="4.500" fill="#fff"/><circle cx="-39" cy="224" r="4.500" fill="#fff"/>'
const BROW = 'M17,180 C19,173 28,171 37,168 C53,162 69,165 84,180 C69,174 55,174 41,178 C31,181 19,187 17,180Z'
const MOUSTACHE = 'M-3,293 C-14,287 -28,289 -37,299 C-43,306 -46,313 -48,322 C-37,311 -22,304 -4,303Z M4,293 C15,287 29,289 38,298 C44,305 47,311 49,320 C38,310 23,304 5,303Z'

function face(l: Look) {
  const sk = l.skin, sh = mix(sk, '#a8452c', 0.34), stub = mix(sk, HAIR, 0.2)
  const ear = shape('M88,218 C101,203 122,209 120,237 C118,262 105,281 88,273Z', sk) + line('M98,231 Q113,224 107,250 Q104,258 98,256', 3)
  return ear + flip(ear + fill('M92,222 C104,214 114,220 112,238 C110,256 100,268 92,266Z', sh)) + shape(FACE, sk)
    + inside(FACE, fill('M-110,90 H110 V170 Q50,152 0,160 Q-50,152 -110,176Z', sh) + fill('M-110,150 L-68,150 C-76,210 -76,250 -68,284 C-60,314 -36,340 -6,362 L-110,380Z', sh)
      + both(fill('M-100,250 L-86,240 C-82,290 -66,318 -40,332 L-20,346 L-40,366 L-100,330Z', stub) + fill('M-100,150 L-86,150 C-83,190 -84,226 -90,252 L-100,256Z', HAIR))
      + fill('M-9,334 Q0,330 9,334 L12,343 C24,342 35,338 44,330 L52,352 L0,370 L-52,352 L-44,330 C-35,338 -24,342 -12,343Z', HAIR))
    + line(FACE, 4) + eyes() + both(fill(BROW, HAIR))
    + fill('M-3,250 C-8,262 -14,268 -13,275 Q-4,281 6,277 C1,268 0,260 -3,250Z', sh) + line('M8,236 C10,250 14,259 15,267 C15,275 7,278 1,277', 3) + line('M-13,271 Q-12,277 -7,277', 3)
    + fill(MOUSTACHE, HAIR) + line('M-30,312 C-14,322 14,323 34,309', 3.5) + line('M-9,329 Q1,332 11,328', 2) + (l.scars ? bandage(Math.min(3, l.scars)) : '')
}
const bandage = (k: number) => ['translate(66,280) rotate(-24)', 'translate(-60,176) rotate(18)', 'translate(-70,272) rotate(30)'].slice(0, k).map(t => `<g transform="${t}"><rect x="-21" y="-8" width="42" height="16" rx="7" fill="#f7e6cd" stroke="${INK}" stroke-width="3"/><path d="M-7,-8 V8 M7,-8 V8" stroke="${INK}" stroke-width="2"/></g>`).join('')
const specs = () => both('<rect x="12" y="207" width="68" height="46" rx="9" fill="rgba(225,240,255,.16)" stroke="#8d95a3" stroke-width="3"/>' + fill('M58,211 L70,211 L48,249 L36,249Z', 'rgba(255,255,255,.35)') + line('M80,220 L104,226', 4, '#6d7482')) + line('M-12,221 Q0,213 12,221', 3.5, '#6d7482')

const HAIR_D = 'M-91,232 C-94,214 -98,204 -102,190 C-112,160 -113,128 -103,102 C-107,98 -112,97 -117,98 C-108,80 -96,66 -78,56 C-80,51 -84,47 -89,45 C-70,40 -52,34 -34,30 C-34,25 -36,20 -39,16 C-18,16 4,17 26,25 C31,22 35,18 37,12 C52,22 66,32 78,48 C83,48 89,46 94,43 C99,60 104,74 107,90 C111,93 115,94 120,93 C120,130 113,160 104,190 C101,206 96,218 92,232 C88,214 87,198 84,180 C82,166 78,154 71,142 C72,154 69,164 62,172 C60,156 53,144 42,134 C43,148 38,160 29,170 C26,154 18,142 6,133 C5,148 -2,161 -13,171 C-14,156 -20,144 -31,135 C-32,150 -40,163 -51,172 C-52,158 -57,148 -65,140 C-76,158 -86,196 -91,232Z'
const hair = () => shape(HAIR_D, HAIR) + fill('M-82,104 C-62,72 -20,54 30,60 C64,64 84,82 92,108 C78,94 66,88 52,86 L54,106 C40,92 26,86 8,84 L6,102 C-6,92 -18,88 -32,90 L-38,110 C-46,100 -54,96 -62,98 L-70,122 C-76,114 -80,110 -82,104Z', HAIR_LIT)
  + line('M-34,144 C-40,130 -40,118 -36,108', 2.5, '#0f0a0b') + line('M40,142 C38,126 32,114 24,104', 2.5, '#0f0a0b') + line('M70,146 C74,132 74,120 70,108', 2.5, '#0f0a0b')

// ---- shemagh ----------------------------------------------------------------------------------------
const RED = '#c4303f', CLOTH = '#fff5ef', FOLD = 'rgba(92,26,72,.26)'
const defs = () => {
  const tooth = `<rect width="16" height="16" fill="${CLOTH}"/><path d="M0,1 L9,0 L11,4 L16,6 L11,12 L5,14 L3,9 L0,8Z" fill="${RED}"/>`
  const pat = (id: string, t: string) => `<pattern id="${id}" width="16" height="16" patternUnits="userSpaceOnUse" patternTransform="${t}">${tooth}</pattern>`
  return `<defs>${pat('ch', 'rotate(6) scale(.86)')}${pat('ct', 'rotate(14) scale(.86)')}${pat('cd', 'rotate(45) scale(.82)')}<pattern id="zz" width="22" height="13" patternUnits="userSpaceOnUse"><rect width="22" height="13" fill="${CLOTH}"/><path d="M-1,10 L11,2 L23,10" fill="none" stroke="${RED}" stroke-width="5"/></pattern></defs>`
}
/** Border along an edge: zigzag, two red stripes and a white hem, stacked as ever thinner strokes. */
const border = (edge: string, k = 1) => ([[230, 'url(#zz)'], [132, RED], [122, CLOTH], [112, RED], [84, CLOTH], [76, RED], [68, CLOTH]] as Array<[number, string]>).map(([w, c]) => line(edge, w * k, c)).join('')
const TAIL = 'M98,128 C112,150 125,190 123,240 C121,300 106,350 93,412 C79,480 75,560 77,640 C78,750 82,850 86,938 L166,1052 C172,960 178,800 178,670 C178,570 184,480 188,404 C184,322 164,244 148,192 C137,158 122,134 106,120Z'
const FLAP = 'M140,300 C196,352 252,420 296,520 C306,545 312,570 316,604 C264,610 210,640 160,694 C150,560 140,430 140,300Z'
const tail = (t: string) => fill(TAIL, `url(#${t})`) + inside(TAIL, border('M60,900 L200,1100') + line('M98,128 C112,150 125,190 123,240 C121,300 106,350 93,412 C79,480 75,560 77,640 C78,750 82,850 86,938', 14, CLOTH)
  + fill('M150,190 C172,260 176,330 168,410 C156,520 158,700 152,1060 L200,1060 L200,190Z', FOLD) + fill('M118,430 C104,540 106,680 114,800 C122,680 124,540 134,420Z', FOLD) + fill('M126,170 C138,230 134,300 116,372 C142,320 154,250 140,186Z', FOLD))
  + line('M119,428 C105,540 106,680 114,800', 3, '#6d1f33') + line('M152,440 C146,560 146,760 146,940', 3, '#6d1f33') + line('M136,190 C146,250 138,320 120,372', 3, '#6d1f33') + line(TAIL, 4)
const flap = () => fill(FLAP, 'url(#cd)') + inside(FLAP, border('M330,596 C264,606 206,638 150,704', 0.9) + fill('M140,300 L176,340 C192,440 190,560 176,700 L140,700Z', FOLD)) + line(FLAP, 4) + line('M196,372 C218,430 226,500 224,560', 3, '#6d1f33')
const DOME = 'M-96,112 C-98,48 -52,16 0,16 C52,16 98,48 96,112 C60,128 -60,128 -96,112Z'
const BROWHEM = 'M-108,112 C-60,140 60,140 108,112 L110,150 C92,163 70,168 50,166 C32,166 14,166 5,152 L0,145 L-5,152 C-16,168 -38,166 -54,167 C-74,168 -94,163 -110,150Z'
const cord = (y: number, k: number) => `<g transform="translate(0,${y}) scale(${k},1)">` + shape('M-116,14 C-117,1 -106,-4 -96,1 C-60,19 60,19 96,1 C106,-4 117,1 116,14 C116,27 106,31 96,34 C60,51 -60,51 -96,34 C-106,31 -116,27 -116,14Z', '#1d191e') + line('M-70,24 C-24,34 40,34 88,19', 3.5, '#625b68') + '</g>'
const shemagh = () => flap() + flip(flap()) + tail('ct') + flip(tail('ct'))
  + fill(DOME, 'url(#ch)') + inside(DOME, fill('M-110,10 L-50,20 C-72,50 -74,90 -66,130 L-110,130Z', FOLD) + fill('M-6,16 C-14,50 -14,90 -8,130 L10,130 C2,90 2,50 8,16Z', FOLD)) + line(DOME, 4)
  + fill(BROWHEM, 'url(#ch)') + inside(BROWHEM, fill('M-120,100 H120 V136 C60,156 -60,156 -120,136Z', FOLD) + line('M110,150 C92,163 70,168 50,166 C32,166 14,166 5,152 L0,145 L-5,152 C-16,168 -38,166 -54,167 C-74,168 -94,163 -110,150', 13, CLOTH)) + line(BROWHEM, 4)
  + cord(88, 1) + cord(65, 0.95)
const HOOD = 'M-104,120 C-150,180 -160,400 -150,470 L150,470 C160,400 150,180 104,120Z'
const hoodBack = () => fill(HOOD, 'url(#ch)') + fill(HOOD, 'rgba(88,20,60,.45)') + line(HOOD, 4)

// ---- headgear, cape, weapons ------------------------------------------------------------------------
const headgear = (id?: string) => {
  if (id === 'band') return shape('M-108,118 C-60,142 60,142 108,118 L107,150 C60,172 -60,172 -107,150Z', '#c32534') + shape('M104,122 C130,130 150,160 158,206 L136,196 C130,174 118,156 104,148Z', '#a51c2b')
  if (id === 'circlet') return shape('M-106,132 C-60,154 60,154 106,132 L105,146 C60,168 -60,168 -105,146Z', '#e8b849', 4) + shape('M0,140 L13,158 L0,178 L-13,158Z', '#4aa3d8', 4)
  if (id === 'crown') return shape('M-100,104 L-112,18 L-66,56 L-40,4 L0,48 L40,4 L66,56 L112,18 L100,104 C60,126 -60,126 -100,104Z', '#f0bf4a') + fill('M-100,104 L-112,18 L-78,46 C-82,70 -80,94 -76,113Z', '#c48a2c') + '<circle cx="0" cy="88" r="9" fill="#c4303f"/><circle cx="-52" cy="83" r="7" fill="#4aa3d8"/><circle cx="52" cy="83" r="7" fill="#4aa3d8"/>'
  return ''
}
const CAPES: Record<string, [string, string, string]> = { cape_black: ['#22242f', '#3a4468', '#76839f'], cape_crimson: ['#9a2130', '#54121c', '#d9ab57'], cape_frost: ['#dfeaf5', '#8fb0d2', '#6b94c4'], cape_forest: ['#3f6b4a', '#24402f', '#c9b277'] }
const CAPE = 'M-196,430 C-250,520 -300,900 -372,1560 C-250,1630 -120,1600 0,1625 C120,1600 250,1630 372,1560 C300,900 250,520 196,430Z'
const cape = (id?: string) => { const c = id && CAPES[id]; return c ? fill(CAPE, c[1]) + inside(CAPE, line('M-372,1560 C-250,1630 -120,1600 0,1625 C120,1600 250,1630 372,1560', 44, c[2]) + fill('M196,430 L420,430 L400,1640 L300,1640 C290,1200 250,760 196,430Z', c[0]) + fill('M-196,430 L-260,640 C-300,960 -320,1300 -330,1640 L-290,1640 C-270,1200 -230,760 -196,430Z', c[0])) + line(CAPE, 4) + line('M-262,800 C-290,1100 -306,1360 -314,1590') + line('M258,800 C284,1100 300,1360 310,1592') : '' }
const BLADES: Record<string, [string, string, number, number]> = { dagger: ['#dfe6ee', '#6b4a2f', 250, 22], sword: ['#dfe6ee', '#6b4a2f', 520, 26], claymore: ['#d8596a', '#2b1a22', 620, 38], sword_gold: ['#ffd977', '#8a5a1f', 540, 30] }
/** Open outline: no line where the sleeve joins the shoulder. */
const SLEEVE_LINE = 'M156,416 C210,424 240,470 252,544 C268,660 288,790 302,918 C272,940 226,948 194,938 C192,840 184,710 172,590 C169,572 166,560 161,546'
/** Point down beside the leg, hilt at the hand. */
const blade = (id?: string) => { const b = id && BLADES[id]; if (!b) return ''; const [c, grip, len, w] = b
  return `<g transform="translate(246,1010) rotate(-9)">` + shape(`M${-w},52 L${-w},${len} L0,${len + 52} L${w},${len} L${w},52Z`, c, 4) + fill(`M${-w + 2},52 L${-w + 2},${len} L0,${len + 48} L0,52Z`, dark(c), 'opacity=".55"') + shape(`M${-w - 34},36 H${w + 34} V54 H${-w - 34}Z`, grip === '#8a5a1f' ? '#f0bf4a' : '#a8adb8', 4) + shape('M-10,-52 H10 V38 H-10Z', grip, 4) + '<circle cx="0" cy="-60" r="13" fill="#d9ab57" stroke="' + INK + '" stroke-width="4"/></g>' }

// ---- body -------------------------------------------------------------------------------------------
interface Cloth { base: string; shade: string; kind: 'thobe' | 'hoodie' | 'coat'; pants?: string; trim?: string; inner?: string }
const WEAR: Record<OutfitId, Cloth> = {
  thobe: { kind: 'thobe', base: '#fffcf4', shade: '#d2d1e4' },
  hoodie: { kind: 'hoodie', base: '#c3c6cf', shade: '#9298ab', pants: '#2c2e3a' },
  hunter: { kind: 'coat', base: '#34435f', shade: '#222c44', pants: '#2a2c38', trim: '#6f97d8', inner: '#c9ced9' },
  shadow: { kind: 'coat', base: '#2b3044', shade: '#1b1e2f', pants: '#20222c', trim: '#8d9ccb', inner: '#454c66' },
  captain: { kind: 'coat', base: '#2c2d3c', shade: '#1b1b28', pants: '#e4dfd2', trim: '#e0b04e', inner: '#8c2635' },
  monarch: { kind: 'coat', base: '#2d2549', shade: '#1b1530', pants: '#1a1726', trim: '#8f82ff', inner: '#4736b4' },
  sand: { kind: 'coat', base: '#d3b081', shade: '#a98357', pants: '#8f7455', trim: '#f3e2b8', inner: '#6e3a24' },
  crimson: { kind: 'coat', base: '#a32c3a', shade: '#74192a', pants: '#2a2229', trim: '#e3b866', inner: '#2f2228' },
  royal: { kind: 'coat', base: '#f6f3ea', shade: '#cfcede', pants: '#343a5c', trim: '#dcae52', inner: '#33539e' },
}
const NECK = 'M-48,318 L-52,410 L52,410 L48,318Z'
const neck = (l: Look) => fill(NECK, l.skin) + inside(NECK, fill('M-60,310 H60 V352 C40,376 -10,392 -60,396Z', mix(l.skin, '#a8452c', 0.34))) + line('M-48,318 L-52,410 M48,318 L52,410')
const shoes = (c: string, y = 0) => `<g transform="translate(0,${y})">` + both(shape('M52,1690 C50,1730 44,1762 48,1788 C80,1796 140,1796 168,1788 C176,1764 160,1730 142,1690Z', c) + fill('M54,1772 C90,1782 140,1782 168,1774 L168,1789 C140,1795 80,1795 49,1788Z', dark(c)) + line('M70,1724 C96,1712 118,1712 138,1722', 3)) + '</g>'
const ROBE = 'M-58,392 C-112,400 -172,414 -204,448 C-214,520 -200,640 -196,760 C-200,1000 -224,1400 -240,1694 C-120,1722 120,1722 240,1694 C224,1400 200,1000 196,760 C200,640 214,520 204,448 C172,414 112,400 58,392 C30,412 -30,412 -58,392Z'
function thobe(c: Cloth) {
  return shoes('#7a4a2e') + shape(ROBE, c.base) + inside(ROBE, fill('M-260,430 L-176,430 C-170,560 -160,680 -164,780 C-172,1080 -168,1400 -160,1740 L-260,1740Z', c.shade)
    + fill('M-196,600 C-150,640 -112,690 -92,770 C-128,730 -168,710 -200,706Z', c.shade) + fill('M196,590 C160,630 132,664 118,720 C146,690 172,676 200,668Z', c.shade)
    + fill('M-66,960 C-78,1240 -92,1480 -112,1740 L-34,1740 C-40,1480 -52,1220 -66,960Z', c.shade) + fill('M84,1080 C96,1320 104,1530 108,1740 L176,1740 C156,1500 122,1280 84,1080Z', c.shade) + fill('M20,1300 C24,1460 26,1600 24,1740 L50,1740 C46,1580 36,1440 20,1300Z', c.shade)
    + fill('M-60,410 C-20,440 30,440 66,404 L78,420 C40,462 -30,462 -80,424Z', c.shade))
    + line('M-66,960 C-74,1140 -80,1300 -90,1470') + line('M84,1080 C94,1240 100,1360 104,1480') + line('M-240,1666 C-120,1694 120,1694 240,1666', 2.5) + line('M-16,430 L-17,790 L3,812 L23,790 L23,430', 3)
    + [462, 545, 630, 715].map(y => `<circle cx="3" cy="${y}" r="8" fill="${c.base}" stroke="${INK}" stroke-width="3"/><path d="M-1,${y} H7" stroke="${INK}" stroke-width="2"/>`).join('')
    + line('M70,566 L162,560 L163,650 Q160,668 118,678 Q74,672 72,652Z', 3) + line('M70,592 L162,586', 3)
}
const COLLAR = 'M-64,402 C-70,384 -64,362 -54,352 C-34,380 -12,392 3,396 C18,392 38,380 56,352 C66,362 72,384 66,402 C44,424 22,432 3,434 C-16,432 -42,424 -64,402Z'
const collar = (c: Cloth) => shape(COLLAR, c.base, 4.5) + inside(COLLAR, fill('M-80,340 L-40,372 C-30,396 -24,420 -26,440 L-80,440Z', c.shade)) + line(COLLAR, 4.5) + line('M3,396 L3,432', 3)
const PANTS = 'M-172,860 C-176,1100 -166,1400 -156,1716 C-120,1728 -80,1728 -46,1716 C-34,1500 -18,1260 0,1040 C18,1260 34,1500 46,1716 C80,1728 120,1728 156,1716 C166,1400 176,1100 172,860Z'
const pants = (c: string) => shoes('#26242c') + shape(PANTS, c) + inside(PANTS, fill('M-180,860 L-130,860 C-136,1200 -128,1500 -120,1740 L-180,1740Z', dark(c)) + fill('M4,1040 C24,1240 40,1500 50,1740 L78,1740 C70,1500 50,1200 4,960Z', dark(c))) + line('M0,1040 C-2,980 -2,930 0,880')
const TORSO = 'M-62,392 C-116,402 -176,418 -206,452 C-216,540 -204,640 -196,740 C-194,820 -196,880 -192,950 C-120,972 120,972 192,950 C196,880 194,820 196,740 C204,640 216,540 206,452 C176,418 116,402 62,392Z'
const hoodie = (c: Cloth) => pants(c.pants!) + shape(TORSO, c.base) + inside(TORSO, fill('M-230,430 L-168,430 C-158,600 -166,760 -150,980 L-230,980Z', c.shade) + fill('M-190,620 C-140,660 -110,700 -96,760 C-130,730 -160,720 -196,716Z', c.shade) + fill('M194,620 C150,650 124,690 112,740 C140,716 170,704 196,700Z', c.shade))
  + shape('M-110,740 C-60,726 60,726 110,740 L146,880 C80,896 -80,896 -146,880Z', c.base, 4) + line('M-194,902 C-120,924 120,924 194,902', 3.5)
  + shape('M-120,418 C-140,380 -104,352 -60,350 C-46,392 -20,418 0,440 C20,418 46,392 60,350 C104,352 140,380 120,418 C90,466 40,486 0,490 C-40,486 -90,466 -120,418Z', c.base) + fill('M-117,416 C-134,382 -104,356 -64,354 C-70,396 -50,440 -20,484 C-60,474 -96,452 -117,416Z', c.shade)
  + line('M-34,478 C-38,530 -36,570 -38,610', 6, '#f4f2ee') + line('M34,478 C38,530 36,560 40,596', 6, '#f4f2ee')
const COAT_L = 'M-60,392 C-116,402 -176,418 -206,452 C-216,560 -196,700 -176,820 C-196,1060 -238,1260 -262,1440 C-190,1480 -110,1486 -52,1474 C-44,1240 -34,1000 -30,820 C-34,680 -46,520 -60,392Z'
const coat = (c: Cloth) => pants(c.pants!) + shape('M-66,392 L-46,392 Q0,430 46,392 L66,392 L70,860 H-70Z', c.inner!) + fill('M-66,392 L-46,392 Q-36,402 -22,408 C-34,560 -30,760 -26,858 L-70,858Z', dark(c.inner!))
  + both(shape(COAT_L, c.base) + inside(COAT_L, line('M-60,392 C-46,520 -34,680 -30,820 C-34,1000 -44,1240 -52,1474 C-110,1486 -190,1480 -262,1440', 26, c.trim))) + fill('M-204,456 C-214,560 -194,700 -174,820 C-194,1060 -236,1260 -258,1440 L-196,1466 C-168,1240 -146,1020 -146,830 C-150,690 -168,560 -170,430Z', c.shade)
  + fill('M112,900 C124,1100 140,1300 160,1470 L200,1462 C176,1260 142,1080 112,900Z', c.shade) + line(COAT_L, 4) + flip(line(COAT_L, 4)) + line('M112,900 C120,1040 130,1160 142,1280')
  + shape('M-180,800 C-100,826 100,826 180,800 L178,850 C100,876 -100,876 -178,850Z', '#4a3226') + shape('M-34,814 H34 V872 H-34Z', c.trim!, 4)
  + both(shape('M-60,388 C-84,400 -112,412 -128,430 C-118,480 -92,540 -54,580 C-54,510 -46,450 -34,410Z', c.base, 4.5) + line('M-120,434 C-110,478 -88,528 -60,562', 5, c.trim)) + both(shape('M150,420 C196,420 232,452 236,500 C206,512 176,506 156,486Z', c.trim!, 4.5))

// ---- arms (drawn on the viewer's right, mirrored for the other side) ------------------------------------
const SLEEVE = 'M156,416 C210,424 240,470 252,544 C268,660 288,790 302,918 C272,940 226,948 194,938 C192,840 184,710 172,590 L150,470Z'
const SLEEVE_IN = 'M150,470 L172,590 C184,710 192,840 194,938 L220,943 C216,830 206,710 190,600 C186,560 172,510 150,470Z'
const HAND = 'M212,936 C206,966 203,990 207,1014 C209,1036 215,1053 223,1061 C230,1066 236,1063 238,1056 C242,1070 252,1072 257,1062 C265,1067 271,1060 272,1049 C281,1046 285,1030 287,1004 C290,976 289,954 286,930Z'
const FIST = 'M210,936 C200,964 198,1000 212,1022 C232,1040 266,1038 282,1018 C294,996 292,960 284,930Z'
function arm(c: Cloth, l: Look, side: 'near' | 'far') {
  const armed = side === 'near' && !!l.weapon, sh = mix(l.skin, '#a8452c', 0.34), hand = armed ? FIST : HAND
  const cuff = c.kind === 'coat' ? inside(SLEEVE, line('M190,910 C230,922 274,912 306,892', 46, c.trim)) : ''
  return (armed ? blade(l.weapon) : '') + shape(hand, l.skin, 4.5) + inside(hand, fill('M200,920 H300 V962 C260,972 230,972 200,966Z', sh) + fill('M200,930 L222,950 C214,990 216,1030 236,1070 L196,1070Z', sh)) + line(hand, 4.5)
    + (armed ? line('M206,966 C226,974 256,974 288,962 M208,990 C230,998 260,998 288,984 M214,1012 C234,1020 258,1020 280,1006', 3) : line('M233,1008 C233,1026 235,1042 238,1056 M253,1006 C254,1026 256,1046 257,1062 M270,1004 C271,1020 272,1036 272,1049', 2.5) + shape('M213,958 C199,974 191,998 195,1019 C204,1026 217,1010 227,990', l.skin))
    + fill(SLEEVE, c.base) + cuff + fill(SLEEVE_IN, c.shade) + inside(SLEEVE, fill('M270,650 C250,690 226,716 192,730 C224,716 246,690 256,644Z', c.shade) + fill('M286,770 C262,808 232,828 196,836 C230,820 256,796 272,760Z', c.shade) + (side === 'near' ? fill('M150,470 C196,520 218,660 236,960 L190,960 L150,600Z', c.shade) : '')) + line(SLEEVE_LINE, 4)
    + line(c.kind === 'hoodie' ? 'M196,896 C230,906 272,898 298,880' : 'M196,900 C230,910 272,902 298,884', c.kind === 'hoodie' ? 4 : 3) + line('M258,648 C246,684 230,706 208,720', 2.5)
}
const UP = 'M150,416 C196,418 236,434 262,452 C262,400 266,350 272,296 C306,306 356,304 390,290 C404,390 404,480 384,548 C366,600 306,600 262,584 C226,574 192,584 168,612Z'
const UPFIST = 'M288,302 C276,270 272,236 286,214 C306,196 352,194 374,210 C390,232 388,268 378,300Z'
const cheer = (c: Cloth, l: Look) => { const sh = mix(l.skin, '#a8452c', 0.34)
  return shape(UPFIST, l.skin, 4.5) + inside(UPFIST, fill('M270,276 H400 V310 H270Z', sh)) + line(UPFIST, 4.5) + line('M308,204 C305,220 305,232 308,244 M331,200 C329,216 329,230 331,244 M354,203 C354,218 354,230 353,242', 3) + shape('M284,250 C304,240 338,240 356,250 C360,266 340,274 322,272 C306,272 292,272 284,266Z', l.skin, 4)
    + shape(UP, c.base) + (c.kind === 'coat' ? inside(UP, line('M266,322 C306,334 356,332 398,318', 44, c.trim)) : '') + inside(UP, fill('M168,612 C192,584 226,574 262,584 C306,600 366,600 384,548 C340,566 290,560 262,542 C228,532 196,552 168,612Z', c.shade) + fill('M262,452 C284,470 304,480 330,482 C304,500 276,496 258,484Z', c.shade)) + line('M156,416 C196,418 236,434 262,452 C262,400 266,350 272,296 C306,306 356,304 390,290 C404,390 404,480 384,548 C366,600 306,600 262,584 C226,574 192,584 172,606', 4) + line('M262,452 C270,470 282,482 300,488') + line('M270,330 C306,342 356,340 394,326', 3) }

// ---- layers -----------------------------------------------------------------------------------------
export function drawLayer(k: Layer, l: Look): string {
  n = 0 // the same look must give the same text
  const c = WEAR[l.outfit]
  l = { ...l, skin: mix(l.skin, '#ffcf9a', 0.22) } // film light
  const art = {
    back: () => cape(l.cape) + (l.shemagh ? hoodBack() : ''),
    body: () => (c.kind === 'coat' ? '' : neck(l)) + (c.kind === 'thobe' ? thobe(c) + collar(c) : c.kind === 'hoodie' ? hoodie(c) : neck(l) + coat(c)),
    far: () => arm(c, l, 'far'),
    near: () => flip(arm(c, l, 'near')),
    cheer: () => flip(cheer(c, l)),
    head: () => face(l) + (l.shemagh ? both(fill('M-97,140 L-80,140 C-78,170 -82,200 -89,232 L-97,214Z', HAIR)) : hair()) + (l.glasses ? specs() : '') + (l.shemagh ? shemagh() : headgear(l.head)),
    blink: () => both(fill('M14,240 C20,206 40,200 54,201 C68,203 76,214 80,234 C70,256 26,258 14,240Z', l.skin) + line('M18,234 C32,246 56,246 73,232', 5) + line('M27,201 Q45,192 65,202', 2.5)) + (l.glasses ? specs() : ''),
    joy: () => both(fill('M14,240 C20,206 40,200 54,201 C68,203 76,214 80,234 C70,256 26,258 14,240Z', l.skin) + line('M19,240 C30,218 58,216 73,236', 6)) + fill('M-40,308 C-14,316 16,316 42,306 C38,340 20,350 0,350 C-20,350 -36,338 -40,308Z', '#7c2a26', `stroke="${INK}" stroke-width="4"`) + fill('M-34,312 C-12,319 14,319 37,310 C34,322 32,325 30,327 C10,333 -12,333 -28,327Z', '#fffdf7') + fill(MOUSTACHE, HAIR) + (l.glasses ? specs() : ''),
  }[k]()
  return art && `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${BOX.x} ${BOX.y} ${BOX.w} ${BOX.h}" stroke-linecap="round" stroke-linejoin="round">${defs()}${art}</svg>`
}
