'use client'

import { useEffect, useRef, useState } from 'react'
import { AmbientLight, ACESFilmicToneMapping, Box3, Color, DirectionalLight, Mesh, MeshStandardMaterial, PerspectiveCamera, Raycaster, Scene, Vector2, Vector3, WebGLRenderer } from 'three'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { muscles, type Muscle } from '../engines/learning'

const modelUrl = '/api/anatomy/ecorche.glb'
const families: readonly [RegExp,Muscle][] = [
  [/pectoralis/,'chest'], [/deltoid|supraspinatus|infraspinatus|subscapularis|teres minor/,'shoulders'],
  [/biceps brachii|brachialis/,'biceps'], [/triceps brachii|anconeus/,'triceps'],
  [/brachioradialis|pronator|supinator|flexor carpi|extensor carpi/,'forearms'],
  [/rectus abdominis|transvers[eu]s abdominis/,'abs'], [/\b(?:external|internal)\s+oblique\b|oblique.*abdom|abdom.*oblique/,'obliques'],
  [/quadriceps|vastus|rectus femoris/,'quads'], [/gastrocnemius|soleus|plantaris/,'calves'],
  [/trapezius/,'traps'], [/latissimus/,'lats'], [/multifidus|quadratus lumborum|erector spinae/,'lowerBack'],
  [/gluteus/,'glutes'], [/biceps femoris|semimembranosus|semitendinosus/,'hamstrings'],
  [/adductor|gracilis/,'adductors'],
]
const deepPattern = /pectoralis minor|transvers[eu]s abdominis|internal oblique|oblique.*internal|multifidus|quadratus lumborum|psoas|iliacus|soleus|supraspinatus|infraspinatus|subscapularis|teres minor|gluteus minimus|piriformis|obturator|gemellus|interosse|rotatores|tibialis posterior|flexor digitorum profundus|brachialis/i
type Layer = 'Muscles' | 'Deep muscles'
type Part = {id:string; name:string; kind:'muscle'|'bone'; deep:boolean; group?:Muscle}
function highlightedMaterial(base: MeshStandardMaterial) {
  const material = base.clone()
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
        float shade = clamp(dot(diffuseColor.rgb, vec3(0.2126,0.7152,0.0722)),0.03,1.0);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.025,0.72,0.50) * (0.46 + shade * 0.54),0.84);
      `
    ).replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
        float rim = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 2.6);
        totalEmissiveRadiance += vec3(0.012, 0.36, 0.28) * rim;
      `
    )
  }
  material.customProgramCacheKey = () => 'anatomy-selection-teal'
  return material
}

type AnatomyView = {selected?:Muscle|null; part:Part|null; layer:Layer; hidden:string[]}

