"""Blender 3.1+. Coordinates in game metres, y up, face +z. Each object
is an articulated region. Rigging and animation are shared in src/rendering."""
import bpy, math, os
from math import pi, cos, sin
from mathutils import Vector
bpy.ops.wm.read_factory_settings(use_empty=True)
out = os.path.abspath('public/assets/models')
os.makedirs(out,exist_ok=True)
palette=dict(skin='ffb077',shade='cc6946',hair='f9ae2c',tip='ffda67',brow='814120',eyes='118cdf',ink='171c32',white='fcffff',shirt='f9fbff',shorts='102c65',band='0753cf',shoe='eef8ff',gold='ffba17',lip='7c3935',blue='1463df',red='fa3b30',teal='00bec7',pink='ff396e',orange='ff8b13',green='4fb967',plastic='f3f8ff')
mats={}
def linear(v):
    v=int(v,16)/255
    return v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4
for id,c in palette.items():
    m=bpy.data.materials.new(id)
    m.diffuse_color=(*(linear(c[i:i+2]) for i in (0,2,4)),1)
    m.roughness=.55
    mats[id]=m
def start():
    global points,faces,colors
    points=[];faces=[];colors=[]
def strips(rings,col,closed=False):
    base=len(points);n=len(rings[0])
    for ring in rings:
        points.extend((x,-z,y) for x,y,z in ring)
    for j in range(len(rings) if closed else len(rings)-1):
        a=base+j*n;b=base+(j+1)%len(rings)*n
        for i in range(n):
            k=(i+1)%n
            faces.append((a+i,b+i,b+k,a+k))
            colors.append(col if type(col)==str else col[i%len(col)])
    if not closed:
        faces.extend((tuple(range(base,base+n)),tuple(range(len(points)-1,len(points)-n-1,-1))))
        colors.extend([col if type(col)==str else col[0]]*2)
def hull(c,rows,n=14,exp=1):
    def f(t):return math.copysign(abs(t)**exp,t)
    strips([[(x+w*f(cos(i*2*pi/n)),y,z+d*f(sin(i*2*pi/n))) for i in range(n)] for y,w,d,x,z in rows],c)
def ball(c,x,y,z,w,h,d,n=12,exp=1):
    hull(c,[(y+h*sin(a),w*cos(a),d*cos(a),x,z) for a in [-1.54,-1.1,-.59,0,.59,1.1,1.54]],n,exp)
def tube(c,coords,r,n=9,closed=False):
    rings=[]
    for i,p in enumerate(coords):
        v=Vector(coords[(i+1)%len(coords) if closed else min(i+1,len(coords)-1)])-Vector(coords[i-1 if i or closed else 0])
        v.normalize()
        if not i: u=v.orthogonal().normalized()
        a=u.cross(v).normalized()
        u=v.cross(a).normalized()
        rad=r[i] if type(r)==list else r
        rings.append([Vector(p)+(cos(k*2*pi/n)*u+sin(k*2*pi/n)*a)*rad for k in range(n)])
    strips(rings,c,closed)
def oval(c,x,y,z,w,d,r,n=20):
    tube(c,[(x+cos(i*pi*2/n)*w,y,z+sin(i*pi*2/n)*d) for i in range(n)],r,7,True)
def finish(id):
    mesh=bpy.data.meshes.new(id)
    mesh.from_pydata(points,[],faces);mesh.update()
    obj=bpy.data.objects.new(id,mesh);bpy.context.collection.objects.link(obj)
    names=sorted(set(colors))
    for k in names:mesh.materials.append(mats[k])
    for f,c in zip(mesh.polygons,colors):
        f.material_index=names.index(c);f.use_smooth=True
    start()
def export(id):
    bpy.ops.export_scene.gltf(filepath=os.path.join(out,id+'.glb'),export_format='GLB',export_animations=False,export_yup=True)
    bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete()
start()
# Athletic torso. V-shaped waist, exposed shoulder caps and scooped collar.
jersey=[(.917,.223,.169,0,0),(.95,.231,.17,0,0),(1.02,.207,.146,0,0),(1.18,.235,.152,0,0),(1.38,.322,.192,0,.009),(1.48,.32,.157,0,0),(1.53,.244,.118,0,0),(1.565,.11,.1,0,0)]
hull('shirt',jersey,24,.82)
ball('skin',0,1.555,0,.13,.156,.119)
ball('skin',0,1.5,.103,.135,.091,.063)
tube('white',[(-.15,1.535,.115),(-.121,1.46,.154),(0,1.406,.199),(.121,1.46,.154),(.15,1.535,.115)],.011)
finish('chest')
# Follow the back of the vest so the piping and printed crest deform with it.
def back(x,y):
    for (y0,w0,d0,_,z0),(y1,w1,d1,_,z1) in zip(jersey,jersey[1:]):
        if y0<=y<=y1:
            t=(y-y0)/(y1-y0)
            w=w0+(w1-w0)*t
            d=d0+(d1-d0)*t
            return (x,y,z0+(z1-z0)*t-d*max(0,1-abs(x/w)**(2/.82))**(.82/2)-.004)
