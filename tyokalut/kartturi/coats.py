import os,glob,unicodedata,io,base64,warnings
from PIL import Image,ImageDraw,ImageChops
from playwright.sync_api import sync_playwright
warnings.simplefilter('ignore');os.chdir('/home/claude/src')
exec(open('/home/claude/prep1.py').read().split("print('popyear'")[0])
D='vaakunapeli/src/img';F={unicodedata.normalize('NFC',f[:-4]):f for f in os.listdir(D)}
AL={'Koski Tl':'Koski','Pedersören kunta':'Pedersöre','Vöyri':'Vöyri-Maksamaa','Kemiönsaari':'Dragsfjärd','Mänttä-Vilppula':'Vilppula','Parainen':'Nauvo'}
J={os.path.basename(f).split('-')[5]:f for f in glob.glob('/tmp/claude-tool-results/*/*.jpg')}
JP={'Sastamala':'ridit3','Forssa':'zwc9w3','Mustasaari':'4rk0wb','Pälkäne':'y247xu','Hamina':'7eyruy','Haapavesi':'t0k8yc'}
MA={21:'smco7o',9:'8rc1ps',14:'cvm729',10:'02der6',18:'qjh5z5',5:'axrg4s',16:'5qougn',6:'e7l35m',15:'7lah20',12:'6f7gxl',17:'088q5m',11:'yogs3d',7:'f2qd8i',4:'l45zg7',13:'jnmhtj',8:'vzl2d0',19:'o7dtb2',1:'4au6wf',2:'ai7sar'}
O='/home/claude/pelit/kartturi/vaakunat';os.makedirs(O,exist_ok=True)
H=288
def save(im,n):
    im=im.crop(im.getchannel('A').point(lambda v:255 if v>8 else 0).getbbox());im.thumbnail((256,H),Image.LANCZOS);im.save(f'{O}/{n}.webp',quality=86,alpha_quality=90,method=6)
def jpg(key):
    im=Image.open(J[key]).convert('RGB');W=(255,0,254)
    f=im.copy()
    for s in ((im.width-1,im.height-1),(im.width-1,0),(0,im.height-1)): ImageDraw.floodfill(f,s,W,thresh=40)
    # helmikruunujen välit ja kulmat yläreunassa
    for x in range(0,im.width,6):
        if f.getpixel((x,0))==(255,255,255): ImageDraw.floodfill(f,(x,0),W,thresh=40)
    a=ImageChops.difference(f,Image.new('RGB',f.size,W)).convert('L').point(lambda v:0 if v==0 else 255)
    q=im.convert('RGBA');q.putalpha(a);return q
code=dict(zip(k.municipality_name_fi,k.municipality_code))
for c,key in MA.items(): save(jpg(key),f'm{c}')
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/google-chrome');pg=b.new_page(viewport={'width':620,'height':900})
    for n,c in code.items():
        if n=='Oulu':continue
        if n in JP: save(jpg(JP[n]),int(c));continue
        s=base64.b64encode(open(f'{D}/{F[AL.get(n,n)]}','rb').read()).decode()
        pg.set_content(f'<body style="margin:0;background:transparent"><img style="width:560px;padding:4px" src="data:image/svg+xml;base64,{s}">');pg.wait_for_function('document.images[0].complete')
        save(Image.open(io.BytesIO(pg.locator('img').screenshot(omit_background=True))).convert('RGBA'),int(c))
    b.close()
fs=sorted(glob.glob(O+'/*.webp'),key=lambda f:os.path.basename(f));print(len(fs),sum(map(os.path.getsize,fs))//1024,'kB')
nm={str(int(c)):n for n,c in code.items()}
im=Image.new('RGB',(26*76,13*92),'#7aa');d=ImageDraw.Draw(im)
for i,f in enumerate(fs):
    q=Image.open(f).convert('RGBA');q.thumbnail((72,86));im.paste(q,(i%26*76,i//26*92),q)
im.save('/home/claude/diff.png')
