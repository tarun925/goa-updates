"""Download the Panaji portion of the 2023 Open Buildings Temporal height band.
Run once before prepare.py with tifffile and rasterio installed. Sparse files
contain only the band blocks intersecting the pilot, not standalone GeoTIFFs.
"""
import os, subprocess, tifffile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

tiles = ['UWsKO7b5Qbg', 'wAhGIg3JbA4', 'lQ9O4wqn4vg', 'DyJ-P14BgMk']
base = 'https://storage.googleapis.com/open-buildings-temporal-data/v1/geotiffs/3bbfc_2023_06_30/'
def fetch(job):
    name, start, end = job
    data = subprocess.check_output(['curl','-fsSL','--max-time','70','--retry','2','--range',f'{start}-{end-1}',base+name])
    if len(data) != end-start:
        raise ValueError(f'Incomplete response for {name} at {start}')
    with open('/tmp/'+name,'r+b') as f:
        f.seek(start)
        f.write(data)
    print(name,start,len(data),flush=True)

def blocks(token):
    name = 'tile_'+token+'.tif'
    path = Path('/tmp')/name
    path.write_bytes(b'')
    fetch((name,0,65536))
    with tifffile.TiffFile(path) as tf:
        page=tf.pages[0]
        x,y=page.geotiff_tags['ModelTiepoint'][3:5]
        assert page.tilewidth==page.tilelength==512 and page.shape==(3,25000,25000)
        offsets,sizes=page.dataoffsets,page.databytecounts
    os.truncate(path,offsets[-1]+sizes[-1])
    jobs=[]
    # UTM zone 43N. Raster spacing is 0.5 metres. Band two holds height.
    for j in range(49):
        if y-256*j < 1710750 or y-256*(j+1)>1714300: continue
        idx=[2401+j*49+i for i in range(49) if x+i*256<374700 and x+(i+1)*256>371250]
        if not idx: continue
        lo,hi=offsets[idx[0]],offsets[idx[-1]]+sizes[idx[-1]]
        if jobs and lo-jobs[-1][2]<450000:
            jobs[-1]=(name,jobs[-1][1],hi)
        else: jobs.append((name,lo,hi))
    return jobs
if __name__=='__main__':
    with ThreadPoolExecutor(max_workers=4) as pool:
        jobs=sum(pool.map(blocks,tiles),[])
        print(len(jobs),sum(j[2]-j[1] for j in jobs),flush=True)
        list(pool.map(fetch,jobs))
