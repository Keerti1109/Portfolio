import { MathUtils } from 'three'
import { between, createPosture, rhythm } from './posture'
import { ABOUT } from '../data/projects'
import type { Character } from '../experience/Scene/rigging'
import { read, free } from '../store/experienceStore'
import type { Rig } from './claw'
import { entry, landing, step } from './loader'

export type CharacterState =
  | 'IDLE'
  | 'LOOK_AROUND'
  | 'TRACK_POINTER'
  | 'TRACK_CLAW'
  | 'WAVE'
  | 'SMILE'
  | 'SURPRISED'
  | 'DUCK'
  | 'CELEBRATE'
  | 'HOLD_ON'
  | 'POINT'
  | 'LAND'
  | 'RETURN_TO_IDLE'
  | 'SHRUG'
  | 'COMPLETE'
  | 'TILT'

export const personality = {
  blinkMin: 3,
  blinkMax: 6,
  blinkDuration: 0.175,
  lookAfter: 2.6,
  headYaw: 0.43,
  headPitch: 0.29,
  eyes: 23,
  head: 7.4,
  body: 4.3,
  blend: 10,
  wave: 1.55,
  nod: 0.96,
  cheer: 1.32,
  brace: 1.26,
  completion: 2.35,
  point: 1.35,
  seatShift: 0.51,
  breath: 0.012,
  reachInward: 0.58,
}
const cfg = personality
const { damp, clamp, randFloat } = MathUtils
const pulse = (t: number, end: number) =>
  step(t, 0, Math.min(0.26, end * 0.33)) * (1 - step(t, end * 0.65, end))
const unit = (x: number) => clamp(x, -1, 1)

