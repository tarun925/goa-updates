"""Original Goa Live miniatures. Run with Blender 4.3, e.g.
blender -b -t 8 -P scripts/intro.py -- 0 0 59 /tmp/goa
Scene number 0..3, first and last frames inclusive, output directory.
"""
import bpy
from math import pi,cos,sin,radians,atan2
from mathutils import Vector as V
import random,sys,os
args=sys.argv[sys.argv.index('--')+1:]
scene,first,last=map(int,args[:3])
out=args[3]
random.seed(135+scene)
R=random.uniform
C=random.choice
tau=pi*2
s=bpy.context.scene
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
s.render.engine='CYCLES'
s.render.resolution_x=720
s.render.resolution_y=648
s.render.resolution_percentage=100
s.render.use_persistent_data=True
s.cycles.samples=4 if scene in (1,3) else 6
s.cycles.max_bounces=1
s.cycles.use_denoising=False
s.cycles.use_adaptive_sampling=False
s.cycles.seed=17
s.render.image_settings.file_format='PNG'
s.render.image_settings.color_mode='RGB'
s.render.image_settings.compression=12
s.view_settings.view_transform='Standard'
s.world.use_nodes=True
sky=s.world.node_tree.nodes.get('Background')
sky.inputs[0].default_value=(.81,.90,1,1)
sky.inputs[1].default_value=.83
bpy.ops.object.light_add(type='SUN',location=(-6,-8,12))
sun=bpy.context.object
sun.data.energy=3.1
sun.data.angle=.16
sun.data.color=(1,.90,.72)
sun.rotation_euler=(V((0,0,0))-sun.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.camera_add()
cam=bpy.context.object
s.camera=cam
cam.data.type='ORTHO'
vertices=[];faces=[];colors=[]
def mesh(points,indices,col):
    offset=len(vertices)
    vertices.extend(points)
    faces.extend([tuple(offset+i for i in face) for face in indices])
    colors.extend([col]*len(indices))
def face(points,col):mesh(points,[range(len(points))],col)
def solid(base,top,col):
    n=len(base)
    mesh(base+top,[list(reversed(range(n))),list(range(n,n*2))]+[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)],col)
def box(x,y,z,w,d,h,col,angle=0):
    base=[(x+u*cos(angle)-v*sin(angle),y+u*sin(angle)+v*cos(angle),z) for u,v in
          [(-w/2,-d/2),(w/2,-d/2),(w/2,d/2),(-w/2,d/2)]]
    solid(base,[(u,v,z+h) for u,v,_ in base],col)
def rod(a,b,r,col,end=None,n=10):
    a,b=V(a),V(b)
    axis=(b-a).normalized()
    u=axis.orthogonal().normalized(); v=axis.cross(u)
    ring=[u*cos(i*tau/n)+v*sin(i*tau/n) for i in range(n)]
    solid([a+p*r for p in ring],[b+p*(r if end is None else end) for p in ring],col)
def cyl(x,y,z,r,h,col,end=None,n=48):rod((x,y,z),(x,y,z+h),r,col,end,n)
def blob(x,y,z,r,col,h=1,n=9):
    p=[(x+r*cos(i*tau/n)*sin(j*pi/6),y+r*sin(i*tau/n)*sin(j*pi/6),z+r*h*cos(j*pi/6)) for j in range(7) for i in range(n)]
    mesh(p,[(j*n+i,j*n+n+i,j*n+n+(i+1)%n,j*n+(i+1)%n) for j in range(6) for i in range(n)],col)
