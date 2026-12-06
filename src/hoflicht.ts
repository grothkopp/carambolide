// The shadow camera has the same ground axes as the driving camera. Height is measured
// along the sun ray, encoded in two colour channels for WebGL 1 devices.
export const vertex = `
attribute vec3 position, normal, pigment;
uniform vec2 viewport, heading;
uniform vec3 origin, lack;
uniform vec4 hinge;
uniform vec3 roll;
uniform float size, stretch, pass, insetX, schaden;
varying highp vec3 shadowCoord;
varying highp vec2 groundUV;
varying mediump vec3 colour;
varying mediump float diffuse;
void main(){
  vec3 q=position;
  float h1=0., h2=0.;
  if(schaden>0.){
    vec3 cell=floor(position/52.);
    h1=fract(sin(dot(cell,vec3(12.9898,78.233,37.719)))*43758.5453);
    h2=fract(sin(dot(cell,vec3(39.346,11.135,83.155)))*24634.6345);
    q.xy+=(vec2(h1,h2)-.5)*58.*schaden/6.;
    q.z-=h2*44.*schaden/6.*step(60.,position.z);
    if(schaden>3.5 && position.x<-140.){q.x+=(-140.-position.x)*.62;q.z*=.74+.14*h1;}
  }
  vec3 p=q*(size/128.);
  p.x*=stretch;
  mat2 pitch=mat2(hinge.z,-hinge.w,hinge.w,hinge.z);
  p.xz=hinge.xy+pitch*(p.xz-hinge.xy);
  vec3 tilted=normal;
  tilted.xz=pitch*normal.xz;
  mat2 kipp=mat2(roll.x,roll.y,-roll.y,roll.x);
  p.z-=roll.z;
  p.yz=kipp*p.yz;
  p.z+=roll.z;
  tilted.yz=kipp*tilted.yz;
  vec2 xy=vec2(heading.x*p.x-heading.y*p.y,heading.y*p.x+heading.x*p.y);
  vec3 n=vec3(heading.x*tilted.x-heading.y*tilted.y, heading.y*tilted.x+heading.x*tilted.y,tilted.z);
  float z=origin.z+p.z;
  vec2 ground=origin.xy+vec2(xy.x,-xy.y*.78);
  vec2 projectedGround=ground+vec2(insetX,0.);
  vec2 sun=(projectedGround+vec2(.86,-.50)*z+32.)/(viewport+64.);
  shadowCoord=vec3(sun.x,1.-sun.y,z/128.);
  groundUV=ground;
  vec2 view=projectedGround+vec2(0.,-.74*z);
  gl_Position=vec4(view/viewport*vec2(2.,-2.)+vec2(-1.,1.),-(ground.y*.74+z*.78)/700.,1.);
  if(pass==3.)gl_Position=vec4(shadowCoord.xy*2.-1.,.80-1.6*shadowCoord.z,1.);
  diffuse=dot(n,normalize(vec3(-.86,-.64,1.)));
  colour=pigment;
  if(lack.r>=0. && pigment.g>pigment.r*2.5 && pigment.b>pigment.r*2.5)colour=lack*min(1.,pigment.g/.847);
  if(schaden>0.){
    colour*=1.-.6*schaden/6.*step(.5,h1);
    bool tuer=abs(position.y)>112. && position.x>-150. && position.x<80. && position.z>50. && position.z<165.;
    if(tuer && (schaden>4.5 || (schaden>2.5 && position.y>0.)))colour=vec3(.11,.09,.13);
  }
}`;
export const fragment = `
precision highp float;
uniform float pass, apron, trackHeight, yardHeight, landscape, mood;
uniform vec4 rampRect;
uniform sampler2D shadows, tread;
varying highp vec3 shadowCoord;
varying highp vec2 groundUV;
varying mediump vec3 colour;
varying mediump float diffuse;
float shadowAt(vec2 offset){
  vec2 s=texture2D(shadows,shadowCoord.xy+offset/1024.).rg;
  return step(shadowCoord.z+.0045,s.r+s.g/255.);
}
void main(){
  if(pass==3.){
    float z=clamp(shadowCoord.z,0.,.999);
    gl_FragColor=vec4(floor(z*255.)/255.,fract(z*255.),0.,1.);return;
  }
  if(pass==2.){gl_FragColor=vec4(.15,.105,.17,.62);return;}
  vec3 base=colour;
  vec4 mark=vec4(0.);
  if(pass==4.){
    vec2 uv=vec2(groundUV.x/320.,(groundUV.y-apron)/trackHeight);
    if(all(greaterThanEqual(uv,vec2(0.))) && all(lessThanEqual(uv,vec2(1.)))){
      mark=texture2D(tread,uv);
      base=mix(base,mark.rgb,mark.a);
    }
  }
  float shade=(shadowAt(vec2(-.65,-.65))+shadowAt(vec2(.65,-.65))+shadowAt(vec2(-.65,.65))+shadowAt(vec2(.65,.65)))*.25;
  float sun=smoothstep(-.05,.72,diffuse);
  vec3 amb=vec3(.67,.66,.76), key=vec3(.36,.33,.23), shc=vec3(.59,.53,.64);
  if(mood>.5 && mood<1.5){amb=vec3(.58,.69,.63);key=vec3(.42,.36,.20);shc=vec3(.44,.55,.52);}
  else if(mood>=1.5 && mood<2.5){amb=vec3(.63,.74,.87);key=vec3(.36,.35,.23);shc=vec3(.49,.61,.74);}
  else if(mood>=2.5){amb=vec3(.46,.51,.72);key=vec3(.34,.35,.44);shc=vec3(.28,.30,.46);}
  vec3 lit=base*(amb+sun*key);
  vec4 surface=vec4(mix(lit,base*shc,shade*.85),1.);
  if(pass==4. && landscape>0.){
    vec2 p=groundUV-vec2(0.,apron);
    vec2 edge=min(p,vec2(320.,yardHeight)-p);
    float weather=3.*sin(p.x*.095+p.y*.021)+2.5*sin(p.y*.126+p.x*.03);
    float keep=landscape<1.5 ? smoothstep(5.,40.,min(edge.x,edge.y)+weather) : 0.;
    if(all(greaterThanEqual(p,rampRect.xy)) && all(lessThanEqual(p,rampRect.zw)))keep=1.;
    float shadow=shade*(mood>=2.5 ? .46 : .32);
    vec3 shadowTint=mood>=2.5 ? vec3(.06,.07,.14) : vec3(.20,.15,.22);
    vec4 receiver=vec4(mark.rgb*mark.a,mark.a)*(1.-shadow)+vec4(shadowTint*shadow,shadow);
    surface=mix(receiver,surface,keep);
  }
  gl_FragColor=surface;
}`;

export function texture(gl: WebGLRenderingContext, linear: boolean) {
  const t = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D, t);
  const filter = linear ? gl.LINEAR : gl.NEAREST;
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return t;
}

export function shadowTarget(gl: WebGLRenderingContext) {
  const map = texture(gl, false),
    fbo = gl.createFramebuffer()!,
    depth = gl.createRenderbuffer()!;
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1024, 1024, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
  gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, 1024, 1024);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, map, 0);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw Error("Schattenpuffer");
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return { map, fbo, depth };
}
