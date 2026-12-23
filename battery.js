import * as T from './three.bundle.js';
import {renderer,loop,creased,mergeStatic,warm,still} from './viewer.js';
const box=document.getElementById('stage'),$=i=>document.getElementById(i),load=$('loading');
const st={power:false,lights:false,open:1,apart:0,cells:false};
const now={power:0,lights:0,open:1,apart:0,cells:0};

async function bin(url){ // stream, so a slow phone sees real progress
  const r=await fetch(url); if(!r.ok) throw Error(r.status);
  const all=[];let n=0;const rd=r.body.getReader();
  for(;;){const{done,value}=await rd.read();if(done)break;all.push(value);n+=value.length;load.textContent=Math.min(99,Math.round(n/7152.4))+'%'}
  const o=new Uint8Array(n);let k=0;for(const c of all){o.set(c,k);k+=c.length}return o.buffer}

function main(buf){
const {R,quality}=renderer(box,'3D model of the battery. Drag to rotate.');
const S=new T.Scene(),cam=new T.PerspectiveCamera(32,1,10,6000);
S.environment=new T.PMREMGenerator(R).fromScene(new T.RoomEnvironment(),.04).texture;S.environmentIntensity=.95;
const key=new T.DirectionalLight(0xffffff,2.6);key.position.set(-520,430,260);key.castShadow=true;key.shadow.mapSize.set(1024,1024);
Object.assign(key.shadow.camera,{left:-300,right:300,top:300,bottom:-300,far:1500});key.shadow.bias=-.0006;key.shadow.normalBias=.6;S.add(key);
const C=new T.OrbitControls(cam,R.domElement);C.enableDamping=true;C.enablePan=false;C.enableZoom=false;C.minPolarAngle=.35;C.maxPolarAngle=1.75;C.autoRotate=!still;C.autoRotateSpeed=.9;
R.domElement.style.touchAction='pan-y'; // sideways drag turns the model, up and down scrolls the page
// CAD axes (mm): x front(-57) to back(89), z up. Shown as y up.
const cad=new T.Group();cad.rotation.x=-Math.PI/2;cad.position.set(0,-102,0);const spin=new T.Group();spin.add(cad);cad.position.x=-16;S.add(spin);
const M=(color,o={})=>new T.MeshStandardMaterial({color,roughness:.72,metalness:0,...o});
const petg=M(0x464a50),petg2=M(0x565b62),black=M(0x17181b,{roughness:.6}),steel=M(0xc4c8cc,{metalness:1,roughness:.28}),red=M(0xc3211d,{roughness:.5});
const body=petg.clone();
const len=new DataView(buf).getUint32(0,true),head=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,4,len))),P={};
const grp=n=>{const g=new T.Group();cad.add(g);return g};
const G={cells:grp(),base:grp(),joiner:grp(),top:grp(),lid:grp()};
const cover=new T.Group();cover.position.set(-53,0,213);G.top.add(cover);
const where={'cell holder':['base',body],joiner:['joiner',petg2],'top case':['top',petg],lide:['lid',petg],'front plate':['top',black],'pd holder':['top',black],hinge1:['lid',petg],hinge2:['lid',petg],hinge3:['lid',petg]};
for(const [n,a,nv,b,nf] of head){
  const q=new Int16Array(buf,4+len+a,nv*3),f=new Float32Array(nv*3);for(let i=0;i<f.length;i++)f[i]=q[i]/100;
  let g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(f,3));g.setIndex(new T.BufferAttribute(new Uint16Array(buf,4+len+b,nf*3),1));
  g=creased(g,.6);
  const w=where[n],m=new T.Mesh(g,w?w[1]:petg);m.name=n;m.castShadow=m.receiveShadow=true;P[n]=m;
  if(w)G[w[0]].add(m);else{g.translate(53,0,-213);cover.add(m)}
}
const add=(p,geo,mat,x,y,z,rx=0,ry=0,rz=0)=>{const m=new T.Mesh(geo,mat);m.position.set(x,y,z);m.rotation.set(rx,ry,rz);m.castShadow=true;p.add(m);return m};
const cyl=(r,h,s=40)=>new T.CylinderGeometry(r,r,h,s),H=Math.PI/2;
// four prismatic cells, in the bay measured from the holder (108 x 102 mm)
const label=(w,h,draw)=>{const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t};
const blue=M(0x1f58b5,{roughness:.45});
for(let i=0;i<4;i++){const x=-50+13.5+i*27;add(G.cells,new T.BoxGeometry(25.6,100,150),blue,x,0,68);
  for(const s of[-1,1])add(G.cells,cyl(6,5),i%2^(s>0)?red:black,x,s*32,145.5,H)
  if(i<3)add(G.cells,new T.BoxGeometry(38,14,2),steel,x+13.5,i%2?32:-32,149)}
