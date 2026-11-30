import {createRequire} from 'node:module';import fs from 'node:fs';import assert from 'node:assert/strict';
const require=createRequire('D:/DSH/dsh-extensions-source/packages/sina/verify-upload-repair.mjs');const {chromium}=require('./node_modules/playwright-core');
const browser=await chromium.launch({channel:'msedge',headless:true});
try{for(const reducedMotion of ['no-preference','reduce']){const page=await browser.newPage({viewport:{width:1280,height:800},reducedMotion});const errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.route('**/*',route=>route.fulfill({status:200,contentType:'text/html',body:fs.readFileSync('D:/DSH/loader-work/index.html','utf8').replace(/<script type="module"[^>]*><\/script>/,'').replace(/<link[^>]+(?:stylesheet|modulepreload)[^>]*>/g,'')}));await page.goto('http://loader.test/');
assert.equal(await page.locator('#voiceLoader').isVisible(),true);await page.waitForTimeout(400);assert.equal(await page.evaluate(()=>window.voiceLoader.getState()),'processing');
if(reducedMotion==='no-preference')await page.screenshot({path:'D:/DSH/loader-work/loader.png'});
await page.evaluate(()=>window.voiceLoader.finish());assert.equal(await page.locator('#voiceLoader').isVisible(),false);assert.equal(await page.evaluate(()=>document.documentElement.classList.contains('workspace-loading')),false);
await page.evaluate(()=>{window.voiceLoader.show();window.voiceLoader.hide()});assert.equal(await page.locator('#voiceLoader').isVisible(),false);assert.deepEqual(errors,[]);console.log('PASS '+reducedMotion+': render, real completion, cleanup, error dismissal');await page.close();}}
finally{await browser.close()}
