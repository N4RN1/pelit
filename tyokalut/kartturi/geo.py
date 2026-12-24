import json,sys,warnings
from shapely.geometry import shape,mapping,Polygon,box
from shapely.ops import unary_union,polylabel,transform
from shapely.validation import make_valid
from pyproj import Transformer
warnings.simplefilter('ignore')
import os;os.chdir('/home/claude/src')
exec(open('/home/claude/prep1.py').read().split("print('popyear'")[0])
S='/home/claude/src/'
T=Transformer.from_crs(4326,3067,always_xy=True).transform
M={'Köyliö':'Säkylä','Tarvasjoki':'Lieto','Lavia':'Pori','Maaninka':'Kuopio','Nastola':'Lahti','Hämeenkoski':'Hollola','Jalasjärvi':'Kurikka','Luvia':'Eurajoki','Juankoski':'Kuopio','Valtimo':'Nurmes','Honkajoki':'Kankaanpää','Pertunmaa':'Mäntyharju'}
names=set(k.municipality_name_fi)
g=json.load(open('tomimick_mapcolorizer/data-finland/data/kuntarajat.geojson'))
code=dict(zip(k.municipality_name_fi,k.municipality_code))
out=[];seen=set()
alias={'Pedersören kunta':'Pedersören kunta','Pedersöre':'Pedersören kunta','Koski':'Koski Tl','Länsi-Turunmaa':'Parainen'}
for f in g['features']:
    n=f['properties']['name'];n=M.get(n,n);n=alias.get(n,n)
    if n not in names: print('??',n);continue
    seen.add(n);out.append({'type':'Feature','properties':{'id':int(code[n])},'geometry':mapping(transform(T,shape(f['geometry'])))})
print('missing',names-seen,len(seen))
json.dump({'type':'FeatureCollection','features':out},open('/home/claude/build/k.json','w'))
# järvet
L=[]
for i,l in enumerate(open('Nibotz_municipality-guessing-game/res/water_data.txt')):
    v=l.split()
    try: v=list(map(float,v))
    except: continue
    if len(v)<8: continue
    p=make_valid(Polygon([T(a,b) for a,b in zip(v[::2],v[1::2])]))
    L.append(p)
print(len(L),'water polys',sorted([round(p.area/1e6) for p in L])[-40:])
json.dump({'type':'FeatureCollection','features':[{'type':'Feature','properties':{},'geometry':mapping(p)} for p in L if p.area>2.5e7]},open('/home/claude/build/l.json','w'))
