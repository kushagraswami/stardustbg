from PIL import Image, ImageDraw, ImageFont
import numpy as np
S='shots'; import sys; OUT=sys.argv[1] if len(sys.argv)>1 else 'sheets'; import os; os.makedirs(OUT, exist_ok=True)
F=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',34)
def sheet(items, cols, scale, name, title):
    ims=[(Image.open(f'{S}/{f}.png').convert('RGB'),lab) for f,lab in items]
    w=int(ims[0][0].width*scale); h=int(ims[0][0].height*scale); pad=24; lab=56
    rows=(len(ims)+cols-1)//cols
    c=Image.new('RGB',(cols*w+(cols+1)*pad,90+rows*(h+lab+pad)+pad),(36,36,38)); d=ImageDraw.Draw(c)
    d.text((pad,26),title,fill=(230,230,230),font=F)
    for i,(im,l) in enumerate(ims):
        x=pad+(i%cols)*(w+pad); y=90+(i//cols)*(h+lab+pad)
        d.text((x,y+8),l,fill=(200,200,200),font=F); c.paste(im.resize((w,h),Image.LANCZOS),(x,y+lab))
    c.save(f'{OUT}/{name}.png')
sheet([('desktop-1-hero-edge','1  Hero leaving, dust below'),('desktop-2-section2','2  Section 2'),('desktop-3-section3','3  Section 3 (words as today)'),
       ('desktop-4-section4','4  Section 4'),('desktop-5-moving','5  Fast flick: light trails'),('desktop-6-tune-open','6  Tune open')],2,0.5,'1-desktop-1440x900','Desktop 1440x900 (retina), High level: 120,000 dots, quiet centre on')
sheet([('phone-1-hero-edge','1 Hero'),('phone-2-section2','2 Sec 2'),('phone-3-section3','3 Sec 3'),('phone-4-section4','4 Sec 4'),('phone-5-moving','5 Flick'),('phone-6-tune-open','6 Tune')],6,0.5,'2-phone-390x844','Phone 390x844 (retina), Phone level: 30,000 dots, quiet centre on')
sheet([('desktop-2-section2','Section 2, quiet centre ON (1.4 m)'),('desktop-2-section2-quiet-off','Section 2, quiet centre OFF'),('desktop-4-section4','Section 4, ON'),('desktop-4-section4-quiet-off','Section 4, OFF')],2,0.5,'3-quiet-centre-desktop','Quiet centre on (left) and off (right), desktop')
sheet([('phone-2-section2','2 ON'),('phone-2-section2-quiet-off','2 OFF'),('phone-3-section3','3 ON'),('phone-3-section3-quiet-off','3 OFF'),('phone-4-section4','4 ON'),('phone-4-section4-quiet-off','4 OFF')],6,0.5,'4-quiet-centre-phone','Quiet centre on and off, phone, Sections 2, 3, 4')
# green: a 6x close-up around the brightest green dot of the desktop Section 4 shot
a=np.asarray(Image.open(f'{S}/desktop-4-section4.png').convert('RGB')).astype(int)
g=(a[:,:,1]-a[:,:,0])+(a[:,:,1]-a[:,:,2]); g[a[:,:,1]<70]=0
y,x=np.unravel_index(g.argmax(),g.shape); print('green dot at',x,y,'count of green pixels',(g>40).sum())
im=Image.open(f'{S}/desktop-4-section4.png').convert('RGB'); box=(max(0,x-200),max(0,y-120),max(0,x-200)+400,max(0,y-120)+240)
im.crop(box).resize((1200,720),Image.NEAREST).save(f'{OUT}/5-green-dot-closeup.png')
