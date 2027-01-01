import * as T from 'three'

// For objects too close to solve by moving the camera (a shop canopy above the
// player, a signal pole or a parked van), soften just the foreground pixels in
// front of the hero. Keep depth writes and shadows for the rest of the model.
const focus = { value: new T.Vector3() }
const prepared = new WeakSet<T.Material>()
export function streetOccluders(root: T.Object3D) {
  root.traverse((o) => {
    if (!(o instanceof T.Mesh) || o instanceof T.SkinnedMesh) return
    const mat = o.material
    if (!(mat instanceof T.MeshStandardMaterial || mat instanceof T.MeshBasicMaterial) || prepared.has(mat))
      return
    prepared.add(mat)
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.streetFocus = focus
      shader.vertexShader =
        'varying vec3 sightPos;\n' +
        shader.vertexShader.replace(
          '#include <project_vertex>',
          `
       #include <project_vertex>
       sightPos = mvPosition.xyz;
     `,
        )
      shader.fragmentShader =
        'varying vec3 sightPos; uniform vec3 streetFocus;\n' +
        shader.fragmentShader.replace(
          '#include <clipping_planes_fragment>',
          `
       #include <clipping_planes_fragment>
       float gap = sightPos.z - streetFocus.z;
       if (gap > 0.08 && cameraPosition.y + dot(sightPos,viewMatrix[1].xyz) > 0.1) {
         float t = sightPos.z/streetFocus.z;
         vec2 offset = sightPos.xy - streetFocus.xy*t;
         vec2 radii = mix(vec2(1.25,0.87),vec2(1.03,1.66),t);
         float fade = (1.0-smoothstep(0.64,1.22,length(offset/radii))) * smoothstep(0.08,0.46,gap);
         float noise = fract(52.982 * fract(dot(gl_FragCoord.xy,vec2(0.06711,0.00584))));
         if (noise < fade) discard;
       }
     `,
        )
    }
    mat.needsUpdate = true
  })
}
export function streetFocus(cam: T.Camera, pos?: T.Vector3) {
  if (!pos) {
    focus.value.set(0, 0, 1)
    return
  }
  cam.updateMatrixWorld()
  focus.value.copy(pos)
  focus.value.y += 1.12
  focus.value.applyMatrix4(cam.matrixWorldInverse)
}