white='fff9e9';cream='ffdd92';red='e64e2b';stone='a54328';wood='8c471f';dark='19343c';teal='007570';ocean='17bfc0';sand='ffc573'
green=['387c29','97c630','1e833e','75ad24','52a72a','146733']
def palm(x,y,z,size,bend):
    def center(t):return V((x+bend*size*t*t,y+size*.08*t,z+size*t))
    for j in range(14):
        rod(center(j/14),center((j+1)/14),size*(.036-.00085*j),C(['9a552b','b36539','8a532b']),size*(.032-.0009*j))
    o=center(1)
    for j in range(16):
        a=j*2.4; f=V((cos(a),sin(a),0)); side=V((-sin(a),cos(a),0))
        L=size*R(.34,.5)*(1 if j<11 else .72)
        lift=.53+j*.064
        def leaf(t):return o+f*(L*t)+V((0,0,L*(lift*t-1.13*t*t)))
        col=C(green[:4] if j>9 else green[2:])
        for i in range(13):
            t=i/13;u=(i+1)/13
            p,q=leaf(t),leaf(u)
            rod(p,q,.010*size*(1-t),'82a32a',.009*size*(1-t),5)
            for direction in (-1,1):
                fringe=side*direction+f*(.46+t*.47)+V((0,0,-.58))
                w=L*.174*sin(pi*(t+.05))**.68
                face([p,q,q+fringe*w*.83,p+fringe*w*R(.92,1.18)],col)
    for i in range(5):blob(o.x+cos(i*2)*size*.039,o.y+sin(i*2)*size*.04,o.z-.05*size,size*.037,'9c7019',1.28)
def shrub(x,y,z,r,flowers=False):
    for i in range(17):
        a=R(0,tau);u=x+r*R(0,.78)*cos(a);v=y+r*R(0,.78)*sin(a)
        h=z+r*R(.1,.7)
        blob(u,v,h,r*R(.31,.58),C(green))
        if flowers and i%2==0:blob(u,v-r*.23,h+r*.26,r*.21,C(['ef1562','ff4371','cb1941']))
def boat(x,y,z,L):
    for i,(h,col) in enumerate([(.115,red),(.18,teal),(.24,white),(.27,'e89020')]):
        def path(k,b):return [(x+L*.5*k*cos(t*tau/24),y+L*.145*k*sin(t*tau/24),z+b+.19*cos(t*tau/24)**4) for t in range(24)]
        solid(path(.73+i*.07,h-.12),path(.80+i*.07,h),col)
    face(path(.86,.272),wood)
    for dx in [-.26,-.07,.15,.28]: box(x+dx*L,y,z+.31,.105,.22*L,.04,cream)
    rod((x-.36*L,y,z+.34),(x-.36*L,y,z+1.08),.021,wood)
    face([(x-.36*L,y,z+1.08),(x-.36*L-.48,y,z+.95),(x-.36*L,y,z+.8)],red)
def surf(x,y,z,r):
    for i in range(66):
        a=R(0,tau);k=R(.45,.96)*r
        u=x+k*cos(a);v=y+k*sin(a)
        if v>-.45:continue
        box(u,v,z+.016,R(.04,.33),R(.012,.035),.014,C([white,'80f7e0','4ce9dc']),R(-.25,.18))
def beach():
    cyl(0,0,.01,4.45,.31,'099aab',4.53,96)
    cyl(0,0,.32,4.53,.1,ocean,n=96)
    for radius,height,col in [(4.15,.439,'65e4d2'),(3.92,.452,'fff7d2'),(3.81,.474,'f6ba63'),(3.7,.60,'ffd58a')]:
        ring=[]
        for i in range(128):
            a=tau*i/128
            ring.append((radius*cos(a),.85+.75*radius*sin(a)+.12*cos(5*a),height))
        solid([(x,y,.42) for x,y,z in ring],ring,col)
    surf(0,0,.42,4.48)
    for x,y,h,a in [(-2.55,.38,3.9,-.16),(-1.85,1.18,4.58,.18),(2.4,1.53,3.48,.23),(1.65,2.14,2.68,-.25)]:
        palm(x,y,.58,h,a)
        shrub(x,y,.62,.6)
    for i in range(46):
        a=R(.12,pi-.1)
        blob(3.56*cos(a),.73+2.74*sin(a),.62,R(.18,.52),C(['9b7053','9e8063','c08b59']),R(.55,1.28))
    for x in [-.92,.05]:
        for dx in [-.34,.34]:
            for v in [-1,1]:rod((x+dx,-.24-v*.52,.602),(x+dx,-.24+v*.52,1.03),.035,wood)
            rod((x+dx,-.14,1),(x+dx,.24,1.61),.045,wood)
        for i in range(7):
            u=x-.35+i*.1;col=white if i%2 else '06a59b'
            box(u+.05,-.46,1,.1,.72,.05,col)
            face([(u,-.12,1.02),(u+.1,-.12,1.02),(u+.1,.25,1.62),(u,.25,1.62)],col)
    x,y=.92,.25
    rod((x,y,.6),(x,y,2.76),.037,wood)
    for i in range(12):
        a=i*tau/12;b=(i+1)*tau/12
        def point(t,k,z):return (x+k*cos(t),y+k*sin(t),z)
        col=red if i%2 else white
        face([(x,y,2.72),point(a,.73,2.54),point(b,.73,2.54)],col)
        for j,k,h,l in [(.73,1.13,2.54,2.27),(1.13,1.13,2.27,2.12)]:
            face([point(a,j,h),point(b,j,h),point(b,k,l),point(a,k,l)],col)
    boat(.82,-2.89,.407,2.88)
    for i in range(30):
        x=R(-2.8,2.8);y=R(-1.26,1.66)
        blob(x,y,.602,R(.025,.064),C([white,sand,'d18f3f']),.54)
    return 11.4,2.15,29,18
