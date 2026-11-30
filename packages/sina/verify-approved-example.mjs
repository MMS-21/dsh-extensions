import{createRequire}from'node:module';import{readFile}from'node:fs/promises';
const require=createRequire(import.meta.url);const{chromium}=require('./node_modules/playwright-core');
const browser=await chromium.launch({channel:'msedge',headless:true});const page=await browser.newPage({viewport:{width:1694,height:900}});page.setDefaultTimeout(5000);
page.on('requestfailed',request=>console.log('FAILED',request.url().split('?')[0],request.failure()?.errorText));page.on('response',response=>{if(response.url().includes('sina')||response.status()>=400){console.log('SINA_RESPONSE',response.status(),response.url().split('?')[0]);if(response.status()===400)response.text().then(text=>console.log('ASSET_FAILURE',text.slice(0,350)));}});page.on('pageerror',error=>console.log('PAGE_ERROR',error.message));page.on('console',message=>{if(message.type()!=='debug')console.log('CONSOLE_ERROR',message.text().slice(0,900));});
await page.goto(JSON.parse(await readFile('D:/DSH/sina-evidence/approved-candidate-v9/entry.json','utf8')).url,{waitUntil:'domcontentloaded',timeout:30000});
await page.waitForTimeout(8000);await page.getByRole('button',{name:'Continue',exact:true}).click().catch(()=>{});await page.waitForTimeout(1000);await page.getByRole('button',{name:'Close',exact:true}).click().catch(()=>{});await page.waitForTimeout(1000);await page.getByRole('button',{name:'Sina',exact:true}).click().catch(()=>{});await page.waitForTimeout(6000);await page.getByText('Stock Prices',{exact:true}).first().click();await page.getByText('Indexed Stock Performance',{exact:true}).first().waitFor({timeout:30000});await page.locator('canvas').first().waitFor({state:'visible',timeout:30000});console.log('DRAWN_PLOTS',await page.locator('canvas,svg.marks').count());console.log('STOCK_CARDS',await page.getByText('Stock Prices',{exact:true}).count());console.log('SINA_HEADINGS',await page.locator('h1').allTextContents());await page.screenshot({path:'D:/DSH/sina-evidence/approved-candidate-v9/example-render.png'});console.log('LOADER',await page.evaluate(()=>Object.keys(window.__ModuleLoader__||{}))); console.log('SINA_SCRIPTS',await page.locator('script').evaluateAll(nodes=>nodes.map(node=>node.src).filter(src=>src.includes('sina')))); console.log('BODY', (await page.locator('body').innerText()).slice(0,2400));console.log('CLIENT_DIAGNOSTICS_COMPLETE');await browser.close();

















