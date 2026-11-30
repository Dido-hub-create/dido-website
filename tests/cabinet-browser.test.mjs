import test from 'node:test';import assert from 'node:assert/strict';import {createRequire} from 'node:module';import {mkdirSync,readFileSync} from 'node:fs';
const enabled=process.env.DIDO_BROWSER_MODULE&&process.env.DIDO_BROWSER_URL;
const storedData=page=>page.evaluate(()=>JSON.parse(localStorage.getItem('teacherHub.data.v1')));

test('cabinet online and standalone document: CRUD, reload, topics, confirmed JSON round-trip, mobile and isolation',{skip:!enabled,timeout:120000},async()=>{
 const {chromium}=createRequire(import.meta.url)(process.env.DIDO_BROWSER_MODULE);const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
 try{for(const url of [process.env.DIDO_BROWSER_URL+'/tehnologii/digitalen-kabinet/',process.env.DIDO_BROWSER_URL+'/downloads/digitalen-kabinet.html']){
  const context=await browser.newContext({acceptDownloads:true,viewport:{width:390,height:844}}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(url);assert.equal(await storedData(page),null);
  await page.locator('#btnAddResource').click();await page.locator('#fName').fill('Тест <img src=x onerror=alert(1)>');await page.locator('#fLink').fill('https://example.org/');await page.locator('#fFav').check();await page.locator('#mSave').click();
  assert.equal(await page.locator('#content img').count(),0);await page.reload();assert.equal((await storedData(page)).resources.length,1);
  await page.locator('[data-edit-res]').first().click();await page.locator('#fName').fill('Променен ресурс');await page.locator('#mSave').click();await page.reload();assert.equal((await storedData(page)).resources[0].name,'Променен ресурс');
  await page.locator('#btnAddTopic').click();await page.locator('#fName').fill('Нова тема');await page.locator('#mSave').click();assert.equal((await storedData(page)).topics.length,1);
  const downloadPromise=page.waitForEvent('download');await page.locator('[data-qa="export"]').click();const download=await downloadPromise;const path=await download.path();
  await page.locator('[data-del-res]').first().click();await page.locator('#mOk').click();assert.equal((await storedData(page)).resources.length,0);
  await page.locator('[data-nav="settings"]').evaluate(el=>el.click());
  await page.locator('#stImportFile').setInputFiles(path);await page.locator('#mOk').waitFor();assert.equal((await storedData(page)).resources.length,0);await page.locator('#mCancel').click();
  await page.locator('#stImportFile').setInputFiles([]);await page.locator('#stImportFile').setInputFiles(path);await page.locator('#mOk').click();await page.reload();assert.equal((await storedData(page)).resources.length,1);assert.equal((await storedData(page)).topics.length,1);
  await page.locator('[data-nav="dashboard"]').evaluate(el=>el.click());
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  mkdirSync('work/cabinet',{recursive:true});await page.screenshot({path:`work/cabinet/${url.includes('/downloads/')?'local':'online'}-390.png`,fullPage:true});
  await page.setViewportSize({width:1440,height:960});await page.screenshot({path:`work/cabinet/${url.includes('/downloads/')?'local':'online'}-1440.png`,fullPage:true});
  assert.deepEqual(errors,[]);await context.close();
 }
 const presentation=await browser.newContext({acceptDownloads:true,reducedMotion:'reduce'}),show=await presentation.newPage();
 for(const width of [320,390,768,1440]){
  await show.setViewportSize({width,height:960});
  await show.goto(process.env.DIDO_BROWSER_URL+'/');
  assert.equal(await show.locator('.compact-applications').count(),1);assert.equal(await show.locator('.app-gallery').count(),0);
  await show.locator('.compact-applications h2').click();
  await show.locator('.compact-applications').screenshot({path:`work/cabinet/home-apps-${width}.png`});
  assert.equal(await show.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  const nav=show.locator('#main-navigation');
  if(!await nav.isVisible())await show.locator('[aria-controls="main-navigation"]').click();
  await nav.locator('a[href="/prilozheniya/"]').click();await show.waitForURL('**/prilozheniya/');
  assert.equal(await show.locator('.app-card').count(),5);
  assert.deepEqual(await show.locator('.app-gallery h2').allTextContents(),['Дигитални дъски','Финансови инструменти','Лични органайзери','Дигитални кабинети','Фитнес тракери']);
  assert.equal(await show.locator('a.app-card').count(),1);assert.equal(await show.locator('article.app-card').count(),4);
  assert.equal(await show.locator('.app-status').count(),0);assert.equal(await show.locator('.cabinet-action').count(),0);
  assert.ok(await show.locator('article.app-card').evaluateAll(cards=>cards.every(el=>!el.hasAttribute('href')&&!el.hasAttribute('tabindex')&&getComputedStyle(el).cursor!=='pointer')));
  await show.locator('article.app-card').first().hover();
  assert.equal(await show.locator('article.app-card').first().evaluate(el=>getComputedStyle(el).transform),'none');
  await show.locator('.app-gallery img').evaluateAll(images=>Promise.all(images.map(img=>img.decode())));
  assert.ok(await show.locator('.app-art').evaluateAll(items=>items.every(el=>el.clientHeight<=170)));
  await show.locator('.app-gallery').screenshot({path:`work/cabinet/gallery-${width}.png`});
  assert.equal(await show.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  await show.locator('a.app-card').focus();await show.keyboard.press('Enter');await show.waitForURL('**/prilozheniya/digitalni-kabineti/');
  assert.equal(await show.locator('.application-card').count(),1);assert.equal(await show.locator('.cabinet-action').count(),2);
  await show.locator('.application-card').screenshot({path:`work/cabinet/category-${width}.png`});
  assert.equal(await show.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  for(const slug of ['digitalni-daski','finansovi-instrumenti','lichni-organayzeri','fitnes-trakeri']){
   await show.goto(process.env.DIDO_BROWSER_URL+'/prilozheniya/'+slug+'/');assert.equal(await show.locator('.empty-state').count(),1);assert.equal(await show.locator('.cabinet-action').count(),0);
  }
  await show.goto(process.env.DIDO_BROWSER_URL+'/tehnologii/');assert.equal(await show.locator('.app-gallery,.cabinet-action').count(),0);assert.ok(await show.locator('.category-posts a').count()>0);
  await show.goto(process.env.DIDO_BROWSER_URL+'/prilozheniya/digitalni-kabineti/');
 }
 await show.locator('.cabinet-action.online').hover();
 assert.equal(await show.locator('.online .boot').evaluate(el=>getComputedStyle(el).animationName),'none');
 await show.emulateMedia({reducedMotion:'no-preference'});
 // The browser applies media/style changes asynchronously, especially under load.
 await show.locator('.cabinet-action.online').hover();
 await show.waitForFunction(()=>getComputedStyle(document.querySelector('.online .boot')).animationName!=='none');
 assert.notEqual(await show.locator('.online .boot').evaluate(el=>getComputedStyle(el).animationName),'none');
 await show.locator('.cabinet-action.download').hover();
 await show.waitForFunction(()=>getComputedStyle(document.querySelector('.download .arrow')).animationName!=='none');
 assert.notEqual(await show.locator('.download .arrow').evaluate(el=>getComputedStyle(el).animationName),'none');
 assert.ok(await show.locator('.cabinet-action').evaluateAll(links=>links.every(el=>el.getBoundingClientRect().height>=44)));
 const getting=show.waitForEvent('download');await show.locator('.cabinet-action.download').click();const downloaded=await getting;
 assert.equal(readFileSync(await downloaded.path(),'utf8'),readFileSync('public/downloads/digitalen-kabinet.html','utf8'));
 await show.locator('.cabinet-action.online').focus();await show.keyboard.press('Enter');await show.waitForURL('**/tehnologii/digitalen-kabinet/');
 await presentation.close();
 const context=await browser.newContext(),page=await context.newPage();await page.goto(process.env.DIDO_BROWSER_URL+'/tehnologii/digitalen-kabinet/');assert.equal(await storedData(page),null);
 await page.evaluate(()=>localStorage.setItem('teacherHub.resources','broken original'));await page.reload();assert.equal(await page.evaluate(()=>localStorage.getItem('teacherHub.resources')),'broken original');await page.locator('#btnAddResource').click();await page.locator('#fName').fill('Must not overwrite');await page.locator('#mSave').click();assert.equal(await page.evaluate(()=>localStorage.getItem('teacherHub.resources')),'broken original');await context.close();
 }finally{await browser.close();}
});

test('cabinet import preserves the old database on failure and renders legacy subjects as text', {skip:!enabled, timeout:90000}, async()=>{
 const {chromium}=createRequire(import.meta.url)(process.env.DIDO_BROWSER_MODULE);
 const browser=await chromium.launch({executablePath:process.env.DIDO_CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox']});
 try{
  const context=await browser.newContext({viewport:{width:390,height:844}});
  const page=await context.newPage();
  const oldResources=[{id:'old',name:'Стар ресурс',favorite:true}];
  const oldTopics=[{id:'old-topic',name:'Стара тема',grade:'5',subject:'Математика'}];
  const legacySettings={theme:'dark'};
  await page.goto(process.env.DIDO_BROWSER_URL+'/tehnologii/digitalen-kabinet/');
  await page.evaluate(({oldResources,oldTopics,legacySettings})=>{
   localStorage.setItem('teacherHub.resources',JSON.stringify(oldResources));
   localStorage.setItem('teacherHub.topics',JSON.stringify(oldTopics));
   localStorage.setItem('teacherHub.settings',JSON.stringify(legacySettings));
  },{oldResources,oldTopics,legacySettings});
  await page.reload();
  const openSettings=()=>page.locator('[data-nav="settings"]').evaluate(el=>el.click());
  const openTopics=()=>page.locator('[data-nav="topics"]').evaluate(el=>el.click());
  const selectArchive=archive=>page.locator('#stImportFile').setInputFiles({
   name:'archive.json', mimeType:'application/json', buffer:Buffer.from(JSON.stringify(archive))
  });
  const notices=page.locator('#toast-host');
  const heading=page.locator('#content .section-title');
  const legacySubject='<em>Стар предмет</em>';
  const archive={exportedAt:'2026-11-01T00:00:00Z',resources:[{id:'new',name:'Нов ресурс',subject:'ИТ',topicId:'imported'}],topics:[
   {id:'imported',name:'<strong>Тема</strong>',description:'<i>Описание</i>',grade:'5',subject:legacySubject},
   {id:'math',name:'Алгебра',grade:'6',subject:'Математика'},
   {id:'it',name:'Информатика',grade:'7',subject:'ИТ'}
  ]};
  const legacy=()=>page.evaluate(()=>['resources','topics','settings'].map(key=>JSON.parse(localStorage.getItem('teacherHub.'+key))));
  await openTopics();
  assert.ok((await heading.allTextContents()).some(text=>text.includes('Математика')));
  assert.equal(await storedData(page),null);
  assert.equal(await page.locator('html').getAttribute('data-theme'),'dark');
  await openSettings();
  await selectArchive({resources:[],topics:[{id:'bad',name:'Невалидна тема',subject:['ИТ']}]});
  await notices.getByText('Невалиден JSON файл').waitFor();
  assert.equal(await page.locator('#mOk').count(),0);
  assert.deepEqual(await legacy(),[oldResources,oldTopics,legacySettings]);
  assert.equal(await storedData(page),null);

  const failWrite=()=>page.evaluate(()=>{
   const original=Storage.prototype.setItem;
   Storage.prototype.setItem=function(key,value){
    if(key==='teacherHub.data.v1') throw new DOMException('Simulated quota','QuotaExceededError');
    return original.call(this,key,value);
   };
  });
  await failWrite();
  await selectArchive(archive);
  await page.locator('#mOk').click();
  await notices.getByText('Импортът не беше записан. Предишните данни са запазени.').waitFor();
  assert.equal(await notices.getByText('Данните са импортирани успешно').count(),0);
  assert.equal(await storedData(page),null);
  assert.deepEqual(await legacy(),[oldResources,oldTopics,legacySettings]);
  await openTopics();
  assert.equal(await page.getByText('Стара тема',{exact:true}).count(),1);
  await page.reload();
  await openTopics();
  assert.equal(await page.getByText('Стара тема',{exact:true}).count(),1);

  await openSettings();
  await selectArchive(archive);
  await page.locator('#mOk').click();
  await notices.getByText('Данните са импортирани успешно').waitFor();
  const saved={resources:archive.resources,topics:archive.topics};
  assert.deepEqual(await storedData(page),saved);
  assert.deepEqual(await legacy(),[oldResources,oldTopics,legacySettings]);
  await page.reload();
  await openTopics();
  assert.deepEqual(await heading.allTextContents(),['5. клас · '+legacySubject,'6. клас · Математика','7. клас · ИТ']);
  assert.equal(await page.locator('#content em, #content strong').count(),0);
  await page.getByText('<strong>Тема</strong>',{exact:true}).click();
  assert.equal(await page.getByText('<i>Описание</i>',{exact:true}).count(),1);
  assert.equal(await page.locator('#content .page-sub i').count(),0);

  const beforeSecondImport=await storedData(page);
  // Reload clears the prior success notification before checking a second failure.
  await page.reload();
  await openSettings();
  await failWrite();
  await selectArchive({resources:oldResources,topics:oldTopics});
  await page.locator('#mOk').click();
  await notices.getByText('Импортът не беше записан. Предишните данни са запазени.').waitFor();
  assert.equal(await notices.getByText('Данните са импортирани успешно').count(),0);
  await page.reload();
  assert.deepEqual(await storedData(page),beforeSecondImport);

  await openSettings();
  await page.locator('#stWipe').click();
  await page.locator('#mCancel').click();
  assert.deepEqual(await storedData(page),beforeSecondImport);
  await page.locator('#stWipe').click();
  await page.locator('#mOk').click();
  await page.reload();
  assert.deepEqual(await storedData(page),{resources:[],topics:[]});
  assert.deepEqual(await legacy(),[null,null,legacySettings]);
  await context.close();
 }finally{await browser.close();}
});
