import{createRequire}from'node:module';import{readFile}from'node:fs/promises';
const require=createRequire(import.meta.url),{chromium}=require('./node_modules/playwright-core');
const root=process.argv[2]||'D:/DSH/sina-evidence/approved-candidate-v8';
const browser=await chromium.launch({channel:'msedge',headless:true});
try{
 const page=await browser.newPage({viewport:{width:1694,height:900}});page.setDefaultTimeout(7000);
 page.on('pageerror',error=>console.log('PAGE_ERROR',error.message));
 page.on('console',message=>{if(message.type()==='error')console.log('ERROR',message.text().slice(0,400));});
 const entry=JSON.parse(await readFile(root+'/entry.json','utf8'));
 await page.goto(entry.url,{waitUntil:'domcontentloaded',timeout:30000});
 await page.getByRole('button',{name:'Continue',exact:true}).click({timeout:2500}).catch(()=>{});
 await page.getByRole('button',{name:'Close',exact:true}).click({timeout:2500}).catch(()=>{});
 await page.getByRole('button',{name:'Sina',exact:true}).click({timeout:30000});
 await page.getByRole('button',{name:/^Upload data$/i}).click({timeout:30000});
 await page.locator('#unified-upload-data-file').setInputFiles(root+'/sample.csv');
 console.log('UPLOAD_DIALOG', (await page.getByRole('dialog').innerText()).slice(-2000));
 await page.getByRole('button',{name:/^Load Table$/i}).click();
 await page.getByText('sample.csv',{exact:true}).first().waitFor({timeout:30000});
 await page.screenshot({path:root+'/csv-upload.png'});
 console.log('CSV_UPLOAD_VISIBLE',await page.getByText('sample.csv',{exact:true}).count());
}catch(error){console.log('VERIFY_FAILED',String(error.message).replace(/token=[^\s"']+/g,'token=<redacted>'));process.exitCode=1;}
finally{await browser.close();}

