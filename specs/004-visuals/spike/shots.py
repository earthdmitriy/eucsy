import asyncio,sys,json
from playwright.async_api import async_playwright
from PIL import Image
async def main(shots,out,cols,W=700,H=700,crop=None):
  async with async_playwright() as p:
    b=await p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist']);pg=await b.new_page(viewport={'width':W,'height':H});pg.on('pageerror',lambda e:print('ERR',e));pg.on('console',lambda m:print('LOG',m.text) if m.type=='error' else None)
    await pg.goto('file:///tmp/sp/rider_spike.html');await pg.wait_for_function('window.spike',timeout=60000);await pg.add_style_tag(content='#p{display:none!important}');ims=[]
    for s in shots:
      print(await pg.evaluate('o=>spike.go(o)',s));await pg.screenshot(path='/tmp/sp/_.png');ims.append(Image.open('/tmp/sp/_.png').convert('RGB'))
    await b.close()
  r=-(-len(ims)//cols);a=Image.new('RGB',(W*cols,H*r));[a.paste(im,(W*(i%cols),H*(i//cols))) for i,im in enumerate(ims)];a.save(out)
asyncio.run(main(json.loads(sys.argv[1]),sys.argv[2],int(sys.argv[3])))
