// SVG uses painter's order. Split only the ancestor groups needed to interleave
// parts. Reusing the actual part nodes preserves edits, clip paths and bindings.
;(function (api) {
  'use strict'
  const layouts = new WeakMap()

  function layout(nodes,levels) {
    // Limit changes to the common character group. Effects before and after the
    // character, the camera, and the optional horizontal mirror stay untouched.
    let root = nodes[0].parentNode
    while (!root.contains(nodes[nodes.length - 1])) root = root.parentNode
    const branches = new Set()
    const original = new Map()
    nodes.forEach((node,i)=>{
      original.set(node, {auto:levels[i]})
      for (let p=node.parentNode; p!==root && !branches.has(p); p=p.parentNode) branches.add(p)
    })
    // Keep resources and untagged children in their own slots. A layer travels
    // with its whole chain of transforms, including masks and group opacity.
    const slots = []
    function visit(parent, path) {
      for (let child=parent.firstChild; child; child=child.nextSibling) {
        if (branches.has(child)) {
          visit(child, path.concat(child))
          continue
        }
        const item = {node:child, path}
        if (original.has(child)) {
          const marker = child.nextSibling
          if (marker?.nodeType===8 && marker.data==='end-part') {
            item.marker = marker
            child = marker
          }
          original.get(item.node).item = item
          slots.push(null)
        } else slots.push(item)
      }
    }
    visit(root, [])
    return {root,original,slots}
  }

  function paint({root,original,slots}, ordered) {
    const fragment = root.ownerDocument.createDocumentFragment()
    const parents = [fragment]
    let previous = [], next = 0
    for (const slot of slots) {
      const {node,path,marker} = slot || original.get(ordered[next++].node).item
      // Adjacent parts in one original branch retain their common wrapper.
      let same = 0
      while (same<path.length && path[same]===previous[same]) same++
      parents.length = same+1
      for (let i=same; i<path.length; i++) {
        const shell = path[i].cloneNode(false)
        parents[i].appendChild(shell)
        parents.push(shell)
      }
      const holder = parents[path.length]
      holder.appendChild(node)
      if (marker) holder.appendChild(marker)
      previous = path
    }
    root.replaceChildren(fragment)
  }

  function levelsFor(nodes,inserted){
    const levels=[]
    let z=0
    for(let i=0;i<nodes.length;i++){
      if(inserted?.test(nodes[i].getAttribute('data-part')))continue
      const step=10/(i-levels.length+1)
      while(levels.length<i)levels.push(+(z+=step).toFixed(3))
      levels.push(z=Math.round((z+step)/10)*10)
    }
    while(levels.length<nodes.length)levels.push(z+=10)
    return levels
  }

  function apply(svg, overrides, inserted) {
    const nodes = Array.from(svg.querySelectorAll('g[data-part]'))
    let state = layouts.get(svg)
    if (state && (state.original.size!==nodes.length || !svg.contains(state.root) ||
        nodes.some(node=>!state.original.has(node)))) {
      layouts.delete(svg)
      state = null
    }
    const levels=state?null:levelsFor(nodes,inserted)
    const ordered = nodes.map((node,i)=>{
      const id = node.getAttribute('data-part')
      const auto = state ? state.original.get(node).auto : levels[i]
      const value = overrides && Object.hasOwn(overrides,id) ? overrides[id] : undefined
      return {id,auto,z:Number.isFinite(value) ? value : auto,node}
    })
    if (!overrides && !state) return ordered
    ordered.sort((a,b)=>a.z-b.z || a.auto-b.auto)
    if (ordered.some((item,i)=>item.node!==nodes[i])) {
      if (!state) {
        state = layout(nodes,levels)
        layouts.set(svg,state)
      }
      paint(state,ordered)
    }
    return ordered
  }
  api.Depth = {apply}
})(globalThis)