export default function MuscleViewer({selected,onSelect,preview = false,selectionRevision = 0}:{selected?:Muscle|null;onSelect?:(muscle:Muscle|null)=>void;preview?:boolean;selectionRevision?:number}) {
  const viewport = useRef<HTMLDivElement>(null)
  const updateModel = useRef<((view:AnatomyView)=>void) | null>(null)
  const changeView = useRef<((back:boolean)=>void) | null>(null)
  const orbit = useRef<OrbitControls | null>(null)
  const [paused,setPaused] = useState(false)
  const [layer,setLayer] = useState<Layer>('Muscles')
  const revision = useRef(selectionRevision)
  const [picked,setPicked] = useState<{part:Part;revision:number}|null>(null)
  const part = picked?.revision === selectionRevision ? picked.part : null
  const [hidden,setHidden] = useState<string[]>([])
  const [attempt,setAttempt] = useState(0)
  const [status,setStatus] = useState<'loading'|'ready'|'failed'>('loading')

  useEffect(() => { revision.current = selectionRevision },[selectionRevision])

  useEffect(() => {
    const container = viewport.current
    if (!container) return
    let renderer: WebGLRenderer
    try {
      renderer = new WebGLRenderer({antialias:true})
    } catch {
      queueMicrotask(() => setStatus('failed'))
      return
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio,3))
    renderer.toneMapping = ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.04
    const canvas = renderer.domElement
    canvas.setAttribute('aria-label',preview ? 'Rotating 3D muscular system. Drag to rotate.' : '3D anatomy. Drag to rotate. Select muscles using the buttons below or by tapping the model.')
    container.appendChild(canvas)
    const scene = new Scene()
    scene.background = new Color(preview ? '#141810' : '#0b1017')
    const camera = new PerspectiveCamera(36,1,.01,30)
    const controls = new OrbitControls(camera,canvas)
    orbit.current = controls
    controls.enableZoom = !preview
    controls.autoRotateSpeed = .85
    controls.enablePan = false
    scene.add(new AmbientLight('#f8e7df',.8))
    const key = new DirectionalLight('#fff4e9',2.8)
    key.position.set(2.5,3.5,4)
    const fill = new DirectionalLight('#dee8ff',.85)
    fill.position.set(-3,1,2)
    const rim = new DirectionalLight('#fff5ea',1.65)
    rim.position.set(0,3,-4)
    scene.add(key,fill,rim)

    const pointer = new Vector2()
    const ray = new Raycaster()
    const pickable: Mesh[] = []
    const parts = new Map<Mesh,Part>()
    const fallback = new MeshStandardMaterial({color:'#a6554d',roughness:.58})
    const highlights = new Map<MeshStandardMaterial,MeshStandardMaterial>()
    const baseMaterials = new Map<Mesh,MeshStandardMaterial>()
    const originals = new Set<MeshStandardMaterial>()
    const draw = () => renderer.render(scene,camera)
    const resize = () => {
      const {clientWidth:width,clientHeight:height} = container
      if (!width || !height) return
      renderer.setSize(width,height)
      camera.aspect = width / height
      camera.updateProjectionMatrix()
      draw()
    }
    const observer = new ResizeObserver(resize)
    observer.observe(container)
    controls.addEventListener('change',draw)
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
    let disposed = false
    let start: {x:number;y:number;id:number} | null = null

    function onDown(event:PointerEvent) {
      if (event.isPrimary && event.button === 0) start = {x:event.clientX,y:event.clientY,id:event.pointerId}
      else start = null
    }
    function onUp(event:PointerEvent) {
      const down = start
      start = null
      if (!down || down.id !== event.pointerId || Math.hypot(event.clientX-down.x,event.clientY-down.y) > 6) return
      const rect = canvas.getBoundingClientRect()
      pointer.set((event.clientX-rect.left)/rect.width*2-1,1-(event.clientY-rect.top)/rect.height*2)
      ray.setFromCamera(pointer,camera)
      const hit = ray.intersectObjects(pickable,false).find(candidate => candidate.object.visible)?.object
      const structure = hit instanceof Mesh ? parts.get(hit) : undefined
      if (structure?.kind === 'bone') return
      setPicked(structure ? {part:structure,revision:revision.current} : null)
      onSelect?.(structure?.group ?? null)
    }
    function clearPointer() { start = null }
    if (!preview) {
      canvas.addEventListener('pointerdown',onDown)
      canvas.addEventListener('pointerup',onUp)
      canvas.addEventListener('pointercancel',clearPointer)
    }
    loader.loadAsync(modelUrl).then(({scene:model}) => {
      if (disposed) {
        model.traverse(node => { if (node instanceof Mesh) node.geometry.dispose() })
        return
      }
      const bounds = new Box3()
      model.updateMatrixWorld(true)
      model.traverse(node => {
        if (!(node instanceof Mesh)) return
        const supplied = Array.isArray(node.material) ? node.material : [node.material]
        for (const material of supplied) originals.add(material)
        let owner: import("three").Object3D = node
        while (!owner.userData.layer && owner.parent && owner.parent !== model) owner = owner.parent
        const anatomicalLayer = owner.userData.layer
        const kind = anatomicalLayer === 'skeleton' ? 'bone' : /muscles/.test(anatomicalLayer) ? 'muscle' : null
        const name = owner.userData.name
        if ((kind !== 'muscle' && kind !== 'bone') || typeof name !== 'string') {
          node.visible = false
          return
        }
        const group = kind === 'muscle' ? families.find(([pattern]) => pattern.test(name.toLowerCase()))?.[1] : undefined
        parts.set(node,{id:owner.uuid,name,kind,deep:kind === 'muscle' && (anatomicalLayer === 'deep muscles' || deepPattern.test(name)),group})
        const authored = supplied[0]
        baseMaterials.set(node, authored instanceof MeshStandardMaterial ? authored : fallback)
        pickable.push(node)
        bounds.expandByObject(node)
      })
      if (bounds.isEmpty() || !pickable.some(mesh => parts.get(mesh)?.deep)) throw Error('Anatomy layers are missing')
      scene.add(model)
      const center = bounds.getCenter(new Vector3())
      const size = bounds.getSize(new Vector3())
      camera.near = Math.max(size.y * .003,.0001)
      camera.far = size.length() * 20
      camera.updateProjectionMatrix()
      controls.target.copy(center)
      controls.minDistance = size.y * .22
      controls.maxDistance = size.length() * 6
      changeView.current = back => {
        const distance = Math.max(size.y,size.x / camera.aspect) * 1.62 + size.z * .5
        camera.position.copy(center).add(new Vector3(0,0,back ? -distance : distance))
        controls.update()
        draw()
      }
      updateModel.current = view => {
        const peeled = new Set(view.hidden)
        for (const [mesh,structure] of parts) {
          mesh.visible = !peeled.has(structure.id) && (view.layer === 'Muscles' || structure.kind === 'bone' || structure.deep)
          const emphasized = view.part ? view.part.id === structure.id : !!view.selected && structure.group === view.selected
          const base = baseMaterials.get(mesh) ?? fallback
          if (!emphasized) {
            mesh.material = base

          } else {
            let highlight = highlights.get(base)
            if (!highlight) {
              highlight = highlightedMaterial(base)
              highlights.set(base,highlight)
            }
            mesh.material = highlight
          }
        }
        draw()
      }
      resize()
      changeView.current(false)
      resize()
      setStatus('ready')
    }).catch(error => {
      if (disposed) return
      console.error('COACH anatomy loading failed', error)
      setStatus('failed')
    })

    return () => {
      disposed = true
      updateModel.current = null
      changeView.current = null
      observer.disconnect()
      orbit.current = null
      controls.dispose()
      canvas.removeEventListener('pointerdown',onDown)
      canvas.removeEventListener('pointerup',onUp)
      canvas.removeEventListener('pointercancel',clearPointer)
      scene.traverse(node => {if (node instanceof Mesh) node.geometry.dispose()})
      for (const material of [fallback,...highlights.values(),...originals]) material.dispose()
      renderer.dispose()
      canvas.remove()
    }
  },[onSelect,attempt,preview])

  useEffect(() => {
    updateModel.current?.({selected, part:part?.group && part.group !== selected ? null : part, layer, hidden})
  },[selected,part,layer,hidden,status])

  useEffect(() => {
    const controls = orbit.current
    const element = viewport.current
    if (!preview || status !== 'ready' || paused || !controls || !element) return
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let frame = 0
    let previous = 0
    let visible = false
    const observer = new IntersectionObserver(([entry]) => {visible = entry.isIntersecting})
    observer.observe(element)
    const tick = (now: number) => {
      controls.autoRotate = visible && !document.hidden && !reducedMotion.matches
      if (controls.autoRotate) controls.update(previous ? Math.min((now - previous) / 1000,.05) : 0)
      previous = now
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => {
      observer.disconnect()
      cancelAnimationFrame(frame)
      controls.autoRotate = false
    }
  },[preview,status,paused])

  if (preview) return <div className="hero-viewer">
    <div className="viewer-canvas" ref={viewport} aria-busy={status === 'loading'}>
      {status === 'loading' && <p role="status">Loading 3D anatomy…</p>}
      {status === 'failed' && <p role="status">The 3D model could not load.</p>}
    </div>
    {status === 'ready' && <button className="secondary hero-rotation" type="button" onClick={() => setPaused(value => !value)}>{paused ? 'Resume rotation' : 'Pause rotation'}</button>}
    {status === 'failed' && <button className="secondary hero-rotation" type="button" onClick={() => {setStatus('loading');setAttempt(value => value + 1)}}>Retry 3D model</button>}
  </div>

  return <div className="viewer-shell">
    <div className="map-toggle" aria-label="Anatomy layer">
      {(['Muscles','Deep muscles'] as const).map(option => <button key={option} type="button" className="secondary"
        aria-pressed={layer === option} onClick={() => {setPicked(null);setLayer(option)}}>{option}</button>)}
    </div>
    <div className="viewer-canvas" ref={viewport} aria-busy={status === 'loading'}>
      {status === 'ready' && (part || selected) && <div className="viewer-selection" role="status"><span>Selected</span><strong>{part?.name ?? (selected && muscles[selected])}</strong></div>}
      {status !== 'ready' && <p role="status">{status === 'failed' ? '3D could not load. Choose a muscle below or switch to the 2D map.' : 'Loading 3D anatomy…'}</p>}
    </div>
    {status === 'failed' && <button type="button" className="secondary" onClick={() => {setStatus('loading');setAttempt(value => value + 1)}}>Retry 3D model</button>}
    <div className="viewer-tools">
      <button type="button" className="secondary" disabled={status !== 'ready'} onClick={() => changeView.current?.(false)}>Front</button>
      <button type="button" className="secondary" disabled={status !== 'ready'} onClick={() => changeView.current?.(true)}>Back</button>
      <span>Drag to rotate · Scroll or pinch to zoom</span>
    </div>
    <div className="viewer-tools" aria-label="Layer exploration">
      <button type="button" className="secondary" disabled={!part || hidden.includes(part.id)} onClick={() => {if (part) setHidden([...hidden,part.id]);setPicked(null)}}>Hide selected</button>
      <button type="button" className="secondary" disabled={!hidden.length} onClick={() => setHidden(hidden.slice(0,-1))}>Undo hide</button>
      <button type="button" className="secondary" disabled={!hidden.length} onClick={() => setHidden([])}>Restore all</button>
    </div>
  </div>
}


