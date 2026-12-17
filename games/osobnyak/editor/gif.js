/* Local GIF89a encoder. Feed optional palette samples, then full RGBA frames. */
;(function (root) {
  'use strict'
  const bin = (r, g, b) => ((r & 252) << 10) | ((g & 252) << 4) | (b >>> 2)
  const slots = 1 << 18

  // Use one palette across the clip so static colors don't pulse. Average the
  // true sample colors in 6-bit bins, then split the highest-variance region.
  function addSamples(h, rgba, transparent) {
    for (let i = 0; i < rgba.length; i += 4) {
      if (transparent && rgba[i+3] < 128) continue
      const r = rgba[i], g = rgba[i+1], b = rgba[i+2], k = bin(r,g,b)
      h.n[k]++
      h.r[k] += r
      h.g[k] += g
      h.b[k] += b
    }
  }

  function box(points) {
    let w = 0, r = 0, g = 0, b = 0, rr = 0, gg = 0, bb = 0
    for (const p of points) {
      w += p.w
      r += p.w*p.r; rr += p.w*p.r*p.r
      g += p.w*p.g; gg += p.w*p.g*p.g
      b += p.w*p.b; bb += p.w*p.b*p.b
    }
    const vr = 3*(rr-r*r/w), vg = 4*(gg-g*g/w), vb = 2*(bb-b*b/w)
    return {
      points, r:r/w, g:g/w, b:b/w,
      channel: vr >= vg && vr >= vb ? 'r' : vg >= vb ? 'g' : 'b',
      score: points.length > 1 ? Math.max(vr,vg,vb) : 0
    }
  }

  function nearest(rgb, end, r, g, b) {
    let best = Infinity, at = 0
    for (let j = 0; j < end; j += 3) {
      const dr = r-rgb[j], dg = g-rgb[j+1], db = b-rgb[j+2]
      const d = 3*dr*dr + 4*dg*dg + 2*db*db
      if (d < best) {
        best = d
        at = j
        if (!d) break
      }
    }
    return at/3
  }

  function quantize(h, sampled, transparent) {
    const points = []
    for (let k=0; k<slots; ++k) {
      const n = h.n[k]
      if (n) points.push({k, r:h.r[k]/n, g:h.g[k]/n, b:h.b[k]/n, w:n**0.7})
    }
    const boxes = points.length ? [box(points)] : []
    const capacity = transparent ? 255 : 256
    // With no lookahead, leave room for colors absent from the first pose.
    const limit = sampled ? capacity : capacity-32
    while (boxes.length < limit) {
      let j=0
      for (let i=1; i<boxes.length; i++) if (boxes[i].score > boxes[j].score) j=i
      const src = boxes[j]
      if (!src || !src.score) break
      const lo = [], hi = [], key = src.channel
      for (const p of src.points) (p[key]<src[key] ? lo : hi).push(p)
      if (!lo.length || !hi.length) {src.score=0; continue}
      boxes[j] = box(lo)
      boxes.push(box(hi))
    }
    // Reserve entry 255 for transparent pixels when enabled.
    const rgb = new Uint8Array(768)
    let end=0
    for (const p of boxes) {
      rgb[end++] = Math.round(p.r)
      rgb[end++] = Math.round(p.g)
      rgb[end++] = Math.round(p.b)
    }
    // Refine boundaries between nearby shades without per-frame dithering.
    if (points.length > boxes.length) {
      for (let pass=0; pass<2; ++pass) {
        const sums = new Float64Array(768), weight = new Float64Array(256)
        for (const p of points) {
          const i = nearest(rgb, end, p.r,p.g,p.b)
          sums[i*3] += p.w*p.r
          sums[i*3+1] += p.w*p.g
          sums[i*3+2] += p.w*p.b
          weight[i] += p.w
        }
        for (let j=0; j<end; ++j) {
          const w=weight[Math.floor(j/3)]
          if (w) rgb[j] = Math.round(sums[j]/w)
        }
      }
    }
    if (!sampled || !end) {
      const steps = capacity-end/3 >= 221 ? 6 : 3
      for (let i=0; i<steps**3; i++) {
        for (let c=0; c<3; c++) rgb[end++] = Math.round(Math.floor(i/steps**c)%steps*255/(steps-1))
      }
      for (const v of [255,201,81, 255,230,149, 231,147,55, 171,82,42, 255,251,220]) rgb[end++]=v
    }
    const lookup = new Int16Array(slots).fill(-1)
    for (const p of points) lookup[p.k] = nearest(rgb,end,p.r,p.g,p.b)
    return {rgb, end, lookup}
  }

  // The key of a phrase is (prefix code, next color). Only assigned entries
  // are cleared, avoiding a full dictionary sweep every 3838 phrases.
  class LZW {
    constructor(width,height) {
      this.dict = new Uint16Array(1 << 20)
      this.keys = new Uint32Array(4096)
      this.out = new Uint8Array(width*height*2+32)
      this.next=258
    }
    reset() {
      for (let i=258; i<this.next; ++i) this.dict[this.keys[i]]=0
      this.next=258
      this.bits=9
    }
    emit(code) {
      this.buf |= code << this.count
      this.count += this.bits
      while (this.count >= 8) {
        this.out[this.pos++] = this.buf & 255
        this.buf >>>= 8
        this.count -= 8
        if (this.pos-this.block === 256) {
          this.out[this.block]=255
          this.block=this.pos++
        }
      }
      if (this.bits<12 && this.next === (1 << this.bits)) ++this.bits
    }
    pack(pixels, stride, x0, y0, x1, y1) {
      this.reset()
      this.buf=this.count=this.block=0
      this.pos=1
      this.emit(256)
      let prefix=pixels[y0*stride+x0]
      for (let y=y0; y<=y1; ++y) {
        const last=y*stride+x1
        for (let i=y*stride+x0+(y===y0 ? 1:0); i<=last; ++i) {
          const color=pixels[i], key=(prefix<<8)|color, code=this.dict[key]
          if (code) {prefix=code; continue}
          this.emit(prefix)
          if (this.next<4096) {
            this.keys[this.next]=key
            this.dict[key]=this.next++
          } else {
            this.emit(256)
            this.reset()
          }
          prefix=color
        }
      }
      this.emit(prefix)
      this.emit(257)
      if (this.count) this.out[this.pos++]=this.buf & 255
      this.out[this.block]=this.pos-this.block-1
      if (this.pos>this.block+1) this.out[this.pos++]=0
      return this.out.slice(0,this.pos)
    }
  }

  const word = n => [n & 255,n >>> 8]
  const ascii = s => Array.from(s,c=>c.charCodeAt(0))

  class GifWriter {
    constructor(width,height,{loop=true,transparent=false}={}) {
      if (![width,height].every(n=>Number.isInteger(n) && n>0 && n<=65535)) throw new RangeError('Invalid GIF dimensions')
      this.width=width
      this.height=height
      this.transparent=transparent
      this.loop=loop
      this.h={n:new Uint32Array(slots),r:new Float64Array(slots),g:new Float64Array(slots),b:new Float64Array(slots)}
      this.sampled=false
      this.pixels=new Uint8Array(width*height)
      this.lzw=new LZW(width,height)
      this.blocks=[]
    }
    validate(rgba) {
      if (!this.blocks) throw new Error('Already finished')
      if (rgba.length!==this.width*this.height*4) throw new RangeError('Expected width × height × 4 bytes')
    }
    sample(rgba) {
      this.validate(rgba)
      if (!this.h) throw new Error('Sample before adding frames')
      addSamples(this.h, rgba, this.transparent)
      this.sampled=true
    }
    addFrame(rgba,delayCs) {
      this.validate(rgba)
      if (!Number.isInteger(delayCs) || delayCs<1 || delayCs>65535) throw new RangeError('Expected integer delay in centiseconds')
      const w=this.width, h=this.height, alpha=this.transparent, first=!this.blocks.length
      if (first) {
        addSamples(this.h,rgba,alpha)
        this.palette=quantize(this.h,this.sampled,alpha)
        this.h=null
        this.blocks.push(Uint8Array.from([...ascii('GIF89a'),...word(w),...word(h),247,alpha?255:0,0]),this.palette.rgb)
        if (this.loop) this.blocks.push(Uint8Array.from([33,255,11,...ascii('NETSCAPE2.0'),3,1,0,0,0]))
      }
      const pixels=this.pixels, {rgb,lookup,end}=this.palette
      let x0=w, y0=h, x1=-1, y1=-1, i=0
      for (let y=0; y<h; y++) {
        let left=w,right=-1
        for (let x=0; x<w; x++,i++) {
          const ofs=i*4
          let code=255
          if (!alpha || rgba[ofs+3]>=128) {
            const r=rgba[ofs],g=rgba[ofs+1],b=rgba[ofs+2],k=bin(r,g,b)
            code=lookup[k]
            if (code<0) code=lookup[k]=nearest(rgb,end,r,g,b)
          }
          if (alpha ? code!==255 : code!==pixels[i]) {
            if (x<left) left=x
            right=x
          }
          pixels[i]=code
        }
        if (right>=left) {
          if (left<x0) x0=left
          if (right>x1) x1=right
          if (y<y0) y0=y
          y1=y
        }
      }
      if (first) {x0=y0=0; x1=w-1; y1=h-1}
      if (x1<x0) x0=x1=y0=y1=0
      // Opaque frames patch the last canvas. Alpha frames clear their entire
      // drawn rectangle before the next frame to avoid trails.
      this.blocks.push(Uint8Array.from([33,249,4,alpha?9:4,...word(delayCs),alpha?255:0,0,
        44,...word(x0),...word(y0),...word(x1-x0+1),...word(y1-y0+1),0,8]))
      this.blocks.push(this.lzw.pack(pixels,w,x0,y0,x1,y1))
    }
    finish() {
      if (!this.blocks || !this.blocks.length) throw new Error('No frames')
      this.blocks.push(Uint8Array.of(59))
      const blob=new Blob(this.blocks,{type:'image/gif'})
      this.blocks=this.lzw=this.palette=this.pixels=null
      return blob
    }
  }
  root.GifWriter=GifWriter
})(globalThis)
