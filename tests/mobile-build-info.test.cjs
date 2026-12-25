const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'../src/index.template.html'),'utf8');
test('About this app is the final Help item and includes the complete offline license',()=>{
 const main=html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)[1];
 const help=html.match(/<dialog id="helpDialog"[^>]*>([\s\S]*?)<\/dialog>/)[1];
 assert.doesNotMatch(main,/id="buildVersion"/);
 const about=help.match(/<div class="dialog-body">[\s\S]*?(<details data-bk-about class="build-details">[\s\S]*?<\/details>[\s\S]*?data-bk-copy[\s\S]*?<\/details>)\s*<\/div>\s*$/)?.[1];
 assert.ok(about,'About this app ends Help and is independent of mobile navigation');
 assert.doesNotMatch(about,/data-mobile-page/);
 assert.match(about,/<svg class="about-icon"[^>]*><circle cx="12" cy="12" r="9"\/><path d="M12 11v5"\/><circle cx="12" cy="8" r="\.8"/);
 assert.match(about,/data-i18n="buildInfo">アプリ情報<\/span>/);
 assert.match(about,/data-i18n="appLicense">本体ライセンス<\/dt><dd>MIT License<\/dd>/);
 for(const id of ['buildVersion','builtAt','licenseTitle']){
  assert.ok(about.includes('id="'+id+'"'));
  assert.equal((html.match(new RegExp('id="'+id+'"','g'))||[]).length,1);
 }
 const license=fs.readFileSync(path.join(__dirname,'../LICENSE'),'utf8').trim().replace(/\r\n/g,'\n');
 assert.equal(about.match(/<pre class="license-text" lang="en">([\s\S]*?)<\/pre>/)[1].trim().replace(/\r\n/g,'\n'),license);
});

test('keyboard disclosure activation is not mistaken for backdrop',{timeout:1000},()=>{
 const handler=html.match(/helpDialog\.addEventListener\('click',e=>\{(.*?)\}\);/)[1];
 const dialog={closed:0,getBoundingClientRect(){return{left:20,right:300,top:20,bottom:400}},close(){this.closed++}};
 const run=new Function('helpDialog','e',handler);run(dialog,{target:{},clientX:0,clientY:0});assert.equal(dialog.closed,0);run(dialog,{target:dialog,clientX:0,clientY:0});assert.equal(dialog.closed,1);
});

test('Help allocates scroll space without clipping its header',()=>{
 assert.match(html,/#helpDialog\[open\]\{display:flex;flex-direction:column\}/);
 assert.match(html,/#helpDialog \.dialog-header\{flex:0 0 auto\}/);
 assert.match(html,/#helpDialog \.dialog-body\{min-height:0;flex:1 1 auto;max-height:none;overflow:auto;overscroll-behavior:contain\}/);
});
