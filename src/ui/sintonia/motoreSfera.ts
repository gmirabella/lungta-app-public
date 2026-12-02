import { BufferGeometry, Color, Float32BufferAttribute, Matrix4, Quaternion, SphereGeometry, Vector3 } from 'three';
import type { ExpoWebGLRenderingContext } from 'expo-gl';
import type { OpzioniGalassia } from './motoreGalassia';
import { geometriaSfera, PROFILI_SFERA, type ProfiloSfera, type ScenaSfera } from './sfera';

const N = 500, TAU = Math.PI * 2, GS = 1.35;
const fr = (x: number) => x - Math.floor(x);
const hash = (g: number, s: number) => fr(Math.sin(g * 12.9898 + s * 78.233) * 43758.5453);
const clamp = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (x: number) => { const p = clamp(x); return p * p * p * (p * (6 * p - 15) + 10); };
const beat = (p: number) => Math.exp(-Math.pow((fr(p) - .05) / .05, 2)) + .75 * Math.exp(-Math.pow((fr(p) - .24) / .06, 2));
const pulsazioni = [
  (t: number) => .04 * Math.sin(TAU * t / 6.5), (t: number) => .035 * Math.sin(TAU * t / 5.5),
  (t: number) => .055 * beat(t / 1.5), (t: number) => .03 * Math.sin(TAU * t / 3.1) + .025 * Math.sin(TAU * t / 1.7),
  (t: number) => .02 * Math.sin(TAU * t / 4), (t: number) => .03 * Math.sin(TAU * t / 2.4),
  (t: number) => .05 * Math.sin(TAU * t / 5), (t: number) => .03 * Math.sin(TAU * t / .7) - .12 * Math.exp(-(t % 3.4) * 4.5),
  (t: number) => .07 * Math.abs(Math.sin(TAU * t / .55)), (t: number) => .03 * Math.sin(TAU * t / .9) + .015 * Math.sin(TAU * t / .37),
  (t: number) => .02 * Math.sin(t * 11) + .015 * Math.sin(t * 17.3), (t: number) => .02 * Math.abs(Math.sin(TAU * t / 1.3)),
  (t: number) => .045 * Math.min(1, beat(t / 1.8)) - .01, (t: number) => .03 * Math.sin(TAU * t / 9) - .03,
  (t: number) => .035 * Math.sin(TAU * t / 10) + .02 * Math.sin(TAU * t / 4.3) - .02
];
const VS = `#version 300 es
layout(location=0) in vec3 aPosition; layout(location=1) in vec3 aNormal;
layout(location=2) in float aGradient;
layout(location=3) in vec4 aM0; layout(location=4) in vec4 aM1;
layout(location=5) in vec4 aM2; layout(location=6) in vec4 aM3;
uniform mat4 uProjection; uniform vec3 uCamera;
out vec3 vNormal; out vec3 vWorld; out float vGradient;
void main(){
  if(aM3.w<0.5){gl_Position=vec4(2.0,2.0,2.0,1.0);vNormal=vec3(0,0,1);vWorld=vec3(0);vGradient=0.0;return;}
  mat4 model=mat4(aM0,aM1,aM2,aM3);
  vec3 squared=vec3(dot(aM0.xyz,aM0.xyz),dot(aM1.xyz,aM1.xyz),dot(aM2.xyz,aM2.xyz));
  vNormal=normalize(mat3(model)*(aNormal/max(squared,vec3(0.000001))));
  vWorld=(model*vec4(aPosition,1.0)).xyz;vGradient=aGradient;
  gl_Position=uProjection*vec4(vWorld-uCamera,1.0);
}`;
const FS = `#version 300 es
precision highp float;
in vec3 vNormal; in vec3 vWorld; in float vGradient;
uniform vec3 uPalette[3]; uniform vec3 uCamera;
uniform float uRoughness; uniform float uMetalness; uniform float uAlpha; uniform int uType;
out vec4 color;
void main(){
  vec3 n=normalize(vNormal)*(gl_FrontFacing?1.0:-1.0);
  vec3 view=normalize(uCamera-vWorld),light=normalize(vec3(-260,320,500));
  float gradient=clamp(vGradient,0.0,1.0);
  vec3 base=gradient<0.55?mix(uPalette[0],uPalette[1],smoothstep(0.0,0.55,gradient)):mix(uPalette[1],uPalette[2],smoothstep(0.55,1.0,gradient));
  float grain=fract(sin(dot(floor(vWorld*8.0),vec3(12.9898,78.233,39.346)))*43758.5453);
  float diffuse=max(dot(n,light),0.0),rim=pow(1.0-max(dot(n,view),0.0),2.0);
  float spec=pow(max(dot(n,normalize(light+view)),0.0),mix(90.0,8.0,uRoughness));
  vec3 shaded=base*(0.48+0.65*diffuse)*(0.92+0.13*grain)+spec*mix(vec3(0.13),base,uMetalness)+rim*base*0.16;
  float alpha=uAlpha;if(uType>0)alpha*=uType==2?pow(rim,1.3):0.45+0.55*rim;
  vec3 srgb=pow(clamp(shaded,0.0,1.0),vec3(1.0/2.2));color=vec4(srgb*alpha,alpha);
}`;
interface MeshGpu { vao: WebGLVertexArrayObject; instances: WebGLBuffer; indices: number; matrices: Float32Array; palette: Float32Array; roughness: number; metalness: number; active: boolean }
export interface MotoreSfera {
  imposta(scena: ScenaSfera): void;
  opzioni(nuove: Partial<OpzioniGalassia>): void;
  ferma(): void;
}

