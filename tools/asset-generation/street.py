"""Build original Holon street vehicles and interactive props with Blender."""
from pathlib import Path
exec(Path(__file__).with_name('build.py').read_text(encoding='utf-8').split('# Athletic torso')[0])
for k,c in dict(paint='ffffff',glass='568da4',trim='172235',rubber='151921',alloy='c3d4dc',lamp='fff7cf',tail='fc2436',chair='354253',chrome='edf4fc',signal='ff9c22',paper='ffe69e',carton='bb743c').items():
    m=bpy.data.materials.new(k)
    m.diffuse_color=(*(linear(c[i:i+2]) for i in (0,2,4)),1)
    m.roughness=.24 if k in ('paint','glass','chrome') else .54
    mats[k]=m
def block(c,x,y,z,w,h,d):
    hull(c,[(y-h/2,w*.48,d*.48,x,z),(y-h*.38,w*.5,d*.5,x,z),(y+h*.38,w*.5,d*.5,x,z),(y+h/2,w*.48,d*.48,x,z)],12,.28)
def pane(c,a,b,d,e):
    base=len(points)
    points.extend((x,-z,y) for x,y,z in (a,b,d,e))
    faces.append((base,base+1,base+2,base+3));colors.append(c)
def axle(c,x,y,z,r,depth,n=20):
    strips([[(x+t*depth,y+cos(i*2*pi/n)*rad*r,z+sin(i*2*pi/n)*rad*r) for i in range(n)] for t,rad in [(-.5,.88),(-.38,1),(.38,1),(.5,.88)]],c)
for model,width,length,h in [('family',1.93,4.65,1.6),('sport',2,4.84,1.52),('cross',2.08,4.78,1.82),('hatch',1.85,3.95,1.62),('van',2.15,5.24,2.24)]:
    start()
    w=width/2;l=length/2;van=model=='van';sport=model=='sport'
    belt=.99+(h-1.6)*.26
    front=1.01 if not van else 1.46
    rear=-1.24 if model in ('hatch','cross') else (-2.29 if van else -1.38)
    roofFront=.54 if not van else 1.14
    roofBack=rear+(.12 if van else .26 if model in ('hatch','cross') else .53)
    # Lofted lower body, haunches and bonnet. Keep the cabin hollow.
    def loft(rows):
        strips([[(ww*math.copysign(abs(cos(a))**.46,cos(a)),bot+(top-bot)*(.5+.5*math.copysign(abs(sin(a))**.48,sin(a))),z) for a in [i*pi/12 for i in range(24)]] for z,ww,bot,top in rows],'paint')
    loft([(-l,w*.84,.34,.81),(-l+.13,w*.98,.27,belt*.98),(-l+.41,w,.235,belt),(rear,w*.99,.22,belt),(rear+.08,w*.92,.23,.45),(front-.09,w*.92,.23,.45),(front,w,.23,belt),(l-.42,w,.26,belt-.09),(l-.085,w*.951,.28,.8),(l,w*.83,.34,.68)])
    loft([(roofBack-.09,w*.72,h-.09,h-.05),(roofBack+.1,w*.82,h-.08,h),(roofFront-.12,w*.82,h-.071,h),(roofFront+.046,w*.73,h-.075,h-.045)])
    for end,top in [(front,roofFront),(rear,roofBack)]:
        a=(-.9*w,belt,end);b=(.9*w,belt,end);d=(.78*w,h-.055,top);e=(-.78*w,h-.055,top)
        pane('glass',a,b,d,e)
        for poly in [(a,e),(b,d),(a,b),(d,e)]:tube('trim',poly,.034,7)
    for s in [-1,1]:
        tube('trim',[(s*w*.88,belt,rear),(s*w*.8,h-.057,roofBack),(s*w*.8,h-.057,roofFront),(s*w*.89,belt,front)],.049)
        tube('paint',[(s*w*.921,belt,rear),(s*w*.82,h-.05,roofBack),(s*w*.82,h-.05,roofFront),(s*w*.931,belt,front)],.033)
        block('trim',s*w*.96,.286,-.12,.08,.12,l*1.21)
        for row in [0,1]:
            z=.17-row*1.14
            block('chair',s*.44,.497,z,.64,.19,.68)
            block('chair',s*.44,.78,z-.266,.632,.66,.175)
            block('trim',s*.44,1.205,z-.29,.39,.245,.144)
        if model in ('cross','van'):
            tube('alloy',[(s*.59,h,roofBack+.07),(s*.59,h+.063,roofBack+.16),(s*.59,h+.063,roofFront-.17),(s*.59,h,roofFront-.09)],.029)
    block('trim',0,belt-.13,front-.15,1.78,.225,.41)
    block('ink',0,.57,.22,.21,.37,1.25)
    for i in range(2):
        tube('trim',[(-.78+i*.77,belt+.04,front-.024),(-.294+i*.77,belt+.104,front-.037)],.015)
    # Fascias and inset grille
    for s in [-1,1]:
        block('trim',0,.346,s*l,1.58,.15,.061)
        block('chrome',0,.45,s*l,1.65,.024,.04)
        block('paper',0,.565,s*(l+.032),.573,.143,.04)
        for j in [-1,1]:
            block('trim',j*w*.622,.718,s*(l-.033),.52,.185,.104)
            block('lamp' if s==1 else 'tail',j*w*.63,.726,s*(l+.019),.465,.113,.062)
            block('signal',j*w*.845,.727,s*(l+.04),.068,.108,.05)
            block('lamp',j*w*.585,.372,s*(l+.03),.16,.041,.043)
    block('trim',0,.689,l+.026,.681,.159,.048)
    for j in range(3):block('alloy',0,.645+j*.041,l+.057,.59,.014,.01)
    ball('chrome',0,.694,l+.077,.061,.047,.014)
    if sport:
        block('trim',0,1.05,-l+.16,1.81,.062,.22)
        for s in [-1,1]:block('trim',s*.56,.971,-l+.16,.066,.146,.123)
    finish('body')
    for i in range(4):
        s=1 if i%2==0 else -1
        z1=front if i<2 else -.181
        z2=-.18 if i<2 else rear
        u=roofFront if i<2 else -.18
        v=-.18 if i<2 else roofBack
        block('paint',s*w*.94,(.31+belt)/2,(z1+z2)/2,.123,belt-.31,z1-z2-.006)
        pane('glass',(s*w*.93,belt,z1),(s*w*.93,belt,z2),(s*w*.78,h-.067,v),(s*w*.78,h-.067,u))
        tube('trim',[(s*w*.93,belt,z2),(s*w*.78,h-.067,v)],.046)
        tube('chrome',[(s*w*.96,belt,z2),(s*w*.96,belt,z1)],.017,6)
        block('alloy',s*(w+.013),belt-.135,z2+.205,.043,.046,.198)
        if i<2:
            tube('trim',[(s*w*.94,belt+.03,z1-.175),(s*(w+.13),belt+.125,z1-.22)],.048)
            ball('paint',s*(w+.123),belt+.135,z1-.23,.143,.092,.115)
            ball('glass',s*(w+.123),belt+.135,z1-.306,.122,.068,.043)
        finish('door'+str(i))
        z=(1 if i<2 else -1)*l*.625
        axle('rubber',s*(w-.04),.356,z,.362,.272)
        axle('alloy',s*(w+.092),.356,z,.254,.036)
        axle('trim',s*(w+.114),.356,z,.221,.017)
        for j in range(8 if sport else 5):
            a=j*2*pi/(8 if sport else 5)
            tube('gold' if sport else 'alloy',[(s*(w+.131),.356,z),(s*(w+.131),.356+.212*cos(a),z+.212*sin(a))],.03,5)
        axle('chrome',s*(w+.134),.356,z,.07,.038,9)
        finish('wheel'+str(i))
    export(model)
