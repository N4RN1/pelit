from playwright.sync_api import sync_playwright
from PIL import Image
P='/home/claude/pelit/'
HTML='''<style>@font-face{font-family:G;src:url(../etusivu/gabarito.woff2);font-weight:400 900}body{margin:0}</style><canvas id=c></canvas>'''
JS='''async([w,h,icon])=>{for(const s of ['#homebar','#home','#zoom'])document.querySelector(s).style.display='none';
const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');g.fillStyle='#9fd0e6';g.fillRect(0,0,w,h);
const base=(z,ox,oy,f)=>{g.setTransform(z,0,0,z,ox,oy);f();g.setTransform(1,0,0,1,0,0)};
if(icon){const z=h*.8/(ALLBB[3]-ALLBB[1]);base(z,w/2-(ALLBB[0]+ALLBB[2])/2*z,h*.1-ALLBB[1]*z,()=>{g.lineJoin='round';g.strokeStyle='#17324a';g.lineWidth=h*.035/z;MAAK.forEach(m=>g.stroke(m.path));MAAK.forEach(m=>{g.fillStyle=TINT[m.tint];g.fill(m.path);g.strokeStyle=TINT[m.tint];g.lineWidth=1/z;g.stroke(m.path)});g.strokeStyle='#17324a';g.lineWidth=h*.006/z;g.stroke(E_REG)});return c.toDataURL()}
// kansi: eteläinen Suomi vinossa, yksi pala nostettuna irti
const z=.0265,k=REG(13);const ang=-.1;const M=(f,dx=0,dy=0,s=1)=>{g.setTransform(1,0,0,1,0,0);g.translate(385+dx,640+dy);g.rotate(ang);g.scale(z*s,z*s);g.translate(-18200,-44200);f()};
M(()=>{g.fillStyle='#d9e3e8';g.fill(NEIGH);g.lineJoin='round';KUNNAT.forEach(m=>{g.fillStyle=m.reg===13?'#fff':mix(TINT[REG(m.reg).tint],1);g.fill(m.path)});g.fillStyle='#6db4d9';g.globalAlpha=.6;g.fill(LAKES);g.globalAlpha=1;g.strokeStyle='#17324a55';g.lineWidth=1.3/z;g.stroke(E_MUN);g.strokeStyle='#17324a';g.lineWidth=3.4/z;g.stroke(E_REG);g.lineWidth=1.8/z;g.stroke(E_COAST)});
g.setTransform(3.6,0,0,3.6,395,612);g.beginPath();g.ellipse(6,1,13,4,-.2,0,7);g.fillStyle='#17324a44';g.fill();g.beginPath();g.moveTo(0,0);g.bezierCurveTo(-8,-13,-14,-19,-14,-27);g.arc(0,-27,14,Math.PI,0);g.bezierCurveTo(14,-19,8,-13,0,0);g.fillStyle='#c02637';g.fill();g.strokeStyle='#17324a';g.lineWidth=2;g.lineJoin='round';g.stroke();g.fillStyle='#fff';g.beginPath();g.arc(0,-27,5.5,0,7);g.fill();
g.setTransform(1,0,0,1,0,0);
const put=async(id,x,y,h1,r)=>{const i=new Image;i.src=I[id].coat;await i.decode();const w1=h1*i.naturalWidth/i.naturalHeight;g.save();g.translate(x,y);g.rotate(r);g.shadowColor='#17324a88';g.shadowBlur=16;g.shadowOffsetY=10;g.drawImage(i,-w1/2,-h1/2,w1,h1);g.restore()};
g.imageSmoothingQuality='high';await put('244',128,470,200,-.14);await put('698',640,775,176,.1);await put('317',210,770,176,.07);
await document.fonts.load('900 170px Gabarito');g.fillStyle='#9fd0e6';const gr=g.createLinearGradient(0,150,0,330);gr.addColorStop(0,'#9fd0e6');gr.addColorStop(1,'#9fd0e600');g.fillRect(0,0,750,150);g.fillStyle=gr;g.fillRect(0,150,750,180);
g.font='900 178px Gabarito';g.letterSpacing='-6px';g.textAlign='center';g.fillStyle='#17324a';g.fillText('Kartturi',372,182);return c.toDataURL()}'''
import base64,io
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome');pg=b.new_page();pg.goto('http://localhost:9100/kartturi/');pg.wait_for_timeout(800)
    def shot(*a): return Image.open(io.BytesIO(base64.b64decode(pg.evaluate(JS,list(a)).split(',')[1]))).convert('RGB')
    shot(750,900,0).save(P+'etusivu/kartturi.webp',quality=88)
    i=shot(512,512,1);i.save(P+'kartturi/kuvake-512.png');i.resize((192,192),Image.LANCZOS).save(P+'kartturi/kuvake-192.png');b.close()
