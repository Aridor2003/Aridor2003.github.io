import * as T from './three.bundle.js';
import {renderer,loop,creased,mergeStatic,warm,still} from './viewer.js';
const box=document.getElementById('stage'),$=i=>document.getElementById(i),load=$('loading');
const st={apart:0,dark:0},now={apart:0,dark:0};

async function bin(url){ // stream, so a slow phone sees real progress
  const r=await fetch(url);if(!r.ok)throw Error(r.status);
  const size=+r.headers.get('content-length')||458652,all=[];let n=0;const rd=r.body.getReader();
  for(;;){const{done,value}=await rd.read();if(done)break;all.push(value);n+=value.length;load.textContent=Math.min(99,Math.round(n/size*100))+'%'}
  const o=new Uint8Array(n);let k=0;for(const c of all){o.set(c,k);k+=c.length}return o.buffer}

function main(buf){
const {R,quality}=renderer(box,'3D model of the solar wristwatch. Drag to rotate.');
const S=new T.Scene(),cam=new T.PerspectiveCamera(30,1,2,2000);
S.environment=new T.PMREMGenerator(R).fromScene(new T.RoomEnvironment(),.04).texture;S.environmentIntensity=.8;
const key=new T.DirectionalLight(0xffffff,2.1);key.position.set(-60,110,70);key.castShadow=true;key.shadow.mapSize.set(1024,1024);
Object.assign(key.shadow.camera,{left:-45,right:45,top:45,bottom:-45,near:20,far:300});key.shadow.bias=-.0004;key.shadow.normalBias=.08;S.add(key);
const C=new T.OrbitControls(cam,R.domElement);C.enableDamping=true;C.enablePan=false;C.enableZoom=false;C.minPolarAngle=.2;C.maxPolarAngle=2.2;C.autoRotate=!still;C.autoRotateSpeed=1.1;
R.domElement.style.touchAction='pan-y'; // sideways drag turns the model, up and down scrolls the page
// CAD axes (mm): z up through the glass, y toward 12 o'clock. Shown as y up.
const cad=new T.Group();cad.rotation.x=-Math.PI/2;cad.position.set(0,5.4,4);S.add(cad);
// layers that move apart in the exploded view, distance along CAD z
const layer={glass:16,face:8,pcb:0,under:-10,case:-22};
const L={};for(const k in layer){L[k]=new T.Group();cad.add(L[k])}
const where={glass:'glass',screen:'face',solar:'face',Body1:'pcb',F_switch:'pcb',B_switch:'pcb',capacitor:'under','t case':'under','t case cover':'under',tritium:'under','lide (1) (1)':'case','lide (1)':'case'};
// one material per CAD colour
const look={BFBAB3:{roughness:.6},EBEBEB:{roughness:.5},CCCBB3:{metalness:.9,roughness:.3},F4F4F4:{metalness:.8,roughness:.3},D7D7D7:{metalness:.8,roughness:.3},
 '507C69':{roughness:.55},DC9610:{roughness:.45},'303B96':{roughness:.3},'3F3F3F':{roughness:.25,metalness:.3},F8F7ED:{roughness:.6}};
const mats={},mat=c=>mats[c]||(mats[c]=new T.MeshStandardMaterial({color:+('0x'+c),roughness:.6,metalness:0,...look[c]}));
const glass=new T.MeshStandardMaterial({color:0xdfe8ee,roughness:.04,metalness:0,transparent:true,opacity:.18,depthWrite:false});
const trit=new T.MeshStandardMaterial({color:0x5aa85d,roughness:.4,emissive:0x7dff5a,emissiveIntensity:0});
const tcase=new T.MeshStandardMaterial({color:0xf8f7ed,roughness:.6,transparent:true,opacity:1,emissive:0x6cff4a,emissiveIntensity:0});
const len=new DataView(buf).getUint32(0,true),head=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,4,len)));
for(const [n,col,a,nv,b,nf] of head){
  const q=new Int16Array(buf,4+len+a,nv*3),f=new Float32Array(nv*3);for(let i=0;i<f.length;i++)f[i]=q[i]/100;
  let g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(f,3));g.setIndex(new T.BufferAttribute(new Uint16Array(buf,4+len+b,nf*3),1));
  g=creased(g,.6);
  const m=new T.Mesh(g,n=='glass'?glass:n=='tritium'?trit:n.startsWith('t case')?tcase:mat(col));
  m.castShadow=n!='glass';m.receiveShadow=true;(L[where[n]]||L.pcb).add(m);
}
for(const k in L)mergeStatic(L[k]);   // one draw per colour in each layer
// the Sharp memory LCD shows the time: reflective grey, black pixels, no backlight
const lcd=document.createElement('canvas');lcd.width=460;lcd.height=564;const lc=lcd.getContext('2d');
const tex=new T.CanvasTexture(lcd);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8;
const lcdMat=new T.MeshStandardMaterial({map:tex,roughness:.35,metalness:0,emissive:0xffffff,emissiveMap:tex,emissiveIntensity:0});
const face=new T.Mesh(new T.BoxGeometry(23,28.16,.02),lcdMat);face.position.set(0,.32,-.3);L.face.add(face);
const two=n=>String(n).padStart(2,'0');let shown='';
function draw(){const d=new Date(),t=two(d.getHours())+':'+two(d.getMinutes());if(t==shown)return false;shown=t;
 const w=lcd.width,h=lcd.height;lc.fillStyle='#b9bcb6';lc.fillRect(0,0,w,h);lc.fillStyle='#1b1d1c';lc.textAlign='center';lc.textBaseline='middle';
 lc.font='600 150px Plex,Arial,sans-serif';lc.fillText(t,w/2,h*.42);
 lc.font='400 46px Plex,Arial,sans-serif';lc.fillText(d.toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short'}),w/2,h*.66);
 lc.fillRect(w*.2,h*.82,w*.6,6);lc.fillRect(w*.2,h*.82,w*.6*.72,22); // supercapacitor charge bar
 tex.needsUpdate=true;return true}
draw();setInterval(()=>{if(draw())wake()},5000);
// view
let auto=null;const sph=(az,pol,r)=>new T.Vector3(r*Math.sin(pol)*Math.sin(az),r*Math.cos(pol),r*Math.sin(pol)*Math.cos(az));
cam.position.copy(sph(.45,.95,105));
const size=()=>{const w=box.clientWidth,h=box.clientHeight;R.setSize(w,h);cam.aspect=w/h;cam.fov=w<h*.95?36:30;cam.updateProjectionMatrix();wake()};
const wake=()=>Lp.wake();
C.addEventListener('start',()=>{auto=null;C.autoRotate=false});C.addEventListener('change',()=>wake());
// in the dark the camera turns to the back, where the opening in the case shows the tritium compartment
function set(k,v){st[k]=v;$('b-'+k)?.setAttribute('aria-pressed',!!v);if(k=='dark'){C.autoRotate=false;auto=v?{az:.5,pol:2.05}:{az:.45,pol:1}}wake()}
for(const k of['apart','dark'])$('b-'+k).onclick=()=>set(k,st[k]?0:1);
function tick(t,dt){let mv=false;
 for(const k in now){const d=+st[k]-now[k];if(Math.abs(d)>.002){now[k]+=still?d:d*Math.min(1,dt*6);mv=true}else now[k]=+st[k]}
 if(mv)R.shadowMap.needsUpdate=true; // parts moved, so shadows change; turning the view does not
 const a=now.apart,dk=now.dark;for(const k in L)L[k].position.z=layer[k]*a;
 // in the dark: the light goes, the LCD (no backlight) fades, the tritium keeps glowing through the white case
 key.intensity=2.1*(1-dk*.93);S.environmentIntensity=.8-dk*.72;box.style.setProperty('--dim',dk);
 trit.emissiveIntensity=dk*3;tcase.emissiveIntensity=dk*.55;tcase.opacity=1-dk*.55;{const tr=dk>.01;if(tcase.transparent!=tr){tcase.transparent=tr;tcase.needsUpdate=true}}
 const want=105+a*55+(box.clientWidth<520?20:0);
 const off=cam.position.clone();let r=off.length(),az=Math.atan2(off.x,off.z),pol=Math.acos(off.y/r);
 if(Math.abs(want-r)>.3){r+=(want-r)*(still?1:Math.min(1,dt*5));mv=true}
 if(auto!==null){let d=auto.az-az;d=Math.atan2(Math.sin(d),Math.cos(d));const dp=auto.pol-pol;if(Math.abs(d)<.01&&Math.abs(dp)<.01)auto=null;else{const k=still?1:Math.min(1,dt*4);az+=d*k;pol+=dp*k;mv=true}}
 cam.position.copy(sph(az,pol,r));C.update(dt);
 R.render(S,cam);return mv}
const Lp=loop({box,R,quality,tick,controls:C});
new ResizeObserver(size).observe(box);
warm(R,S,cam,[on=>{tcase.transparent=on;tcase.needsUpdate=true}]);
document.fonts?.ready.then(()=>{shown='';draw();wake()});
load.remove();$('panel').hidden=false;size();window.watch={set,C,cam,st,now};
}
bin('watch.bin').then(main).catch(e=>{console.error(e);load.innerHTML='<span class="en">The 3D model could not load on this device.</span><span class="he">המודל לא נטען במכשיר הזה.</span>'});
