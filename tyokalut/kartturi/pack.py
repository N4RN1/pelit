import json,os,re,warnings,sys
from shapely.geometry import shape,Polygon,box,MultiPolygon
from shapely.ops import polylabel,transform,unary_union
from shapely.validation import make_valid
from pyproj import Transformer
import urllib.parse
warnings.simplefilter('ignore');os.chdir('/home/claude/src')
exec(open('/home/claude/prep1.py').read().split("print('popyear'")[0])
C=re.search(r'C="(.*?)"',open('/home/claude/prep1.py').read()).group(1).split()+['Lieto']; assert len(C)==108
B='/home/claude/build/'
pop=p[p.year==2022].set_index('municipality_code')['primary.value']
t=json.load(open(B+'k.topo.json')); sx,sy=t['transform']['scale']; tx,ty=t['transform']['translate']

# laudan koordinaatit: 1 yksikkö = 20 m, y alaspäin
X0,Y0=60000,7790000; U=20
def con(x,y): return round((x-X0)/U),round((Y0-y)/U)
arcs=[]
for a in t['arcs']:
    x=y=0;p=[]
    for q in a:
        x+=q[0];y+=q[1];c=con(x*sx+tx,y*sy+ty)
        if not p or p[-1]!=c: p.append(c)
    if len(p)==1:p.append(p[0])
    arcs.append(p)
def ring(r):
    o=[]
    for i in r: a=arcs[i] if i>=0 else arcs[~i][::-1]; o+=a[1:] if o else a
    return o

rows={int(r.municipality_code):r for r in k.itertuples()}
out=[]
for g in t['objects']['k']['geometries']:
    c=int(g['properties']['id']);r=rows[c];pl=g['arcs'] if g['type']=='MultiPolygon' else [g['arcs']]
    P=[Polygon(ring(q[0]),[ring(h) for h in q[1:]]).buffer(0) for q in pl]
    P=[z for q in P for z in getattr(q,'geoms',[q]) if z.area>0]
    big=max(P,key=lambda q:q.area); l=polylabel(big,20)
    pp=int(pop.get(c,0) or 0)
    if c==507: pp+=int(pop.get(588,0) or 0)
    out.append([c,r.municipality_name_fi,r.municipality_name_sv,int(r.maakunta_code),pp,int(r.municipality_name_fi in C),round(l.x),round(l.y),pl])
out.sort(key=lambda q:q[1]); print(len(out),[o[1] for o in out if not o[4]],sum(o[4] for o in out),sum(o[5] for o in out))
KESK={1:'Helsinki',2:'Turku',4:'Pori',5:'Hämeenlinna',6:'Tampere',7:'Lahti',8:'Kouvola ja Kotka',9:'Lappeenranta',10:'Mikkeli',11:'Kuopio',12:'Joensuu',13:'Jyväskylä',14:'Seinäjoki',15:'Vaasa',16:'Kokkola',17:'Oulu',18:'Kajaani',19:'Rovaniemi',21:'Maarianhamina'}
m=[[int(a),b,c,KESK[int(a)]] for a,b,c in k[['maakunta_code','maakunta_name_fi','maakunta_name_sv']].drop_duplicates().values.tolist()]
m.sort(key=lambda q:q[1])
def enc(p): # erotuskoodaus
    o=[p[0][0],p[0][1]]
    for a,b in zip(p,p[1:]): o+=[b[0]-a[0],b[1]-a[1]]
    return o
L=json.load(open(B+'l2.json'));lk=[]
for f in L.get('features') or L['geometries']:
    s=shape(f.get('geometry',f))
    for q in getattr(s,'geoms',[s]):
        if q.geom_type=='Polygon' and q.area>8e6: lk.append(enc([con(*c[:2]) for c in q.exterior.coords]))
# naapurimaat (Natural Earth)
w=json.load(open('/home/claude/node/node_modules/world-atlas/countries-10m.json'));s,tr=w['transform']['scale'],w['transform']['translate'];wa=[]
for a in w['arcs']:
    x=y=0;pz=[]
    for q in a:x+=q[0];y+=q[1];pz.append((x*s[0]+tr[0],y*s[1]+tr[1]))
    wa.append(pz)
T=Transformer.from_crs(4326,3067,always_xy=True).transform;N=[]
for g in w['objects']['countries']['geometries']:
    if g['properties']['name'] in('Sweden','Norway','Russia','Estonia','Latvia'):
        for q in (g['arcs'] if g['type']=='MultiPolygon' else [g['arcs']]):
            o=[]
            for i in q[0]:a=wa[i] if i>=0 else wa[~i][::-1];o+=a[1:] if o else a
            
            if g['properties']['name']=='Russia':o=[(x+360 if x<0 else x,y) for x,y in o]
            z=make_valid(Polygon(o)).intersection(box(0,54,62,76))
            if not z.is_empty:N.append(transform(T,z))
N=unary_union([make_valid(z) for z in N]).intersection(box(-900000,6000000,1900000,8400000)).buffer(3000).simplify(600)
nb=[enc([con(*c) for c in q.exterior.coords]) for q in N.geoms if q.geom_type=='Polygon' and q.area>1.5e7]
d={'a':[enc(a) for a in arcs],'k':out,'m':m,'l':lk,'n':nb}
os.makedirs('/home/claude/pelit/kartturi',exist_ok=True)
js='// Kuntarajat ja järvet: Maanmittauslaitos (CC BY 4.0), yleistetty. Kuntajako 2026 ja väkiluvut 2022: Tilastokeskus. Naapurimaat: Natural Earth.\nconst DATA='+json.dumps(d,ensure_ascii=False,separators=(',',':'))+';\n'
open('/home/claude/pelit/kartturi/data.js','w').write(js);print(len(js),len(lk),sum(map(len,lk))//2,len(nb),sum(map(len,nb))//2,sum(map(len,arcs)))
