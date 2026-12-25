import { readFileSync, writeFileSync } from 'node:fs'
import { launch, parseArgs, waitFor } from './cdp.mjs'

// Start Vite first (default port 5199). Options: --quality low|balanced|high, --night, --shots <dir>, --looks a,b, --port, --url,
// --dump <json> (save the furnished plan and exit), --plan <json> (draw that plan: decoration differs between versions, so compare them on one plan).
// The camera moves via OrbitControls so adaptive resolution participates.
const args = parseArgs()
const url = args.url ?? `http://localhost:${args.port ?? 5199}/3d`
const browser = await launch({ width: 1920, height: 1080 })
try {
  await browser.send('Page.addScriptToEvaluateOnNewDocument', { source: `localStorage.setItem('my-home:quality', ${JSON.stringify(args.quality ?? 'high')})` })
  await browser.send('Page.navigate', { url })
  if (!await waitFor(browser, 'window.__myhomeLookThumbs')) throw Error('Start Vite first: ' + url)
  console.log(await browser.evaluate(`(async()=>{
    const h=window.__myhomeLookThumbs
    await h.setup()
    if (${!!args.night}) h.sandbox.time=22
    const gl=window.__myhomeStage.renderer.getContext()
    return [gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL), gl.drawingBufferWidth,gl.drawingBufferHeight]
  })()`))
  if (typeof args.dump === 'string') {
    writeFileSync(args.dump, await browser.evaluate('JSON.stringify(window.__myhomeLookThumbs.plan())') as string)
  }
  if (typeof args.plan === 'string') {
    await browser.evaluate(`(async()=>{
      const { replacePlan } = await import('/src/store.ts')
      replacePlan(${readFileSync(args.plan, 'utf8')})
      await window.__myhomeLookThumbs.redraw(4000)
    })()`)
  }
  const ids = await browser.evaluate('window.__myhomeLookThumbs.ids') as string[]
  const looks = args.dump ? [] : typeof args.looks === 'string' ? args.looks.split(',') : ids
  for (const look of looks) {
    if (!ids.includes(look)) throw Error('Unknown look ' + look)
    const before = Date.now()
    await browser.evaluate(`window.__myhomeLookThumbs.pickLook(${JSON.stringify(look)}).catch(console.error); true`)
    if (!await waitFor(browser, `window.__myhomeLookThumbs.sandbox.look===${JSON.stringify(look)}`, 180000)) throw Error('Look failed to load')
    const ready = 'new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true))))'
    await browser.evaluate(ready).catch((error: Error) => {
      if (!error.message.includes('Runtime.evaluate 超时')) throw error
      return browser.evaluate(ready)
    })
    console.log(look, 'switch (ms)', Date.now() - before)
    if (typeof args.shots === 'string') {
      await browser.evaluate('window.__myhomeLookThumbs.redraw(450)')
      const shot = await browser.send('Page.captureScreenshot', {format: 'jpeg', quality: 88})
      writeFileSync(args.shots + '/my-home-' + look + '.jpg', Buffer.from(shot.result.data, 'base64'))
    }
    console.log(look, await browser.evaluate(`(async()=>{
      const s=window.__myhomeStage
      await new Promise(resolve => setTimeout(resolve, 1500))
      function checkFrame() {
        s.render()
        const gl=s.renderer.getContext(), pixel=new Uint8Array(4)
        let peak=0
        for(let i=1;i<=5;i++) {
          gl.readPixels(gl.drawingBufferWidth*i/6, gl.drawingBufferHeight/2, 1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
          peak=Math.max(peak,pixel[0],pixel[1],pixel[2])
        }
        if(peak<8) throw new Error('Blank frame')
        return peak
      }
      checkFrame()
      const target=s.sun.target.position.clone()
      const times=[], frame=()=>new Promise(requestAnimationFrame)
      const start=await frame()
      let t=start
      const draw=s.render
      s.render=()=>{
        draw()
        const now=performance.now()
        if(now-start>2400) times.push(now)
      }
      while(t-start<6500){
        const a=(t-start)*0.00035
        s.camera.position.copy(target).add({x:650*Math.cos(a), y:590,z:650*Math.sin(a)})
        t=await frame()
      }
      s.render=draw
      if(times.length<2) throw new Error('Not enough rendered frames')
      const peak=checkFrame()
      const gaps=times.slice(1).map((x,i)=>x-times[i]).sort((a,b)=>a-b)
      // One full frame including every pass: independent of machine load, unlike fps.
      // Shadows only redraw when something changed; keep them out of the count.
      const info=s.renderer.info
      s.renderer.shadowMap.needsUpdate=false
      info.autoReset=false
      info.reset()
      s.render()
      const {calls,triangles}=info.render
      info.autoReset=true
      return {calls,triangles,fps:1000*gaps.length/(times.at(-1)-times[0]),p95:gaps[Math.floor(gaps.length*.95)],ratio:s.renderer.getPixelRatio(),rendered:times.length,peak}
    })()`))
  }
} finally {
  await browser.send('Browser.close').catch(() => {})
  await browser.close()
}
