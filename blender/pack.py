from pathlib import Path
import numpy as np
import re
out=Path(__file__).resolve().parents[1]/'art'
root=Path.cwd()/'fire-cache'
frames=np.empty((72,384,384),dtype=np.uint8)
def read(i):
 return np.fromfile(root/f'fire{i:03}.raw',dtype=np.float32).reshape(72,48,48)
for i in range(64):
 a=read(i+36)
 if i>=54:
  q=(i-53)/11
  a=(1-q)*a+q*read(i-28)
 y,x=divmod(i,8)
 frames[:,48*y:48*y+48,48*x:48*x+48]=np.clip(np.rint(254*a),0,254).astype(np.uint8)
def run(m):
 n=len(m[0])
 return b'\xff\xff\xff'*(n//65535)+b'\xff'+(n%65535).to_bytes(2,'little')
(out/'plume.bin').write_bytes(re.sub(b'\0{4,}',run,frames.tobytes()))