// threaded rods and caps
for(const [x,y] of [[-51.6,-52.6],[-51.6,52.6],[16.1,-54.4],[16.1,54.4],[83.9,-52.6],[83.9,52.6]]){add(G.lid,cyl(2.7,4,6),steel,x,y,218,H);add(G.lid,cyl(1.5,9,12),steel,x,y,220,H)}
// carrying strap through the lid slots
{const N=40,w=15,p=[],ix=[];for(let i=0;i<=N;i++){const a=Math.PI*i/N,y=-49.2*Math.cos(a),z=212+78*Math.pow(Math.sin(a),.75);for(const s of[-1,1])for(const d of[0,1.6])p.push(19.6+s*w,y*(1+d/60),z+d)}
for(let i=0;i<N;i++){const a=i*4,b=a+4;for(const [s,t] of[[0,2],[2,3],[3,1],[1,0]])ix.push(a+s,a+t,b+s,b+s,a+t,b+t)}
const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array(p),3));g.setIndex(ix);const m=new T.Mesh(creased(g,.5),M(0x1b1c1f,{roughness:.95,side:T.DoubleSide}));m.castShadow=true;G.lid.add(m)}
// Anderson ports: a red and a black half in each opening
for(const y of[31.15,-2.2])for(const s of[-1,1]){const h=s<0?red:black;add(G.top,new T.BoxGeometry(12,7.7,7.6),h,-44.5,y+s*3.95,200.2);add(G.top,new T.BoxGeometry(1,4.6,2.2),steel,-50.3,y+s*3.95,199.6)}
// USB / PD module behind the front opening
const pd=add(G.top,new T.BoxGeometry(18,48,19),black,-39,14.4,181);
const face=label(960,380,(c,w,h)=>{c.fillStyle='#111214';c.fillRect(0,0,w,h);c.strokeStyle='#d8dadd';c.lineWidth=5;
 for(const[x,y,W,H,r]of[[90,80,230,90,12],[600,80,230,90,12],[90,240,150,56,28],[640,240,150,56,28]]){c.fillStyle='#030303';c.beginPath();c.roundRect(x,y,W,H,r);c.fill();c.stroke()}});
add(G.top,new T.BoxGeometry(.4,47,18.6),new T.MeshStandardMaterial({map:face,roughness:.5}),-48.3,14.4,181);
const leds=[];for(const y of[30.5,3.5]){const m=new T.MeshStandardMaterial({color:0x0c2a18,emissive:0x2bff8a,emissiveIntensity:0});add(G.top,new T.BoxGeometry(.8,9.4,2),m,-48.8,y,184.6);leds.push(m)}
for(let i=0;i<4;i++){const m=new T.MeshStandardMaterial({color:0x0c2a18,emissive:0x2bff8a,emissiveIntensity:0});add(G.top,new T.BoxGeometry(.8,1.5,1.5),m,-48.8,20-i*3,186.6);leds.push(m)}
// two 16 mm locking buttons: lights above, power below
const knob=(z,glow,act)=>{const g=new T.Group();g.position.set(-50,-28.5,z);G.top.add(g);
 add(g,cyl(10.4,2.4,48),steel,-.6,0,0,0,0,H);const cap=add(g,cyl(6.2,3,40),steel,-1.4,0,0,0,0,H);
 const ring=new T.MeshStandardMaterial({color:0x50545a,emissive:glow,emissiveIntensity:0});add(g,new T.TorusGeometry(7.2,.85,12,48),ring,-2,0,0,0,H,0);
 g.traverse(o=>o.userData.act=act);return{g,cap,ring}};
