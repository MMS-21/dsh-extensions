import{createRequire}from'node:module';import{readFile,readdir}from'node:fs/promises';import assert from'node:assert/strict';
const require=createRequire(import.meta.url),{chromium}=require('./node_modules/playwright-core');
const root='D:/DSH/sina-evidence/upload-delete-repair';
const browser=await chromium.launch({channel:'msedge',headless:true});
try{
 for(const [file,button]of [[root+'/sample.csv',/^Load Table$/i],['D:/DSH/sina-evidence/upload-two-sheets.xlsx',/^Add all to workspace$/i]]){
  const page=await browser.newPage({viewport:{width:1694,height:900}});page.setDefaultTimeout(7000);
  page.on('pageerror',error=>console.log('PAGE_ERROR',error.message));
  const entry=JSON.parse(await readFile(root+'/entry.json','utf8'));
  await page.goto(entry.url,{waitUntil:'domcontentloaded',timeout:30000});
  await page.getByRole('button',{name:'Continue',exact:true}).click({timeout:15000}).catch(()=>{});
  await page.getByRole('button',{name:'Close',exact:true}).click({timeout:15000}).catch(()=>{});
  await page.getByRole('button',{name:'Sina',exact:true}).click({timeout:30000});
  await page.getByRole('button',{name:/^Upload data$/i}).click({timeout:30000});
  await page.locator('#unified-upload-data-file').setInputFiles(file);
  await page.getByRole('button',{name:button}).click({timeout:30000});
  await page.getByRole('dialog').waitFor({state:'hidden',timeout:30000});
  await page.waitForTimeout(500);
  console.log('UPLOADED',file.split('/').at(-1));
  await page.screenshot({path:root+'/'+(file.endsWith('.csv')?'csv-fixed.png':'excel-fixed.png')});
  await page.close();
 }
 const dir=root+'/workspace/.sina/datasets';const datasets=[];
 for(const name of await readdir(dir))if(/^[a-f0-9]{64}\.json$/.test(name))datasets.push(JSON.parse(await readFile(dir+'/'+name,'utf8')));
 assert.ok(datasets.some(data=>data.columns.includes('revenue')&&data.rowCount===4),'CSV full rows persisted');
 assert.ok(datasets.some(data=>data.columns.includes('revenue')&&data.rowCount===2),'Excel sales sheet persisted');
 assert.ok(datasets.some(data=>data.columns.includes('cost')&&data.rowCount===2),'Excel costs sheet persisted');
 console.log('PASS: CSV and both Excel sheets persisted through the approved upload controls');
}catch(error){console.log('VERIFY_FAILED',String(error.message).replace(/token=[^\s"']+/g,'token=<redacted>'));process.exitCode=1;}
finally{await browser.close();}


