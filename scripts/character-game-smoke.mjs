import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { runPowerConnectRoundReview } from './power-connect-browser.mjs';
const { chromium } = await import(pathToFileURL(path.join(process.env.REVIEW_NODE_MODULES,'playwright/index.mjs')).href);
const dir='character-review-output/game';
await mkdir(dir,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
const results=[];
try {
 const base=process.env.REVIEW_GAME_URL || 'http://localhost:3000';
 await runPowerConnectRoundReview(browser, base, dir);
 const page=await browser.newPage({viewport:{width:1024,height:768},deviceScaleFactor:1});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base);
 const profile=page.getByRole('button',{name:/Open Save Profile/});
 await profile.waitFor({timeout:90000});
 await page.locator('.webgl-canvas-mount canvas').waitFor({state:'attached',timeout:90000});
 await page.waitForFunction(()=>!document.getElementById('app-splash')||document.getElementById('app-splash').classList.contains('is-hidden'),{},{timeout:90000});
 await page.getByRole('button',{name:'Audio, Speed, and App Settings',exact:true}).click();
 const settings=page.getByRole('dialog',{name:'Audio and Settings'});
 await settings.waitFor({state:'visible'});
 const release=settings.getByTestId('release-version');
 const character=settings.getByTestId('character-release');
 await character.scrollIntoViewIfNeeded();
 await release.waitFor({state:'visible'});
 await character.waitFor({state:'visible'});
 if((await release.textContent())?.trim()!=='V0.3.1 RC1 · Living Adventure')throw Error('Incorrect game release label');
 if((await character.textContent())?.trim()!=='Character V3 RC2')throw Error('Incorrect character release label');
 await settings.getByRole('button',{name:'Close Settings',exact:true}).click();
 await settings.waitFor({state:'hidden'});
 results.push({check:'game and character release identity in Settings',status:'PASS'});
 await profile.click();
 const dialog=page.getByRole('dialog',{name:'Bot Character Profile'});
 await dialog.waitFor();
 for(const id of ['sparkbot','sprout','nova','robobuddy','sparkpure','sparkhero','learnbot']){
  const button=dialog.locator('[data-character="'+id+'"]');
  await button.click();
  await page.waitForFunction(id=>document.querySelector('[data-character="'+id+'"]')?.getAttribute('aria-pressed')==='true',id);
  results.push({check:'profile character '+id,status:'PASS'});
 }
 await page.getByRole('button',{name:'Close Bot Profile'}).click();
 await page.reload();
 await profile.waitFor({timeout:90000});
 await page.waitForFunction(()=>!document.getElementById('app-splash')||document.getElementById('app-splash').classList.contains('is-hidden'),{},{timeout:90000});
 if(!(await profile.getAttribute('aria-label')).includes('LearnBot'))throw Error('Character selection was not persisted');
 results.push({check:'selected character survives reload',status:'PASS'});
 await page.screenshot({path:dir+'/title-learnbot.png'});
 if(process.env.REVIEW_OFFLINE==='1'){
  await page.waitForFunction(()=>navigator.serviceWorker.controller?.scriptURL.endsWith('/sw.js'),{},{timeout:90000});
  await page.context().setOffline(true);
  const response=await page.reload({waitUntil:'domcontentloaded'});
  if(!response?.fromServiceWorker())throw Error('Offline navigation was not served by the production service worker');
  await profile.waitFor({timeout:90000});
  await page.waitForFunction(()=>!document.getElementById('app-splash')||document.getElementById('app-splash').classList.contains('is-hidden'),{},{timeout:90000});
  if(!(await profile.getAttribute('aria-label')).includes('LearnBot'))throw Error('Selected character missing after offline reload');
  await page.locator('.webgl-canvas-mount canvas').waitFor({state:'attached',timeout:90000});
  results.push({check:'production service worker offline navigation and saved character',status:'PASS'});
  await page.screenshot({path:dir+'/offline-title.png'});
 }
 await page.getByRole('button',{name:'Play Mission 1',exact:true}).click();
 await page.getByRole('button',{name:'Home Title Screen'}).waitFor({timeout:90000});
 await page.locator('.webgl-canvas-mount canvas').waitFor({state:'attached'});
 await page.waitForTimeout(1000);
 await page.screenshot({path:dir+'/mission-landscape.png'});
 await page.setViewportSize({width:390,height:844});
 await page.waitForTimeout(1200);
 await page.screenshot({path:dir+'/mission-portrait.png'});
 if(errors.length)throw Error(errors.join('; '));
 results.push({check:'mission entry and viewport change without page errors',status:'PASS'});
 if(process.env.REVIEW_OFFLINE==='1')results.push({check:'Mission 1 entry while network disabled',status:'PASS'});
} finally {
 await writeFile(dir+'/results.json',JSON.stringify(results,null,2));
 await browser.close();
}
console.log(JSON.stringify(results,null,2));