def export():
    ob=bpy.data.meshes.new('Goa')
    ob.from_pydata(vertices,[],faces)
    ob.update()
    model=bpy.data.objects.new('Diorama',ob)
    s.collection.objects.link(model)
    materials={}
    for col in set(colors):
        m=bpy.data.materials.new(col)
        rgb=tuple((n/255)**2.2 for n in bytes.fromhex(col))+(1,)
        m.diffuse_color=rgb
        m.use_nodes=True
        bs=m.node_tree.nodes.get('Principled BSDF')
        bs.inputs['Base Color'].default_value=rgb
        bs.inputs['Roughness'].default_value=.68
        if col=='ffffff':
            bs.inputs['Emission Color'].default_value=(1,1,1,1)
            bs.inputs['Emission Strength'].default_value=.12
        materials[col]=len(ob.materials);ob.materials.append(m)
    for p,c in zip(ob.polygons,colors):p.material_index=materials[c]
    ob.validate()
    ob.update()
def render(scene_fn):
    global white
    if scene: white='e3ddcc'
    scale,focus,tilt,azimuth=scene_fn()
    box(0,0,-.5,200,200,.5,'ffffff')
    export()
    for frame in range(first,last+1):
        t=frame/59
        a=radians(azimuth+(-1 if scene%2 else 1)*(t-.5)*26)
        e=radians(tilt+2-4*t)
        cam.data.ortho_scale=scale*(1.035-.068*t)
        target=V((0,0,focus))
        cam.location=target+24*V((sin(a)*cos(e),-cos(a)*cos(e),sin(e)))
        cam.rotation_euler=(target-cam.location).to_track_quat('-Z','Y').to_euler()
        s.render.filepath=os.path.join(out,f'{scene}-{frame:02d}.png')
        bpy.ops.render.render(write_still=True)
def arch(x,y,z,w,h,col):
    r=w/2
    box(x,y,z,w,.07,h-r,col)
    face([(x+r*cos(i*pi/24),y-.035,z+h-r+r*sin(i*pi/24)) for i in range(25)],col)
def cross(x,y,z,size,col):
    box(x,y,z,size*.12,size*.12,size,col)
    box(x,y,z+size*.63,size*.66,size*.12,size*.12,col)
