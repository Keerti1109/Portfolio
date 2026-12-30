import { useFrame } from '@react-three/fiber'
import { Color, MathUtils, Vector3, Vector4, type Group } from 'three'
import { useRef, useMemo } from 'react'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { RigidBody, CuboidCollider, type RapierRigidBody } from '@react-three/rapier'
import type { Layout } from '../Scene/layout'
import type { Assets } from '../Scene/assets'
import { ABOUT, projects } from '../../data/projects'
import { Kirti } from '../Scene/Kirti'
import type { Rig } from '../../animations/claw'
import { fx } from '../../hooks/useAudio'
import { reduced } from '../../hooks/useResponsive'
import { read, free } from '../../store/experienceStore'
import type { MeshStandardMaterial } from 'three'

// Continuous chrome trim follows the rounded silhouette on all six faces.
function enamel(
  signal: Vector4,
  seat: boolean,
  rig: Rig,
  scale: number,
  tint: Color,
  shadow: Vector3,
): MeshStandardMaterial['onBeforeCompile'] {
  return (shader) => {
    shader.uniforms.uPrize = { value: signal }
    shader.uniforms.uHands = { value: rig.planted }
    shader.uniforms.uBody = { value: scale }
    shader.uniforms.uTint = { value: tint }
    shader.uniforms.uShade = { value: shadow }
    shader.vertexShader =
      'varying vec3 vPrize;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvPrize=position;')
    shader.fragmentShader =
      'uniform vec4 uPrize; uniform vec2 uHands; uniform float uBody; uniform vec3 uTint, uShade; varying vec3 vPrize;\n' +
      shader.fragmentShader
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <map_fragment>',
        `
  #include <map_fragment>
  vec2 edgeUV = abs(fract(vMapUv * vec2(3.,1.)) - .5);
  vec2 edge = max(edgeUV - .385, 0.);
  float trim = smoothstep(.058,.066,length(edge));
  float seam = smoothstep(.051,.058,length(edge)) * (1.-trim);
  diffuseColor.rgb *= (1.-.45*seam)*(.78+.22*smoothstep(0.,.32,vMapUv.y));
  diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.68,.68,.65),trim);
 `,
      )
      .replace(
        '#include <metalnessmap_fragment>',
        `
  #include <metalnessmap_fragment>
  metalnessFactor = mix(metalnessFactor,.91,trim);
 `,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `
      #include <roughnessmap_fragment>
      roughnessFactor=mix(roughnessFactor,.19,trim);
    `,
      )
      .replace(
        '#include <opaque_fragment>',
        `
      // Soft reflected strip on enamel and chrome, confined to the print.
      float scan = abs(vPrize.x + .27*vPrize.y - uPrize.y);
      float beam = 1.-smoothstep(.0,.135,scan);
      float rim = smoothstep(.044,.07,length(edge));
      float top=smoothstep(.46,.5,vPrize.y);
      float shade=length((vPrize.xz-uShade.xy)*vec2(${seat ? '1.87' : '1.'},1.));
      outgoingLight *= 1.-.23*top*uShade.z*(1.-smoothstep(.04,.62,shade));
      outgoingLight += uTint * trim * .105 * smoothstep(.12,.52,abs(vPrize.x)) * (1.-top);
      outgoingLight += uPrize.x * (vec3(.28,.37,.14)*rim + vec3(.12)*beam*(.42+rim));
      outgoingLight *= (1.-uPrize.z) * (.83+.17*smoothstep(-.5,-.21,vPrize.y));
      ${
        seat
          ? `
        vec2 p=(vPrize.xz-vec2(uPrize.w,.5))*vec2(1.87,1.)/uBody;
        float under=1.-smoothstep(.16,.57,length(p+vec2(0.,.46)));
        vec2 palm=vec2(abs(p.x)-.54,p.y+.30);
        float press=mix(uHands.x,uHands.y,step(0.,p.x));
        float hands=press*(1.-smoothstep(.036,.20,length(palm*vec2(1.4,1.))));
        float legs=1.-smoothstep(.028,.19,abs(abs(p.x)-.14));
        outgoingLight *= 1.-(.48*under+.46*hands)*top;
        outgoingLight *= 1.-.19*legs*smoothstep(.015,.42,vPrize.y)*smoothstep(.45,.5,vPrize.z);
      `
          : ''
      }
      #include <opaque_fragment>
    `,
      )
  }
}

