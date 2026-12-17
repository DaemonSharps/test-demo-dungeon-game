/* Local SVG → canvas → GIF. Only a single frame is rasterized at a time. */
;(function () {
  'use strict'
  const $ = id => document.getElementById(id)
  const serialize = new XMLSerializer()
  const waitForPaint = () => new Promise(resolve => setTimeout(resolve, 0))

  function svgAt(scene, project, i, side, transparent) {
    const pose = Motion.sample(project, i)
    const {svg} = Rig.render(scene, project, i, pose, side, transparent)
    return serialize.serializeToString(svg)
  }

  function rasterizer(scene, project, size, transparent) {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = size
    const ctx = canvas.getContext('2d', {willReadFrequently:true})
    if (!ctx) throw Error('Canvas unavailable')
    ctx.imageSmoothingQuality = 'high'
    return async i => {
      const markup = svgAt(scene, project, i, size * 2, transparent)
      const url = URL.createObjectURL(new Blob([markup], {type:'image/svg+xml;charset=utf-8'}))
      try {
        const image = new Image()
        await new Promise((resolve,reject) => {
          image.onload = resolve
          image.onerror = () => reject(Error('SVG decode failed at frame ' + i))
          image.src = url
        })
        ctx.clearRect(0,0,size,size)
        ctx.drawImage(image, 0,0,size,size)
        return ctx.getImageData(0,0,size,size).data
      } finally {
        URL.revokeObjectURL(url)
      }
    }
  }

  globalThis.installExport = function ({getProject, sceneFor, stopPlayback, getFrame}) {
    const dialog = $('gifDialog')
    if (dialog.dataset.wired) return
    dialog.dataset.wired = 'true'
    const bar = dialog.querySelector('progress')
    const result = $('result')
    const thumbnail = new Image()
    thumbnail.alt = 'Предпросмотр GIF'
    thumbnail.style.cssText = 'display:block;width:100%;height:auto;border-radius:inherit'
    $('sample').replaceChildren(thumbnail)
    let project, index, active, lastURL

    function mode(id, message='') {
      for (const key of ['exportOptions','running','finished']) $(key).hidden = key !== id
      $('message').textContent = message
    }
    function release() {
      if (lastURL) URL.revokeObjectURL(lastURL)
      lastURL = null
      result.removeAttribute('href')
    }
    function settings() {
      const transparent = $('alpha').checked
      return { ...project,
        bg:transparent ? 'transparent' : (project.bg === 'transparent' ? '#ecdfd7' : project.bg) }
    }
    function preview() {
      const p = settings(), size = Number($('size').value)
      const transparent = p.bg === 'transparent'
      const seconds = (p.count / p.fps).toLocaleString('ru', {maximumFractionDigits:2})
      $('specs').textContent = size + ' × ' + size + ' · ' + p.fps + ' к/с · ' + seconds + ' с'
      $('sample').classList.toggle('check',transparent)
      const xml = svgAt(sceneFor(p.id), p, index, 256, transparent)
      thumbnail.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(xml)
    }
    function open() {
      if (dialog.open) return
      stopPlayback()
      project = Motion.plain(getProject())
      index = Motion.limit(Math.floor(getFrame()), 0, project.count-1)
      release()
      const name = project.title.replace(/[\\/:*?"<>|\x00-\x1f]/g,'-').trim().replace(/\.gif$/i,'').replace(/[. ]+$/,'')
      result.download = (name || project.id) + '.gif'
      $('filename').textContent = result.download
      $('alpha').checked = project.bg === 'transparent'
      $('loopGif').checked = project.loop
      mode('exportOptions')
      dialog.showModal()
      preview()
    }
    async function render() {
      if (active || !dialog.open) return
      release()
      const job = active = {}
      const p = settings(), size = Number($('size').value)
      const transparent = p.bg === 'transparent'
      const samples = Math.min(8,p.count)
      mode('running')
      bar.value = 0
      $('pct').textContent = 'Подбор палитры…'
      try {
        const pixels = rasterizer(sceneFor(p.id), p, size, transparent)
        const writer = new GifWriter(size,size,{loop:$('loopGif').checked,transparent})
        await waitForPaint()
        for (let i=0; i<samples; i++) {
          if (job !== active) return
          const rgba = await pixels(Math.floor((i+.5)*p.count/samples))
          if (job !== active) return
          writer.sample(rgba)
          bar.value = (i+1)/(p.count+samples)
        }
        let elapsed = 0, lastPaint = performance.now()
        for (let i=0; i<p.count; i++) {
          if (job !== active) return
          const rgba = await pixels(i)
          if (job !== active) return
          // GIF delays use centiseconds. Round timestamps, not individual delays.
          const until = Math.round((i+1)*100/p.fps)
          writer.addFrame(rgba,until-elapsed)
          elapsed = until
          bar.value = (samples+i+1)/(p.count+samples)
          $('pct').textContent = 'Кадр ' + (i+1) + ' из ' + p.count
          if (performance.now()-lastPaint > 32) {
            await waitForPaint()
            lastPaint = performance.now()
          }
        }
        if (job !== active) return
        const blob = writer.finish()
        result.href = lastURL = URL.createObjectURL(blob)
        thumbnail.src = lastURL
        const mb = (blob.size / 1048576).toLocaleString('ru',{maximumFractionDigits:2})
        mode('finished','Готово · ' + mb + ' МБ. Если загрузка не началась, нажмите «Скачать GIF».')
        result.click()
      } catch (error) {
        if (job !== active) return
        console.error('GIF export', error)
        mode('exportOptions','Не удалось создать GIF. Уменьшите размер или длительность и повторите попытку.')
      } finally {
        if (job === active) active = null
      }
    }

    $('export').addEventListener('click',open)
    $('render').addEventListener('click',render)
    for (const id of ['size','alpha']) $(id).addEventListener('change',preview)
    $('cancel').addEventListener('click',()=>{
      active = null
      mode('exportOptions','Экспорт отменён. Проект сохранён в редакторе.')
    })
    $('closeGif').addEventListener('click',()=>{active=null;dialog.close()})
    dialog.addEventListener('cancel',()=>{ active = null })
    dialog.addEventListener('close',()=>{ if (!dialog.open) active = null })
  }
})()