// Discrete events choose one gesture. Persistent attention and the small
// additive channels continue underneath it without restarting the gesture.
export function performanceController(c: Character, rig?: Rig, preview = false) {
  let time = 0,
    idle = 0,
    nextBlink = randFloat(cfg.blinkMin, cfg.blinkMax),
    nextLook = between(rhythm.glance),
    lookStart = -5,
    glance = 0,
    nextGesture = between(rhythm.gesture),
    double = false
  let gesture: CharacterState = 'IDLE',
    start = 0,
    duration = 0,
    weight = 0
  let wave = 0,
    smile = 0,
    duck = 0,
    brace = 0,
    cheer = 0,
    point = 0,
    nod = 0,
    surprise = 0
  let previous = read(),
    hovered = false,
    lastHello = -5,
    lastMove = -1
  let variant = 0,
    hello = 0,
    priority = 0,
    shrug = 0,
    tiltWeight = 0,
    reward = 0,
    totalVisits = 0
  let arrived = read().ready && !!rig,
    finished = false,
    progress = 0
  const seed = Math.random() * 6
  const { doll, chest, neck, head, left, right, face } = c
  const posture = createPosture(c, !!rig)
  let attentionX = 0,
    attentionY = 0,
    curious = 0,
    watch = 0
  const loader = !rig && !preview
  const play = (name: CharacterState, seconds: number, rank = 1) => {
    if (time - start < duration && rank < priority) return
    if (gesture === name && time - start < duration * 0.68) return
    priority = rank
    gesture = name
    start = time
    duration = seconds
    idle = 0
  }
  function animate(dt: number, px: number, py: number, reduced: boolean) {
    const state = read()
    if (reduced) {
      for (const bone of c.joints) bone.rotation.set(0, 0, 0)
      left.shoulder.position.copy(left.rest)
      right.shoulder.position.copy(right.rest)
      head.rotation.set(0, 0, 0)
      if (rig) {
        rig.character = 'IDLE'
        rig.planted.set(0, 0)
      }
      face.value.set(0, 0, 0, 0)
      face.apply()
      doll.position.set(0, 0, 0)
      if (rig) doll.position.x = rig.seatOffset
      previous = state
      arrived = state.ready
      return
    }
    time += dt
    idle += dt
    const { phase, target, panel } = state
    const busy = !free(phase) && phase !== 'RESETTING'
    const focus = rig && (busy || (phase === 'AIMING' && (!rig.pointerAim || rig.overPrize)))
    const close = rig && target === ABOUT && busy
    const distance = rig
      ? Math.hypot(rig.x - rig.headWorld.x, rig.z - rig.headWorld.z, Math.max(0, rig.y - 1.21 - rig.headY))
      : 99
    const closingSpeed = rig
      ? ((rig.headWorld.x - rig.x) * rig.lastX + (rig.headWorld.z - rig.z) * rig.lastZ) /
        Math.max(distance, 0.1)
      : 0
    const approach =
      rig && rig.held < 0 && !panel ? 1 - step(distance, 0.7, 2.44 + 0.44 * step(closingSpeed, 0, 7)) : 0
    const nearby = distance < 1.85
    const descending =
      phase === 'OPENING' || phase === 'GRABBING' || (phase === 'DESCENDING' && rig && rig.elapsed > 0.28)
    const reach = phase === 'DESCENDING' || phase === 'OPENING' || phase === 'GRABBING'
    if (rig) {
      if (rig.pointerTime !== lastMove) {
        lastMove = rig.pointerTime
        if (lastMove > 0) {
          if (idle > 1.1 || watch === 0) watch = time + randFloat(1.25, 2.64)
          idle = 0
        } else idle = cfg.lookAfter
      }
      if (state.ready && !arrived) {
        arrived = true
        if (state.phase === 'IDLE') play('WAVE', cfg.wave)
      }
      if (state.complete && !previous.complete) play('COMPLETE', cfg.completion, 5)
      else if (state.showProfile && !previous.showProfile)
        play(++totalVisits % 2 ? 'WAVE' : 'TILT', cfg.wave, 4)
      else if (rig.shakeAge < 0.1 && state.shake !== previous.shake) play('HOLD_ON', cfg.brace, 5)
      else if (panel === 'contact' && previous.panel !== 'contact') play('POINT', cfg.point, 5)
      else if (phase !== previous.phase && phase === 'DESCENDING' && (target === ABOUT || nearby))
        play('SURPRISED', 0.52, 5)
      else if (phase !== previous.phase && phase === 'LIFTING') {
        if (rig.held < 0) play('SHRUG', 1.22, 5)
        else if (close) play('WAVE', cfg.wave, 5)
        else {
          variant = (variant + 1) % 3
          play('CELEBRATE', cfg.cheer, 5)
        }
      } else if (phase !== previous.phase && phase === 'IDLE' && previous.phase === 'RESETTING')
        play('SMILE', cfg.nod, 3)
      else if (rig.hover && !hovered && time - lastHello > 4 && time > start + duration * 0.7) {
        hello = (hello + 1) % 3
        play(hello === 1 ? 'TILT' : hello === 2 ? 'WAVE' : 'SMILE', hello === 2 ? cfg.wave : cfg.nod, 2)
        lastHello = time
      }
      if (gesture === 'HOLD_ON' && time - start >= duration) play('SMILE', 0.92, 2)
      hovered = rig.hover
    } else if (preview && !arrived) {
      arrived = true
      play('WAVE', cfg.wave)
    } else if (loader) {
      if (state.progress === 100 && !finished) {
        finished = true
        play('POINT', cfg.point)
      } else if (!finished && state.progress - progress >= 22) {
        progress = state.progress
        play('SMILE', cfg.nod)
      }
    }
    previous = state
    if (idle > nextGesture && !busy && !panel && !state.entering) {
      nextGesture = between(rhythm.gesture)
      play(Math.random() > 0.55 ? 'SMILE' : 'LOOK_AROUND', 1.8)
      nextLook = time
    }
    if (time >= nextLook) {
      glance = randFloat(-0.86, 0.9)
      curious = randFloat(-0.37, 0.65)
      lookStart = time
      nextLook = time + between(rhythm.glance)
    }
    const look = pulse(time - lookStart, 2.1)
    const age = time - start
    if (age > duration && gesture !== 'IDLE') gesture = 'RETURN_TO_IDLE'
    if (age > duration + 0.45) gesture = 'IDLE'
    weight = pulse(age, duration || 1)
    const action = (name: CharacterState) => (gesture === name ? weight : 0)
    const inFlight = state.entering
    const flying = inFlight ? landing(entry.time) : 0
    const crouch = inFlight ? pulse(entry.time, entry.bend + 0.095) : 0
    const impact = inFlight && rig ? pulse(entry.time - entry.impact + 0.12, 0.55) : 0
    const avoid = (close && reach) || (nearby && descending)
    posture.advance(
      time,
      dt,
      !!rig && state.ready && !busy && !panel && !state.showProfile && brace < 0.025 && phase !== 'RESETTING',
    )
    const blend = 1 - Math.exp(-dt * (avoid ? 17 : cfg.blend))
    const armsFree = !avoid && !inFlight && !reach
    shrug += (action('SHRUG') - shrug) * blend
    reward += ((armsFree ? action('COMPLETE') : 0) - reward) * blend
    tiltWeight += (action('TILT') - tiltWeight) * blend
    wave += ((armsFree ? action('WAVE') : 0) - wave) * blend
    cheer += ((armsFree ? action('CELEBRATE') : 0) - cheer) * blend
    point += ((armsFree ? action('POINT') : 0) - point) * blend
    brace += (action('HOLD_ON') - brace) * blend
    nod += (action('SMILE') - nod) * blend
    surprise += (action('SURPRISED') - surprise) * blend
    duck += ((avoid && descending ? 1 : 0) - duck) * blend
    smile += (Math.max(wave, cheer, nod, tiltWeight, reward, point * 0.7) - shrug * 0.46 - smile) * blend

    // Screen-space gaze is resolved from the character's projected head.
    // In positive Y the eyes lead upward, with the neck lagging behind.
    let x = 0.1 + look * glance,
      y = 0.035 + curious * look
    if (rig) {
      const speed = Math.hypot(rig.lastX, rig.lastZ)
      if (avoid || (approach > 0.52 && !hovered)) {
        x = unit((rig.x - rig.headWorld.x) * 0.65)
        y = unit((rig.y - rig.headY - 0.23) * 0.79)
      } else if (panel === 'contact') {
        x = 0.72
        y = -0.81
      } else if (state.showProfile || hovered) {
        x = 0.04
        y = 0.015
      } else if (rig.held >= 0) {
        x = unit((rig.hold.x - rig.headWorld.x) * 0.38)
        y = unit((rig.hold.y - rig.headY) * 0.7)
      } else if (busy || speed > 0.52 || (phase === 'AIMING' && !rig.pointerAim)) {
        x = unit((rig.x - rig.headWorld.x) * 0.37)
        y = unit((rig.y - rig.headY - 0.51) * 0.58)
      } else if (rig.overPrize && idle < 3.2) {
        x = unit((rig.x - rig.headWorld.x) * 0.37)
        y = -0.62
      } else if (time < watch && lastMove > 0) {
        x = unit((rig.pointer.x - rig.headScreen.x) * 1.16)
        y = unit((rig.pointer.y - rig.headScreen.y) * 1.32)
      } else if (rig.propAge < 1.05 || (look && glance > 0.4)) {
        x = 0.84
        y = -0.53
      }
    } else if (loader) {
      if (!finished && time < 1.1) {
        x = -0.75 + 0.94 * step(time, 0.1, 0.86)
        y = 0.18
      } else if (!finished || age < cfg.point) {
        x = finished ? 0.52 : (progress / 100 - 0.5) * 1.3
        y = -0.8
      } else if (px || py) {
        x = px
        y = py
      }
    } else {
      x = 0.15 * look * glance
      y = 0
    }
    const direct =
      avoid || point > 0.1 ? 0 : Math.max(wave, smile * 0.68) * (cheer > 0.05 ? step(age, 0.31, 0.99) : 1)
    x *= 1 - direct
    y *= 1 - direct
    if (inFlight) {
      x = -0.75 * flying
      y = -0.9 * flying
    }
    const blinkAge = (time - nextBlink) / cfg.blinkDuration
    const blink = blinkAge < 0 ? 0 : 1 - step(Math.abs(blinkAge - 0.43), 0.06, 0.53)
    if (blinkAge >= 1) {
      double = !double && Math.random() < 0.14
      nextBlink = time + (double ? 0.102 : randFloat(cfg.blinkMin, cfg.blinkMax))
    }
    face.value.set(
      damp(face.value.x, x * 1.8, cfg.eyes, dt),
      damp(face.value.y, -y * 0.95, cfg.eyes, dt),
      blink,
      smile,
    )
    face.apply()

    const breath = Math.sin(1.76 * time + 0.43 * Math.sin(0.75 * time) + seed)
    const sway = Math.sin(0.83 * time + seed) * (0.22 + 0.78 * look)
    const shake = brace * (Math.sin(17 * age) * 0.51 - (rig?.force ?? 0) * 2.25)
    const dip =
      0.28 * duck +
      0.225 * impact +
      0.13 * crouch +
      0.082 * brace +
      0.094 * shrug +
      0.095 * (variant === 2 ? cheer : 0)
    const tilt = 0.038 * sway + 0.055 * look + 0.045 * wave - 0.065 * nod + 0.115 * tiltWeight - 0.16 * shrug
    attentionX = damp(attentionX, x, 13, dt)
    attentionY = damp(attentionY, y, 13, dt)
    const lean = Math.sign(attentionX) * Math.max(0, Math.abs(attentionX) - 0.32)
    const bend = dip + cfg.breath * breath - 0.085 * surprise - 0.06 * cheer - 0.046 * flying + posture.tilt
    const roll = -0.053 * lean + posture.bias - 0.16 * duck - 0.08 * point - 0.052 * approach + 0.098 * shake
    c.pelvis.rotation.z = posture.bias * 0.18
    c.spine.rotation.set(damp(c.spine.rotation.x, 0.55 * bend, 12, dt), 0.042 * lean, 0.42 * roll)
    c.upper.rotation.set(
      damp(c.upper.rotation.x, 0.31 * bend, 12, dt),
      damp(c.upper.rotation.y, 0.075 * lean, cfg.body, dt),
      0.36 * roll,
    )
    chest.rotation.set(
      0.14 * bend,
      damp(chest.rotation.y, 0.059 * lean, cfg.body, dt),
      damp(chest.rotation.z, 0.22 * roll, 8, dt),
    )
    neck.rotation.set(
      damp(neck.rotation.x, -0.048 * attentionY, 5, dt),
      damp(neck.rotation.y, 0.056 * attentionX, 5, dt),
      0.013 * sway,
    )
    head.rotation.set(
      damp(
        head.rotation.x,
        -cfg.headPitch * attentionY +
          0.12 * nod +
          0.16 * cheer * Math.sin(age * 6.4) +
          0.11 * duck -
          0.07 * surprise,
        cfg.head,
        dt,
      ),
      damp(head.rotation.y, cfg.headYaw * attentionX, cfg.head, dt),
      damp(head.rotation.z, tilt + 0.06 * shake, 6, dt),
    )
    posture.hair(dt, roll)
    doll.position.set(rig?.seatOffset || 0, rig ? -0.022 * impact : -0.085 * crouch, 0)
    const beat = Math.sin(age * 12.6)

    for (let side = -1; side <= 1; side += 2) {
      const l = side < 0 ? left : right
      const raise = Math.max(
        reward * (0.94 + 0.055 * Math.sin(age * 8 + side)),
        cheer * (variant === 0 ? 0.8 : variant === 1 && side > 0 ? 0.94 : 0),
        side > 0 ? wave : 0,
      )
      const signal = side > 0 ? Math.max(point, 0.45 * shrug * step(age, 0.33, 0.72)) : 0
      const hold = Math.max(brace, duck * 0.53, shrug * 0.48)
      const hand = raise * (0.075 + 0.19 * beat)
      const wristBeat = Math.sin(age * 12.6 - 0.44 * side)
      l.shoulder.rotation.set(
        -0.11 * raise + 0.09 * hold - 0.08 * flying,
        rig && side < 0 ? cfg.reachInward * raise : 0,
        side *
          (0.78 * raise + 0.49 * signal + 0.35 * hold + 0.32 * flying + cfg.breath * breath + 0.047 * look),
      )
      l.shoulder.position.y = l.rest.y + 0.043 * shrug + 0.038 * surprise
      l.elbow.rotation.set(
        -1.53 * raise + 0.37 * signal + 0.5 * hold + 0.17 * flying,
        0,
        side * (-1.64 * raise + hand + 0.91 * signal + 0.35 * hold + 0.42 * flying + 0.012 * sway),
        'ZXY',
      )
      l.wrist.rotation.set(
        -0.22 * raise + 0.22 * hold,
        0,
        side * (0.03 * raise + 0.36 * wristBeat * raise + 0.18 * signal + 0.022 * sway),
      )
      l.fingers.rotation.x = 0.12 * raise * beat - 0.22 * hold + 0.044 * look
      if (rig) {
        l.hip.rotation.x = -0.035 * cheer
        posture.legs(
          dt,
          side,
          0.19 * cheer +
            0.13 * reward +
            0.18 * flying +
            impact * (side > 0 ? 0.33 : 0.25) +
            brace * (0.095 + 0.097 * Math.sin(age * 11 + side)),
        )
      } else {
        const tuck = state.entering ? step(entry.time, entry.apex, entry.handoff) : 0
        l.hip.rotation.x = -0.27 * crouch - 0.16 * flying - 1.25 * tuck
        l.knee.rotation.x = 0.54 * crouch + 0.44 * flying + 1.23 * tuck
        l.ankle.rotation.x = -0.27 * crouch + 0.095 * flying
      }
    }
    if (rig) {
      const support = Math.max(
        brace,
        duck,
        approach * 0.52,
        impact,
        inFlight
          ? step(entry.time, entry.apex, entry.handoff) *
              (1 - step(entry.time, entry.impact + 0.12, entry.end))
          : 0,
      )
      posture.place(
        dt,
        Math.max(support, posture.left) * (1 - Math.max(cheer, reward, shrug)),
        Math.max(support, posture.right) * (1 - Math.max(wave, cheer, point, reward, shrug)),
        support > 0.1,
        rig.seatOffset,
      )
      rig.planted.set(posture.left, posture.right)
    }
    const current: CharacterState =
      impact > 0
        ? 'LAND'
        : avoid && descending
          ? 'DUCK'
          : gesture !== 'IDLE'
            ? gesture
            : focus
              ? 'TRACK_CLAW'
              : idle < cfg.lookAfter && lastMove > 0
                ? 'TRACK_POINTER'
                : look
                  ? 'LOOK_AROUND'
                  : 'IDLE'
    if (rig) rig.character = current
  }
  return animate
}