def print_vest(col,rows):
    base=len(points)
    for j,(y,l,r) in enumerate(rows):
        for i in range(6):
            x,_,z=back(l+(r-l)*i/5,y)
            points.append((x,-z,y))
            a=base+j*6+i
            if j and i:
                faces.append((a-7,a-6,a,a-1))
                colors.append(col)
tube('band',[back(x,1.483+.046*(x/.135)**2) for x in [-.135,-.09,-.045,0,.045,.09,.135]],.012)
for s in [-1,1]:
    tube('band',[back(s*x,y) for x,y in [(.195,1.54),(.204,1.502),(.196,1.45),(.197,1.38),(.212,1.309),(.249,1.243)]],.014)
    tube('band',[back(s*x,y) for x,y in [(.247,1.246),(.21,1.18),(.19,1.1),(.189,1.02),(.208,.959)]],.01)
    print_vest('ink',[(y,s*l,s*r) for y,l,r in [(1.417,.152,.155),(1.39,.04,.135),(1.352,.034,.101),(1.321,.032,.035)]])
    print_vest('blue',[(y,s*l,s*r) for y,l,r in [(1.35,.13,.132),(1.329,.082,.111),(1.29,.032,.071),(1.258,.031,.033)]])
print_vest('gold',[(1.428,.004,.047),(1.347,-.041,.003),(1.335,-.047,-.004)])
print_vest('gold',[(1.349,-.013,.047),(1.336,-.016,.041),(1.245,-.041,-.036)])
finish('vest')
for z,y in [(.193,1.36)]:
    ball('white',.15,y,z,.062,.043,.009,12,.4)
    for s in [-1,1]:
        tube('blue',[(.098,y+s*.022,z+.006),(.202,y+s*.022,z+.006)],.004)
        tube('blue',[(.15+.016*sin(i*2*pi/3),y+s*.016*cos(i*2*pi/3),z+.01) for i in range(3)],.0027,5,True)
