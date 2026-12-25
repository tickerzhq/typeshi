"""Objects to AVIF for the sites: 400, 900 and 1500 wide (never enlarged), with their clear ground."""
import sys,glob,os
import numpy as np
from PIL import Image
src,out=sys.argv[1],sys.argv[2];os.makedirs(out+'/turn',exist_ok=True)
only=sys.argv[3].split(',') if len(sys.argv)>3 else None
for f in sorted(glob.glob(src+'/*.png')):
    n=os.path.basename(f)[:-4]
    if only and n.split('-')[0] not in only: continue
    im=Image.open(f).convert('RGBA')
    if n in ('circle','line','drilled','weights','tools'):  # a shadow has to end before the picture does
        a=np.asarray(im).astype(np.float32);h,w=a.shape[:2];y,x=np.mgrid[0:h,0:w];edge=np.minimum(np.minimum(x,w-1-x)/w,np.minimum(y,h-1-y)/h);solid=a[...,3]>250
        a[...,3]=np.where(solid,a[...,3],np.clip((a[...,3]-14)/241,0,1)*255*np.clip(edge/.08,0,1));im=Image.fromarray(a.astype(np.uint8))
    if '-' in n: im.save(f'{out}/turn/{n.split("-")[1]}.avif',quality=52,speed=5);continue
    for w in (400,900,1500):
        k=im if im.width<=w else im.resize((w,im.height*w//im.width),Image.LANCZOS); k.save(f'{out}/{n}-{w}.avif',quality=62 if w>400 else 55,speed=5)