export function avviaSfera(gl: ExpoWebGLRenderingContext, misure: { larghezza: number; altezza: number }, scena: ScenaSfera,
  iniziali: OpzioniGalassia, tempo: { adesso(): number; fotogramma(f: (t: number) => void): void }): MotoreSfera | null {
  const buffers: WebGLBuffer[] = [], vaos: WebGLVertexArrayObject[] = [], shaders: WebGLShader[] = [];
  let program: WebGLProgram | null = null, stopped = false;
  const libera = () => { for (const b of buffers) gl.deleteBuffer(b); for (const v of vaos) gl.deleteVertexArray(v); for (const s of shaders) gl.deleteShader(s); if (program) gl.deleteProgram(program); };
  try {
    for (const [type, source] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]] as const) {
      const shader = gl.createShader(type); if (!shader) throw new Error('Shader non disponibile');
      shaders.push(shader); gl.shaderSource(shader, source); gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error('Shader non compilato');
    }
    program = gl.createProgram(); if (!program) throw new Error('Programma GL non disponibile');
    for (const shader of shaders) gl.attachShader(program, shader);
    gl.linkProgram(program); if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error('Programma GL non collegato');
    const uniform = (name: string) => gl.getUniformLocation(program!, name);
    const uniforms = { projection:uniform('uProjection'), camera:uniform('uCamera'), palette:uniform('uPalette[0]'), roughness:uniform('uRoughness'), metalness:uniform('uMetalness'), alpha:uniform('uAlpha'), type:uniform('uType') };
    const crea = (geometry: BufferGeometry, colors: string[], roughness: number, metalness: number, count: number): MeshGpu => {
      geometry.computeVertexNormals(); geometry.computeBoundingBox();
      const vertices = geometry.getAttribute('position'), normals = geometry.getAttribute('normal'), bound = geometry.boundingBox!;
      const packed = new Float32Array(vertices.count * 7);
      for (let i = 0; i < vertices.count; i++) packed.set([vertices.getX(i),vertices.getY(i),vertices.getZ(i),normals.getX(i),normals.getY(i),normals.getZ(i),(vertices.getY(i)-bound.min.y)/Math.max(.001,bound.max.y-bound.min.y)],i*7);
      const vao = gl.createVertexArray(); if (!vao) throw new Error('VAO non disponibile'); vaos.push(vao); gl.bindVertexArray(vao);
      const buffer = () => { const b=gl.createBuffer(); if(!b)throw new Error('Buffer non disponibile');buffers.push(b);return b; };
      gl.bindBuffer(gl.ARRAY_BUFFER,buffer());gl.bufferData(gl.ARRAY_BUFFER,packed,gl.STATIC_DRAW);
      for(let attribute=0;attribute<3;attribute++){gl.enableVertexAttribArray(attribute);gl.vertexAttribPointer(attribute,attribute===2?1:3,gl.FLOAT,false,28,attribute===2?24:attribute*12);}
      const index = geometry.getIndex(); if(!index)throw new Error('Mesh senza indici');
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,buffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint32Array(index.array),gl.STATIC_DRAW);
      const matrices=new Float32Array(count*16),instances=buffer();gl.bindBuffer(gl.ARRAY_BUFFER,instances);gl.bufferData(gl.ARRAY_BUFFER,matrices.byteLength,gl.DYNAMIC_DRAW);
      for(let column=0;column<4;column++){const attribute=3+column;gl.enableVertexAttribArray(attribute);gl.vertexAttribPointer(attribute,4,gl.FLOAT,false,64,column*16);gl.vertexAttribDivisor(attribute,1);}
      const palette=new Float32Array(9);for(let i=0;i<3;i++){const c=new Color(colors[i]??colors[colors.length-1]);palette.set([c.r,c.g,c.b],i*3);}
      const result={vao,instances,indices:index.count,matrices,palette,roughness,metalness,active:false};geometry.dispose();return result;
    };
    const meshes=new Map<string,MeshGpu>();
    for(const profile of PROFILI_SFERA){const data=geometriaSfera(profile.id),geometry=new BufferGeometry();geometry.setAttribute('position',new Float32BufferAttribute(data.vertices,3));geometry.setIndex(data.indices);meshes.set(profile.id,crea(geometry,data.colors,data.roughness,data.metalness,N));}
    const core=crea(new SphereGeometry(46,24,16),['#8fc4bd','#8fc4bd','#8fc4bd'],.45,0,1);
    const aura=crea(new SphereGeometry(46,24,16),['#8fc4bd','#c5e7de','#8fc4bd'],.6,0,3);
    const aspect=misure.larghezza/misure.altezza,top=Math.tan(Math.PI/8),camera=Math.max(340,200/top/Math.min(1,aspect));
    const projection=new Float32Array(new Matrix4().makePerspective(-top*aspect,top*aspect,top,-top,1,2000).elements);
    const directions=Array.from({length:N},(_,i)=>{const y=1-2*(i+.5)/N,r=Math.sqrt(1-y*y),angle=i*2.399963;return new Vector3(Math.cos(angle)*r,y,Math.sin(angle)*r);});
    const rank=new Float32Array(N);directions.map((d,i)=>({i,value:Math.sin(d.x*2.3+1)+Math.sin(d.y*2.9-.5)+Math.sin(d.z*2.6+2.2)+.6*Math.sin((d.x+d.y)*4.1)})).sort((a,b)=>a.value-b.value).forEach((item,i)=>{rank[item.i]=(i+.5)/N;});
    const attractors=Array.from({length:7},(_,i)=>{const y=1-2*(i+.5)/7,r=Math.sqrt(1-y*y),a=i*2.399963+.6;return new Vector3(Math.cos(a)*r,y,Math.sin(a)*r);});
    const rotatedAttractors=attractors.map(a=>a.clone());
    const position=new Vector3(),direction=new Vector3(),scale=new Vector3(),reference=new Vector3(),axisX=new Vector3(),axisZ=new Vector3(),rolledX=new Vector3(),rolledZ=new Vector3(),rotation=new Quaternion(),matrix=new Matrix4();
    let options={...iniziali},previous=scena,target=scena,elapsed=0,last=tempo.adesso(),changed=-10,yaw=0,queued=false,presented=last,angularSpeed=.035;
    const ordered=(s:ScenaSfera)=>PROFILI_SFERA.filter(p=>s.emozioni.some(e=>e.id===p.id));
    const draw=(t:number)=>{
      if(stopped||options.sospesa)return 0;
      for(const mesh of meshes.values()){mesh.matrices.fill(0);mesh.active=false;}
      const mix=options.ridotto||options.pausa?1:smooth((elapsed-changed)/1.5);
      const groups=[{profiles:ordered(previous),weight:1-mix},{profiles:ordered(target),weight:mix}];
      let pulse=0,speed=0,hollow=0,radius=0,bob=0,neutral=0;
      for(const group of groups){if(!group.profiles.length){neutral+=group.weight;continue;}for(const p of group.profiles){const weight=group.weight/group.profiles.length;pulse+=weight*pulsazioni[p.codice](t);speed+=weight*p.rotazione;hollow+=weight*p.vuoto;radius+=weight*p.raggio;bob+=weight*(p.codice===11?Math.abs(Math.sin(TAU*t/1.3))*1.2:p.codice===12?Math.min(1,beat(t/1.8))*2:p.codice===7?-2:p.codice===4?-5:p.codice===14?-7:0);}}
      pulse+=neutral*(.05*Math.sin(TAU*t/7)+.012*Math.sin(TAU*t/2.3));radius+=neutral*1.04;
      const R=48*GS*radius*(1+pulse),cy=(6+Math.sin(t*.5)*1.5+bob)*GS;
      const cosine=Math.cos(yaw),sine=Math.sin(yaw),tiltC=Math.cos(.28),tiltS=Math.sin(.28);
      for(let index=0;index<attractors.length;index++){const a=attractors[index],x=a.x*cosine+a.z*sine,z=-a.x*sine+a.z*cosine;rotatedAttractors[index].set(x,a.y*tiltC-z*tiltS,a.y*tiltS+z*tiltC);}
      const place=(p:ProfiloSfera,g:number,grow:number)=>{
        const mesh=meshes.get(p.id)!;if(hash(g,50)>=p.densita||grow<.002)return;
        const base=directions[g],x1=base.x*cosine+base.z*sine,z1=-base.x*sine+base.z*cosine;
        let dx=x1,dy=base.y*tiltC-z1*tiltS,dz=base.y*tiltS+z1*tiltC;
        const lat=dy,lon=Math.atan2(dz,dx),hz=Math.hypot(dx,dz)||1,ex=dz/hz,ez=-dx/hz,nx=-dy*dx/hz,ny=hz,nz=-dy*dz/hz;
        const u1=hash(g,20),u2=hash(g,22),phase=hash(g,21)*TAU;
        let length=p.minimo+(p.massimo-p.minimo)*u1,tx=0,ty=0,tz=0,roll=0,offset=.9,thickness=1;
        switch(p.codice){
          case 0:{length*=1+.16*Math.sin(TAU*t/6.5-lat*1.3+phase*.2);const w=.02*Math.sin(t*.6+phase);tx=ex*w;tz=ez*w;break;}
          case 1:length*=.9+.2*Math.sin(TAU*t/5.5-(lat+1)*1.1+phase*.6);offset=.86+.05*Math.sin(TAU*t/7+phase);break;
          case 2:{let closest=rotatedAttractors[0],dot=-2;for(const a of rotatedAttractors){const d=a.x*dx+a.y*dy+a.z*dz;if(d>dot){dot=d;closest=a;}}tx=(closest.x-dx*dot)*1.1;ty=(closest.y-dy*dot)*1.1;tz=(closest.z-dz*dot)*1.1;length*=.9+.2*beat(t/1.5);roll=phase;break;}
          case 3:tx=(Math.sin(t*.8+phase*1.3)-dx)*.85;ty=(Math.sin(t*.7+phase*2.1)-dy)*.85;tz=(Math.sin(t*.9+phase*.7)-dz)*.85;length*=.7+.3*Math.sin(t*1.7+phase);roll=phase;break;
          case 4:{const a=.6*Math.sin(t*.8+phase),b=.6*Math.cos(t*.6+phase*1.3);tx=ex*a+nx*b;ty=ny*b;tz=ez*a+nz*b;offset=1.2;thickness=.35+.65*Math.pow(.5+.5*Math.sin(t*.5+phase),1.5);roll=phase;break;}
          case 5:tx=ex*.95;tz=ez*.95;length*=.85+.2*Math.sin(t*1.1-lon*3);break;
          case 7:{const f=Math.exp(-(t%3.4)*4.5);length*=(1-.65*f)*(.9+.1*Math.sin(t*25+phase));tx=.05*Math.sin(t*21+phase);ty=.05*Math.sin(t*23+phase*2);tz=.05*Math.sin(t*19+phase*3);roll=phase;break;}
          case 8:length=(p.minimo+(p.massimo-p.minimo)*Math.pow(u1,1.4))*(.75+.25*Math.sin(t*(9+u2*8)+phase));tx=.06*Math.sin(t*7+phase);ty=.06*Math.sin(t*8.3+phase*1.7);tz=.06*Math.sin(t*6.1+phase*2.3);roll=phase;break;
          case 9:{const w=.35*Math.sin(t*1.3+lat*4);length*=.85+.15*Math.sin(t*14+phase*3);tx=ex*w+.03*Math.sin(t*17+phase);tz=ez*w+.03*Math.cos(t*15+phase);roll=phase;break;}
          case 10:length*=.3+.7*smooth((Math.sin(t*(4+u2*9)+phase*7)+.2)/.4);tx=.03*Math.sin(t*20+phase);tz=.03*Math.cos(t*18+phase);roll=phase;break;
          case 11:length*=1+.35*Math.pow(Math.max(0,Math.sin(TAU*(t-(lat+1)*.45))),3);break;
          case 12:{const pop=Math.min(1,beat((t-(lat+1)*.14)/1.8));length*=.96+.1*pop;offset=.97+.1*pop;roll=phase+t*.05;tx=.12*Math.sin(t*.3+phase);tz=.12*Math.cos(t*.27+phase);break;}
          case 14:{const a=.5*Math.sin(t*.35+phase),b=.5*Math.cos(t*.3+phase*1.3);tx=ex*a+nx*b;ty=ny*b-.12;tz=ez*a+nz*b;offset=1.02;roll=phase+t*.06;length*=.95+.1*Math.sin(t*.4+phase);break;}
        }
        direction.set(dx+tx,dy+ty,dz+tz).normalize();length*=grow*GS;
        const th=(p.spessore[0]+(p.spessore[1]-p.spessore[0])*hash(g,23))*thickness*1.18*GS*1.12*p.scala*(.45+.55*Math.min(1,grow*1.5));
        position.copy(direction).multiplyScalar(R*offset+length*.5);position.y+=cy;
        reference.set(Math.abs(direction.y)>.95?1:0,Math.abs(direction.y)>.95?0:1,0);axisX.crossVectors(reference,direction).normalize();axisZ.crossVectors(axisX,direction);
        rolledX.copy(axisX).multiplyScalar(Math.cos(roll)).addScaledVector(axisZ,Math.sin(roll));rolledZ.copy(axisX).multiplyScalar(-Math.sin(roll)).addScaledVector(axisZ,Math.cos(roll));
        rotation.setFromRotationMatrix(matrix.makeBasis(rolledX,direction,rolledZ));scale.set(th,Math.max(.001,length/p.altezza*p.scala),th);
        matrix.compose(position,rotation,scale).toArray(mesh.matrices,g*16);mesh.active=true;
      };
      for(let g=0;g<N;g++){const a=groups[0].profiles[Math.min(groups[0].profiles.length-1,Math.floor(rank[g]*groups[0].profiles.length))],b=groups[1].profiles[Math.min(groups[1].profiles.length-1,Math.floor(rank[g]*groups[1].profiles.length))];if(a?.id===b?.id){if(b)place(b,g,1);}else{if(a)place(a,g,1-mix);if(b)place(b,g,mix);}}
      const cs=R*.99/46;matrix.compose(position.set(0,cy,0),rotation.identity(),scale.setScalar(cs)).toArray(core.matrices,0);
      for(let k=0;k<3;k++){const phase=fr(t/9+k/3),s=cs*(1.1+phase*.85);matrix.compose(position.set(0,cy,0),rotation.identity(),scale.setScalar(s)).toArray(aura.matrices,k*16);}
      gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(program);
      gl.uniformMatrix4fv(uniforms.projection,false,projection);gl.uniform3f(uniforms.camera,0,0,camera);gl.enable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
      const render=(mesh:MeshGpu,count:number,alpha:number,type:number)=>{gl.bindVertexArray(mesh.vao);gl.bindBuffer(gl.ARRAY_BUFFER,mesh.instances);gl.bufferSubData(gl.ARRAY_BUFFER,0,mesh.matrices);gl.uniform3fv(uniforms.palette,mesh.palette);gl.uniform1f(uniforms.roughness,mesh.roughness);gl.uniform1f(uniforms.metalness,mesh.metalness);gl.uniform1f(uniforms.alpha,alpha);gl.uniform1i(uniforms.type,type);gl.drawElementsInstanced(gl.TRIANGLES,mesh.indices,gl.UNSIGNED_INT,0,count);};
      gl.depthMask(false);render(core,1,.58*(neutral+(1-neutral)*(1-hollow*.97)),1);if(neutral>.01)render(aura,3,neutral*.35,2);
      gl.depthMask(true);for(const mesh of meshes.values())if(mesh.active)render(mesh,N,1,0);
      gl.bindVertexArray(null);gl.endFrameEXP();
      return speed+neutral*.035;
    };
    const continuous=()=>!options.pausa&&!options.ridotto&&!options.sospesa&&!stopped;
    const schedule=()=>{if(queued||!continuous())return;queued=true;tempo.fotogramma(()=>{queued=false;if(!continuous())return;const now=tempo.adesso(),dt=Math.min(.05,Math.max(0,(now-last)/1000));last=now;elapsed+=dt;const slow=elapsed-changed>2.4&&target.emozioni.length>0&&target.emozioni.every(e=>[0,1,4,14].includes(e.codice));if(now-presented>=1000/(slow?20:30)){yaw+=Math.max(0,(now-presented)/1000)*angularSpeed;angularSpeed=draw(elapsed);presented=now;}schedule();});};
    draw(options.ridotto?3:0);schedule();
    return {
      imposta(nuova){previous=target;target=nuova;changed=elapsed;draw(options.ridotto?3:elapsed);schedule();},
      opzioni(nuove){options={...options,...nuove};last=tempo.adesso();presented=last;if(!options.sospesa)draw(options.ridotto?3:elapsed);schedule();},
      ferma(){if(stopped)return;stopped=true;libera();}
    };
  } catch (errore) {
    if (__DEV__) console.warn('Sfera GL non disponibile', errore);
    libera();return null;
  }
}