const bL=knob(199.1,0x2f6bff,'lights'),bP=knob(178.6,0xff2a1a,'power');
// eagle-eye lamps in the two rear holes
const lamps=[],beams=[],spots=[];
const fade=label(8,256,(c,w,h)=>{const g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,'#fff');g.addColorStop(.12,'#9a9a9a');g.addColorStop(.4,'#333');g.addColorStop(.85,'#000');c.fillStyle=g;c.fillRect(0,0,w,h)});
for(const y of[-35.4,35.4]){add(G.top,cyl(10.6,3,48),black,87.8,y,188.6,0,0,H);
 const m=new T.MeshStandardMaterial({color:0xe9f0f6,roughness:.12,metalness:.2,emissive:0xf2f7ff,emissiveIntensity:0});add(G.top,cyl(7.6,2,40),m,89.2,y,188.6,0,0,H);lamps.push(m);
 {const bm=new T.MeshBasicMaterial({map:fade,transparent:true,opacity:0,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,forceSinglePass:true});
  // five nested cones in one mesh: additive light adds up the same in any order, so one draw does it
  const parts=[1,.8,.6,.42,.26].map(k=>new T.CylinderGeometry(7,15+75*k,380,32,1,true).toNonIndexed());
  const pos=new Float32Array(parts.reduce((n,g)=>n+g.attributes.position.array.length,0)),uv=new Float32Array(pos.length/3*2);let i=0,j=0;
  for(const g of parts){pos.set(g.attributes.position.array,i);uv.set(g.attributes.uv.array,j);i+=g.attributes.position.array.length;j+=g.attributes.uv.array.length;g.dispose()}
  const cg=new T.BufferGeometry();cg.setAttribute('position',new T.BufferAttribute(pos,3));cg.setAttribute('uv',new T.BufferAttribute(uv,2));
  const o=new T.Mesh(cg,bm);o.name='beam';o.position.set(89+191,y,188.6);o.rotation.z=H;o.visible=false;o.raycast=()=>{};G.top.add(o);beams.push(o)}
 const s=new T.SpotLight(0xeaf2ff,0,1500,.34,.6,1);s.visible=false;s.position.set(92,y,188.6);s.target.position.set(400,y,170);G.top.add(s,s.target);spots.push(s)}
// fewer draw calls: the small parts that share a material become one mesh per part group
for(const k in G)mergeStatic(G[k]);
// view
let auto=null;const sph=(az,pol,r)=>new T.Vector3(r*Math.sin(pol)*Math.sin(az),r*Math.cos(pol),r*Math.sin(pol)*Math.cos(az));
let dist=740;const FRONT=-1.05,BACK=1.95;
function look(az){C.autoRotate=false;auto=az}
cam.position.copy(sph(FRONT,1.18,dist));
const size=()=>{const w=box.clientWidth,h=box.clientHeight;R.setSize(w,h);cam.aspect=w/h;cam.fov=w<h*.95?38:32;cam.updateProjectionMatrix();wake()};
const wake=()=>L.wake();
C.addEventListener('start',()=>{auto=null;C.autoRotate=false});C.addEventListener('change',()=>wake());
// controls: page buttons and the buttons on the model do the same thing
function set(k,v){st[k]=v;const b=$('b-'+k);if(b)b.setAttribute('aria-pressed',!!v);
 if(k=='lights'&&v)look(BACK);if(k=='power'&&v)look(FRONT);if(k=='power'||k=='lights')if(v)st.open=1,$('b-open')?.setAttribute('aria-pressed',true);wake()}