def church():
    cyl(0,0,.012,4.32,.34,'deb288',4.44,96)
    cyl(0,0,.35,4.44,.08,'74a834',n=96)
    box(0,1.02,.41,6.29,2.83,1.72,'e3ccb6')
    box(0,1.04,2.11,6.51,3,.11,white)
    box(0,1.42,2.22,5.68,1.81,2.22,white)
    box(0,1.42,4.44,5.79,1.99,.11,cream)
    # Raised centre, pediment and bell
    for z,w,h in [(4.52,3,.27),(4.79,2.6,.23),(5.02,2.15,.33),(5.35,1.61,.87),(6.22,1.21,.18),(6.4,.69,.17)]:
        box(0,.92,z,w,.95,h,white)
        box(0,.94,z+h-.065,w+.14,1.13,.085,'ffe3aa')
    cross(0,.68,6.54,.56,wood)
    arch(0,.396,4.97,.96,1.16,dark)
    cyl(0,.306,5.09,.33,.58,'af7940',.18)
    cyl(0,.306,5.09,.36,.075,'d69445')
    blob(0,.27,5.065,.083,wood)
    for x in [-.69,.69,-1.18,1.18]:
        box(x,.4,4.46,.09,.2,1.73 if abs(x)<.7 else .64,white)
    for side in [-1,1]:
        x=side*2.12
        box(x,1.23,2.2,1.44,1.74,3.31,white)
        for z in [2.32,3.53,4.37,5.41,5.53]:
            box(x,1.23,z,1.62,1.94,.094,'ffedc8')
        for dx in [-.63,.63]:
            box(x+dx,.31,2.24,.15,.18,3.18,white)
            for y in [.42,1.98]:
                cyl(x+dx,y,5.61,.11,.32,white,.04)
                blob(x+dx,y,5.96,.075,white)
        arch(x,.293,2.23,.76,1.2,'d09e64');arch(x,.24,2.23,.66,1.14,'512b1c')
        for z in [3.71,4.64]:
            arch(x,.292,z,.56,.64,cream);arch(x,.245,z,.46,.58,dark)
            box(x,.166,z-.05,.74,.23,.08,white)
        for dx in [-.35,.35]:
            box(x+dx,.205,4.61,.084,.15,.7,white)
        cyl(x,1.2,5.605,.5,.29,white,.24,8)
        cross(x,1.2,5.89,.46,wood)
        for dx in [-.4,.4]:
            box(2.86*side,1.19+dx,4.65,.085,.4,.56,dark)
        for dx in [.58,1.12]:
            box(side*dx,.428,2.2,.138,.22,2.23,white)
        arch(.83*side,.404,3.78,.29,.48,teal)
    for z in [2.31,3.58,4.46]:
        box(0,.415,z,2.92,.35,.082,'fff0d7')
    arch(0,.399,2.205,1.02,1.32,cream);arch(0,.34,2.21,.84,1.25,'562818')
    box(0,.282,2.21,.03,.072,1.19,'bd7c32')
    arch(0,.403,3.74,.6,.58,teal);blob(0,.264,3.94,.094,white,1.9)
    # Switchback stair flights and white balustrades
    def steps(a,b,width,n):
        a=V(a);b=V(b);d=(b-a)/n
        yaw=atan2(d.y,d.x);length=V((d.x,d.y)).length
        for i in range(n):
            p=a+d*(i+.5)
            box(p.x,p.y,.426,length+.006,width,p.z-.416,'bc9479',yaw)
        for k in [-1,1]:
            shift=V((-sin(yaw)*k*width/2,cos(yaw)*k*width/2,0))
            p=a+shift;q=b+shift
            for j in range(n+1):
                t=p+(q-p)*j/n
                box(t.x,t.y,t.z-.03,.07,.07,.32,white)
            for dz in [.04,.32]:
                off=V((0,0,dz));rod(p+off,q+off,.071,white,n=8)
    steps((0,-4.15,.44),(0,-3.16,.88),1.48,7)
    for side in [-1,1]:
        steps((side*.55,-2.8,.87),(side*2.61,-2.25,1.44),.84,12)
        steps((side*2.58,-1.69,1.44),(side*.73,-.83,2.21),.82,12)
        for x,y,z in [(2.67,-1.94,1.44),(.53,-.73,2.21),(.54,-2.89,.88)]:
            if x>2 or side==1:
                u=side*x if x>2 else 0
                width=1.15 if x>2 else 2.21
                box(u,y,.423,width,1.14,z-.42,white)
                box(u,y,z,width,1.14,.029,"bd9578")
            box(side*(x+.47),y-.48,z,.14,.14,.47,white)
            blob(side*(x+.47),y-.48,z+.5,.107,white)
        for i in range(8):
            shrub(side*R(3.38,3.72),R(-1.82,1.93),.61,R(.43,.81),i%3==0)
        for j in range(3):
            shrub(side*(1.21+j*.49),-3.24+j*.21,.48,.33,True)
        palm(side*3.06,1.43,.4,3.77+side*.42,side*.1)
    return 12.32,3.05,24,-9
