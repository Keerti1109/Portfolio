import {
  LoadingManager,
  TextureLoader,
  SRGBColorSpace,
  EquirectangularReflectionMapping,
  Mesh,
  type MeshStandardMaterial,
  type Group,
} from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { projects } from '../../data/projects'
import { read, update } from '../../store/experienceStore'

// Keep mipmaps for movement. A small, bounded contrast boost from the next
// coarser level keeps the original eye and cloth detail legible at small sizes.
function focusIllustration(material: MeshStandardMaterial) {
  if (!material.map) return
  material.map.anisotropy = 4
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `vec3 paint = texture2D(map, vMapUv, -0.35).rgb;
       vec2 texels = vMapUv * vec2(textureSize(map, 0));
       float footprint = max(length(dFdx(texels)), length(dFdy(texels)));
       vec3 soft = textureLod(map, vMapUv, 1.0 + log2(max(1.0, footprint))).rgb;
       vec3 contrast = clamp((paint-soft)*0.28, -0.24*paint, vec3(0.055));
       diffuseColor.rgb *= paint + contrast;`,
    )
  }
}

export async function loadAssets(onModel: (model: Group) => void) {
  const manager = new LoadingManager()
  manager.onProgress = (_, loaded, total) =>
    update({ progress: Math.max(read().progress, 8 + Math.round((loaded / total) * 76)) })
  const loader = new TextureLoader(manager)
  const image = async (url: string) => {
    const t = await loader.loadAsync(url)
    t.colorSpace = SRGBColorSpace
    t.anisotropy = 4
    return t
  }
  const model = new GLTFLoader(manager).loadAsync(import.meta.env.BASE_URL + 'models/kirti.glb').then((gltf) => {
    // The two poses and three canvases share the same embedded texture.
    gltf.scene.traverse((part) => {
      if (!(part instanceof Mesh)) return
      const m = part.material as MeshStandardMaterial
      if (m.name === 'hair') {
        m.roughness = 0.39
        m.envMapIntensity = 0.93
      }
      if (m.name === 'skin') {
        m.roughness = 0.585
        m.envMapIntensity = 0.96
      }
      if (m.name === 'wool') {
        m.roughness = 0.87
        m.envMapIntensity = 0.8
      }
      focusIllustration(m)
    })
    onModel(gltf.scene)
    return gltf.scene
  })
  const [avatar, studio, prints] = await Promise.all([
    model,
    image(import.meta.env.BASE_URL + 'textures/studio.webp'),
    Promise.all(projects.map((_, i) => image(import.meta.env.BASE_URL + 'textures/' + i + '.webp'))),
  ])
  studio.mapping = EquirectangularReflectionMapping
  return { avatar, studio, prints }
}
export type Assets = Awaited<ReturnType<typeof loadAssets>>