for(const k of['lights','power','open','apart','cells'])$('b-'+k).onclick=()=>set(k,st[k]?0:1);
const ray=new T.Raycaster(),v2=new T.Vector2();let down=null;
const hit=e=>{const r=R.domElement.getBoundingClientRect();v2.set((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2);ray.setFromCamera(v2,cam);
 const h=ray.intersectObject(spin,true).find(x=>!x.object.material.transparent||x.object.material.opacity>.5);return h?.object.userData.act};
R.domElement.addEventListener('pointerdown',e=>{down=[e.clientX,e.clientY]});
R.domElement.addEventListener('pointerup',e=>{if(down&&Math.hypot(e.clientX-down[0],e.clientY-down[1])<6){const a=hit(e);if(a)set(a,st[a]?0:1)}down=null});
R.domElement.addEventListener('pointermove',e=>{if(e.pointerType=='mouse'&&!e.buttons)R.domElement.style.cursor=hit(e)?'pointer':'grab'});
function tick(t,dt){let mv=false;
 for(const k in now){const d=+st[k]-now[k];if(Math.abs(d)>.002){now[k]+=still?d:d*Math.min(1,dt*7);mv=true}else now[k]=+st[k]}
 // the cover swings out, up and over onto the lid
 cover.rotation.y=now.open*4.56;
 const a=now.apart;G.lid.position.z=a*125;G.top.position.z=a*78;G.joiner.position.z=a*38;G.base.position.z=-a*18;G.cells.position.z=-a*18+0;
 if(mv)R.shadowMap.needsUpdate=true; // the parts moved, so the shadows change; turning the view does not
 {const tr=now.cells>.01;if(body.transparent!=tr){body.transparent=tr;body.needsUpdate=true}}body.opacity=1-now.cells*.78;body.depthWrite=now.cells<.5;P['cell holder'].castShadow=now.cells<.5;
 G.cells.visible=now.cells>.01||a>.01;
 for(const m of leds)m.emissiveIntensity=now.power*1.5;bP.ring.emissiveIntensity=now.power*1.7;bL.ring.emissiveIntensity=now.lights*2;
 bP.cap.position.x=-1.4+now.power*1.1;bL.cap.position.x=-1.4+now.lights*1.1;
 for(const m of lamps)m.emissiveIntensity=now.lights*6;for(const o of beams){o.material.opacity=now.lights*.13;o.visible=now.lights>.01}for(const s of spots){s.intensity=now.lights*900;s.visible=now.lights>.01}
 key.intensity=2.6-now.lights*2.1;S.environmentIntensity=.95-now.lights*.72;box.style.setProperty('--dim',now.lights);
 cad.position.y=-102-a*45;
 const want=740+a*470+now.lights*200+(box.clientWidth<520?140:0);
 const off=cam.position.clone();let r=off.length(),az=Math.atan2(off.x,off.z),pol=Math.acos(off.y/r);
 if(Math.abs(want-r)>1){r+=(want-r)*(still?1:Math.min(1,dt*5));mv=true}
 if(auto!==null){let d=auto-az;d=Math.atan2(Math.sin(d),Math.cos(d));if(Math.abs(d)<.01)auto=null;else{az+=still?d:d*Math.min(1,dt*4);pol+=(1.2-pol)*Math.min(1,dt*4);mv=true}}
 cam.position.copy(sph(az,pol,r));C.update(dt);
 R.render(S,cam);return mv}
const L=loop({box,R,quality,tick,controls:C});
new ResizeObserver(size).observe(box);
// compile the lights-on shaders in idle time, so the first tap on Lights doesn't stall
warm(R,S,cam,[on=>{for(const s of spots)s.visible=on}]);
load.remove();$('panel').hidden=false;size();window.battery={set,look,C,cam,st,now};
}
bin('battery.bin').then(main).catch(e=>{console.error(e);load.innerHTML='<span class="en">The 3D model could not load on this device.</span><span class="he">המודל לא נטען במכשיר הזה.</span>'});