def fort():
    cyl(0,0,.01,4.42,.23,'108597',4.5,96)
    cyl(0,0,.24,4.5,.1,ocean,n=96)
    surf(0,0,.34,4.45)
    cyl(0,.32,.34,3.75,1.08,'964224',3.35)
    cyl(0,.32,1.41,3.35,.09,'87ae32')
    for i in range(90):
        a=tau*i/90
        blob(3.71*cos(a),.31+3.71*sin(a),.47,R(.15,.4),C(['663e28','773416','aa6645','b7653e']),R(.6,2))
    # Laterite rampart with gun ports
    for i in range(25):
        a=(i-12)*.132
        x=3.26*sin(a);y=.34-3.26*cos(a)
        def brick(dx,dy,z,w,d,h,col):
            box(x+cos(a)*dx-sin(a)*dy,y+sin(a)*dx+cos(a)*dy,z,w,d,h,col,a)
        brick(0,0,.69,.455,.46,1.27,'a64122')
        brick(0,0,1.93,.461,.54,.1,'d67a43')
        for j in range(7):
            brick(R(-.1,.1),-.229,.79+.158*j,R(.1,.28),.035,.125,C(['853314','b84620','88361e','c15734']))
        if i%2==0:
            brick(0,0,2,.58,.47,.35,'92321a')
            brick(0,0,2.35,.63,.51,.066,'cc6331')
    for x in [-2.45,2.45]:
        cyl(x,-1.78,.53,.857,1.79,'983719',.74)
        cyl(x,-1.78,2.3,.78,.105,'be552b')
        for j in range(10):
            a=j*tau/10
            box(x+.622*sin(a),-1.78-.622*cos(a),2.4,.31,.25,.29,stone,a)
        palm(x,1.22,1.49,2.37,x*.092)
    for i in range(23):
        a=R(0,tau)
        shrub(2.38*cos(a),.38+2.34*sin(a),1.46,R(.39,.62))
    y=.45
    cyl(0,y,1.48,1.36,.31,white)
    cyl(0,y,1.79,1.26,3.72,white,.88)
    for j in range(1,4):
        z=1.72+j*.945
        r=1.26-j*.092
        cyl(0,y,z,r+.071,.108,'e8dcca')
        cyl(0,y,z+.105,r+.037,.048,white)
        for k in range(8):
            a=k*pi/4
            box(r*sin(a),y-r*cos(a),z+.34,.215,.187,.38,dark,a)
            box((r+.042)*sin(a),y-(r+.042)*cos(a),z+.316,.28,.192,.052,white,a)
    cyl(0,y,5.42,.91,.21,white,1.18)
    cyl(0,y,5.62,1.21,.12,'dbc799')
    cyl(0,y,5.73,.65,.32,white)
    cyl(0,y,6.05,.57,.64,'23686c')
    for i in range(24):
        a=i*tau/24
        cyl(1.14*cos(a),y+1.14*sin(a),5.73,.023,.46,dark,n=6)
        if i%2==0:cyl(.573*cos(a),y+.573*sin(a),6.037,.033,.68,dark,n=6)
    for z in [5.96,6.18]:
        for i in range(32):
            def post(k):return (1.14*cos(k*tau/32),y+1.14*sin(k*tau/32),z)
            rod(post(i),post(i+1),.027,dark,n=6)
    cyl(0,y,6.66,.73,.103,dark)
    cyl(0,y,6.76,.66,.39,'4c4640',.088)
    cyl(0,y,7.15,.036,.51,dark)
    return 11.81,3.2,25,26
