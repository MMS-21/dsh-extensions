import{createRequire}from'node:module';import{readFile,readdir}from'node:fs/promises';import assert from'node:assert/strict';
const require=createRequire(import.meta.url),{chromium}=require('./node_modules/playwright-core');const root='D:/DSH/sina-evidence/upload-delete-repair';
const browser=await chromium.launch({channel:'msedge',headless:true});
try{
 const page=await browser.newPage({viewport:{width:1694,height:900}});page.setDefaultTimeout(10000);
 await page.goto(JSON.parse(await readFile(root+'/entry.json','utf8')).url,{waitUntil:'domcontentloaded',timeout:30000});
 await page.getByRole('button',{name:'Sina',exact:true}).waitFor({timeout:30000});
 for(const label of ['Continue','Close']){const button=page.getByRole('button',{name:label,exact:true});if(await button.isVisible())await button.click();}
 await page.getByRole('button',{name:'Sina',exact:true}).click();
 const cards=page.locator('article').filter({hasText:'Untitled analysis'});await cards.first().waitFor({timeout:30000});const before=await cards.count();
 await cards.first().hover();await cards.first().getByRole('button',{name:/^Delete/i}).click();
 const dialog=page.getByRole('dialog');await dialog.getByRole('button',{name:/^Delete/i}).click();
 await page.waitForFunction(count=>{const root=document.querySelector('body');const hosts=[...root.querySelectorAll('*')].filter(element=>element.shadowRoot);return hosts.some(host=>[...host.shadowRoot.querySelectorAll('article')].filter(article=>article.textContent.includes('Untitled analysis')).length===count);},before-1);
 const dir=root+'/workspace/.sina/datasets';let deleted=0;for(const name of await readdir(dir))if(name.startsWith('approved-view-')){const view=JSON.parse(await readFile(dir+'/'+name,'utf8'));if(view.deletedAt)deleted++;}assert.equal(deleted,1);
 await page.screenshot({path:root+'/delete-fixed.png'});console.log('PASS: deleted exactly one isolated test session through the upstream confirmation dialog');
}catch(error){console.log('VERIFY_FAILED',String(error.message).replace(/token=[^\s"']+/g,'token=<redacted>'));process.exitCode=1;}finally{await browser.close();}