finish('patch')
tube('gold',[(.169*sin(a),1.48-.143*cos(a),.013+.2*cos(a)) for a in [i*pi/16 for i in range(32)]],.016,7,True)
ball('gold',0,1.303,.211,.033,.043,.012)
finish('chain')
ball('shorts',0,.888,0,.241,.119,.164,16,.76)
oval('shorts',0,.934,0,.224,.157,.018)
oval('band',0,.94,0,.231,.166,.012)
for s in [-1,1]:tube('white',[(0,.96,.157),(.031*s,.89,.169),(.033*s,.843,.17)],.006)
finish('hips')
for s,suffix in [(-1,'L'),(1,'R')]:
    x=s*.322
    ball('skin',x,1.412,0,.141,.145,.147)
    hull('skin',[(1.045,.075,.083,x,0),(1.12,.091,.104,x,0),(1.255,.126,.132,x,-.008),(1.374,.119,.122,x,0),(1.434,.096,.085,x,0)])
    ball('skin',x,1.257,.059,.087,.14,.086)
    finish('arm'+suffix)
    ball('skin',x,1.1,0,.089,.087,.094)
    hull('skin',[(.76,.069,.065,x,0),(.855,.075,.071,x,0),(1,.105,.113,x,0),(1.085,.09,.089,x,0),(1.125,.061,.06,x,0)])
    for i in range(5):
        y=.782+.021*i
        hull('white' if i%2 else 'band',[(y,.08+i*.003,.078+i*.003,x,0),(y+.023,.083+i*.003,.081+i*.003,x,0)])
    finish('fore'+suffix)
    ball('skin',x,.721,.012,.09,.111,.098,12,.55)
    for j in range(4):
        ball('skin',x-s*.022,.665,-.054+j*.042,.072,.043,.031,8)
    ball('skin',x-s*.078,.739,.054,.043,.069,.048)
    finish('hand'+suffix)
    x=.136*s
    hull('shorts',[(.526,.137,.143,x,0),(.55,.145,.151,x,0),(.74,.127,.158,x,0),(.88,.118,.138,x,0),(.91,.094,.13,x,0)],14,.81)
    for j in [-1,1]:tube('white',[(x+s*.096,.907,.022*j),(x+s*.126,.73,.022*j),(x+s*.14,.54,.022*j)],.011)
    oval('band',x,.548,0,.145,.15,.012)
    ball('skin',x,.519,0,.101,.16,.107)
    finish('thigh'+suffix)
    hull('skin',[(.111,.055,.06,x,0),(.19,.066,.073,x,-.01),(.325,.092,.107,x,-.017),(.409,.09,.094,x,0),(.471,.084,.09,x,0)])
    ball('skin',x,.447,.015,.089,.092,.092)
    hull('white',[(.107,.064,.068,x,0),(.188,.073,.078,x,-.01),(.228,.079,.089,x,-.011)])
    oval('band',x,.218,-.011,.079,.089,.01)
    finish('shin'+suffix)
    ball('shoe',x,.098,.046,.102,.091,.18,14,.63)
    ball('ink',x,.04,.061,.108,.043,.19,14,.6)
    ball('white',x,.058,.063,.109,.032,.193,14,.64)
    hull('shorts',[(.067,.09,.072,x,-.061),(.105,.102,.083,x,-.059),(.157,.081,.069,x,-.051)],14,.65)
    tube('band',[(x-.089,.081,-.083),(x-.067,.115,-.128),(x,.123,-.144),(x+.067,.115,-.128),(x+.089,.081,-.083)],.016)
    tube('gold',[(x,.104,-.144),(x,.153,-.128),(x,.173,-.096)],.014,7)
    for i in range(3):tube('band',[(x-.068,.169-i*.012,.079+i*.031),(x,.19-i*.012,.079+i*.031),(x+.068,.169-i*.012,.079+i*.031)],.009)
    finish('foot'+suffix)
    ball('ink',x,.032,.033,.105,.03,.184)
    ball('skin',x,.088,.039,.093,.06,.173)
    tube('red',[(x-.089,.087,0),(x,.144,.135),(x+.089,.087,0)],.016)
    finish('flop'+suffix)
# Jaw, ears, nose bridge, irises with catchlights and an asymmetric grin
hull('skin',[(1.563,.072,.083,0,.069),(1.59,.136,.126,0,.041),(1.672,.18,.156,0,.016),(1.759,.195,.178,0,0),(1.848,.19,.172,0,0),(1.934,.156,.144,0,-.013),(1.975,.095,.126,0,0)],22,.74)
for s in [-1,1]:
    ball('skin',s*.19,1.723,0,.041,.064,.033)
    ball('shade',s*.211,1.722,.019,.015,.034,.012)
    x=s*.075
    ball('white',x,1.75,.166,.058,.036,.024)
    ball('eyes',x,1.748,.185,.023,.027,.012)
    ball('ink',x,1.746,.194,.013,.018,.007)
    ball('white',x-.006,1.757,.201,.005,.006,.003,7)
    tube('brow',[(s*.019,1.78,.19),(s*.105,1.81,.172),(s*.148,1.8,.141)],[.016,.023,.006])
ball('skin',0,1.715,.174,.033,.059,.031)
ball('skin',0,1.693,.194,.039,.026,.026)
tube('lip',[(-.081,1.649,.162),(-.039,1.636,.173),(.025,1.635,.175),(.068,1.64,.163)],[.004,.008,.009,.003])
ball('white',-.017,1.639,.175,.042,.004,.003)
finish('head')
ball('hair',0,1.89,-.03,.205,.132,.189,18)
hull('hair',[(1.713,.131,.067,0,-.113),(1.743,.163,.101,0,-.095),(1.82,.195,.125,0,-.081),(1.904,.203,.145,0,-.052),(1.976,.161,.128,0,-.046)],22,.86)
for i in range(-4,5):
    x=i*.032
    tube('hair',[(x,1.84,-.16),(x,1.952,-.117),(x+.047,2.003-.044*abs(i/4),-.078)],[.023,.064,.009])
for s in [-1,1]:
    tube('hair',[(s*.178,1.742,.067),(s*.168,1.848,.053),(s*.121,1.92,.047)],[.011,.04,.075])