def quarter():
    cyl(0,0,.01,4.54,.38,'a0623c',4.61,96)
    cyl(0,0,.39,4.61,.105,'daa879',n=96)
    for j in range(15):
        y=-4.3+j*.25
        for i in range(-10,11):
            x=i*.48+(j%2)*.24
            if x*x+y*y<18.5:box(x,y,.489,.47,.24,.03,C(['dba982','efc49b','e1b48f','cd9978']))
    for i,(x,y,h,color,trim) in enumerate([(-2.6,-.34,3.47,'119ca6','12505e'),(0,-.74,4.19,'ffac13','00685e'),(2.6,-.37,3.65,'ee4832','443d4c')]):
        box(x,y+1.04,.49,2.58,2.08,h,color)
        for z in [.52,h+.31,h+.51,2.21]:
            box(x,y+1,z,2.69,2.26,.103,white)
        for dx in [-1.19,1.19]:
            box(x+dx,y-.052,.52,.163,.18,h,white)
        for sign in [-1,1]:
            for k in range(18):
                u=x-1.404+k*.165
                rod((u,y+1,h+1.22),(u,y+1+sign*1.38,h+.62),.096,C(['a83718','cf4b23','c64123','c94720']),n=8)
        rod((x-1.54,y+1,h+1.23),(x+1.54,y+1,h+1.23),.116,stone)
        for dx in [-1.3,1.3]:
            face([(x+dx,y,h+.5),(x+dx,y+2,h+.5),(x+dx,y+1,h+1.22)],color)
            for u in [.53,1.55]:
                for z in [.96,2.49]:
                    box(x+dx,y+u,z,.084,.61,1.18,white)
                    box(x+dx*1.023,y+u,z+.095,.073,.47,.97,trim)
        for z in [.51,2.34]:
            for dx in [-.56,.56]:
                high=z>1
                H=h-2.12 if high else 1.54
                base=z if high or dx<0 else z+.35
                if base!=z:H-=.35
                X=x+dx
                arch(X,y-.095,base,.84,H,white)
                arch(X,y-.156,base,.66,H-.105,trim)
                for d in [-.154,.154]:
                    box(X+d,y-.192,base+.12,.235,H*.032,H-.562,dark)
                    for j in range(7):
                        box(X+d,y-.225,base+.16+j*(H-.51)/7,.23,.046,.049,trim)
                box(X,y-.229,base+H-.402,.66,.062,.057,white)
                box(X,y-.167,base,.828,.205,.083,white)
        box(x,y-.34,2.225,2.41,.68,.106,white)
        for z in [2.43,2.81]:box(x,y-.64,z,2.38,.047,.047,trim)
        for k in range(17):box(x-1.16+k*.145,y-.64,2.321,.027,.044,.49,trim)
        for k in [-1,1]:
            cyl(x+.83*k,y-.47,2.32,.154,.194,stone,.193)
            shrub(x+.83*k,y-.6,2.55,.266,True)
    for sign in [-1,1]:
        palm(sign*2.93,2,.5,4.87+sign*.48,sign*.079)
        shrub(sign*3.65,-1.38,.5,.7,True)
        x=2.74*sign
        cyl(x,-2.03,.49,.137,.37,dark,.09)
        cyl(x,-2.03,.85,.052,1.44,dark)
        cyl(x,-2.03,2.29,.115,.33,cream,.196,6)
        cyl(x,-2.03,2.61,.226,.19,dark,.02,6)
        for j in range(4):
            shrub(sign*(1.26+R(-.18,.18)),-.99,1.26+j*.59,.45,True)
    for x in [-1.74,-.56]:
        for y in [-2.89,-2.54]:
            box(x,y,.515,.071,.075,.46,dark)
    for j in range(4):
        box(-1.15,-2.9+j*.128,.966,1.67,.114,.051,wood)
    for j in range(3):
        box(-1.15,-2.48,1.029+.14*j,1.67,.064,.123,wood)
    for x in [-1.74,-.56]:box(x,-2.45,.96,.069,.06,.45,dark)
    return 12.3,2.6,24,15
render([beach,church,fort,quarter][scene])