start()
block('ink',0,-.116,0,.054,.187,.06)
block('gold',0,-.205,0,.112,.035,.089)
hull('chrome',[(-.489,.006,.004,0,.037),(-.418,.015,.042,0,0),(-.223,.016,.049,0,0)])
finish('knife');export('knife')
start()
block('orange',0,-.31,0,.47,.065,.47)
for j in range(5):
    y=-.285+j*.124
    hull('white' if j in (1,3) else 'orange',[(y,.19-j*.03,.19-j*.03,0,0),(y+.124,.16-j*.03,.16-j*.03,0,0)])
finish('cone');export('cone')
start()
block('carton',0,0,0,.68,.59,.57)
block('paper',0,0,0,.123,.601,.582)
for s in [-1,1]:
    block('white',.17,.061,s*.288,.19,.143,.006)
    for i in range(5):block('ink',.119+.021*i,.07,s*.293,.01,.084,.006)
finish('box');export('box')
for name in ['basket','crate','cart']:
    start();cart=name=='cart'
    a,b,c=(.295,.46,.24) if cart else (.29,.217,.179)
    color='alloy' if cart else 'red' if name=='basket' else 'teal'
    block(color,0,-c,0,2*a,.038,2*b)
    for s in [-1,1]:
        for k in [-1,0,1]:
            block(color,s*a,k*c,0,.03,.036,2*b)
            block(color,0,k*c,s*b,2*a,.036,.03)
        for i in range(7):
            block(color,s*a,0,b*(i/3-1),.027,c*2,.032)
            block(color,a*(i/3-1),0,s*b,.032,c*2,.027)
        if cart:
            tube('alloy',[(s*a,-.508,b),(s*a,-.49,-b),(s*a,.37,-b-.12)],.023)
            for j in [-1,1]:axle('rubber',s*a,-.528,j*b,.064,.051,9)
        if name=='basket':tube('ink',[(s*a,c,0),(s*a,.31,0),(-s*a,.31,0)],.018)
    if cart:block('red',0,.37,-b-.12,.62,.061,.062)
    finish(name);export(name)
start()
for s in [-1,1]:
    block('orange',s*.595,-.11,0,.087,.72,.072)
    block('rubber',s*.595,-.445,0,.195,.091,.64)
block('white',0,.246,0,1.61,.306,.086)
for i in range(-3,4):block('red',i*.223,.246,0,.123,.31,.092)
finish('barrier');export('barrier')
start()
for s in [-1,1]:
    axle('rubber',0,-.49,s*.649,.238,.123)
    axle('alloy',0,-.49,s*.649,.167,.136)
ball('red',0,-.203,-.444,.248,.259,.456)
block('ink',0,.01,-.388,.414,.126,.619)
tube('red',[(0,-.29,-.571),(0,-.404,.399),(0,.37,.567)],.107)
tube('alloy',[(0,-.49,.644),(0,.563,.553)],.043)
block('trim',0,.563,.553,.677,.064,.061)
ball('lamp',0,.475,.575,.129,.126,.111)
finish('scooter');export('scooter')

