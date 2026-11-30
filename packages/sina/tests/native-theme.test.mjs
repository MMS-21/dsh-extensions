import{test}from'node:test';import assert from'node:assert/strict';
import{bindDshTheme}from'../native/theme-bridge.mjs';
test('uses DSH resolved theme and follows live changes without independent settings',()=>{
  let change,disposed=false;const observed=[];
  const dispose=bindDshTheme({theme:{getTheme:()=>({preference:'system',active:{colorScheme:'dark'}})},on:(name,callback)=>{assert.equal(name,'theme/change');change=callback;return()=>{disposed=true;};}},value=>observed.push(value));
  change({preference:'light',active:{colorScheme:'light'}});
  assert.deepEqual(observed,[{colorScheme:'dark'},{colorScheme:'light'}]);dispose();assert.equal(disposed,true);
});
test('forwards DSH palette values on every theme update rather than only the mode flag',()=>{
 let change,palette={background:'#191919',text:'#ffffff'};const observed=[];
 bindDshTheme({theme:{getTheme:()=>({active:{colorScheme:'dark'}})},on:(_name,callback)=>{change=callback;return()=>{};}},value=>observed.push(value),()=>({palette}));
 palette={background:'#ffffff',text:'#111111'};change({active:{colorScheme:'light'}});
 assert.deepEqual(observed,[{colorScheme:'dark',palette:{background:'#191919',text:'#ffffff'}},{colorScheme:'light',palette:{background:'#ffffff',text:'#111111'}}]);
});
