import { mkdir, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const { chromium } = await import(pathToFileURL(path.join(process.env.REVIEW_NODE_MODULES, 'playwright/index.mjs')).href);
const dir = 'character-review-output';
await mkdir(dir, {recursive:true});
const browser = await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
const results=[];
try {
  const page = await browser.newPage({viewport:{width:1200,height:850},deviceScaleFactor:1});
  const errors=[];
  page.on('pageerror', e=>errors.push(e.message));
  await page.goto('http://localhost:3000/tools/character-review.html');
  await page.waitForFunction(()=>document.querySelector('#metrics')?.textContent?.startsWith('Studio FPS:'),{},{timeout:60000});
  const check=async ()=>{
    const error=await page.locator('#error').textContent();
    if(error || errors.length) throw new Error([error,...errors].join('; '));
    const metrics=await page.locator('#metrics').textContent();
    const match=metrics.match(/Draw calls: (\d+) · Triangles: (\d+)/);
    if(!match || Number(match[1])<1 || Number(match[2])<1) throw new Error('No geometry rendered: '+metrics);
    return metrics;
  };
  for(const id of ['sparkbot','sprout','nova','robobuddy','learnbot']){
    await page.selectOption('#character',id);
    await page.selectOption('#loadout',id==='sparkbot'?'mega':'bare');
    for(const angle of ['0','90','180']){
      await page.locator('[data-angle="'+angle+'"]').click();
      await page.waitForTimeout(1100);
      const metrics=await check();
      const name=id+'-'+angle;
      await page.locator('#stage').screenshot({path:dir+'/'+name+'.png'});
      results.push({name,metrics});
    }
  }
  for(const id of ['sprout','nova','robobuddy']){
    await page.selectOption('#character',id);
    await page.selectOption('#loadout','mega');
    await page.selectOption('#pose','boost');
    await page.locator('[data-angle="135"]').click();
    await page.waitForTimeout(1100);
    const metrics=await check();
    await page.locator('#stage').screenshot({path:dir+'/'+id+'-mega.png'});
    results.push({name:id+'-mega',metrics});
  }
  await page.selectOption('#loadout','bare');
  await page.selectOption('#pose','neutral');
  for(const id of ['sparkpure','sparkhero']){
    await page.selectOption('#character',id);
    for(const tier of ['1','4']){
      await page.selectOption('#evolution',tier);
      await page.locator('[data-angle="45"]').click();
      await page.waitForTimeout(1500);
      const name=id+'-tier-'+tier;
      results.push({name,metrics:await check()});
      await page.locator('#stage').screenshot({path:dir+'/'+name+'.png'});
    }
  }
  for(const form of ['drive','flight','work']){
    await page.selectOption('#form',form);
    await page.waitForTimeout(1500);
    const name='sparkhero-form-'+form;
    results.push({name,metrics:await check()});
    await page.locator('#stage').screenshot({path:dir+'/'+name+'.png'});
  }
  await page.selectOption('#form','');
  await page.selectOption('#evolution','1');
  await page.selectOption('#character','sparkbot');
  await page.selectOption('#pose','neutral');
  await page.selectOption('#loadout','aqua');
  for(const angle of ['0','90','180']){
    await page.locator('[data-angle="'+angle+'"]').click();
    await page.waitForTimeout(1500);
    const name='sparkbot-aqua-'+angle;
    results.push({name,metrics:await check()});
    await page.locator('#stage').screenshot({path:dir+'/'+name+'.png'});
  }
  await page.selectOption('#loadout','aero');
  for(const angle of ['0','90','180']){
    await page.locator('[data-angle="'+angle+'"]').click();
    await page.waitForTimeout(1500);
    const name='sparkbot-aero-'+angle;
    results.push({name,metrics:await check()});
    await page.locator('#stage').screenshot({path:dir+'/'+name+'.png'});
  }
  await page.selectOption('#loadout','space');
  if(!(await page.locator('#character').isDisabled())) throw new Error('Space prototype must retain SparkBot identity');
  for(const angle of ['0','45','90','135','180']){
    await page.locator('[data-angle="'+angle+'"]').click();
    await page.waitForTimeout(1500);
    const name='sparkbot-space-'+angle;
    results.push({name,metrics:await check()});
    await page.locator('#stage').screenshot({path:dir+'/'+name+'.png'});
  }
  await page.selectOption('#loadout','bare');
  await page.locator('[data-angle="45"]').click();
  for(const tier of ['detail','eco']){
    await page.selectOption('#geometry',tier);
    await page.waitForTimeout(1500);
    const name='sparkbot-armor-'+tier;
    results.push({name,metrics:await check()});
    await page.locator('#stage').screenshot({path:dir+'/'+name+'.png'});
  }
  await page.selectOption('#geometry','detail');
  await page.selectOption('#loadout','mega');
  if(await page.locator('#character').isDisabled()) throw new Error('Character selection did not restore after Space preview');
  await page.setViewportSize({width:390,height:844});
  await page.locator('[data-angle="0"]').click();
  await page.waitForTimeout(1100);
  results.push({name:'portrait',metrics:await check()});
  await page.screenshot({path:dir+'/portrait.png',fullPage:true});
  await page.setViewportSize({width:844,height:390});
  await page.waitForTimeout(1100);
  results.push({name:'landscape',metrics:await check()});
  await page.screenshot({path:dir+'/landscape.png',fullPage:true});
} finally {
  await writeFile(dir+'/results.json',JSON.stringify(results,null,2));
  await browser.close();
}
console.log(JSON.stringify(results,null,2));