function printGeometry() {
  const g = new RoundedBoxGeometry(1, 1, 1, 5, 0.095)
  const uv = g.attributes.uv,
    faceSize = uv.count / 6
  for (let i = 0; i < uv.count; i++) {
    const face = Math.floor(i / faceSize)
    uv.setX(i, ([1, 1, 2, 2, 0, 0][face] + 0.004 + 0.992 * uv.getX(i)) / 3)
  }
  return g
}
export function Cubes({
  layout,
  assets,
  bodies,
  rig,
}: {
  layout: Layout
  assets: Assets
  bodies: (RapierRigidBody | null)[]
  rig: Rig
}) {
  const print = useMemo(printGeometry, [])
  const { s, slots, seatedScale } = layout
  const seat = useRef<Group>(null!)
  const prints = useMemo(
    () =>
      slots.map((_, i) => {
        const signal = new Vector4(0, -1, 0, 0)
        const shadow = new Vector3()
        // Sample the adjacent print palette for a low-cost bounce on the bevel.
        let nearest = i,
          distance = Infinity
        for (let k = 0; k < slots.length; k++) {
          const d = Math.hypot(slots[i].x - slots[k].x, slots[i].z - slots[k].z)
          if (k !== i && d < distance) {
            distance = d
            nearest = k
          }
        }
        return {
          signal,
          shadow,
          compile: enamel(signal, i === ABOUT, rig, seatedScale, new Color(projects[nearest].color), shadow),
        }
      }),
    [slots, rig, seatedScale],
  )
  useFrame((_, dt) => {
    seat.current.position.y = rig.seatDrop
    const { phase, target } = read()
    const active = free(phase) ? target : -1
    const instant = reduced()
    for (let i = 0; i < prints.length; i++) {
      const f = prints[i].signal
      const { x, z, base } = slots[i]
      prints[i].shadow.set(
        (rig.x - x) / s / (i === ABOUT ? 1.87 : 1),
        (rig.z - z) / s,
        i === rig.held ? 0.94 : 1 - MathUtils.smoothstep((rig.y - base) / s, 1.23, 3),
      )
      f.x = instant ? Number(i === active) : MathUtils.damp(f.x, i === active ? 1 : 0, 14, dt)
      f.y = i !== active || instant ? -1 : Math.min(1, f.y + dt * 2.1)
      f.z = i === rig.held ? 0 : rig.focus * 0.18
      f.w = (rig.seatOffset * seatedScale) / 1.87
    }
  })
  return slots.map(({ x, z, yaw, base, roll }, i) => (
    <RigidBody
      key={i}
      ref={(b) => {
        bodies[i] = b
      }}
      colliders={false}
      canSleep
      restitution={0.115}
      friction={0.96}
      angularDamping={3.15}
      linearDamping={1.34}
      position={[x, base + s * 0.56, z]}
      rotation={[0, yaw, roll]}
      onContactForce={({ totalForceMagnitude }) => {
        if (read().ready && read().sound && totalForceMagnitude > 108) fx('bump')
      }}
    >
      <CuboidCollider
        rotation={[roll * 0.19, 0, -roll * 0.49]}
        args={[s * (i === ABOUT ? 0.918 : 0.477), s * 0.495, s * 0.477]}
      />
      <group scale={s} ref={i === ABOUT ? seat : undefined}>
        <mesh
          scale-x={i === ABOUT ? 1.87 : 1}
          geometry={print}
          castShadow
          receiveShadow
          userData={{ project: i }}
        >
          <meshStandardMaterial
            metalness={0.23}
            roughness={0.275}
            map={assets.prints[i]}
            envMapIntensity={0.87}
            onBeforeCompile={prints[i].compile}
            customProgramCacheKey={() => (i === ABOUT ? 'seat' : 'enamel')}
          />
        </mesh>
        {i === ABOUT && (
          <>
            {/* Align the seat and the backs of the knees with the cube's upper front edge. */}
            <group scale={seatedScale} position={[0, 0.5 - 1.744 * seatedScale, 0.5 - 0.51 * seatedScale]}>
              <Kirti model={assets.avatar} seated rig={rig} />
            </group>
          </>
        )}
      </group>
    </RigidBody>
  ))
}