finish('crop')
# Layered, swept locks break up the silhouette from the follow camera.
for i in range(-5,6):
    x=i*.034
    edge=(i/5)**2
    z=-.196+.078*edge
    y=1.95-.053*edge+.014*sin(i*8)
    shift=.026+.018*sin(11*i)
    tube('hair' if i not in [-4,2] else 'tip',[(x,1.78+.04*edge,z+.023),(x,1.877,z+.006),(x+shift,y,z+.004),(x+.076,y+.042,z-.011)],[.006,.034,.036,.002],8)
    tube('tip' if i in [-3,1,4] else 'hair',[(x,1.87,z+.048),(x-.011,y-.002,z+.055),(x+shift,y+.064,z+.051),(x+.085,y+.086,z+.022)],[.024,.046,.032,.002],8)
    tube('hair',[(x,1.91,z+.08),(x+.015,y+.005,z+.117),(x+.047,y+.062,z+.112),(x+.073,y+.065,z+.068)],[.03,.061,.046,.002],8)
finish('sweep')
for i in range(12):
    x=(i-5.5)*.03
    h=2.055-.082*(x/.18)**2
    tube('tip' if i%4==0 else 'hair',[(x,1.884,.092),(x-.03,1.917,.13),(x+.012,h-.038,.11),(x+.067,h+.016*sin(i*87),.046),(x+.083,h+.034*sin(i*87),-.032)],[.041,.06,.059,.037,.002])
finish('quiff')
for s in [-1,1]:
    ball('ink',s*.085,1.74,.186,.081,.055,.021,10,.54)
    tube('ink',[(s*.136,1.759,.18),(s*.198,1.767,-.037)],.012)
    tube('blue',[(s*.105,1.779,.203),(s*.068,1.714,.205)],.007)
tube('ink',[(-.049,1.751,.197),(.049,1.751,.197)],.011)
finish('glasses')
tube('brow',[(-.16,1.693,.091),(-.107,1.627,.126),(0,1.591,.141),(.107,1.627,.126),(.16,1.693,.091)],[.023,.04,.059,.04,.023])
finish('beard')
export('fighter')
# Chair centred about body centre, facing +z
for s in [-1,1]:
    for t in [-1,1]:
        tube('plastic',[(s*.304,-.495,t*.284),(s*.258,-.116,t*.22),(s*.241,-.026,t*.211)],[.028,.042,.052],8)
    tube('plastic',[(s*.26,-.09,.209),(s*.282,.131,.2),(s*.285,.177,.143),(s*.276,.183,-.19),(s*.246,.141,-.221)],.03)
    tube('plastic',[(s*.24,-.06,-.21),(s*.239,.4,-.322),(s*.195,.45,-.346)],.035)
hull('plastic',[(-.094,.253,.249,0,0),(-.08,.282,.277,0,0),(-.034,.284,.278,0,0),(-.02,.262,.25,0,0)],24,.32)
for i in range(-3,4):
    x=.06*i
    tube('plastic',[(x,-.035,-.233+x*x),(x,.148,-.284+x*x),(x*.996,.378,-.36+x*x),(x*.94,.438,-.36+x*x)],[.028,.023,.018,.025],8)
for y in [.081,.41,.447]:
    tube('plastic',[(x*.056,y+.024*cos(x*.38),-.247-.26*y+(x*.056)**2*.83) for x in range(-4,5)],.035)
finish('chair');export('chair')
hull('plastic',[(.317,.603,.603,0,0),(.338,.63,.63,0,0),(.39,.625,.625,0,0),(.402,.605,.605,0,0)],32)
for s in (-1,1):
    for t in (-1,1):tube('plastic',[(s*.34,-.399,t*.34),(s*.26,.34,t*.26)],[.035,.055])
finish('table');export('table')
ball(sum(([c]*4 for c in ('blue','white','red','white','gold','white')),[]),0,0,0,.307,.307,.307,24)
for y in (-.295,.295):ball('white',0,y,0,.09,.014,.09)
finish('ball');export('ball')
oval('pink',0,0,0,.383,.383,.129,40)
for i in range(8):
    a=i*pi/4
    tube('white',[(cos(a+j*.04)*.383,0,sin(a+j*.04)*.383) for j in range(-2,3)],.131,9)
finish('ring');export('ring')
hull('green',[(-.445,.229,.229,0,0),(.36,.287,.287,0,0),(.425,.242,.242,0,0)])
oval('ink',0,.344,0,.28,.28,.03)
ball('ink',0,.422,0,.2,.016,.2)
finish('bin');export('bin')
for item,c in [('spray','orange'),('bottle','teal')]:
    hull(c,[(-.164,.05,.05,0,0),(-.14,.062,.062,0,0),(.089,.062,.062,0,0),(.12,.038,.038,0,0)])
    tube('ink',[(0,.118,0),(0,.165,0)],.041)
    oval('white',0,-.064,0,.053,.053,.014)
    finish(item);export(item)
