import * as T from 'three'
export function paint(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d')!)
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  texture.wrapS = texture.wrapT = T.RepeatWrapping
  texture.anisotropy = 8
  return texture
}
export function paving() {
  const map = paint(1024, 1024, (c) => {
    c.fillStyle = '#bba995'
    c.fillRect(0, 0, 1024, 1024)
    for (let i = 0; i < 8; i++)
      for (let j = -1; j <= 8; j++) {
        const x = j * 128 + (i % 2) * 64,
          y = i * 128
        c.fillStyle = ['#eadcc5', '#ebd9bc', '#efddc7', '#e6d5c1', '#f0e4ce'][Math.floor(Math.random() * 5)]
        c.fillRect(x + 1, y + 1, 126, 126)
        c.fillStyle = '#fff5df'
        c.fillRect(x + 1, y + 1, 125, 2)
      }
    for (let i = 0; i < 105000; i++) {
      c.fillStyle = Math.random() > 0.5 ? '#67443216' : '#ffffff44'
      c.fillRect(Math.random() * 1024, Math.random() * 1024, 1.8, 1.6)
    }
  })
  return map
}
export function pool(clock: T.IUniform<number>) {
  return new T.ShaderMaterial({
    uniforms: { clock },
    vertexShader: `varying vec3 P;uniform float clock;
 void main(){
 vec4 p=modelMatrix*vec4(position,1.);
 p.y+=.026*sin(clock*2.+p.x*2.)*cos(p.z*2.-clock);
 P=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;
 }`,
    fragmentShader: `varying vec3 P;uniform float clock;
 float field(vec2 p){
 return sin(p.x+sin(p.y*1.6))*.35+cos(p.y*1.21+sin(p.x*1.9))*.4+.23*sin(dot(p,vec2(1.2,1.7)));
 }
 void main(){
 vec2 uv=P.xz;float t=clock*.78;
 float a=field(uv*2.6+t),b=field(uv*3.2-t);
 vec2 q=uv+.066*vec2(a,b);
 vec3 view=normalize(cameraPosition-P);
 vec3 norm=normalize(vec3(a*.115,1.,b*.137));
 float fres=pow(1.-max(0.,dot(view,norm)),3.);
 vec2 tile=abs(fract(q*3.)-.5);
 float c=abs(field(q*3.4+vec2(b,t))+.4*b);
 float foam=pow(max(0.,1.-c),10.);
 vec3 base=mix(vec3(.007,.54,.76),vec3(.024,.86,.94),.5+.34*a+.32*b);
 base+=.13*step(.48,max(tile.x,tile.y))+.43*foam;
 if(abs(q.x)<2.&&abs(q.y+20.)<2.)base*=vec3(.72,.96,.46);
 vec3 refl=mix(vec3(.057,.36,.68),vec3(.53,.92,1.),smoothstep(-.2,.32,reflect(-view,norm).y));
 vec3 col=mix(base,refl,.15+.54*fres);
 col+=smoothstep(.68,.9,a)*smoothstep(.1,.5,b)*1.35;
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
 }`,
  })
}
export function sky() {
  const dome = new T.Mesh(
    new T.SphereGeometry(180, 36, 18),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      vertexShader: `varying vec3 D; void main(){D=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 D;
 float rnd(vec2 p){return fract(sin(dot(p,vec2(15.7,81.17)))*15371.55);}
 float noise(vec2 p){vec2 q=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(rnd(q),rnd(q+vec2(1,0)),f.x),mix(rnd(q+vec2(0,1)),rnd(q+1.),f.x),f.y);}
 void main(){
 vec3 d=normalize(D); float a=max(0.,d.y);
 vec3 s=mix(vec3(.71,.94,1.),vec3(.018,.31,.99),smoothstep(.01,.63,pow(a,.7)));
 vec2 uv=d.xz/(a+.062)*2.2;
 float c=noise(uv)*.53+noise(uv*2.)*.24+noise(uv*4.)*.13+noise(uv*8.)*.07;
 s=mix(s,vec3(1.),smoothstep(.54,.76,c)*smoothstep(.04,.27,a)*.85);
 s+=vec3(1.,.9,.66)*pow(max(dot(d,normalize(vec3(-.7,.7,.13))),0.),22.)*.7;
 gl_FragColor=vec4(s,1.);
 #include <colorspace_fragment>
 }`,
    }),
  )
  dome.renderOrder = -2
  return dome
}
