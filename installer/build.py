"""Build the per-user installer with the x64 .NET Framework compiler."""
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile,ZIP_DEFLATED
from hashlib import sha256
import subprocess,os,sys
here=Path(__file__).resolve().parent
client=here.parent/'client'
csc=Path(os.environ['WINDIR'])/'Microsoft.NET/Framework64/v4.0.30319/csc.exe'
runtime=Path(sys.argv[1]) if len(sys.argv)>1 else client/'runtime/node.exe'
if sha256(runtime.read_bytes()).hexdigest()!='63c259c81e5d472b5f11c8d506070130cb04a1ecf84b80377a34ed6ec9048088':
 raise ValueError('Use the Windows x64 Node.js 24.14.0 binary.')
def compile_cs(name,*flags,source='Setup.cs'):
 subprocess.run([csc,'/nologo','/optimize+','/codepage:65001','/platform:x64','/win32icon:cs.ico','/reference:System.Web.Extensions.dll','/reference:System.IO.Compression.dll','/reference:System.IO.Compression.FileSystem.dll','/target:winexe',*flags,'/out:'+str(name),source],cwd=here,check=True)
with TemporaryDirectory() as tmp:
 root=Path(tmp)
 compile_cs(root/'Uninstall.exe','/define:REMOVE')
 compile_cs(root/'Session.exe',source='Session.cs')
 payload=root/'payload.zip'
 with ZipFile(payload,'w',ZIP_DEFLATED,compresslevel=4) as z:
  import json,re
  files=json.loads(re.search(r'const files=(\[[^\n]+\]);',(here/'register.cjs').read_text(encoding='utf8'))[1])
  for name in files:
   if name=='register.cjs':src=here/name
   elif name in ('Uninstall.exe','Session.exe'):src=root/name
   elif name=='app/runtime/node.exe':src=runtime
   else:src=client/name.removeprefix('app/')
   z.write(src,name)
 compile_cs(here.parent/'CSMinion-BrowserSetup-v3.4.1.exe','/resource:'+str(payload)+',setup.zip','/resource:board.png,board.png')

