'use strict';
// Presentation and interaction prototype. All saves, settings and results stay local.
const $ = selector => document.querySelector(selector);
const $$ = selector => Array.from(document.querySelectorAll(selector));
const frame = $('#game-frame');
const screen = $('#screen');
const scene = $('#scene');
const modalRoot = $('#modal-root');
const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
const params = new URLSearchParams(location.search);
const uiSound = window.YorollSound;
const skinMotion = window.YorollSkinMotion;
const embeddedInSkins=window.parent!==window&&params.get('host')==='skins';
const galleryPreview=window.parent!==window&&params.get('host')==='gallery';
if(params.has('capture')||embeddedInSkins||galleryPreview)document.body.classList.add('capture');
const pages = [
 ['splash','启动'],['home','默认首页'],['cover','封面首页'],['chapters','章节选择'],
 ['tree','剧情树'],['affinity','角色好感度'],['saves','切换存档'],['settings','设置'],['logout','退出登录'],
 ['gameplay','游戏内'],['pause','暂停'],['choice','限时选择'],['qte','QTE'],['result','章节完成'],['failure','失败'],['gameover','游戏结束'],['exit','退出确认']
];
const pageNames = Object.fromEntries(pages);
const icons = {
 back:'<path d="m14 5-7 7 7 7"/>', arrow:'<path d="M4 12h15m-6-6 6 6-6 6"/>',
 'back-filled':'<path d="M20.5 .5 4 12l16.5 11.5L14.7 12Z" fill="currentColor" stroke="none"/>',
 chevron:'<path d="m6 9 6 6 6-6"/>', close:'<path d="m6 6 12 12M18 6 6 18"/>',
 settings:'<path d="m9 3 .8-1h4.4l.8 1 .6 2 1.7 1 2.1-.4 2.2 3.8-1.3 1.7v2l1.3 1.7-2.2 3.8-2.1-.4-1.7 1-.6 2-.8 1H9l-.8-1-.6-2-1.7-1-2.1.4-2.2-3.8 1.3-1.7v-2L1.6 9.5l2.2-3.8 2.1.4 1.7-1Z" transform="translate(1 1) scale(.91)"/><circle cx="12" cy="12" r="3.3"/>',
 user:'<path d="M19 21v-2a7 7 0 0 0-14 0v2M12 12a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9Z"/>',
 tree:'<path d="M5 4v16M5 7h9m-9 10h9m0-10v10m0-5h6"/><circle cx="20" cy="12" r="1.5"/>',
 play:'<path d="m8 4 12 8-12 8Z"/>', pause:'<path d="M8 4v16m8-16v16"/>',
 'play-circle':'<circle cx="12" cy="12" r="9"/><path d="m10 8 4 4-4 4"/>',
 lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
 check:'<path d="m4 12 5 5L20 6"/>', trash:'<path d="M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7"/>',
 replay:'<path d="M5 8a8 8 0 1 1-.3 8M5 3v5h5"/>', volume:'<path d="m11 4-5 4H2v8h4l5 4Zm4 4a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
 'volume-off':'<path d="m11 4-5 4H2v8h4l5 4Z"/><path d="m16 9 6 6m0-6-6 6"/>'
};
icons.heart='<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/>';
const icon = (name,extra='') => `<svg viewBox="0 0 24 24" aria-hidden="true" ${extra}>${icons[name]||icons.arrow}</svg>`;
const buttonClasses = kind => `btn ${kind}${kind.split(/\s+/).includes('btn-primary')?' btn-glass':''}`;
const button = (label,action,kind='',iconName='') => `<button class="${buttonClasses(kind)}" data-action="${action}">${iconName?icon(iconName):''}<span>${label}</span></button>`;
const goButton = (label,route,kind='',iconName='') => `<button class="${buttonClasses(kind)}" data-route="${route}">${iconName?icon(iconName):''}<span>${label}</span></button>`;
let currentPage = 'home';
let previousPage = 'home';
let sceneKey = '';
let transitionId = 0;
let enterAnimations = new Set();
let timers = new Set();
let resultSoundRequest = null;
let failureSoundRequest = null;
let gameoverSoundRequest = null;
let modalPreviousFocus = null;
let modalCloseMotion = null;
const MODAL_CLOSE_TIMING = Object.freeze({content:110,lead:80,veil:200});
let confirmAction = null;
let choicePaused = false;
let playbackPaused = false;
let playbackChrome = null;
let playbackRate = 1;
let playbackPosition = 0;
const optionsMenuMotions = new Map();
const OPTIONS_MENU_MOTION = Object.freeze({enter:280,exit:180,enterOffset:6,exitOffset:4,scale:.985,enterEasing:'cubic-bezier(.16,1,.3,1)',exitEasing:'cubic-bezier(.22,.68,.25,1)'});
const PLAYBACK_RATES = [1,1.25,1.5,2];
const PLAYBACK_DURATION = 24000;
let playbackStoryNode = null;
let qteDone = false;
let audioMuted = uiSound.isMuted();
let signedIn = true;
let toastMotion = null;
const TOAST_MOTION = Object.freeze({duration:2600,surfaceEnter:440,contentDelay:140,contentEnter:280,contentExitStart:2050,contentExit:170,surfaceExitStart:2140});
const saveTimestamp=()=>{const date=new Date(),part=value=>String(value).padStart(2,'0');return `${date.getFullYear()}-${part(date.getMonth()+1)}-${part(date.getDate())} ${part(date.getHours())}:${part(date.getMinutes())}`;};
const initialSlots = [ {chapter:'第 1 章',scene:'race-start-2',date:saveTimestamp(),progress:22},null,null ];
const slots = initialSlots.map(v=>v?{...v}:null);
let activeSlot=0;
const saveProgress=()=>slots[activeSlot]?.progress||0;
const sceneLabel=save=>save?.scene==='race-start-2'?'蓄势待发':'起跑之前';
const settingState = {master:100,video:100,sfx:100,music:100,language:'跟随系统'};
const settingsRows = [['master','主音量'],['video','视频音量'],['sfx','音效音量'],['music','音乐音量']];
function syncSoundControls(){
 audioMuted=uiSound.isMuted();
 $$('[data-action="toggle-preview-audio"]').forEach(button=>{button.textContent=document.documentElement.dataset.audioPreviewPaused==='true'?'继续声音':'暂停声音';});
 $$('[data-action="sound-toggle"]').forEach(button=>{
  button.setAttribute('aria-pressed',String(!audioMuted));
  const label=button.querySelector('[data-sound-label]');
  const text=button.closest('.review-panel')?(audioMuted?'声音已关闭':'声音已开启'):(audioMuted?'关闭':'开启');
  if(label&&label.textContent!==text)label.textContent=text;
  if(button.classList.contains('sound-toggle-button')){
   button.title=audioMuted?'声音已关闭，点击开启':'关闭全部声音';
   if(button.dataset.muted!==String(audioMuted)){button.dataset.muted=String(audioMuted);button.innerHTML=icon(audioMuted?'volume-off':'volume');}
  }
 });
 $$('[data-action="audition-sound"]').forEach(button=>{button.disabled=audioMuted||settingState.master===0||settingState.sfx===0;const label=currentPage==='failure'?'试听死亡音':currentPage==='gameover'?'试听结束音':'试听音效';if(button.textContent!==label)button.textContent=label;});
 $$('[data-action="restart-music"]').forEach(button=>{button.disabled=audioMuted||settingState.master===0||settingState.music===0||['gameplay','pause','choice','qte','result','failure','gameover'].includes(currentPage);});
 const status=$('#sound-status');
 if(status){const state=document.documentElement.dataset.audioState;const text=audioMuted?'全部声音已关闭':settingState.master===0||settingState.sfx===0?'界面音量为零':state==='unavailable'?'声音暂不可用':state==='locked'?'首次点击后启用声音':state==='loading'?'声音准备中':'Hover · 点击 · 页面切换';if(status.textContent!==text)status.textContent=text;}
 const musicStatus=$('#music-status');
 if(musicStatus){const phase=document.documentElement.dataset.musicPhase;const text=audioMuted?'全部声音已关闭':Number(document.documentElement.dataset.musicGain)===0?'开场音量为零':phase==='opening'?'开场音 · 播放中':phase==='fading'?'开场音 · 渐弱中':phase==='ended'?'开场音 · 已结束':phase==='paused'?'开场音 · 已暂停':phase==='loading'?'开场音 · 准备中':phase==='unavailable'?'开场音 · 暂不可用':phase==='locked'?(document.documentElement.dataset.musicResumeAvailable==='true'?'点击后继续开场音':'首次点击后播放开场音'):'开场音 · 未播放';if(musicStatus.textContent!==text)musicStatus.textContent=text;}
}
function applySoundLevels(){uiSound.setLevels({master:settingState.master/100,sfx:settingState.sfx/100,isMuted:audioMuted});window.YorollMusic.setLevels({master:settingState.master/100,music:settingState.music/100});syncSoundControls();}
function toggleInterfaceSound(){audioMuted=!audioMuted;applySoundLevels();if(!audioMuted)uiSound.play('click');toast(audioMuted?'全部声音已关闭':'声音已开启');}
document.addEventListener('ui-audio-state',syncSoundControls);
document.addEventListener('home-music-state',syncSoundControls);
// Demonstration chapters for interaction testing, separate from the online Race data.
const CHAPTER_PREVIEWS = [
 {name:'起跑之前',cover:'assets/garage.jpg',progress:22,position:'50% center'},
 {name:'雨夜出发',cover:'assets/chapter-night.webp',progress:64,position:'50% center'},
 {name:'山路晨光',cover:'assets/chapter-mountain.webp',progress:100,position:'50% center'},
 {name:'港湾暗线',cover:'assets/chapter-harbor.webp',progress:0,position:'50% center'},
 {name:'城市回响',cover:'assets/chapter-night.webp',progress:35,position:'35% center'},
 {name:'回到车库',cover:'assets/garage.jpg',progress:0,position:'62% center'},
 {name:'雾中弯道',cover:'assets/chapter-mountain.webp',progress:0,position:'62% center'},
 {name:'远港灯火',cover:'assets/chapter-harbor.webp',progress:0,position:'38% center'},
 {name:'最后一班雨',cover:'assets/chapter-night.webp',progress:0,position:'65% center'},
 {name:'引擎再响',cover:'assets/garage.jpg',progress:0,position:'30% center'},
 {name:'翻越山脊',cover:'assets/chapter-mountain.webp',progress:0,position:'35% center'},
 {name:'向终点驶去',cover:'assets/chapter-harbor.webp',progress:0,position:'65% center'}
];
let selectedChapter = 0;
let chapterSwitchId = 0;
let chapterBackdropMotion = null;
let chapterCopyMotions = [];
let chapterControlsCleanup = null;
let chapterRailMove = null;
const chapterRailPosition = { x: 0, y: 0 };
const resetChapterRail = () => { chapterRailPosition.x = chapterRailPosition.y = 0; };
let ignoreChapterClickUntil = 0;
let ignoreChapterHoverUntil = 0;
const activeChapter = () => ({...CHAPTER_PREVIEWS[selectedChapter],number:selectedChapter+1});
const chapterProgress = () => selectedChapter===0?saveProgress():activeChapter().progress;
function chapterInfoMarkup(){
 const chapter=activeChapter(),progress=chapterProgress();
 return `<div class="chapter-feature" data-enter="chapter-copy"><img src="${chapter.cover}" loading="lazy" alt="" data-chapter-index="${selectedChapter}" style="object-position:${chapter.position}"></div>
 <h2 data-enter="chapter-copy">第 ${chapter.number} 章</h2><p class="chapter-desc" data-enter="chapter-copy">${chapter.name}</p>
 <div class="chapter-progress" data-enter="chapter-copy"><div class="small-progress" role="progressbar" aria-label="章节进度" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${progress}"><span style="width:${progress}%"></span></div><span class="chapter-progress-value" aria-hidden="true">${progress}%</span></div>`;
}
function timeout(fn,ms){const id=setTimeout(()=>{timers.delete(id);fn();},ms);timers.add(id);return id;}
function track(animation,release=true){
 enterAnimations.add(animation);
 if(release)animation.finished.then(()=>{enterAnimations.delete(animation);animation.cancel();}).catch(()=>{});
 return animation;
}
function animate(element,keyframes,timing,release=true){
 if(!element)return null;
 if(motionPreference.matches)return null;
 return track(element.animate(keyframes,{fill:'both',...timing}),release);
}
function enter(element,{x=0,y=18,scale=1,delay=0,duration=620,blur=0}={}){
 return animate(element,[{opacity:0,transform:`translate3d(${x}px,${y}px,0) scale(${scale})`,filter:`blur(${blur}px)`},{opacity:1,transform:'translate3d(0,0,0) scale(1)',filter:'blur(0px)'}],{duration,delay,easing:'cubic-bezier(.16,1,.3,1)'});
}
function enterThemed(element,group,index,defaults){
 const pose=skinMotion.entry(group,index,defaults);
 return animate(element,skinMotion.frames(pose,unit),{duration:pose.duration,delay:pose.delay,easing:pose.easing});
}
function cancelPageMotion(){
 playbackChrome?.dispose();playbackChrome=null;
 rememberPlaybackPosition();
 cancelAnimationFrame(playbackSeekFrame);playbackSeekFrame=0;playbackSeeking=false;
 optionsMenuMotions.clear();
 resultSoundRequest=null;delete frame.dataset.resultSound;
 failureSoundRequest=null;delete frame.dataset.failureSound;
 gameoverSoundRequest=null;delete frame.dataset.gameoverSound;
 disposeStoryScroll();
 for(const animation of enterAnimations)animation.cancel();
 enterAnimations.clear();
 for(const timer of timers)clearTimeout(timer);
 timers.clear();
}
function unit(value){return (window.YorollLayout?.isMobile?window.YorollLayout.unit:Math.min(frame.clientWidth/1920,frame.clientHeight/1080))*value;}
function footer(left='',right='<span><span class="keycap">Esc</span> 返回</span>'){
 return `<footer class="page-footer" data-enter="footer"><div>${left}</div><div class="key-hints">${right}</div></footer>`;
}
function pageHeading(title,back='home',meta=''){
 return `<div class="back-heading" data-enter="heading"><button class="icon-button back-button" data-route="${back}" aria-label="返回">${icon('back-filled')}</button><h1>${title}</h1></div>${meta?`<div class="page-meta" data-enter="meta">${meta}</div>`:''}`;
}
function soundButton(){
 return `<button class="icon-button sound-toggle-button" data-action="sound-toggle" data-muted="${audioMuted}" aria-label="声音开关" aria-pressed="${!audioMuted}" title="${audioMuted?'声音已关闭，点击开启':'关闭全部声音'}">${icon(audioMuted?'volume-off':'volume')}</button>`;
}
function header(){
 return `<header class="topbar"><button class="brand" data-route="home" aria-label="Yoroll 首页" data-enter="brand"><img src="assets/yoroll-logo.png" alt="yoroll"></button><div class="header-actions"><div data-enter="header">${soundButton()}</div><div data-enter="header"><button class="icon-button" data-route="settings" aria-label="设置">${icon('settings')}</button></div><div data-enter="header"><button class="account" data-action="logout" aria-label="账号"><span class="avatar">${icon('user')}</span><span>${signedIn?'演示玩家':'未登录'}</span></button></div></div></header>`;
}
function homeView(cover=false){
 return `${header()}<nav class="home-menu" aria-label="游戏菜单">${[[saveProgress()>0?'继续游戏':'开始游戏','gameplay'],['章节选择','chapters'],['好感度','affinity'],['切换存档','saves'],['设置','settings'],['退出','exit']].map(([label,route])=>`<div data-enter="menu" class="home-item home-item--${route}" data-start-state="${route==='gameplay'?(saveProgress()>0?'continue':'start'):''}"><button data-route="${route}"><span class="home-menu-label">${label}</span></button></div>`).join('')}</nav>${cover?'<div class="cover-wordmark" data-enter="wordmark"><img src="wall/assets/nocturne-logo.webp" alt="Nocturne"></div>':''}`;
}
function splashView(){return `<div class="splash-logo" data-enter="splash-logo"><img src="assets/yoroll-logo.png" alt="yoroll"></div><button class="splash-start" data-route="home" data-enter="splash-start"><span>点击任意位置开始</span></button><div class="splash-copy" data-enter="footer">YOROLL · INTERACTIVE STORIES</div>`;}
function chaptersView(){
 const chapterCards=CHAPTER_PREVIEWS.map((chapter,index)=>{
  const number=index+1;
  const selected=index===selectedChapter;
  return `<div class="chapter-cell" data-enter="chapter-card"><button class="chapter-card ${selected?'is-selected':''}" data-chapter-index="${index}" aria-pressed="${selected}" tabindex="${selected?0:-1}" aria-label="第 ${number} 章，${chapter.name}"><span class="chapter-artwork"><img src="${chapter.cover}" alt="" draggable="false" style="object-position:${chapter.position}"></span><span class="card-label">第 ${number} 章</span><span class="chapter-index-title" aria-hidden="true"><span class="chapter-index-number">${String(number).padStart(2,'0')}</span><span class="chapter-index-name">${chapter.name}</span></span></button>${storyDustMarkup('node-dust chapter-dust')}</div>`;
 }).join('');
 return `${pageHeading('章节选择','home')}
 <div class="chapter-browser"><div class="chapter-summary"><section class="chapter-info">${chapterInfoMarkup()}</section><div class="chapter-actions"><div data-enter="action">${goButton('剧情树','tree','','tree')}</div><div data-enter="action">${goButton(chapterProgress()>0?'继续游戏':'开始游戏','gameplay','btn-primary','play-circle')}</div></div></div>
 <div class="chapter-rail"><div class="chapter-strip" aria-label="章节列表">${chapterCards}</div><button class="chapter-rail-arrow chapter-rail-arrow-left" data-action="chapter-scroll-left" aria-label="向左滚动章节">${icon('back')}</button><button class="chapter-rail-arrow chapter-rail-arrow-right" data-action="chapter-scroll-right" aria-label="向右滚动章节">${icon('back')}</button></div></div>
 ${footer(`<div class="chapter-browse-meta"><span id="chapter-count">${String(selectedChapter+1).padStart(2,'0')} / ${CHAPTER_PREVIEWS.length}</span><span>拖动或滚轮浏览</span></div>`, '<span><span class="keycap">←</span><span class="keycap">→</span> 切换章节</span><span><span class="keycap">Enter</span> 开始</span><span><span class="keycap">Esc</span> 返回</span>')}<div class="sr-only" id="chapter-announcement" role="status" aria-live="polite"></div>`;
}
function dropChapterLayer(image){
 for(const animation of [...enterAnimations])if(animation.effect?.target===image){enterAnimations.delete(animation);animation.cancel();}
 image.remove();
}
function chapterImage(chapter){
 const image=new Image();
 image.alt='';
 image.decoding='async';
 image.src=chapter.cover;
 image.className='chapter-background';
 image.dataset.chapterIndex=String(chapter.number-1);
 image.style.objectPosition=chapter.position;
 return image;
}
function keepChapterImage(layer,image){
 if(image.parentElement!==layer)layer.append(image);
 image.style.opacity='1';
 for(const old of layer.querySelectorAll(':scope > img'))if(old!==image)dropChapterLayer(old);
}
function settleChapterBackdrop(){
 if(!sceneKey.startsWith('chapter-'))return;
 const current=scene.querySelector(`img[data-chapter-index="${selectedChapter}"]`)||chapterImage(activeChapter());
 const pose=getComputedStyle(current).transform;
 current.style.transform=pose&&pose!=='none'?pose:'scale(1.025)';
 for(const animation of [...enterAnimations])if(animation.effect?.target===current){enterAnimations.delete(animation);animation.cancel();}
 keepChapterImage(scene,current);
 sceneKey=`chapter-${selectedChapter}`;
}
function disposeChapterControls(){
 chapterSwitchId++;
 chapterBackdropMotion?.animation?.cancel();
 chapterBackdropMotion=null;
 stopChapterCopyMotion();
 chapterControlsCleanup?.();chapterControlsCleanup=null;chapterRailMove=null;
 settleChapterBackdrop();
}
async function switchChapterBackdrop(chapter,direction,request){
 const image=chapterImage(chapter);
 const isCurrent=()=>request===chapterSwitchId&&currentPage==='chapters';
 try{await image.decode();}catch{return;}
 if(!isCurrent())return;
 // Finish the current blend before adding another full-size image.
 const previous=chapterBackdropMotion;
 if(previous){
  previous.animation?.updatePlaybackRate(2);
  await previous.done;
  if(!isCurrent())return;
 }
 sceneKey=`chapter-${selectedChapter}`;
 const feature=$('.chapter-feature');
 const picture=image.cloneNode();
 picture.removeAttribute('class');
 const framed=feature.getClientRects().length>0;
 const layer=framed?feature:scene;
 const visual=framed?picture:image;
 if(framed)keepChapterImage(scene,image);
 else keepChapterImage(feature,picture);
 if(motionPreference.matches||getComputedStyle(layer).visibility==='hidden'){
  keepChapterImage(layer,visual);
  return;
 }

 visual.style.opacity='0';
 layer.append(visual);
 const transition={animation:null,done:null};
 transition.done=(async()=>{
  // Skins can supply a different source through CSS. Decode the actual artwork before revealing it.
  const content=getComputedStyle(visual).content;
  if(content.startsWith('url("')&&content.endsWith('")')){
   const artwork=new Image();
   artwork.src=content.slice(5,-2);
   try{await artwork.decode();}catch{dropChapterLayer(visual);return;}
  }
  if(!isCurrent()){
   if(visual.style.opacity==='0')dropChapterLayer(visual);
   return;
  }
  const pose=skinMotion.chapter();
  const from=framed?'none':`translate3d(${unit(direction*pose.x*.55)}px,${unit(direction*pose.y*.55)}px,0) scale(1.045)`;
  const to=framed?'none':'scale(1.025)';
  const fade=animate(visual,[{opacity:0,transform:from},{opacity:1,transform:to}],{duration:Math.min(560,pose.duration*.82),easing:pose.easing},false);
  transition.animation=fade;
  if(fade){try{await fade.finished;}catch{return;}}
  visual.style.transform=to;
  keepChapterImage(layer,visual);
  if(fade){enterAnimations.delete(fade);fade.cancel();}
 })();
 chapterBackdropMotion=transition;
 await transition.done;
 if(chapterBackdropMotion===transition)chapterBackdropMotion=null;
}
function stopChapterCopyMotion(){
 for(const animation of chapterCopyMotions){
  enterAnimations.delete(animation);
  animation.cancel();
 }
 chapterCopyMotions=[];
}
function switchChapterInfo(chapter,direction){
 const info=$('.chapter-info'),progress=chapterProgress();
 stopChapterCopyMotion();
 const heading=info.querySelector('h2'),description=info.querySelector('.chapter-desc');
 const progressValue=info.querySelector('.chapter-progress-value'),bar=info.querySelector('.small-progress');
 heading.textContent=`第 ${chapter.number} 章`;
 description.textContent=chapter.name;
 progressValue.textContent=`${progress}%`;
 bar.setAttribute('aria-valuenow',progress);
 bar.firstElementChild.style.width=`${progress}%`;
 if(motionPreference.matches)return;
 const pose=skinMotion.chapter();
 const initial={opacity:.7,transform:`translate3d(${unit(direction*pose.x*.35)}px,${unit(direction*pose.y*.35)}px,0)`};
 chapterCopyMotions=[heading,description,progressValue].filter(part=>part.getClientRects().length).map(part=>
  animate(part,[initial,{opacity:1,transform:'none'}],{duration:260,easing:pose.easing}));
}
async function selectChapter(index,{focus=false}={}){
 if(currentPage!=='chapters'||index<0||index>=CHAPTER_PREVIEWS.length)return;
 if(index===selectedChapter){uiSound.play('chapter',{level:.27,throttle:220});if(focus)$(`.chapter-card[data-chapter-index="${index}"]`)?.focus({preventScroll:true});return;}
 const direction=index>selectedChapter?1:-1;
 selectedChapter=index;
 uiSound.play('chapter',{level:.44,throttle:220});
 const chapter=activeChapter();const request=++chapterSwitchId;
 frame.dataset.chapter=String(chapter.number);frame.dataset.chapterTransition='changing';
 $$('.chapter-card').forEach((card,i)=>{const active=i===index;card.classList.toggle('is-selected',active);card.setAttribute('aria-pressed',String(active));card.tabIndex=active?0:-1;});
 $('#chapter-count').textContent=`${String(chapter.number).padStart(2,'0')} / ${CHAPTER_PREVIEWS.length}`;
 $('.chapter-actions [data-route="gameplay"] span').textContent=chapterProgress()>0?'继续游戏':'开始游戏';
 $('#chapter-announcement').textContent=`已选择第 ${chapter.number} 章，${chapter.name}`;
 if(focus)$(`.chapter-card[data-chapter-index="${index}"]`)?.focus({preventScroll:true});
 chapterRailMove?.(0,index);
 switchChapterInfo(chapter,direction);
 await switchChapterBackdrop(chapter,direction,request);
 if(request===chapterSwitchId&&currentPage==='chapters')frame.dataset.chapterTransition='ready';
}
function bindChapterRail(){
 const strip=$('.chapter-strip');
 if(!strip)return;
 const previous=$('.chapter-rail-arrow-left'),next=$('.chapter-rail-arrow-right');
 const controller=new AbortController(),options={signal:controller.signal};
 const openingMotions=[];
 let vertical=false,viewSize=0,limit=0,startInset=0,endInset=0;
 let drag=null,dragFrame=0,motionFrame=0,target=null,position=0,previousTime=0,decay=64;
 const axis=()=>vertical?'y':'x';
 const scrollProperty=()=>vertical?'scrollTop':'scrollLeft';
 const offset=()=>strip[scrollProperty()];
 const coordinate=event=>vertical?event.clientY:event.clientX;
 const cellStart=cell=>vertical?cell.offsetTop:cell.offsetLeft;
 const clamp=value=>Math.max(0,Math.min(limit,value));
 function update(){
  const current=offset();
  chapterRailPosition[axis()]=current;
  const atStart=current<=1,atEnd=current>=limit-1;
  if(previous.disabled!==atStart)previous.disabled=atStart;
  if(next.disabled!==atEnd)next.disabled=atEnd;
 }
 function place(value){
  strip[scrollProperty()]=value;
 }
 function finishOpening(){
  for(const animation of openingMotions){
   enterAnimations.delete(animation);
   animation.cancel();
  }
  openingMotions.length=0;
 }
 function stopMotion(){
  cancelAnimationFrame(motionFrame);
  motionFrame=0;
  target=null;
  strip.classList.remove('is-scrolling');
 }
 function advance(now){
  if(!strip.isConnected){stopMotion();return;}
  const elapsed=Math.min(40,Math.max(0,now-previousTime));
  previousTime=now;
  const movement=(target-position)*(1-Math.exp(-elapsed/decay));
  const speedLimit=elapsed*3.2;
  position+=Math.max(-speedLimit,Math.min(speedLimit,movement));
  if(Math.abs(target-position)<.5){
   place(target);
   stopMotion();
   return;
  }
  place(position);
  motionFrame=requestAnimationFrame(advance);
 }
 function slideTo(value,settlingTime=64){
  finishOpening();
  target=clamp(value);
  if(motionPreference.matches||settlingTime===0){
   place(target);
   stopMotion();
   return;
  }
  decay=settlingTime;
  // New wheel input adjusts the destination while the current motion is still running.
  if(motionFrame)return;
  position=offset();
  if(Math.abs(target-position)<.5){stopMotion();return;}
  previousTime=performance.now();
  strip.classList.add('is-scrolling');
  cancelPendingHover();
  motionFrame=requestAnimationFrame(advance);
 }
 function measure(){
  const style=getComputedStyle(strip);
  viewSize=vertical?strip.clientHeight:strip.clientWidth;
  limit=Math.max(0,(vertical?strip.scrollHeight:strip.scrollWidth)-viewSize);
  startInset=parseFloat(vertical?style.scrollPaddingTop:style.scrollPaddingLeft)||0;
  endInset=parseFloat(vertical?style.scrollPaddingBottom:style.scrollPaddingRight)||0;
  if(target!==null)target=clamp(target);
  update();
 }
 function reveal(index,settlingTime){
  const cell=strip.children[index];
  if(!cell)return;
  const from=target??offset();
  const first=cellStart(cell)-startInset;
  const last=cellStart(cell)+(vertical?cell.offsetHeight:cell.offsetWidth);
  if(from>first)slideTo(first,settlingTime);
  else if(last+endInset>viewSize+from)slideTo(last+endInset-viewSize,settlingTime);
 }
 chapterRailMove=(direction,index)=>{
  finishOpening();
  if(index!==undefined){reveal(index);return;}
  const step=Math.abs(cellStart(strip.children[1])-cellStart(strip.children[0]));
  slideTo((target??offset())+direction*step*3,82);
 };
 function clearDrag(){
  const finished=drag;
  drag=null;
  cancelAnimationFrame(dragFrame);
  dragFrame=0;
  strip.classList.remove('is-dragging');
  if(finished&&strip.hasPointerCapture(finished.id))strip.releasePointerCapture(finished.id);
  return finished;
 }
 function syncAxis(){
  const saved={...chapterRailPosition};
  stopMotion();
  clearDrag();
  vertical=getComputedStyle(strip).getPropertyValue('--chapter-axis').trim()==='y';
  strip.dataset.axis=axis();
  measure();
  place(clamp(saved[axis()]));
  reveal(selectedChapter,0);
  previous.setAttribute('aria-label',vertical?'向上滚动章节':'向左滚动章节');
  next.setAttribute('aria-label',vertical?'向下滚动章节':'向右滚动章节');
  update();
 }
 syncAxis();
 if(!galleryPreview&&!motionPreference.matches){
  const first=offset(),last=first+viewSize;
  [...strip.children].filter(cell=>cellStart(cell)<last&&cellStart(cell)+(vertical?cell.offsetHeight:cell.offsetWidth)>first)
   .forEach((cell,index)=>openingMotions.push(enterThemed(cell,'chapter-card',index,{delay:300,step:45,duration:650})));
 }
 document.addEventListener('yoroll:skin-change',syncAxis,options);
 const resize=new ResizeObserver(measure);
 resize.observe(strip);
 strip.addEventListener('scroll',update,{...options,passive:true});
 strip.addEventListener('dragstart',event=>event.preventDefault(),options);
 strip.addEventListener('wheel',event=>{
  if(event.ctrlKey||event.metaKey||drag?.moved||!limit)return;
  const mode=event.deltaMode;
  const {deltaX,deltaY}=event;
  const delta=Math.abs(deltaX)>Math.abs(deltaY)?deltaX:deltaY;
  if(!delta)return;
  event.preventDefault();
  ignoreChapterHoverUntil=performance.now()+180;
  const factor=mode===1?16:mode===2?viewSize:1;
  const reversing=motionFrame&&delta*(target-position)<0;
  slideTo((reversing?position:target??offset())+delta*factor,54);
 },{...options,passive:false});
 strip.addEventListener('pointerdown',event=>{
  if(event.button!==0||!event.isPrimary)return;
  finishOpening();
  stopMotion();
  ignoreChapterClickUntil=0;
  if(event.pointerType!=='mouse'||!limit)return;
  const start=coordinate(event);
  drag={id:event.pointerId,start,startOffset:offset(),last:start,lastTime:event.timeStamp,velocity:0,moved:false};
 },options);
 window.addEventListener('pointermove',event=>{
  if(!drag||event.pointerId!==drag.id||!(event.buttons&1))return;
  const pointer=coordinate(event),distance=pointer-drag.start;
  if(!drag.moved&&Math.abs(distance)>6){drag.moved=true;strip.classList.add('is-dragging');strip.setPointerCapture(event.pointerId);}
  const elapsed=Math.max(1,event.timeStamp-drag.lastTime);
  const velocity=Math.max(-2.2,Math.min(2.2,(drag.last-pointer)/elapsed));
  drag.velocity+=(velocity-drag.velocity)*(1-Math.exp(-elapsed/30));
  drag.last=pointer;
  drag.lastTime=event.timeStamp;
  if(!drag.moved)return;
  event.preventDefault();
  if(!dragFrame)dragFrame=requestAnimationFrame(()=>{
   dragFrame=0;
   place(clamp(drag.startOffset+drag.start-drag.last));
  });
 },options);
 function endDrag(event){
  if(!drag||event.pointerId!==undefined&&event.pointerId!==drag.id)return;
  const finished=clearDrag();
  if(!finished.moved)return;
  ignoreChapterClickUntil=performance.now()+120;
  ignoreChapterHoverUntil=performance.now()+180;
  const atRelease=clamp(finished.startOffset+finished.start-finished.last);
  place(atRelease);
  if(!motionPreference.matches&&event.type==='pointerup'&&event.timeStamp-finished.lastTime<90&&Math.abs(finished.velocity)>.035){
   slideTo(atRelease+finished.velocity*118,118);
  }
 }
 window.addEventListener('pointerup',endDrag,options);
 window.addEventListener('pointercancel',endDrag,options);
 strip.addEventListener('lostpointercapture',endDrag,options);
 window.addEventListener('blur',endDrag,options);
 chapterControlsCleanup=()=>{stopMotion();clearDrag();finishOpening();update();controller.abort();resize.disconnect();};
}
const storyTree = window.YorollStoryTree;
const storyStates = new Map();
let treeScrollCleanup=null,treeRevealNode=null,treeViewportMove=null,treeStopPan=null;
let ignoreStoryClickUntil=0,ignoreStoryHoverUntil=0;
function currentStoryState(){
 const existing=storyStates.get(selectedChapter);
 if(existing)return existing;
 const graph=storyTree.create(activeChapter());
 const first=graph.nodes.find(node=>node.id==='03'&&storyTree.canPlay(node))||graph.nodes.find(storyTree.canPlay);
 const state={graph,node:first?.id,path:first?storyTree.choosePath(graph,first.id):[],scroll:0,scrollY:null};
 storyStates.set(selectedChapter,state);
 return state;
}
function storyProgressMarkup(node){
 if(node.locked)return '';
 return `<span class="node-progress" role="progressbar" aria-label="游玩进度" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${node.progress}"><span class="node-progress-value" aria-hidden="true">${node.progress}%</span><span class="node-progress-track" aria-hidden="true"><span class="node-progress-fill" style="width:${node.progress}%"></span></span></span>`;
}
function storyDustMarkup(className='node-dust',particleLayout){
 const motes=particleLayout||[
  [15,6,2.3,-6,-24,6.4,-1.1], [43,5,2.5,5,-20,7.3,-4.8],
  [72,7,2.1,-4,-26,7.8,-2.9], [97,24,2.7,6,-23,6.8,-1.9],
  [96,57,2.2,-5,-27,7.1,-5.2], [98,85,2.6,5,-29,8.2,-.6],
  [76,97,2.4,-7,-22,7.4,-5.8], [47,96,2.7,6,-28,6.6,-2],
  [20,98,2.2,5,-30,7.9,-4.3], [2,79,2.6,-4,-20,6.9,-.9],
  [3,47,2.3,5,-24,8.1,-6.1], [2,19,2.5,-5,-30,7.2,-3.2]
 ];
 return `<span class="${className}" aria-hidden="true">${motes.map(([x,y,size,dx,rise,duration,delay])=>`<i style="left:${x}%;top:${y}%;--dust-size:${size};--dust-dx:${dx};--dust-rise:${rise};--dust-duration:${duration}s;--dust-delay:${delay}s"></i>`).join('')}</span>`;
}
function largeCardDustMarkup(className='node-dust save-dust'){
 const motes=[
  [8,5,2.8,-8,-28,6.4,-1.1], [24,3,3.4,6,-24,7.3,-4.8],
  [41,7,2.6,-5,-32,7.8,-2.9], [57,2,3.8,8,-26,6.8,-5.4],
  [75,5,3.1,-7,-30,7.1,-3.7], [91,6,2.7,5,-25,8.2,-.6],
  [97,16,3.3,7,-29,7.4,-5.8], [94,32,2.6,-6,-34,6.6,-2],
  [99,45,3.7,5,-26,7.9,-4.3], [96,61,2.9,8,-31,6.9,-.9],
  [98,77,3.2,-5,-24,8.1,-6.1], [95,91,2.5,7,-35,7.2,-3.2],
  [92,96,3.6,-8,-30,7.8,-6.2], [78,99,2.8,6,-26,6.5,-1.5],
  [61,94,3.2,-5,-34,8.3,-4.9], [45,98,2.5,8,-28,7,-2.4],
  [27,96,3.8,-7,-36,7.6,-5.7], [11,99,3,5,-29,6.8,-3.6],
  [3,94,2.7,-5,-26,8,-.8], [5,80,3.5,7,-33,7.1,-4.1],
  [1,63,2.5,-7,-28,7.7,-6.3], [4,48,3.2,6,-35,6.7,-2.7],
  [2,31,3.6,-5,-25,8.4,-5.1], [5,14,2.8,8,-31,7.4,-1.8]
 ];
 return storyDustMarkup(className,motes);
}
function treeView(){
 const chapter=activeChapter(),state=currentStoryState(),{graph}=state;
 const {layout}=graph;
 const skin=document.documentElement.dataset.skin;
 const found=graph.nodes.filter(storyTree.canPlay).length;
 const exploration=Math.round(100*found/graph.nodes.length);
 const outgoing=new Map(graph.nodes.map(node=>[node.id,0]));
 const byId=new Map(graph.nodes.map(node=>[node.id,node]));
 const root=graph.nodes.find(node=>!graph.edges.some(edge=>edge[1]===node.id));
 const artwork=storyTree.artworkSize(skin);
 const definitions=[],guides=[],exploredGuides=[],routes=[];
 for(const [from,to] of graph.edges){
  outgoing.set(from,outgoing.get(from)+1);
  const id=`tree-wire-${from}-${to}`;
  const source=byId.get(from),target=byId.get(to);
  const explored=storyTree.canPlay(source)&&storyTree.canPlay(target);
  const active=state.path.some((node,index)=>node===from&&state.path[index+1]===to);
  definitions.push(`<path id="${id}" data-tree-from="${from}" data-tree-to="${to}" pathLength="1" d="${storyTree.linkPath(source,target,skin)}"/>`);
  const guideLayer=explored?exploredGuides:guides;
  guideLayer.push(`<g class="tree-guide${explored?' is-explored':''}" data-enter="tree-connection" data-tree-depth="${target.column}">
   <use class="tree-link" href="#${id}"/><use class="tree-wire-center" href="#${id}"/>
  </g>`);
  routes.push(`<g class="tree-route${active?' is-active':''}" data-tree-route="${from}-${to}">
   <use class="tree-route-light" href="#${id}"/><use class="tree-wire-center" href="#${id}"/>
  </g>`);
 }
 const nodes=graph.nodes.map(node=>{
  const active=node.id===state.node,onRoute=state.path.includes(node.id);
  const outgoingCount=outgoing.get(node.id);
  const type=outgoingCount>1?'milestone':!outgoingCount?(node.route.includes('支线')?'special-ending':'ending'):'';
  const mark=node.locked?`<span class="node-lock">${icon('lock')}</span>`:
   `<span class="tree-node-open" data-complete="${node.progress===100}"></span><span class="tree-node-current">当前</span>${type?`<span class="tree-node-type" data-node-type="${type}"></span>`:''}`;
  return `<div class="tree-node-cell ${node.locked?'is-locked':''}" style="--node-x:${node.x};--node-y:${node.y}" data-enter="node" data-tree-depth="${node.column}" data-tree-row="${node.row}"><button class="tree-node ${active?'is-selected':''} ${onRoute?'is-route':''} ${node.locked?'is-locked':'is-explored'}" data-story-node="${node.id}" aria-pressed="${active}" aria-disabled="${node.locked}" ${node.locked?'disabled':''} tabindex="${active&&!node.locked?0:-1}" aria-label="片段 ${node.id}，${node.name}，${node.locked?'未探索，已锁定':`游玩进度 ${node.progress}%，已探索，点击从此处开始`}"><span class="tree-node-art" aria-hidden="true"><span class="tree-node-halo"></span><span class="tree-node-picture"><img src="${node.cover}" alt="" draggable="false"></span>${mark}</span><span class="node-info"><span class="node-number" aria-hidden="true">${node.id}</span><strong>${node.name}</strong>${storyProgressMarkup(node)}</span></button>${node.locked?'':storyDustMarkup()}</div>`;
 }).join('');
 const header=`<div class="back-heading tree-heading" data-enter="heading"><button class="icon-button back-button" data-route="chapters" aria-label="返回章节选择">${icon('back-filled')}<span class="tree-back-label" aria-hidden="true">返回</span></button><h1>剧情树</h1></div><ul class="tree-types" aria-label="节点类型" data-enter="meta"><li data-node-type="ending">章节结束</li><li data-node-type="milestone">重要节点</li><li data-node-type="special-ending">特殊结局</li></ul>`;
 const junction=(id,stroke)=>`<marker id="${id}" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="9" markerHeight="9" markerUnits="userSpaceOnUse"><circle cx="5" cy="5" r="3.1" fill="#111619" stroke="${stroke}" stroke-width="1.35"/></marker>`;
 const inkTerminal=(id,fill)=>`<marker id="${id}" viewBox="0 0 15 11" refX="7.5" refY="5.5" markerWidth="14" markerHeight="10.27" markerUnits="userSpaceOnUse"><rect width="15" height="11" fill="${fill}" mask="url(#tree-ink-shape)"/></marker>`;
 const marks=`
  ${junction('tree-junction','#827b6d')}
  ${junction('tree-junction-explored','#c6b99a')}
  ${junction('tree-junction-active','#e4d5b2')}
  <mask id="tree-ink-shape" x="0" y="0" width="15" height="11" maskUnits="userSpaceOnUse" mask-type="alpha">
   <image href="skins/minsu/tree-terminal.webp" width="15" height="11"/>
  </mask>
  ${inkTerminal('tree-ink-terminal','#554938')}
  ${inkTerminal('tree-ink-terminal-explored','#9b3e2d')}
  ${inkTerminal('tree-ink-terminal-active','#b04129')}
 `;
 const connections=`<svg class="tree-connections" viewBox="0 0 ${layout.width} ${layout.height}" aria-hidden="true">
  <defs>${marks}${definitions.join('')}</defs>
  <path class="tree-origin-line" d="M ${root.x-13} ${root.y+layout.nodeHeight/2} H ${root.x+(layout.nodeWidth-artwork.width)/2}"/>
  ${guides.join('')}${exploredGuides.join('')}${routes.join('')}
 </svg>`;
 return `${header}<div class="tree-layout"><div class="tree-graph" role="group" aria-label="第 ${chapter.number} 章的剧情分支"><div class="tree-viewport" aria-label="可拖动浏览的剧情分支" aria-describedby="tree-controls-desc"><div class="tree-board" style="--tree-board-width:${layout.width};--tree-board-height:${layout.height};--tree-art-width:${artwork.width};--tree-art-height:${artwork.height}">${connections}${nodes}</div></div></div></div><div class="tree-tools" data-enter="footer"><div class="tree-exploration"><span>探索度</span><strong>${exploration}%</strong><span class="small-progress" role="progressbar" aria-label="探索度" aria-valuenow="${exploration}" aria-valuemin="0" aria-valuemax="100"><span style="width:${exploration}%"></span></span></div>${button('当前位置','tree-recenter','btn-small')}</div><p class="sr-only" id="tree-controls-desc">拖动浏览，方向键选择已探索片段，按回车从选中片段继续，按 Esc 返回。</p><div class="sr-only" id="tree-announcement" role="status" aria-live="polite"></div>`;
}

function syncStoryTreeSkin(board,graph){
 const skin=document.documentElement.dataset.skin,{width,height}=storyTree.artworkSize(skin);
 board.style.setProperty('--tree-art-width',width);
 board.style.setProperty('--tree-art-height',height);
 const byId=new Map(graph.nodes.map(node=>[node.id,node]));
 for(const path of board.querySelectorAll('[data-tree-from]')){
  path.setAttribute('d',storyTree.linkPath(byId.get(path.dataset.treeFrom),byId.get(path.dataset.treeTo),skin));
 }
 const root=graph.nodes.find(node=>!graph.edges.some(edge=>edge[1]===node.id));
 const y=root.y+graph.layout.nodeHeight/2;
 board.querySelector('.tree-origin-line').setAttribute('d',`M ${root.x-13} ${y} H ${root.x+(graph.layout.nodeWidth-width)/2}`);
}

function disposeStoryScroll(){
 treeScrollCleanup?.();treeScrollCleanup=null;treeRevealNode=null;treeViewportMove=null;treeStopPan=null;
}
function bindStoryScroll(){
 const viewport=$('.tree-viewport');
 if(!viewport)return;
 const board=viewport.querySelector('.tree-board');
 const state=currentStoryState(),{graph}=state;
 const nodes=new Map([...viewport.querySelectorAll('[data-story-node]')].map(card=>[card.dataset.storyNode,card]));
 const controller=new AbortController(),options={signal:controller.signal};
 let scale=unit(1),viewSize={width:0,height:0},limit={x:0,y:0};
 let position={x:0,y:0},velocity={x:0,y:0},target=null;
 let motionFrame=0,previousTime=0,settlingTime=80,drag=null,dragFrame=0;
 const edgeFades=new Map();
 const current=()=>({x:viewport.scrollLeft,y:viewport.scrollTop});
 const clamp=point=>({x:Math.max(0,Math.min(limit.x,point.x)),y:Math.max(0,Math.min(limit.y,point.y))});
 const place=point=>viewport.scrollTo(point.x,point.y);
 function update(){
  const {x,y}=current();
  state.scroll=x/scale;
  state.scrollY=y/scale;
  const horizontal=120*scale,vertical=96*scale;
  const edges={left:Math.min(horizontal,x),right:Math.min(horizontal,limit.x-x),
   top:Math.min(vertical,y),bottom:Math.min(vertical,limit.y-y)};
  for(const [edge,distance] of Object.entries(edges)){
   const value=Math.max(0,Math.round(distance));
   if(edgeFades.get(edge)===value)continue;
   edgeFades.set(edge,value);
   viewport.style.setProperty('--tree-fade-'+edge,value+'px');
  }
 }
 function stopMotion(){
  cancelAnimationFrame(motionFrame);
  motionFrame=0;
  target=null;
  velocity={x:0,y:0};
  frame.dataset.treePanState=drag?.moved?'dragging':'ready';
 }
 function advance(now){
  if(!viewport.isConnected||document.hidden){stopMotion();return;}
  const elapsed=Math.min(20,Math.max(0,now-previousTime));
  previousTime=now;
  const x=storyTree.easeScrollAxis(position.x,velocity.x,target.x,elapsed,settlingTime);
  const y=storyTree.easeScrollAxis(position.y,velocity.y,target.y,elapsed,settlingTime);
  const dx=x.position-position.x,dy=y.position-position.y;
  const step=Math.hypot(dx,dy);
  const speedLimit=elapsed*Math.min(3.1,Math.hypot(velocity.x,velocity.y)+elapsed*.035);
  const fraction=step>speedLimit?speedLimit/step:1;
  const proposed={x:position.x+dx*fraction,y:position.y+dy*fraction};
  const next=clamp(proposed);
  velocity={
   x:next.x!==proposed.x?0:fraction<1?dx*fraction/elapsed:x.velocity,
   y:next.y!==proposed.y?0:fraction<1?dy*fraction/elapsed:y.velocity
  };
  position=next;
  if(Math.hypot(position.x-target.x,position.y-target.y)<.5){
   place(target);
   stopMotion();
   return;
  }
  place(position);
  motionFrame=requestAnimationFrame(advance);
 }
 function slideTo(point,time=80,initialVelocity){
  target=clamp(point);
  settlingTime=time;
  if(motionPreference.matches){
   place(target);
   stopMotion();
   return;
  }
  // Keyboard or wheel input can update the target without restarting the current pan.
  if(motionFrame)return;
  position=current();
  if(Math.hypot(position.x-target.x,position.y-target.y)<.5){stopMotion();return;}
  velocity=initialVelocity??{x:0,y:0};
  previousTime=performance.now();
  frame.dataset.treePanState='moving';
  cancelPendingHover();
  motionFrame=requestAnimationFrame(advance);
 }
 function measure(){
  viewSize={width:viewport.clientWidth,height:viewport.clientHeight};
  limit={x:Math.max(0,viewport.scrollWidth-viewSize.width),y:Math.max(0,viewport.scrollHeight-viewSize.height)};
  const nextScale=unit(1);
  if(Math.abs(nextScale-scale)>.0001){
   const saved={x:state.scroll*nextScale,y:state.scrollY*nextScale};
   scale=nextScale;
   stopMotion();
   place(clamp(saved));
  }
  if(target)target=clamp(target);
  update();
 }
 function positionForNode(id,offset,{center=false,margin=28}={}){
  const node=graph.nodes.find(item=>item.id===id);
  const card=nodes.get(id);
  if(!node||!card)return offset;
  const label=card.querySelector('.node-info'),top=Math.min(0,label.offsetTop);
  const bottom=Math.max(card.offsetHeight,label.offsetTop+label.offsetHeight);
  const size={width:card.offsetWidth/scale,height:(bottom-top)/scale};
  const point=storyTree.revealPosition(graph,{...node,y:node.y+top/scale},
   {width:viewSize.width/scale,height:viewSize.height/scale},
   {x:offset.x/scale,y:offset.y/scale},{center,margin,size});
  return clamp({x:point.x*scale,y:point.y*scale});
 }
 treeRevealNode=(id,center=false)=>{
  const here=current();
  if(!center){
   const visible=positionForNode(id,here,{margin:0});
   if(Math.hypot(visible.x-here.x,visible.y-here.y)<1){
    stopMotion();
    return;
   }
  }
  slideTo(positionForNode(id,here,{center}));
 };
 treeViewportMove=(direction,axis='y')=>{
  const next={...(target??current())};
  next[axis]+=direction*(axis==='x'?viewSize.width:viewSize.height)*.8;
  slideTo(next);
 };

 // Restore the chapter's saved view once. Resizing then preserves that graph position.
 const restored={x:state.scroll,y:state.scrollY};
 measure();
 const initial=restored.y===null?positionForNode(state.node,{x:0,y:0},{center:true}):
  {x:restored.x*scale,y:restored.y*scale};
 place(clamp(initial));
 update();
 frame.dataset.treePanState='ready';
 viewport.addEventListener('scroll',update,{...options,passive:true});
 document.addEventListener('yoroll:skin-change',()=>syncStoryTreeSkin(board,graph),options);
 viewport.addEventListener('dragstart',event=>event.preventDefault(),options);
 // The graph controls focus and reveal together. Native pointer focus can pan a clipped card.
 viewport.addEventListener('mousedown',event=>{
  if(event.button===0&&event.target.closest('.tree-node:not(:disabled)'))event.preventDefault();
 },options);
 viewport.addEventListener('wheel',event=>{
  if(event.ctrlKey||event.metaKey||drag?.moved)return;
  const mode=event.deltaMode;
  let {deltaX:dx,deltaY:dy}=event;
  if(event.shiftKey){dx=dx||dy;dy=0;}
  if(!dx&&!dy)return;
  event.preventDefault();
  ignoreStoryHoverUntil=performance.now()+200;
  const from=motionFrame?position:current();
  const next=target??from;
  const x=motionFrame&&dx*(next.x-from.x)<0?from.x:next.x;
  const y=motionFrame&&dy*(next.y-from.y)<0?from.y:next.y;
  slideTo({x:x+dx*(mode===1?16:mode===2?viewSize.width:1),y:y+dy*(mode===1?16:mode===2?viewSize.height:1)},36);
 },{...options,passive:false});
 viewport.addEventListener('pointerdown',event=>{
  if(event.button!==0||!event.isPrimary)return;
  stopMotion();
  ignoreStoryClickUntil=0;
  if(event.pointerType!=='mouse')return;
  const pointer={x:event.clientX,y:event.clientY};
  drag={id:event.pointerId,origin:current(),start:pointer,last:pointer,time:event.timeStamp,velocity:{x:0,y:0},moved:false};
 },options);
 function placeDrag(finished){
  place(clamp({x:finished.origin.x+finished.start.x-finished.last.x,y:finished.origin.y+finished.start.y-finished.last.y}));
 }
 window.addEventListener('pointermove',event=>{
  if(!drag||event.pointerId!==drag.id||!(event.buttons&1))return;
  const pointer={x:event.clientX,y:event.clientY};
  if(!drag.moved&&Math.hypot(pointer.x-drag.start.x,pointer.y-drag.start.y)>6){
   drag.moved=true;
   viewport.classList.add('is-dragging');
   viewport.setPointerCapture(event.pointerId);
   frame.dataset.treePanState='dragging';
   cancelPendingHover();
  }
  const elapsed=Math.max(1,event.timeStamp-drag.time);
  const weight=1-Math.exp(-elapsed/30);
  for(const axis of ['x','y']){
   const next=Math.max(-2.2,Math.min(2.2,(drag.last[axis]-pointer[axis])/elapsed));
   drag.velocity[axis]+=(next-drag.velocity[axis])*weight;
  }
  drag.last=pointer;
  drag.time=event.timeStamp;
  if(!drag.moved)return;
  event.preventDefault();
  if(!dragFrame)dragFrame=requestAnimationFrame(()=>{
   dragFrame=0;
   placeDrag(drag);
  });
 },options);
 function clearDrag(){
  const finished=drag;
  drag=null;
  cancelAnimationFrame(dragFrame);
  dragFrame=0;
  viewport.classList.remove('is-dragging');
  if(finished&&viewport.hasPointerCapture(finished.id))viewport.releasePointerCapture(finished.id);
  return finished;
 }
 function endDrag(event){
  if(!drag||event.pointerId!==drag.id)return;
  const finished=clearDrag();
  if(!finished.moved)return;
  ignoreStoryClickUntil=performance.now()+120;
  ignoreStoryHoverUntil=performance.now()+200;
  placeDrag(finished);
  frame.dataset.treePanState='ready';
  if(!motionPreference.matches&&event.type==='pointerup'&&event.timeStamp-finished.time<90){
   const point=current(),drift=145;
   slideTo({x:point.x+finished.velocity.x*drift,y:point.y+finished.velocity.y*drift},95,finished.velocity);
  }
 }
 treeStopPan=()=>{clearDrag();stopMotion();};
 window.addEventListener('pointerup',endDrag,options);
 window.addEventListener('pointercancel',endDrag,options);
 viewport.addEventListener('lostpointercapture',endDrag,options);
 window.addEventListener('blur',treeStopPan,options);
 const resize=new ResizeObserver(measure);
 resize.observe(viewport);
 resize.observe(board);
 treeScrollCleanup=()=>{treeStopPan();update();controller.abort();resize.disconnect();};
}

function updateStoryRoute(path){
 const activeEdges=new Set(path.slice(1).map((id,index)=>path[index]+'-'+id));
 $$('.tree-route').forEach(line=>{
  const active=activeEdges.has(line.dataset.treeRoute);
  const wasActive=line.classList.contains('is-active');
  if(active===wasActive)return;
  const style=getComputedStyle(line),opacity=Number(style.opacity),dash=style.strokeDashoffset;
  for(const animation of line.getAnimations()){
   if(enterAnimations.delete(animation))animation.cancel();
  }
  line.classList.toggle('is-active',active);
  if(motionPreference.matches)return;
  animate(line,[
   {opacity,strokeDashoffset:active&&opacity<.02?1:dash},
   {opacity:active?1:0,strokeDashoffset:active?0:dash}
  ],{duration:active?420:260,easing:'cubic-bezier(.22,.68,.25,1)'});
 });
}
function selectStoryNode(id,{focus=false,sound=true,reveal=true}={}){
 if(currentPage!=='tree'||screen.getAttribute('aria-busy')==='true')return;
 const state=currentStoryState(),{graph}=state,node=graph.nodes.find(item=>item.id===id);
 if(!storyTree.canPlay(node))return;
 if(state.node!==id){
  state.node=id;state.path=storyTree.choosePath(graph,id,state.path);
  frame.dataset.treeNode=id;frame.dataset.treeTransition='ready';
  if(sound)uiSound.play('chapter',{level:.5,throttle:220});
  $$('.tree-node').forEach(card=>{
   const selected=card.dataset.storyNode===id;
   card.classList.toggle('is-route',state.path.includes(card.dataset.storyNode));
   if(card.classList.contains('is-selected')===selected)return;
   card.classList.toggle('is-selected',selected);
   card.setAttribute('aria-pressed',String(selected));
   card.tabIndex=selected?0:-1;
  });
  updateStoryRoute(state.path);
  $('#tree-announcement').textContent=`已选择片段 ${id}，${node.name}，${node.route}`;
 }
 if(focus)$(`[data-story-node="${id}"]`)?.focus({preventScroll:true});
 if(reveal)treeRevealNode?.(id);
}
function startStoryNode(id=currentStoryState().node){
 if(currentPage!=='tree'||screen.getAttribute('aria-busy')==='true')return;
 const node=currentStoryState().graph.nodes.find(item=>item.id===id);
 if(!storyTree.canPlay(node))return;
 selectStoryNode(id,{sound:false,reveal:false});
 playbackStoryNode={...node,chapter:selectedChapter};
 playbackPosition=0;playbackPaused=false;
 go('gameplay');
}

function saveView(){
 const cards=slots.map((save,index)=>{
  const active=Boolean(save)&&index===activeSlot;
  const number=save?String(Number(save.chapter.match(/\d+/)?.[0]||1)).padStart(2,'0'):'';
  return `<div class="save-shell ${active?'is-active':''}" data-enter="save"><div class="save-meta">${save?`<span class="save-date">保存于 <span>${save.date}</span></span><button class="delete-save" data-action="delete-${index}" aria-label="删除存档位 ${index+1}">${icon('trash')}</button>`:''}</div><button class="save-card ${active?'selected':''} ${save?'':'empty-save'}" data-action="save-${index}" aria-label="存档位 ${index+1}${save?'，'+save.chapter+'，'+sceneLabel(save):'，创建新存档'}" ${save?`aria-pressed="${active}"`:''}>${save?`<div class="save-cover"><img src="assets/garage.jpg" alt=""></div><span class="save-active" aria-hidden="${!active}">${icon('check')}当前存档</span><div class="save-info"><div><span class="save-number" aria-hidden="true">${number}</span><h2>${sceneLabel(save)}</h2></div><span class="save-percent" aria-label="章节进度 ${save.progress}%">${save.progress}%</span></div>`:`<div class="save-empty-copy"><span class="plus" aria-hidden="true">＋</span><small>创建新存档</small></div>`}</button>${save?largeCardDustMarkup():''}</div>`;
 }).join('');
 return `${pageHeading('切换存档','home')}<section class="saves-layout"><div class="section-line" data-enter="section"><span>本机存档 · ${slots.filter(Boolean).length} / 3</span></div><div class="saves-grid">${cards}</div></section>${footer()}`;
}
function refreshSaveSelection(){
 $$('.save-shell').forEach((shell,index)=>{
  const active=Boolean(slots[index])&&index===activeSlot;
  const card=shell.querySelector('.save-card');
  shell.classList.toggle('is-active',active);
  card.classList.toggle('selected',active);
  if(slots[index])card.setAttribute('aria-pressed',String(active));
  card.querySelector('.save-active')?.setAttribute('aria-hidden',String(!active));
 });
}
// Demonstration values; portraits are composed from the user-supplied previous UI.
const AFFINITY_CHARACTERS=[
 {id:'bjorn',name:'Bjorn',score:2.5,x:144,y:164},
 {id:'liuyan',name:'Liuyan',score:4,x:498,y:164},
 {id:'starry',name:'Starry',score:3.5,x:857,y:164},
 {id:'kaelen',name:'Kaelen',score:1.5,x:1214,y:164},
 {id:'vis',name:'Vis',score:5,x:1571,y:164}
];
let selectedAffinity=0;
let affinityReturnPage='home';
function affinityHearts(score){
 return `<span class="affinity-hearts" aria-hidden="true">${Array.from({length:6},(_,i)=>{const fill=Math.max(0,Math.min(1,score-i))*100;return `<span class="affinity-heart">${icon('heart')}<span class="affinity-heart-fill" data-fill="${fill}" style="width:${fill}%">${icon('heart')}</span></span>`;}).join('')}</span>`;
}
function affinityPerspectiveGridMarkup(){
 // Project one flat X/Z ground plane through a shared pinhole camera.
 const project=(x,z)=>[960+900*x/z,360+900*480/z];
 const segment=(a,b)=>`M${a.map(v=>v.toFixed(3)).join(' ')}L${b.map(v=>v.toFixed(3)).join(' ')}`;
 const depth=Array.from({length:25},(_,i)=>{
  const x=(i-12)*200;
  return `<path data-grid-axis="depth" class="${i%3===0?'is-major':''}" d="${segment(project(x,600),project(x,7200))}"/>`;
 }).join('');
 const cross=Array.from({length:23},(_,i)=>{
  const z=600+i*300;
  return `<path data-grid-axis="cross" class="${i%3===0?'is-major':''}" d="${segment(project(-2400,z),project(2400,z))}"/>`;
 }).join('');
 return `<svg class="affinity-wireframe" viewBox="0 0 1920 1080" preserveAspectRatio="none" data-vanishing-point="960 360"><g class="affinity-grid-depth">${depth}</g><g class="affinity-grid-cross">${cross}</g></svg>`;
}
function affinityView(){
 const cards=AFFINITY_CHARACTERS.map((character,index)=>`<div class="affinity-cell" data-enter="affinity" style="--affinity-order:${index}"><button class="affinity-card ${index===selectedAffinity?'is-selected':''}" data-affinity-index="${index}" aria-pressed="${index===selectedAffinity}" tabindex="${index===selectedAffinity?0:-1}" aria-label="${character.name}，好感度 ${character.score} / 6"><span class="affinity-surface" aria-hidden="true"><span class="affinity-art"><img src="assets/affinity-characters.png?v=affinity-page-20261113-r2" alt="" draggable="false" style="--source-x:${character.x};--source-y:${character.y}"></span></span><span class="affinity-card-info"><span class="affinity-name">${character.name}</span>${affinityHearts(character.score)}</span><span class="affinity-fragments" aria-hidden="true"><i></i><i></i><i></i></span><span class="affinity-glint" aria-hidden="true"></span></button>${largeCardDustMarkup('node-dust affinity-dust')}</div>`).join('');
 const atmosphere=`<div class="affinity-atmosphere" aria-hidden="true"><div class="affinity-ambient affinity-ambient--warm"></div><div class="affinity-ambient affinity-ambient--cool"></div><div class="affinity-rays"></div>${affinityPerspectiveGridMarkup()}<i class="affinity-orb"></i><i class="affinity-orb"></i><i class="affinity-orb"></i></div>`;
 return `${pageHeading('角色好感度',affinityReturnPage)}${atmosphere}<section class="affinity-layout" aria-label="角色好感度">${cards}</section>${footer('','<span><span class="keycap">←</span><span class="keycap">→</span> 选择角色</span><span><span class="keycap">Esc</span> 返回</span>')}<div class="sr-only" id="affinity-announcement" role="status" aria-live="polite"></div>`;
}
function selectAffinity(index,{focus=false}={}){
 if(currentPage!=='affinity'||index<0||index>=AFFINITY_CHARACTERS.length)return;
 const changed=index!==selectedAffinity;selectedAffinity=index;
 $$('.affinity-card').forEach((card,i)=>{const active=i===index;card.classList.toggle('is-selected',active);card.setAttribute('aria-pressed',String(active));card.tabIndex=active?0:-1;});
 const character=AFFINITY_CHARACTERS[index];frame.dataset.affinityCharacter=character.id;window.YorollLayout?.reveal($(`.affinity-cell:nth-child(${index+1})`));
 $('#affinity-announcement').textContent=`已选择 ${character.name}，好感度 ${character.score} / 6`;
 if(focus)$(`.affinity-card[data-affinity-index="${index}"]`)?.focus({preventScroll:true});
 uiSound.play('chapter',{level:changed?.36:.22,throttle:220});
}
function bindAffinity(){
 frame.dataset.affinityCharacter=AFFINITY_CHARACTERS[selectedAffinity].id;
 $$('.affinity-cell').forEach((cell,index)=>{
  const image=cell.querySelector('.affinity-art img'),art=cell.querySelector('.affinity-art');
  const reveal=()=>{if(image.isConnected)art.classList.add('is-ready');};
  if(image.complete&&image.naturalWidth)reveal();else image.addEventListener('load',reveal,{once:true});
  cell.querySelectorAll('.affinity-heart-fill').forEach((fill,heart)=>{if(Number(fill.dataset.fill)>0)animate(fill,[{width:'0%'},{width:fill.style.width}],{duration:620,delay:150+index*55+heart*22,easing:'cubic-bezier(.16,1,.3,1)'});});
 });
}
function settingsView(){
 return `${pageHeading('设置',previousPage==='pause'?'pause':'home')}
 <section class="settings-layout"><div class="setting-group">
 ${settingsRows.map(([key,label])=>`<label class="setting-row" data-enter="setting"><span>${label}</span><span class="setting-range-control"><input class="range" type="range" min="0" max="100" value="${settingState[key]}" data-setting="${key}" style="--value:${settingState[key]}%" aria-label="${label}"></span><output>${settingState[key]}%</output></label>`).join('')}
 <div class="setting-row sound-setting" data-enter="setting"><span>全部声音</span><div class="sound-controls"><button class="sound-state-button" data-action="sound-toggle" aria-label="全部声音" aria-pressed="${!audioMuted}"><span class="sound-indicator"></span><span data-sound-label>${audioMuted?'关闭':'开启'}</span></button></div></div></div>
 <div class="setting-row language" data-enter="setting"><span>语言</span><div class="select-wrap"><button class="select-button" id="language-select" aria-label="语言，当前${settingState.language}" aria-expanded="false" aria-haspopup="listbox" aria-controls="language-options"><span>${settingState.language}</span>${icon('chevron')}</button><div class="select-options glass-menu" id="language-options" role="listbox" aria-label="语言" hidden>${['跟随系统','简体中文','English','日本語'].map(label=>`<button type="button" role="option" tabindex="-1" aria-selected="${label===settingState.language}" data-language="${label}"><span>${label}</span><span class="glass-menu-check">${icon('check')}</span></button>`).join('')}</div></div></div><p class="settings-note" data-enter="footer">主音量控制整体 · 音效与音乐分别调节</p></section>${footer(button('恢复默认','reset-settings','btn-small'),'<span><span class="keycap">Esc</span> 返回</span>')}`;
}
function playbackLabel(){return playbackStoryNode?.chapter===selectedChapter?`片段 ${playbackStoryNode.id} · ${playbackStoryNode.name}`:activeChapter().name;}
function hud({showPause=true,showBack=false}={}){const chapter=activeChapter(),fragment=playbackStoryNode?.chapter===selectedChapter?playbackStoryNode:null,labels=[`第 ${chapter.number} 章`,...(fragment?[`片段 ${fragment.id}`,fragment.name]:[chapter.name])],sceneLabels=labels.map(label=>`<span class="hud-scene-label">${label}</span>`).join('<span class="hud-scene-separator" aria-hidden="true"></span>');return `<div class="game-hud">${showBack?`<div class="hud-leading back-heading" data-enter="heading"><button class="icon-button back-button" data-route="pause" aria-label="返回" title="返回游戏菜单">${icon('back-filled')}</button><div class="hud-scene">${sceneLabels}</div></div>`:`<div class="hud-scene" data-enter="heading">${sceneLabels}</div>`}<div class="hud-actions"><div data-enter="header">${soundButton()}</div>${showPause?`<div data-enter="header"><button class="icon-button" data-route="pause" aria-label="暂停">${icon('pause')}</button></div>`:''}</div></div>`;}
function playbackSpeedMarkup(){
 return `<div class="playback-speed"><button class="play-control playback-speed-toggle" id="playback-speed-toggle" data-action="playback-speed" aria-label="播放速度，当前 ${playbackRate} 倍" aria-haspopup="menu" aria-expanded="false" aria-controls="playback-speed-options"><span id="playback-speed-label">${playbackRate}×</span>${icon('chevron')}</button><div class="playback-speed-options glass-menu" id="playback-speed-options" role="menu" aria-label="播放速度" hidden>${PLAYBACK_RATES.map(rate=>`<button type="button" role="menuitemradio" aria-checked="${rate===playbackRate}" data-speed-rate="${rate}" tabindex="-1"><span>${rate}×</span><span class="playback-speed-check glass-menu-check">${icon('check')}</span></button>`).join('')}</div><span class="sr-only" id="playback-speed-announcement" role="status" aria-live="polite"></span></div>`;
}
function gameplayView(){return `${hud({showPause:false,showBack:true})}<div class="subtitle" data-enter="subtitle"><span class="speaker">车手</span><span id="subtitle-text">准备好了，就出发吧。</span></div><div class="playback-bar"><div class="playback-controls" data-enter="footer"><div class="playback-status"><button class="play-control" id="playback-toggle" data-action="playback" aria-label="${playbackPaused?'继续播放':'暂停播放'}" aria-keyshortcuts="Space" title="${playbackPaused?'继续播放':'暂停播放'}（空格）">${icon(playbackPaused?'play':'pause')}<span>${playbackPaused?'已暂停':'播放中'}</span></button><span class="playback-time" id="playback-time" aria-hidden="true" title="已播放 / 本段总时长">${formatPlaybackTime(playbackPosition)} / ${formatPlaybackTime(PLAYBACK_DURATION)}</span>${playbackSpeedMarkup()}</div><div class="playback-tools"><button class="play-control" data-route="choice">继续 ${icon('arrow')}</button></div></div><div class="playback-track" data-enter="footer"><span id="play-progress"></span><input class="playback-seek" id="playback-seek" type="range" min="0" max="${PLAYBACK_DURATION}" step="100" value="${playbackPosition}" aria-label="播放进度" aria-keyshortcuts="ArrowLeft ArrowRight Home End Space" title="拖动定位 · 方向键微调 · Home / End 跳转 · 空格播放或暂停"></div></div>`;}
function pauseView(){return `${pageHeading('暂停','gameplay')}<nav class="pause-menu"><div class="eyebrow" data-enter="pause">STORY PAUSED</div><h1 data-enter="pause">片刻停留</h1><div class="pause-list">${[['继续游戏','gameplay'],['剧情树','tree'],['切换存档','saves'],['设置','settings'],['返回主菜单','home']].map(([label,route])=>`<div data-enter="pause"><button data-route="${route}">${label}${icon('arrow')}</button></div>`).join('')}</div></nav>${footer(`第 ${activeChapter().number} 章 · ${playbackLabel()}`,'<span><span class="keycap">Esc</span> 继续游戏</span>')}`;}
function choiceView(){
 const outline='<svg class="choice-outline" viewBox="0 0 196 52" preserveAspectRatio="none" aria-hidden="true"><path d="M90 51H26A25 25 0 0 1 26 1H170A25 25 0 0 1 170 51H106" vector-effect="non-scaling-stroke"/><circle cx="98" cy="51" r="1.6"/></svg>';
 return `${hud()}<section class="choice-panel" aria-label="剧情选项"><h2 data-enter="choice-title">你要怎么做？</h2><div class="choice-divider" data-enter="choice-time" aria-hidden="true"><span id="choice-progress"></span></div><div class="choice-options">${['勇敢面对','选择逃跑'].map((label,index)=>`<div data-enter="choice"><button class="choice-option" data-action="choice-${index}">${outline}<span class="choice-label">${label}</span></button></div>`).join('')}</div></section>${footer('<button class="time-toggle" data-action="choice-timer" aria-pressed="false">暂停计时</button>','<span><span class="keycap">1</span> / <span class="keycap">2</span> 选择</span><span><span class="keycap">Esc</span> 暂停</span>')}`;
}
function qteView(){const mobile=window.YorollLayout?.isMobile;return `${hud()}<div class="subtitle qte-subtitle" data-enter="subtitle"><span class="speaker">把握时机</span>在弯道前完成换挡。</div><div class="qte-widget" data-enter="qte"><div class="qte-ring"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="56"/><circle id="qte-progress" cx="60" cy="60" r="56"/></svg><button class="qte-key" data-action="qte-hit" aria-label="${mobile?'点击完成换挡':'完成换挡，按 E'}">${mobile?'点击':'E'}</button></div><div class="qte-label">换挡</div><div class="qte-tip">${mobile?'轻触光环完成换挡':'按下 E 或点击'}</div></div>${footer('','<span><span class="keycap">E</span> 换挡</span><span><span class="keycap">Esc</span> 暂停</span>')}`;}
function resultDustMarkup(){
 const sample=(i,salt)=>{const n=Math.sin((i+1)*127.1+salt*311.7)*43758.5453;return n-Math.floor(n);};
 const layers=[
  {name:'far',count:20,size:[1.4,2.8],top:[76,100],duration:[11,19],rise:[75,150],drift:28,strength:[.24,.44]},
  {name:'mid',count:28,size:[4.5,10],top:[85,104],duration:[7,13],rise:[90,175],drift:46,strength:[.72,1]},
  {name:'near',count:16,size:[18,42],top:[91,108],duration:[12,20],rise:[80,165],drift:68,strength:[.5,.78]}
 ];
 return `<div class="result-atmosphere" aria-hidden="true" data-enter="result-atmosphere">${layers.map((layer,depth)=>Array.from({length:layer.count},(_,i)=>{
  const pick=(range,salt)=>range[0]+sample(i+depth*31,salt)*(range[1]-range[0]);
  return `<i class="result-mote result-mote--${layer.name}${layer.name==='mid'&&i%7===0?' is-spark':''}" style="left:${pick([2,98],1).toFixed(2)}%;top:${pick(layer.top,2).toFixed(2)}%;--mote-size:${pick(layer.size,3).toFixed(2)};--mote-dx:${pick([-layer.drift,layer.drift],4).toFixed(2)};--mote-rise:${pick(layer.rise,5).toFixed(2)};--mote-duration:${pick(layer.duration,6).toFixed(2)}s;--mote-delay:${-pick([1,24],7).toFixed(2)}s;--mote-strength:${pick(layer.strength,8).toFixed(2)}"></i>`;
 }).join('')).join('')}</div>`;
}
function settlementTitle(titles){
 return Object.entries(titles).map(([skin,title])=>`<span data-title-skin="${skin}">${title}</span>`).join('');
}
function resultView(){
 const last=selectedChapter===CHAPTER_PREVIEWS.length-1;
 return `${resultDustMarkup()}<section class="result-layout" aria-labelledby="result-title"><div class="result-emblem" data-enter="result-emblem" aria-hidden="true"><img src="assets/completion-emblem.svg" alt="" draggable="false"></div><div class="result-copy"><div class="result-title-group" data-enter="result-title"><div class="result-title-light" data-enter="result-title-light" aria-hidden="true"><i class="result-title-ray"></i><i class="result-title-ray"></i><i class="result-title-ray"></i></div><h1 id="result-title" aria-label="章节完成">${settlementTitle({nocturne:'COMPLETED',minsu:'章节完成',meinv:`第 ${selectedChapter+1} 章 · 完成`,zh:`第 ${selectedChapter+1} 章`})}</h1></div><div class="result-divider" data-enter="result-divider" aria-hidden="true"><i></i><i></i></div><p data-enter="result-copy">苦战至此，终得凯旋。感谢各位队友默契相伴，<br>所有付出皆有回响，让我们收下这份来之不易的胜利。</p></div><div class="result-actions"><div data-enter="result-action">${button(last?'查看结局':'进入下一章','result-next','btn-primary')}</div><div data-enter="result-action">${goButton('返回章节选择','chapters')}</div></div></section>${footer('')}`;
}
function failureEmbersMarkup(){
 const sample=(i,salt)=>{const n=Math.sin((i+1)*97.31+salt*219.7)*41753.29;return n-Math.floor(n);};
 const shapes=['polygon(18% 8%,66% 0,100% 31%,78% 76%,30% 100%,0 62%)','polygon(35% 0,92% 12%,100% 62%,48% 100%,0 68%,14% 27%)','polygon(0 28%,52% 0,88% 18%,100% 70%,62% 100%,18% 80%)','polygon(26% 0,100% 32%,72% 94%,24% 100%,0 58%)'];
 const layers=[{name:'far',count:18,size:[2.4,4.4],duration:[12,19],strength:[.42,.66],rise:[100,190],drift:62},{name:'mid',count:22,size:[7,12],duration:[8,14],strength:[.74,.98],rise:[130,250],drift:92},{name:'near',count:12,size:[15,24],duration:[10,18],strength:[.66,.9],rise:[150,300],drift:125}];
 return `<div class="failure-atmosphere" data-enter="failure-atmosphere" aria-hidden="true">${layers.map((layer,depth)=>Array.from({length:layer.count},(_,index)=>{
  const i=index+depth*31,pick=(range,salt)=>range[0]+sample(i,salt)*(range[1]-range[0]),streak=depth===0?index%6===0:depth===1&&index%5===0;
  return `<i class="failure-ember failure-ember--${layer.name}${streak?' is-streak':''}" style="left:${pick([3,97],2).toFixed(2)}%;top:${pick([7,112],3).toFixed(2)}%;--ember-size:${pick(layer.size,1).toFixed(2)};--ember-dx:${pick([-layer.drift,layer.drift],4).toFixed(2)};--ember-rise:${pick(layer.rise,5).toFixed(2)};--ember-angle:${pick([-40,65],6).toFixed(2)}deg;--ember-turn:${pick([30,110],10).toFixed(2)}deg;--ember-shape:${shapes[index%shapes.length]};--ember-strength:${pick(layer.strength,7).toFixed(2)};--ember-duration:${pick(layer.duration,8).toFixed(2)}s;--ember-delay:${(-sample(i,9)*24).toFixed(2)}s"></i>`;
 }).join('')).join('')}</div>`;
}
function failureView(){
 const warning='<img src="assets/failure-emblem.svg?v=death-soft-rupture-20261114" alt="" draggable="false">';
 return `${failureEmbersMarkup()}<section class="result-layout failure-layout" aria-labelledby="failure-title"><div class="result-emblem failure-emblem" data-enter="failure-emblem" aria-hidden="true"><span class="failure-emblem-art">${warning}</span>${[0,1,2].map(i=>`<span class="failure-glitch-slice failure-glitch-slice--${i}">${warning}</span>`).join('')}</div><div class="result-copy"><div class="failure-title-group" data-enter="failure-title"><div class="failure-title-glow" aria-hidden="true"></div><h1 id="failure-title" aria-label="挑战失败"><span class="failure-title-outline" aria-hidden="true">YOU ARE DEAD</span>${settlementTitle({nocturne:'YOU ARE DEAD',minsu:'迷失在夜色中',meinv:'错过的约定',zh:'搁牌子'})}</h1></div><div class="failure-divider" data-enter="failure-divider" aria-hidden="true"><i></i><i></i><i></i><i></i></div><p data-enter="failure-copy">失误止于此刻，故事还有另一种可能。<br>重新把握时机，让旅程继续。</p></div><div class="result-actions"><div data-enter="failure-action">${button('重新尝试','failure-retry','btn-primary')}</div><div data-enter="failure-action">${goButton('返回章节选择','chapters')}</div></div></section>`;
}
function gameoverParticlesMarkup(){
 const sample=(i,salt)=>{const n=Math.sin((i+1)*83.71+salt*179.3)*43758.51;return n-Math.floor(n);};
 const layers=[{name:'far',count:18,size:[1.8,3.5],strength:[.16,.32],duration:[14,21]},{name:'mid',count:16,size:[3.5,6.5],strength:[.26,.48],duration:[9,14]},{name:'near',count:8,size:[7,12],strength:[.16,.3],duration:[11,17]}];
 return `<div class="gameover-particle-field" aria-hidden="true">${layers.map((layer,depth)=>`<div class="gameover-particle-layer gameover-particle-layer--${layer.name}" data-enter="gameover-particles">${Array.from({length:layer.count},(_,index)=>{
  const i=index+depth*37,pick=(range,salt)=>range[0]+sample(i,salt)*(range[1]-range[0]),angle=sample(i,1)*Math.PI*2,outer=index%6===0;
  const start=outer?pick([22,50],2):pick([6,26],2),end=outer?pick([185,250],5):pick([100,180],5);
  const x=Math.cos(angle)*start,y=Math.sin(angle)*start*.8,dx=Math.cos(angle)*(end-start),dy=Math.sin(angle)*(end-start)*.8;
  return `<i class="gameover-mote gameover-mote--${layer.name}${index%4===1?' is-hollow':''}${depth===0&&index%3!==0?' is-point':''}" data-region="${outer?'outer':'core'}" style="left:calc(50% + var(--p)*${x.toFixed(2)});top:calc(50% + var(--p)*${y.toFixed(2)});--mote-size:${pick(layer.size,3).toFixed(2)};--mote-strength:${pick(layer.strength,4).toFixed(2)};--mote-dx:${dx.toFixed(2)};--mote-dy:${dy.toFixed(2)};--mote-duration:${pick(layer.duration,7).toFixed(2)}s;--mote-delay:${(-sample(i,8)*32).toFixed(2)}s"></i>`;
 }).join('')}</div>`).join('')}</div>`;
}
function gameoverView(){
 return `<div class="gameover-atmosphere" data-enter="gameover-atmosphere" aria-hidden="true"><div class="gameover-halo"></div><div class="gameover-light-veil"></div></div><section class="gameover-layout" aria-labelledby="gameover-title"><div class="gameover-mark" data-enter="gameover-mark" aria-hidden="true"><div class="gameover-orbit"><svg class="gameover-diamonds" viewBox="0 0 420 420" fill="none"><path class="gameover-diamond-outer" data-enter="gameover-diamond" pathLength="1" d="M210 12 408 210 210 408 12 210Z"/><path class="gameover-diamond-inner" data-enter="gameover-diamond" pathLength="1" d="M210 55 365 210 210 365 55 210Z"/></svg></div></div>${gameoverParticlesMarkup()}<div class="gameover-heading"><span class="gameover-line gameover-line--left" data-enter="gameover-line" aria-hidden="true"></span><div class="gameover-title-group" data-enter="gameover-title"><div class="gameover-title-light" data-enter="gameover-title-light" aria-hidden="true"></div><h1 id="gameover-title">${settlementTitle({nocturne:'GAME OVER',minsu:'游戏结束',meinv:'游戏结束',zh:'故事终章'})}</h1></div><span class="gameover-line gameover-line--right" data-enter="gameover-line" aria-hidden="true"></span></div><p class="gameover-copy" data-enter="result-copy">一路走来的选择，汇成了此刻的结局。</p><div class="result-actions gameover-actions" data-enter="gameover-action">${goButton('返回主菜单','home','btn-primary')}</div></section>`;
}
const renders={splash:splashView,home:()=>homeView(),cover:()=>homeView(true),chapters:chaptersView,tree:treeView,affinity:affinityView,saves:saveView,settings:settingsView,logout:()=>homeView(),gameplay:gameplayView,pause:pauseView,choice:choiceView,qte:qteView,result:resultView,failure:failureView,gameover:gameoverView,exit:()=>homeView()};
function setScene(page){
 const fragment=['gameplay','pause','choice','qte','result','failure','gameover'].includes(page)&&playbackStoryNode?.chapter===selectedChapter?playbackStoryNode:null;
 const key=fragment?`story-${selectedChapter}-${fragment.id}`:['home','exit','saves','affinity','profile','settings','logout'].includes(page)?'wall':page==='cover'?'cover':`chapter-${selectedChapter}`;
 if(key!==sceneKey){
  sceneKey=key;
  if(key==='wall'){scene.className='scene scene-wall';scene.innerHTML='<iframe src="'+(window.YorollLayout?.withPreview('wall/index.html?clean&revision=real-game-covers-20261114')||'wall/index.html?clean&revision=real-game-covers-20261114')+'" title="默认海报动态背景" tabindex="-1" aria-hidden="true"></iframe>';}
  else if(key==='cover'){scene.className='scene';scene.innerHTML='<img src="wall/assets/nocturne-cover.webp" alt="">';}
  else{const chapter=activeChapter(),image=fragment||chapter;scene.className='scene';scene.innerHTML=`<img class="chapter-background" data-chapter-index="${selectedChapter}" src="${image.cover}" alt="" style="object-position:${image.position||'50% center'}">`;}
 }
 frame.classList.remove('tree-backdrop','settings-backdrop','saves-backdrop','profile-backdrop','affinity-backdrop');
 if(['tree','settings','saves','profile','affinity','pause'].includes(page))frame.classList.add((page==='pause'?'tree':page)+'-backdrop');
}
function animateScene(){
 const image=scene.querySelector(':scope > img');
 if(!image)return;
 const amount=currentPage==='cover' ? .035 : .025;
 const pose=getComputedStyle(image).transform;
 const startScale=image.classList.contains('chapter-background')&&pose!=='none'?new DOMMatrixReadOnly(pose).a:1;
 const frames=Array.from({length:121},(_,i)=>{const t=i/120;const progress=t**3*(35+t*(-105+t*(126+t*(-70+15*t))));return {offset:t,transform:`scale(${startScale+(1+amount-startScale)*progress})`};});
 animate(image,frames,{duration:3600,easing:'linear'},false);
}
function enterPage(){
 const reduced=motionPreference.matches;
 if(reduced)return;
 $$('[data-enter="brand"]').forEach(el=>enter(el,{y:0,delay:20,duration:550}));
 $$('[data-enter="header"]').reverse().forEach((el,i)=>enter(el,{x:unit(24),y:0,delay:45+i*65,duration:500}));
 $$('[data-enter="menu"]').filter(el=>el.getClientRects().length).forEach((el,i)=>{
  const role=el.matches('.home-item--gameplay')&&document.documentElement.dataset.skin==='meinv'?'home-start':'menu';
  enterThemed(el,role,i,{y:-22,delay:50,step:65,duration:560});
 });
 $$('[data-enter="heading"]').forEach(el=>enter(el,{x:unit(-18),y:0,delay:30,duration:560}));
 $$('[data-enter="meta"]').forEach(el=>enter(el,{x:unit(18),y:0,delay:90,duration:580}));
 const groups={ 'chapter-copy':[140,65], action:[310,65], section:[140,60], setting:[160,42], save:[170,65], affinity:[170,55], profile:[150,55], pause:[100,50], 'choice-title':[130,70],choice:[270,65], 'choice-time':[200,40], 'result-copy':[310,60], 'result-action':[440,85] };
 for(const [name,[delay,step]] of Object.entries(groups))$$(`[data-enter="${name}"]`).filter(el=>el.getClientRects().length).forEach((el,i)=>enterThemed(el,name,i,{delay,step,duration:650}));
 $$('[data-enter="tree-connection"]').forEach(el=>animate(el,[{strokeDashoffset:1,opacity:0},{strokeDashoffset:0,opacity:1}],{duration:650,delay:180+Math.min(2,Number(el.dataset.treeDepth))*80,easing:'cubic-bezier(.22,.68,.25,1)'}));
 $$('.tree-route.is-active').forEach(el=>animate(el,[{strokeDashoffset:1,opacity:0},{strokeDashoffset:0,opacity:1}],{duration:680,delay:250,easing:'cubic-bezier(.22,.68,.25,1)'}));
 $$('[data-enter="node"]').forEach(el=>enterThemed(el,'node',0,{y:20,scale:.99,delay:180+Math.min(2,Number(el.dataset.treeDepth))*85+Math.min(2,Number(el.dataset.treeRow))*20,duration:680}));
 $$('[data-enter="footer"]').forEach(el=>enter(el,{y:unit(8),delay:320,duration:620}));
 $$('[data-enter="subtitle"]').forEach(el=>enter(el,{y:unit(12),delay:250,duration:680}));
 $$('[data-enter="qte"]').forEach(el=>enterThemed(el,'qte',0,{y:14,scale:.94,delay:280,duration:650,blur:2}));
 $$('[data-enter="splash-logo"]').forEach(el=>enter(el,{y:unit(10),scale:.97,duration:1500,blur:3}));
 $$('[data-enter="splash-start"]').forEach(el=>enter(el,{y:unit(10),delay:600,duration:1100}));
 $$('[data-enter="wordmark"]').forEach(async el=>{
  try{await el.querySelector('img').decode();}catch{return;}
  if(el.isConnected)enter(el,{y:unit(18),scale:.975,blur:5,delay:200,duration:1600});
 });
 $$('[data-enter="result-emblem"]').forEach(el=>enter(el,{y:unit(12),scale:.95,blur:2,delay:40,duration:1250}));
 $$('[data-enter="result-title"]').forEach(el=>enterThemed(el,'result-title',0,{y:16,scale:.985,delay:160,duration:850}));
 $$('[data-enter="result-title-light"]').forEach(el=>animate(el,[{opacity:0,transform:'scale3d(.38,.65,1)',offset:0,easing:'cubic-bezier(.22,.61,.36,1)'},{opacity:.9,transform:'scale3d(1.04,1.08,1)',offset:.46,easing:'cubic-bezier(.45,0,.55,1)'},{opacity:.46,transform:'scale3d(1,1,1)',offset:1}],{duration:1500,delay:160,easing:'linear'}));
 $$('[data-enter="result-divider"]').forEach(el=>animate(el,[{opacity:0,transform:'scaleX(.7)'},{opacity:1,transform:'scaleX(1)'}],{duration:1000,delay:260,easing:'cubic-bezier(.16,1,.3,1)'}));
 $$('[data-enter="result-atmosphere"]').forEach(el=>enter(el,{y:0,delay:180,duration:1400}));
 if(document.documentElement.dataset.skin==='nocturne')$$('[data-enter="failure-emblem"]').forEach(el=>{
  enter(el,{y:unit(10),scale:.965,blur:1,delay:40,duration:1200});
  const frames=poses=>poses.map(([offset,opacity,x])=>({offset,opacity,transform:`translate3d(${unit(x)}px,0,0)`,easing:'steps(1,end)'}));
  // Follow the selected B cue's two gestures without stretching or repeating it.
  animate(el.querySelector('.failure-emblem-art'),frames([[0,1,0],[.02,.7,-3],[.12,.94,2],[.24,.64,-1],[.34,.9,2],[.44,1,0],[.6,1,0],[.62,.67,3],[.69,.94,-2],[.79,.78,1],[.85,1,0],[1,1,0]]),{duration:1000,delay:170,easing:'linear'});
  el.querySelectorAll('.failure-glitch-slice').forEach((slice,i)=>{
   const shift=[-18,22,-12][i];
   animate(slice,frames([[0,0,0],[.01,0,0],[.02,.5,shift],[.1,.85,shift*-.55],[.18,.3,shift*.3],[.27,.72,shift*-.4],[.36,.5,shift*.25],[.44,0,0],[.61,0,0],[.62,.82,shift*-.7],[.72,.68,shift*.4],[.85,0,0],[1,0,0]]),{duration:1000,delay:170,easing:'linear'});
  });
 });
 $$('[data-enter="failure-title"]').forEach(el=>enterThemed(el,'failure-title',0,{y:16,scale:.99,delay:170,duration:900}));
 $$('[data-enter="failure-divider"]').forEach(el=>animate(el,[{opacity:0,transform:'scaleX(.65)'},{opacity:1,transform:'scaleX(1)'}],{duration:1000,delay:280,easing:'cubic-bezier(.16,1,.3,1)'}));
 $$('[data-enter="failure-copy"]').forEach(el=>enter(el,{y:unit(14),delay:340,duration:700}));
 $$('[data-enter="failure-action"]').forEach((el,i)=>enter(el,{y:unit(18),delay:460+i*85,duration:720}));
 $$('[data-enter="failure-atmosphere"]').forEach(el=>enter(el,{y:0,delay:220,duration:1400}));
 $$('[data-enter="gameover-atmosphere"]').forEach(el=>enter(el,{y:0,duration:1500}));
 $$('[data-enter="gameover-mark"]').forEach(el=>enter(el,{y:0,scale:.96,blur:1,delay:80,duration:1400}));
 $$('[data-enter="gameover-diamond"]').forEach((el,i)=>animate(el,[{opacity:0,strokeDashoffset:1},{opacity:i?.18:.32,strokeDashoffset:0}],{duration:1500+i*100,delay:130+i*180,easing:'cubic-bezier(.22,.61,.36,1)'}));
 $$('[data-enter="gameover-particles"]').forEach((el,i)=>enter(el,{y:0,delay:190+i*140,duration:1100}));
 $$('[data-enter="gameover-title"]').forEach(el=>enterThemed(el,'gameover-title',0,{y:12,scale:.985,blur:2,delay:230,duration:1350}));
 $$('[data-enter="gameover-title-light"]').forEach(el=>animate(el,[{opacity:0,transform:'scale3d(.5,.7,1)',offset:0,easing:'cubic-bezier(.22,.61,.36,1)'},{opacity:.8,transform:'scale3d(1.06,1.08,1)',offset:.5,easing:'cubic-bezier(.45,0,.55,1)'},{opacity:.4,transform:'scale3d(1,1,1)',offset:1}],{duration:1600,delay:230,easing:'linear'}));
 $$('[data-enter="gameover-line"]').forEach((el,i)=>animate(el,[{opacity:0,transform:'scaleX(.18)'},{opacity:1,transform:'scaleX(1)'}],{duration:1300,delay:380+i*60,easing:'cubic-bezier(.16,1,.3,1)'}));
 $$('[data-enter="gameover-action"]').forEach(el=>enter(el,{y:unit(14),delay:790,duration:900}));
 if(currentPage==='tree'){
  const skin=document.documentElement.dataset.skin;
  if(skin==='minsu'||skin==='zh'){
   animate($('.scene-shade'),[{clipPath:skin==='minsu'?'inset(0 47% 0 47%)':'inset(0 100% 0 0)',opacity:.4},{clipPath:'inset(0)',opacity:1}],{duration:720,easing:skinMotion.chapter().easing});
  }
 }
 animateScene();
}
async function go(page,{replace=false,skipExit=false,silent=false}={}){
 if(!renders[page])page='home';
 const id=++transitionId;
 const old=currentPage;
 if(old==='tree')treeStopPan?.();
 if(page==='affinity'&&['home','cover'].includes(old))affinityReturnPage=old;
 cancelPendingHover();
 if(!silent&&screen.children.length&&page!==old&&!['result','failure','gameover','exit','logout'].includes(page))uiSound.play('transition',{level:.85,delay:.03});
 closeModal(true);
 if(!skipExit&&!motionPreference.matches&&screen.children.length){
  screen.setAttribute('aria-busy','true');
  const exit=screen.animate([{opacity:1,transform:'translate3d(0,0,0)'},{opacity:0,transform:`translate3d(0,${unit(-8)}px,0)`}],{duration:150,easing:'cubic-bezier(.4,0,1,1)',fill:'both'});
  try{await exit.finished;}catch{}
  exit.cancel();
 }
 if(id!==transitionId)return;
 if(old==='chapters')disposeChapterControls();
 cancelPageMotion();
 previousPage=old;
 if(page==='gameplay'&&['home','cover','chapters','splash'].includes(old)){playbackStoryNode=null;playbackPosition=0;playbackPaused=false;}
 if(page==='gameplay'&&old==='pause')playbackPaused=false;
 currentPage=page;
 frame.dataset.page=page;
 frame.dataset.chapter=String(selectedChapter+1);frame.dataset.chapterTransition='ready';
 frame.dataset.entryState='entering';
 screen.innerHTML=renders[page]();
 screen.setAttribute('aria-busy','false');
 screen.setAttribute('aria-label',pageNames[page]);
 setScene(page);
 document.title=`${pageNames[page]} · Yoroll UI 动效改版`;
 const url=new URL(location.href);url.searchParams.set('page',page);
 if(replace||embeddedInSkins)history.replaceState({page},'',url);else history.pushState({page},'',url);
 $$('#review-pages button').forEach(b=>{if(b.dataset.route===page)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});
 if(galleryPreview){
  frame.dataset.entryState='ready';
  bindPageControls();
  return;
 }
 window.YorollMusic.setScene(page);
 enterPage();
 timeout(()=>{frame.dataset.entryState='ready';},motionPreference.matches?0:page==='gameover'?2000:page==='cover'?1900:page==='splash'?1800:['result','failure'].includes(page)?1700:page==='chapters'?1600:1100);
 bindPageControls();
 if(page==='exit')timeout(showExit,180);
 if(page==='logout')timeout(showLogout,180);
 if(page==='choice')startChoiceTimer();
 if(page==='qte')startQte();
 if(page==='gameplay')startPlayback();
 if(page==='result')startResultSound();
 if(page==='failure')startFailureSound();
 if(page==='gameover'){uiSound.stopAll();startGameoverSound();}
 $('#review-panel').hidden=true;$('#review-toggle').setAttribute('aria-expanded','false');
}
function bindPageControls(){
 if(currentPage==='gameplay'&&!galleryPreview){bindPlaybackSeek();bindPlaybackChrome();}
 if(currentPage==='affinity')bindAffinity();
 if(currentPage==='saves'&&window.YorollLayout?.orientation==='portrait')window.YorollLayout.reveal($('.save-shell.is-active'));
 if(currentPage==='chapters')bindChapterRail();
 if(currentPage==='tree'){frame.dataset.treeNode=currentStoryState().node;frame.dataset.treeTransition='ready';bindStoryScroll();}
 if(currentPage==='settings'){
  $('.settings-layout').addEventListener('scroll',adjustOpenLanguageMenu,{passive:true});
 }
 applySoundLevels();
 $$('.range').forEach(input=>input.addEventListener('input',()=>{settingState[input.dataset.setting]=Number(input.value);input.style.setProperty('--value',`${input.value}%`);input.closest('.setting-row').querySelector('output').textContent=`${input.value}%`;applySoundLevels();}));
 $$('.range').forEach(input=>input.addEventListener('change',()=>uiSound.play('select',{level:.35,throttle:220})));
 $('#language-select')?.addEventListener('click',()=>{
  setLanguageMenu($('#language-select').getAttribute('aria-expanded')!=='true');
 });
}
let choiceAnimation;
function startChoiceTimer(){
 choicePaused=false;
 const bar=$('#choice-progress');
 if(!bar)return;
 // Timed interactions stay timed when reduced-motion is enabled.
 choiceAnimation=track(bar.animate([{transform:'scaleX(1)'},{transform:'scaleX(0)'}],{duration:16000,delay:800,easing:'linear',fill:'both'}),false);
 choiceAnimation.finished.then(()=>{if(currentPage==='choice')choose(1,true);}).catch(()=>{});
}
let qteAnimation;
function startQte(){
 qteDone=false;
 const circle=$('#qte-progress');if(!circle)return;
 qteAnimation=track(circle.animate([{strokeDashoffset:'0'},{strokeDashoffset:'352'}],{duration:8000,delay:700,easing:'linear',fill:'both'}),false);
 qteAnimation.finished.then(()=>{if(currentPage==='qte'&&!qteDone){qteDone=true;$('.qte-key').disabled=true;$('.qte-label').textContent='错过时机';$('.qte-tip').textContent='';timeout(()=>go('failure'),500);}}).catch(()=>{});
}
function choose(index,timedOut=false){
 const options=$$('.choice-option'),selected=options[index];
 if(currentPage!=='choice'||!selected||selected.disabled)return;
 uiSound.play(timedOut?'select':'confirm');
 choiceAnimation?.pause();
 options.forEach(b=>{b.disabled=true;b.classList.toggle('is-chosen',b===selected);});
 animate(selected,skinMotion.choice(),{duration:340,easing:'ease-out'},false);
 toast(timedOut?'已沿当前路线继续':'选择已记录');
 timeout(()=>go('qte'),650);
}
function qteHit(){
 if(currentPage!=='qte'||qteDone)return;
 uiSound.play('confirm',{level:.6});
 qteDone=true;qteAnimation?.pause();
 const button=$('.qte-key');button.innerHTML=icon('check');button.disabled=true;
 $('.qte-label').textContent='换挡成功';$('.qte-tip').textContent='继续前进';
 animate($('.qte-widget'),[{transform:'scale(.97)'},{transform:'scale(1)'}],{duration:450,easing:'cubic-bezier(.16,1,.3,1)'});
 timeout(()=>go('result'),1100);
}
let playAnimation;
let playbackSeekFrame=0,playbackSeeking=false;
function rememberPlaybackPosition(){
 if(currentPage!=='gameplay'||!playAnimation||playAnimation.playState==='idle'||playAnimation.currentTime===null)return;
 const position=Number(playAnimation.currentTime);
 playbackPosition=position>=PLAYBACK_DURATION?0:Math.max(0,position);
}
function setOptionsMenu(menu,toggle,open,{restoreFocus=false,direction=1,placeMenu}={}){
 if(!menu||!toggle)return;
 const expanded=toggle.getAttribute('aria-expanded')==='true';
 if(open===expanded)return;
 const wasHidden=menu.hidden,pose=getComputedStyle(menu);
 const livePose={opacity:pose.opacity,transform:pose.transform};
 optionsMenuMotions.get(menu)?.cancel();
 toggle.setAttribute('aria-expanded',String(open));
 if(open){
  menu.hidden=false;menu.inert=false;
  if(placeMenu)direction=placeMenu(menu,toggle);
 }
 const from=wasHidden?{opacity:0,transform:`translate3d(0,${unit(OPTIONS_MENU_MOTION.enterOffset)*direction}px,0) scale(${OPTIONS_MENU_MOTION.scale})`}:livePose;
 let motion;
 if(open){
  motion=animate(menu,[from,{opacity:1,transform:'translate3d(0,0,0) scale(1)'}],{duration:OPTIONS_MENU_MOTION.enter,easing:OPTIONS_MENU_MOTION.enterEasing});
  const selected=menu.querySelector('[aria-checked="true"],[aria-selected="true"]');
  if(selected&&placeMenu&&menu.scrollHeight>menu.clientHeight)menu.scrollTop=selected.offsetTop-(menu.clientHeight-selected.offsetHeight)/2;
  selected?.focus({preventScroll:true});
 }else{
  menu.inert=true;
  if(restoreFocus)toggle.focus({preventScroll:true});
  motion=animate(menu,[from,{opacity:0,transform:`translate3d(0,${unit(OPTIONS_MENU_MOTION.exitOffset)*direction}px,0) scale(${OPTIONS_MENU_MOTION.scale})`}],{duration:OPTIONS_MENU_MOTION.exit,easing:OPTIONS_MENU_MOTION.exitEasing});
 }
 if(!motion){optionsMenuMotions.delete(menu);menu.hidden=!open;return;}
 optionsMenuMotions.set(menu,motion);
 motion.finished.then(()=>{
  if(optionsMenuMotions.get(menu)!==motion)return;
  optionsMenuMotions.delete(menu);
  if(!open&&toggle.getAttribute('aria-expanded')==='false')menu.hidden=true;
 }).catch(()=>{});
}
function setPlaybackSpeedMenu(open,options={}){setOptionsMenu($('#playback-speed-options'),$('#playback-speed-toggle'),open,options);}
function placeLanguageMenu(menu,toggle){
 if(!window.YorollLayout?.isMobile){
  menu.classList.remove('opens-up');menu.style.removeProperty('max-height');return -1;
 }
 const panel=menu.closest('.settings-layout').getBoundingClientRect();
 const anchor=toggle.getBoundingClientRect();
 const gap=parseFloat(getComputedStyle(menu).getPropertyValue('--language-menu-gap'))||0;
 const above=anchor.top-panel.top-gap;
 const below=panel.bottom-anchor.bottom-gap;
 const openUp=below<menu.scrollHeight+2&&above>below;
 menu.classList.toggle('opens-up',openUp);
 menu.style.maxHeight=`${Math.max(0,Math.floor(openUp?above:below))}px`;
 return openUp?1:-1;
}
function adjustOpenLanguageMenu(){
 const toggle=$('#language-select[aria-expanded="true"]');
 if(toggle)placeLanguageMenu($('#language-options'),toggle);
}
window.addEventListener('yoroll:layout-change',adjustOpenLanguageMenu);
function setLanguageMenu(open,options={}){
 const menu=$('#language-options');
 setOptionsMenu(menu,$('#language-select'),open,{direction:menu?.classList.contains('opens-up')?1:-1,placeMenu:placeLanguageMenu,...options});
}
function setPlaybackRate(rate){
 if(currentPage!=='gameplay'||!PLAYBACK_RATES.includes(rate))return;
 const changed=rate!==playbackRate;
 playbackRate=rate;
 // Update the live timeline so choosing a rate keeps its current position.
 playAnimation?.updatePlaybackRate(rate);
 frame.dataset.playbackRate=String(rate);
 const label=$('#playback-speed-label');label.textContent=`${rate}×`;
 $('#playback-speed-toggle').setAttribute('aria-label',`播放速度，当前 ${rate} 倍`);
 $$('.playback-speed-options [data-speed-rate]').forEach(option=>option.setAttribute('aria-checked',String(Number(option.dataset.speedRate)===rate)));
 $('#playback-speed-announcement').textContent=`播放速度已设置为 ${rate} 倍`;
 if(changed)animate(label,[{opacity:.4,transform:`translateY(${unit(3)}px)`},{opacity:1,transform:'translateY(0)'}],{duration:240,easing:'cubic-bezier(.16,1,.3,1)'});
 setPlaybackSpeedMenu(false,{restoreFocus:true});
}
function bindPlaybackChrome(){
 playbackChrome?.dispose();
 playbackChrome=window.YorollPlaybackChrome.attach({
  surface:frame,controls:[$('.game-hud'),$('.playback-bar')],
  isPlaying:()=>currentPage==='gameplay'&&!playbackPaused&&!playbackSeeking&&playAnimation?.playState==='running',
  keepVisible:()=>Boolean(modalRoot.firstElementChild||!$('#review-panel').hidden||screen.getAttribute('aria-busy')==='true'||$('#playback-speed-toggle')?.getAttribute('aria-expanded')==='true'),
  onHide:()=>uiSound.suppressHover()
 });
}
function formatPlaybackTime(milliseconds){
 const seconds=Number.isFinite(Number(milliseconds))?Math.floor(Math.max(0,Number(milliseconds))/1000):0;
 return `${String(Math.floor(seconds/60)).padStart(2,'0')}:${String(seconds%60).padStart(2,'0')}`;
}
function handlePlaybackSpace(event){
 if(currentPage!=='gameplay'||event.key!==' '||event.defaultPrevented||event.isComposing||event.ctrlKey||event.metaKey||event.altKey||event.shiftKey||playbackSeeking)return false;
 if($('#screen')?.getAttribute('aria-busy')==='true'||$('#modal-root')?.firstElementChild||$('#review-panel')?.hidden===false||$('#playback-speed-toggle')?.getAttribute('aria-expanded')==='true')return false;
 if(event.target?.isContentEditable||event.target?.closest?.('button,a,input:not(.playback-seek),textarea,select,[contenteditable],[role="button"],[role="menuitem"]'))return false;
 const button=$('#playback-toggle');if(!button)return false;
 event.preventDefault();if(!event.repeat)button.click();return true;
}
function syncPlaybackSeek(position){
 const seek=$('#playback-seek');if(!seek)return;
 seek.value=String(Math.max(0,Math.min(PLAYBACK_DURATION,Math.round(position/100)*100)));
 const text=`${formatPlaybackTime(position)} / ${formatPlaybackTime(PLAYBACK_DURATION)}`;
 seek.setAttribute('aria-valuetext',text);
 const time=$('#playback-time');if(time&&time.textContent!==text)time.textContent=text;
}
function bindPlaybackSeek(){
 const seek=$('#playback-seek');if(!seek)return;
 let resumeAfterSeek=false;
 const begin=()=>{
  if(playbackSeeking||!playAnimation)return;
  resumeAfterSeek=playAnimation.playState==='running'&&!playbackPaused;
  playbackSeeking=true;playAnimation.pause();uiSound.suppressHover();
 };
 const finish=()=>{
  if(!playbackSeeking)return;
  playbackSeeking=false;
  if(resumeAfterSeek&&!playbackPaused&&!document.hidden){
   if(playbackPosition>=PLAYBACK_DURATION)go('choice');else playAnimation?.play();
  }
 };
 seek.addEventListener('pointerdown',event=>{
  if(event.button>0)return;
  begin();try{seek.setPointerCapture(event.pointerId);}catch{}
 });
 seek.addEventListener('input',()=>{
  if(!playAnimation)return;
  playbackPosition=Math.max(0,Math.min(PLAYBACK_DURATION,Number(seek.value)||0));
  playAnimation.currentTime=playbackPosition;syncPlaybackSeek(playbackPosition);
 });
 for(const name of ['change','pointerup','pointercancel','lostpointercapture','blur'])seek.addEventListener(name,finish);
 seek.addEventListener('keydown',event=>{
  if(event.key==='Escape'){event.preventDefault();playbackSeeking=false;playAnimation?.pause();go('pause');return;}
  if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End','PageUp','PageDown'].includes(event.key))begin();
 });
 seek.addEventListener('keyup',finish);
}
function startPlayback(){
 const progress=$('#play-progress');if(!progress)return;
 const animation=playAnimation=track(progress.animate([{width:'0%'},{width:'100%'}],{duration:PLAYBACK_DURATION,easing:'linear',fill:'both'}),false);
 animation.currentTime=playbackPosition;
 animation.updatePlaybackRate(playbackRate);
 frame.dataset.playbackRate=String(playbackRate);
 if(playbackPaused||document.hidden)animation.pause();
 const updateSeek=()=>{
  if(playAnimation!==animation||currentPage!=='gameplay')return;
  if(!playbackSeeking)syncPlaybackSeek(Number(animation.currentTime)||0);
  playbackChrome?.sync();
  playbackSeekFrame=requestAnimationFrame(updateSeek);
 };
 cancelAnimationFrame(playbackSeekFrame);updateSeek();
 animation.addEventListener('finish',()=>{if(playAnimation===animation&&currentPage==='gameplay'&&!playbackSeeking&&!playbackPaused)go('choice');});
 animation.finished.catch(()=>{});
}
function tryResultSound(){
 const request=resultSoundRequest;
 if(!request||currentPage!=='result'||screen.getAttribute('aria-busy')==='true')return;
 if(uiSound.isMuted()||settingState.master===0||settingState.sfx===0){resultSoundRequest=null;frame.dataset.resultSound='muted';return;}
 if(!request.due||document.documentElement.dataset.audioState!=='ready'||!uiSound.isActive())return;
 // Consume before play(), which synchronously publishes another audio-state event.
 resultSoundRequest=null;frame.dataset.resultSound='played';
 if(!uiSound.play('success',{level:.8})){resultSoundRequest=request;frame.dataset.resultSound='pending';}
}
function startResultSound(){
 const request=resultSoundRequest={due:false};frame.dataset.resultSound='pending';
 tryResultSound();if(resultSoundRequest!==request)return;
 timeout(()=>{if(resultSoundRequest!==request)return;request.due=true;tryResultSound();},180);
 uiSound.prepareAutoplay().catch(()=>{});
}
document.addEventListener('ui-audio-state',tryResultSound);
function continueAfterResult(){
 if(currentPage!=='result'||screen.getAttribute('aria-busy')==='true')return;
 if(selectedChapter===CHAPTER_PREVIEWS.length-1){go('gameover');return;}
 selectedChapter+=1;playbackStoryNode=null;playbackPaused=false;playbackPosition=0;resetChapterRail();
 go('gameplay');
}
function tryFailureSound(){
 const request=failureSoundRequest;
 if(!request||currentPage!=='failure'||screen.getAttribute('aria-busy')==='true')return;
 if(uiSound.isMuted()||settingState.master===0||settingState.sfx===0){failureSoundRequest=null;frame.dataset.failureSound='muted';return;}
 if(!request.due||document.documentElement.dataset.audioState!=='ready'||!uiSound.isActive())return;
 failureSoundRequest=null;frame.dataset.failureSound='played';
 if(!uiSound.play('death',{level:.8})){failureSoundRequest=request;frame.dataset.failureSound='pending';}
}
function startFailureSound(){
 const request=failureSoundRequest={due:false};frame.dataset.failureSound='pending';
 tryFailureSound();if(failureSoundRequest!==request)return;
 timeout(()=>{if(failureSoundRequest!==request)return;request.due=true;tryFailureSound();},170);
 uiSound.prepareAutoplay().catch(()=>{});
}
document.addEventListener('ui-audio-state',tryFailureSound);
function tryGameoverSound(){
 const request=gameoverSoundRequest;
 if(!request||currentPage!=='gameover'||screen.getAttribute('aria-busy')==='true')return;
 if(uiSound.isMuted()||settingState.master===0||settingState.sfx===0){gameoverSoundRequest=null;frame.dataset.gameoverSound='muted';return;}
 if(!request.due||document.documentElement.dataset.audioState!=='ready'||!uiSound.isActive())return;
 gameoverSoundRequest=null;frame.dataset.gameoverSound='played';
 if(!uiSound.play('gameover',{level:.8})){gameoverSoundRequest=request;frame.dataset.gameoverSound='pending';}
}
function startGameoverSound(){
 const request=gameoverSoundRequest={due:false};frame.dataset.gameoverSound='pending';
 tryGameoverSound();if(gameoverSoundRequest!==request)return;
 timeout(()=>{if(gameoverSoundRequest!==request)return;request.due=true;tryGameoverSound();},230);
 uiSound.prepareAutoplay().catch(()=>{});
}
document.addEventListener('ui-audio-state',tryGameoverSound);
function toast(message){
 const el=$('#toast'),wasVisible=el.dataset.toastActive==='true';
 if(!el.querySelector('.toast-material'))el.innerHTML='<span class="toast-material" aria-hidden="true"></span><span class="toast-edge" aria-hidden="true"></span><span class="toast-content"><span class="toast-mark" aria-hidden="true"></span><span class="toast-copy"></span></span>';
 const material=el.querySelector('.toast-material'),edge=el.querySelector('.toast-edge'),content=el.querySelector('.toast-content'),copy=el.querySelector('.toast-copy');
 // Capture interrupted entry/closing before cancelling, so the background resumes in place.
 const materialPose=getComputedStyle(material),edgePose=getComputedStyle(edge),contentPose=getComputedStyle(content);
 const startMaterial={opacity:wasVisible?materialPose.opacity:0,maskSize:wasVisible?materialPose.maskSize:'4% 100%'};
 const startEdge={opacity:wasVisible?edgePose.opacity:0,transform:wasVisible?edgePose.transform:'scaleX(.04)'};
 const keepCopy=wasVisible&&copy.textContent===message&&Number(contentPose.opacity)>.5;
 const startContent={opacity:keepCopy?contentPose.opacity:0,transform:keepCopy?contentPose.transform:`translate3d(0,${unit(3)}px,0)`};
 toastMotion?.cancel();
 copy.textContent=message;
 el.style.opacity='1';el.dataset.toastActive='true';
 const motion={animations:[],cancelled:false,cancel(){this.cancelled=true;this.animations.forEach(animation=>animation.cancel());}};
 toastMotion=motion;
 const total=TOAST_MOTION.duration,offset=ms=>ms/total;
 const enterEase='cubic-bezier(.22,.61,.36,1)',exitEase='cubic-bezier(.4,0,.2,1)';
 const add=(element,frames)=>{
  const animation=element.animate(frames,{duration:total,fill:'both',easing:'linear'});
  motion.animations.push(animation);
 };
 if(motionPreference.matches){
  const still=pose=>[{...pose,offset:0},{...pose,offset:1}];
  add(material,still({opacity:1,maskSize:'100% 100%'}));
  add(edge,still({opacity:1,transform:'scaleX(1)'}));
  add(content,still({opacity:1,transform:'none'}));
 }else{
  add(material,[
   {...startMaterial,offset:0,easing:enterEase},
   {opacity:1,maskSize:'100% 100%',offset:offset(TOAST_MOTION.surfaceEnter)},
   {opacity:1,maskSize:'100% 100%',offset:offset(TOAST_MOTION.surfaceExitStart),easing:exitEase},
   {opacity:0,maskSize:'4% 100%',offset:1}
  ]);
  add(edge,[
   {...startEdge,offset:0,easing:enterEase},
   {opacity:1,transform:'scaleX(1)',offset:offset(TOAST_MOTION.surfaceEnter)},
   {opacity:1,transform:'scaleX(1)',offset:offset(TOAST_MOTION.surfaceExitStart),easing:exitEase},
   {opacity:0,transform:'scaleX(.04)',offset:1}
  ]);
  const delay=keepCopy?0:TOAST_MOTION.contentDelay;
  const copyFrames=[{...startContent,offset:0,easing:enterEase}];
  if(delay)copyFrames.push({...startContent,offset:offset(delay),easing:enterEase});
  copyFrames.push(
   {opacity:1,transform:'translate3d(0,0,0)',offset:offset(delay+TOAST_MOTION.contentEnter)},
   {opacity:1,transform:'translate3d(0,0,0)',offset:offset(TOAST_MOTION.contentExitStart),easing:exitEase},
   {opacity:0,transform:`translate3d(0,${unit(-2)}px,0)`,offset:offset(TOAST_MOTION.contentExitStart+TOAST_MOTION.contentExit)},
   {opacity:0,transform:`translate3d(0,${unit(-2)}px,0)`,offset:1}
  );
  add(content,copyFrames);
 }
 Promise.all(motion.animations.map(animation=>animation.finished)).then(()=>{
  if(toastMotion!==motion||motion.cancelled)return;
  el.style.opacity='0';el.dataset.toastActive='false';
  motion.cancel();toastMotion=null;
 }).catch(()=>{});
}
function openModal({title,message,confirm='确认',onConfirm,eyebrow='CONFIRM',danger=false,kind='confirm'}){
 closeModal(true);
 uiSound.play('open',{level:.8});
 modalPreviousFocus=document.activeElement;
 confirmAction=onConfirm;
 modalRoot.innerHTML=`<div class="modal-scrim"><section class="modal" data-context="${eyebrow}" data-dialog-kind="${kind}" data-destructive="${danger}" role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-describedby="modal-message"><h2 class="modal-caption" id="modal-title"><span class="modal-caption-label">提示</span></h2><p id="modal-message"><span>${title}</span><span>${message}</span></p><div class="modal-actions">${button('取消','modal-cancel','btn-small')}${button(confirm,'modal-confirm','btn-small btn-primary')}</div></section></div>`;
 skinMotion.applyDialog($('.modal'));
 screen.inert=true;
 enter($('.modal-scrim'),{y:0,duration:220});
 enter($('.modal-caption-label'),{y:unit(4),delay:180,duration:380});
 $$('#modal-message>span').forEach((el,index)=>enter(el,{y:unit(6),delay:230+index*45,duration:440}));
 $$('.modal-actions>button').forEach((el,index)=>enter(el,{y:unit(6),delay:310+index*45,duration:420}));
 $('.modal [data-action="modal-cancel"]').focus({preventScroll:true});
}
function clearModalEntryMotion(node){
 for(const animation of enterAnimations){
  const target=animation.effect?.target;
  if(target&&node.contains(target)){enterAnimations.delete(animation);animation.cancel();}
 }
}
function cancelModalCloseMotion(){
 const record=modalCloseMotion;
 if(!record)return;
 record.cancelled=true;
 modalCloseMotion=null;
 record.animations.forEach(animation=>animation.cancel());
}
async function closeModal(immediate=false,{silent=false,restoreFocus=true}={}){
 const node=modalRoot.firstElementChild;
 if(!node){cancelModalCloseMotion();screen.inert=false;return true;}
 if(!immediate&&modalCloseMotion?.node===node)return modalCloseMotion.promise;
 const previousFocus=modalPreviousFocus;
 confirmAction=null;
 if(!immediate){uiSound.suppressHover();uiSound.stopChannel('navigation',.035);}
 if(immediate||motionPreference.matches){
  cancelModalCloseMotion();
  node.remove();
  clearModalEntryMotion(node);
  screen.inert=false;
  if(!immediate&&restoreFocus&&previousFocus?.isConnected)previousFocus.focus({preventScroll:true});
  return true;
 }
 const panel=node.querySelector('.modal');
 const caption=panel.querySelector('.modal-caption');
 const surface=getComputedStyle(panel,'::before');
 const edge=getComputedStyle(panel,'::after');
 const header=getComputedStyle(caption,'::before');
 const dots=getComputedStyle(caption,'::after');
 const content=Array.from(panel.querySelectorAll('.modal-caption-label,#modal-message>span,.modal-actions>button')).map(element=>{
  const style=getComputedStyle(element);
  return {element,opacity:style.opacity,transform:style.transform,filter:style.filter};
 });
 const dialogMotion=skinMotion.dialog();
 const foldDelay=content.some(item=>Number(item.opacity)>.01)?MODAL_CLOSE_TIMING.lead:0;
 const variables={
  '--dialog-fold-mask':surface.maskSize,
  '--dialog-fold-surface-opacity':surface.opacity,
  '--dialog-fold-edge-transform':edge.transform,
  '--dialog-fold-edge-opacity':edge.opacity,
  '--dialog-fold-header-transform':header.transform,
  '--dialog-fold-header-opacity':header.opacity,
  '--dialog-fold-dots-opacity':dots.opacity,
  '--dialog-fold-delay':`${foldDelay}ms`,
  '--dialog-fold-duration':`${dialogMotion.surface}ms`,
  '--dialog-content-exit-duration':`${MODAL_CLOSE_TIMING.content}ms`
 };
 for(const [name,value] of Object.entries(variables))panel.style.setProperty(name,value);
 const veilOpacity=getComputedStyle(node).opacity;
 const record={node,animations:[],cancelled:false,promise:null};
 modalCloseMotion=record;
 node.dataset.closing='true';
 for(const {element,opacity,transform,filter} of content){
  const animation=element.animate([{opacity,transform,filter},{opacity:0,transform:`translate3d(0,${unit(-3)}px,0)`,filter:'none'}],{duration:MODAL_CLOSE_TIMING.content,easing:'cubic-bezier(.4,0,.2,1)',fill:'both'});
  animation.finished.catch(()=>{});
  record.animations.push(animation);
 }
 const veil=node.animate([{opacity:veilOpacity},{opacity:0}],{duration:MODAL_CLOSE_TIMING.veil,delay:foldDelay+dialogMotion.surface-MODAL_CLOSE_TIMING.veil,easing:'cubic-bezier(.4,0,.2,1)',fill:'both'});
 record.animations.push(veil);
 record.promise=(async()=>{
  await veil.finished.catch(()=>{});
  if(record.cancelled||modalCloseMotion!==record||modalRoot.firstElementChild!==node)return false;
  node.remove();
  clearModalEntryMotion(node);
  modalCloseMotion=null;
  record.animations.forEach(animation=>animation.cancel());
  screen.inert=false;
  if(restoreFocus&&previousFocus?.isConnected)previousFocus.focus({preventScroll:true});
  return true;
 })();
 return record.promise;
}
async function confirmModal(){
 if(!confirmAction)return;
 const action=confirmAction;
 uiSound.play('confirm',{level:.8});
 if(await closeModal(false,{silent:true,restoreFocus:false}))action();
}
function showExit(){openModal({kind:'exit',title:'离开当前故事？',message:'当前进度已保存在本地。你可以随时回来继续。',confirm:'退出',eyebrow:'LEAVE STORY',onConfirm:()=>{go('splash',{silent:true});}});}
function saveAction(index){
 if(!slots[index])openModal({kind:'save-create',title:`启用存档位 ${index+1}？`,message:'新的故事将从第 1 章开始。现有存档会保留。',confirm:'开始新故事',onConfirm:()=>{slots[index]={chapter:'第 1 章',scene:'race-start-1',date:saveTimestamp(),progress:0};activeSlot=index;selectedChapter=0;resetChapterRail();go('chapters',{silent:true});toast('新的本地演示存档已建立');}});
 else if(index===activeSlot){uiSound.play('click',{level:.75});toast('已在使用这个存档');}
 else openModal({kind:'save-switch',title:'切换到这个存档？',message:`将从${slots[index].chapter}的进度继续。`,confirm:'切换存档',onConfirm:()=>{activeSlot=index;refreshSaveSelection();if(window.YorollLayout?.isMobile&&window.YorollLayout.orientation==='portrait')timeout(()=>window.YorollLayout.reveal($('.save-shell.is-active')),680);toast('已切换存档');}});
}
function deleteAction(index){openModal({kind:'save-delete',title:'删除这个存档？',message:'删除后将无法从这个存档继续。其他存档不受影响。',confirm:'删除存档',danger:true,onConfirm:()=>{slots[index]=null;go('saves',{skipExit:true});toast('本地演示存档已删除');}});}
function showLogout(){openModal({kind:'logout',title:'退出当前账号？',message:'退出后，当前设备上的故事进度仍会保留。',confirm:'退出登录',eyebrow:'ACCOUNT',onConfirm:()=>{signedIn=false;go('home',{silent:true});toast('已退出账号');}});}
const actions={
 'result-next':continueAfterResult,
 'failure-retry':()=>{if(currentPage!=='failure'||screen.getAttribute('aria-busy')==='true')return;playbackPaused=false;go('qte');},
 'logout':()=>{if(signedIn)showLogout();else openModal({kind:'login',title:'登录以同步故事进度',message:'使用演示账号，继续体验你的故事。',confirm:'体验演示账号',eyebrow:'ACCOUNT',onConfirm:()=>{signedIn=true;go('home',{silent:true});toast('欢迎回来');}});},
 'chapter-scroll-left':()=>chapterRailMove?.(-1),
 'chapter-scroll-right':()=>chapterRailMove?.(1),
 'tree-recenter':()=>treeRevealNode?.(currentStoryState().node,true),
 'reset-settings':()=>{Object.assign(settingState,{master:100,video:100,sfx:100,music:100,language:'跟随系统'});audioMuted=false;applySoundLevels();uiSound.play('confirm');go('settings',{skipExit:true});toast('已恢复默认设置');},
 'modal-cancel':()=>closeModal(),
 'modal-confirm':confirmModal,
 'choice-0':()=>choose(0),'choice-1':()=>choose(1),
 'choice-timer':()=>{choicePaused=!choicePaused;if(choicePaused)choiceAnimation?.pause();else choiceAnimation?.play();const b=$('[data-action="choice-timer"]');b.textContent=choicePaused?'继续计时':'暂停计时';b.setAttribute('aria-pressed',String(choicePaused));},
 'qte-hit':qteHit,
 'mute':toggleInterfaceSound,
 'sound-toggle':toggleInterfaceSound,
 'audition-sound':()=>{if(currentPage==='failure'){failureSoundRequest=null;uiSound.stopAll();startFailureSound();}else if(currentPage==='gameover'){gameoverSoundRequest=null;uiSound.stopAll();startGameoverSound();}else uiSound.audition();},
 'restart-music':()=>{uiSound.setPreviewPaused(false);window.YorollMusic.replayOpening();},
 'toggle-preview-audio':()=>uiSound.setPreviewPaused(document.documentElement.dataset.audioPreviewPaused!=='true'),
 'playback-speed':()=>setPlaybackSpeedMenu($('#playback-speed-toggle').getAttribute('aria-expanded')!=='true'),
 'playback':()=>{playbackPaused=!playbackPaused;if(playbackPaused)playAnimation?.pause();else if(playbackPosition>=PLAYBACK_DURATION){go('choice');return;}else playAnimation?.play();const b=$('[data-action="playback"]');b.innerHTML=icon(playbackPaused?'play':'pause')+`<span>${playbackPaused?'已暂停':'播放中'}</span>`;b.setAttribute('aria-label',playbackPaused?'继续播放':'暂停播放');b.title=`${playbackPaused?'继续播放':'暂停播放'}（空格）`;}
};
// Only deliberate controls sound; scrolling and dragging stay quiet.
let keyboardFocusSound=false;
let hoveredSoundControl=null;
const soundControl=target=>target.closest('.tree-node-cell.is-locked')||target.closest('button,a,input[type="range"]:not(.playback-seek)');
const hoverLevel=control=>control.matches('.chapter-card,.tree-node,.affinity-card') ? .48 : .68;
function cancelPendingHover(){hoveredSoundControl=null;uiSound.cancelHover();}
document.addEventListener('pointerdown',()=>{keyboardFocusSound=false;cancelPendingHover();},{capture:true});
document.addEventListener('keydown',event=>{keyboardFocusSound=event.key==='Tab';cancelPendingHover();},{capture:true});
document.addEventListener('pointerover',event=>{
 if(event.pointerType&&event.pointerType!=='mouse')return;
 const control=soundControl(event.target);
 if(!control||control.disabled||control.getAttribute('aria-disabled')==='true'||event.buttons||control.contains(event.relatedTarget)||$('.chapter-strip.is-dragging,.tree-viewport.is-dragging'))return;
 if(control.closest('#screen')&&frame.dataset.entryState!=='ready')return;
 if(control.closest('.chapter-strip')&&(performance.now()<ignoreChapterHoverUntil||$('.chapter-strip.is-scrolling')))return;
 if(control.closest('.tree-viewport')&&(performance.now()<ignoreStoryHoverUntil||frame.dataset.treePanState!=='ready'))return;
 const locked=control.matches('.tree-node-cell.is-locked');
 hoveredSoundControl=control;
 uiSound.requestHover(control,{locked,level:locked?.44:hoverLevel(control)});
});
document.addEventListener('pointerout',event=>{if(hoveredSoundControl&&hoveredSoundControl.contains(event.target)&&!hoveredSoundControl.contains(event.relatedTarget))cancelPendingHover();});
document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelPendingHover();});
document.addEventListener('focusin',event=>{const control=soundControl(event.target);if(keyboardFocusSound&&control&&!control.disabled)uiSound.requestHover(control,{level:hoverLevel(control),keyboard:true});});
document.addEventListener('click',event=>{
 const control=event.target.closest('button,a');
 if(!control||control.disabled||control.getAttribute('aria-disabled')==='true'||control.closest('[data-closing="true"]'))return;
 if(control.hasAttribute('data-route')){if(control.dataset.route===currentPage)uiSound.play('click',{level:.75});return;}
 if(control.matches('.chapter-card,.tree-node,.affinity-card,[data-action="mute"],[data-action="sound-toggle"],[data-action="audition-sound"],[data-action="restart-music"],[data-action="modal-cancel"],[data-action="modal-confirm"],[data-action="result-next"],[data-action="failure-retry"],[data-action="qte-hit"],[data-action="choice-0"],[data-action="choice-1"],[data-action="reset-settings"],[data-action="logout"],[data-action^="delete-"],[data-action^="save-"],#replay'))return;
 if(control.hasAttribute('data-language')){uiSound.play('chapter',{level:control.dataset.language===settingState.language ? .16 : .26,throttle:220});return;}
 uiSound.play('click',{level:.9});
},{capture:true});
document.addEventListener('click',event=>{
 if(!event.target.closest('.playback-speed'))setPlaybackSpeedMenu(false);
 if(!event.target.closest('.select-wrap'))setLanguageMenu(false);
 const speedOption=event.target.closest('.playback-speed-options [data-speed-rate]');
 if(speedOption){setPlaybackRate(Number(speedOption.dataset.speedRate));return;}
 const affinityCard=event.target.closest('[data-affinity-index]');
 if(affinityCard){selectAffinity(Number(affinityCard.dataset.affinityIndex));return;}
 const storyCard=event.target.closest('[data-story-node]');
 if(storyCard){if(performance.now()<ignoreStoryClickUntil){event.preventDefault();return;}startStoryNode(storyCard.dataset.storyNode);return;}
 const chapterCard=event.target.closest('.chapter-card[data-chapter-index]');
 if(chapterCard){if(performance.now()<ignoreChapterClickUntil){event.preventDefault();return;}selectChapter(Number(chapterCard.dataset.chapterIndex));return;}
 const route=event.target.closest('[data-route]');if(route){go(route.dataset.route);return;}
 const lang=event.target.closest('[data-language]');if(lang){settingState.language=lang.dataset.language;$('#language-select span').textContent=settingState.language;$('#language-select').setAttribute('aria-label',`语言，当前${settingState.language}`);$$('[data-language]').forEach(b=>b.setAttribute('aria-selected',String(b===lang)));setLanguageMenu(false,{restoreFocus:true});return;}
 const action=event.target.closest('[data-action]');if(action){const name=action.dataset.action;if(name.startsWith('save-'))saveAction(Number(name.slice(5)));else if(name.startsWith('delete-'))deleteAction(Number(name.slice(7)));else actions[name]?.();return;}
 if(event.target.classList.contains('modal-scrim'))closeModal();
 if(currentPage==='splash'&&!event.target.closest('.review-panel,.review-toggle'))go('home');
});
document.addEventListener('keydown',event=>{
 if(modalRoot.firstElementChild){
  if(modalRoot.firstElementChild.dataset.closing==='true'){if(['Escape','Tab','Enter',' '].includes(event.key))event.preventDefault();return;}
  if(event.key==='Escape'){event.preventDefault();closeModal();return;}
  if(event.key==='Tab'){const focusables=Array.from(modalRoot.querySelectorAll('button'));const first=focusables[0],last=focusables[focusables.length-1];if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}}
  return;
 }
 if(handlePlaybackSpace(event))return;
 if(event.target.matches('input,select'))return;
 if(currentPage==='settings'){
  const toggle=$('#language-select'),menu=$('#language-options');
  if(toggle?.getAttribute('aria-expanded')==='true'){
   if(event.key==='Escape'){event.preventDefault();uiSound.play('back');setLanguageMenu(false,{restoreFocus:true});return;}
   if(event.key==='Tab'){setLanguageMenu(false,{restoreFocus:true});return;}
   if(['ArrowUp','ArrowDown','Home','End'].includes(event.key)){
    event.preventDefault();
    const options=Array.from(menu.querySelectorAll('button')),index=options.indexOf(document.activeElement);
    const next=event.key==='Home'?0:event.key==='End'?options.length-1:(index+(event.key==='ArrowDown'?1:-1)+options.length)%options.length;
    options[next].focus();return;
   }
  }else if(event.target===toggle&&['ArrowUp','ArrowDown'].includes(event.key)){
   event.preventDefault();setLanguageMenu(true);return;
  }
 }
 if(currentPage==='gameplay'){
  const toggle=$('#playback-speed-toggle'),menu=$('#playback-speed-options');
  if(toggle?.getAttribute('aria-expanded')==='true'){
   if(event.key==='Escape'){event.preventDefault();setPlaybackSpeedMenu(false,{restoreFocus:true});return;}
   if(event.key==='Tab'){setPlaybackSpeedMenu(false,{restoreFocus:true});return;}
   if(['ArrowUp','ArrowDown','Home','End'].includes(event.key)){
    event.preventDefault();
    const options=Array.from(menu.querySelectorAll('button')),index=options.indexOf(document.activeElement);
    const next=event.key==='Home'?0:event.key==='End'?options.length-1:(index+(event.key==='ArrowDown'?1:-1)+options.length)%options.length;
    options[next].focus({preventScroll:true});uiSound.requestHover(options[next],{level:.4,keyboard:true});return;
   }
  }else if(event.target===toggle&&['ArrowUp','ArrowDown'].includes(event.key)){
   event.preventDefault();setPlaybackSpeedMenu(true);return;
  }
 }
 if(event.key==='Escape'){
  event.preventDefault();
  if(!$('#review-panel').hidden){uiSound.play('back');$('#review-panel').hidden=true;$('#review-toggle').setAttribute('aria-expanded','false');return;}
  if($('#language-options')&&!$('#language-options').hidden){event.preventDefault();return;}
  if(currentPage==='pause')go('gameplay');else if(['gameplay','choice','qte'].includes(currentPage))go('pause');else if(currentPage==='affinity')go(affinityReturnPage);else if(['tree','result','failure'].includes(currentPage))go('chapters');else if(currentPage==='settings'&&previousPage==='pause')go('pause');else if(currentPage!=='home')go('home');else showExit();
 }
 if(currentPage==='splash'&&(event.key==='Enter'||event.key===' ')){event.preventDefault();go('home');}
 if(currentPage==='tree'&&!event.metaKey&&!event.ctrlKey){
  if(['PageUp','PageDown'].includes(event.key)){event.preventDefault();treeViewportMove?.(event.key==='PageDown'?1:-1,event.shiftKey?'x':'y');return;}
  if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(event.key)){
   event.preventDefault();const state=currentStoryState();selectStoryNode(storyTree.nextNode(state.graph,state.node,event.key,state.path),{focus:true});return;
  }
  if(event.key==='Enter'&&(!event.target.closest('button,a')||event.target.closest('.tree-node'))){event.preventDefault();startStoryNode();return;}
 }
 if(currentPage==='affinity'&&['ArrowLeft','ArrowRight','Home','End'].includes(event.key)&&!event.metaKey&&!event.ctrlKey){event.preventDefault();const index=event.key==='Home'?0:event.key==='End'?AFFINITY_CHARACTERS.length-1:Math.max(0,Math.min(AFFINITY_CHARACTERS.length-1,selectedAffinity+(event.key==='ArrowRight'?1:-1)));selectAffinity(index,{focus:true});return;}
 if(currentPage==='chapters'&&(['ArrowLeft','ArrowRight','Home','End'].includes(event.key)||$('.chapter-strip')?.dataset.axis==='y'&&['ArrowUp','ArrowDown'].includes(event.key))&&!event.metaKey&&!event.ctrlKey){event.preventDefault();const index=event.key==='Home'?0:event.key==='End'?CHAPTER_PREVIEWS.length-1:Math.max(0,Math.min(CHAPTER_PREVIEWS.length-1,selectedChapter+(['ArrowRight','ArrowDown'].includes(event.key)?1:-1)));selectChapter(index,{focus:true});return;}
 if(currentPage==='chapters'&&event.key==='Enter'&&(!event.target.closest('button')||event.target.closest('.chapter-card'))){event.preventDefault();go('gameplay');}
 if(currentPage==='choice'&&(event.key==='1'||event.key==='2'))choose(Number(event.key)-1);
 if(currentPage==='qte'&&event.key.toLowerCase()==='e')qteHit();
 if(event.key.toLowerCase()==='r'&&!event.target.closest('button'))replay();
});
function replay(){if(['home','cover','splash'].includes(currentPage)){uiSound.setPreviewPaused(false);window.YorollMusic.replayOpening();}else if(['result','failure','gameover'].includes(currentPage))uiSound.stopAll();else uiSound.play('transition',{level:.7});if(currentPage==='chapters')disposeChapterControls();cancelPageMotion();if(currentPage==='gameplay'){playbackPosition=0;playbackPaused=false;}const image=scene.querySelector(':scope > img');if(image)image.style.transform='scale(1)';screen.innerHTML=renders[currentPage]();enterPage();bindPageControls();if(currentPage==='choice')startChoiceTimer();if(currentPage==='qte')startQte();if(currentPage==='gameplay')startPlayback();if(currentPage==='result')startResultSound();if(['failure','gameover'].includes(currentPage)){frame.dataset.entryState='entering';timeout(()=>{frame.dataset.entryState='ready';},motionPreference.matches?0:currentPage==='gameover'?2000:1700);if(currentPage==='failure')startFailureSound();else startGameoverSound();}if(currentPage==='exit')showExit();if(currentPage==='logout')showLogout();if(sceneKey==='wall')scene.querySelector('iframe')?.contentWindow.location.reload();}
$('#review-pages').innerHTML=pages.map(([id,name],i)=>`<button data-route="${id}"><small>${String(i+1).padStart(2,'0')}</small>${name}</button>`).join('');
$('#review-toggle').addEventListener('click',()=>{const p=$('#review-panel');p.hidden=!p.hidden;$('#review-toggle').setAttribute('aria-expanded',String(!p.hidden));if(!p.hidden)enter(p,{x:8,y:8,duration:260});});
$('#review-close').addEventListener('click',()=>{$('#review-panel').hidden=true;$('#review-toggle').setAttribute('aria-expanded','false');});
$('#replay').addEventListener('click',()=>{replay();$('#review-panel').hidden=true;$('#review-toggle').setAttribute('aria-expanded','false');});
window.addEventListener('popstate',()=>go(new URLSearchParams(location.search).get('page')||'home',{replace:true,skipExit:true}));
document.addEventListener('visibilitychange',()=>{
 for(const a of enterAnimations){if(a.playState==='finished'||a.playState==='idle')continue;if(document.hidden)a.pause();else if(!(a===choiceAnimation&&choicePaused)&&!(a===playAnimation&&playbackPaused))a.play();}
});
async function startPreview(){
 const page=params.get('page')||'home';
 if(galleryPreview){
  uiSound.setPreviewPaused(true);
  return go(page,{replace:true,skipExit:true,silent:true});
 }
 frame.dataset.entryState='preparing';
 try{await window.YorollMusic.prepareEntry(page);}catch{}
 go(page,{replace:true,skipExit:true});
}
startPreview();
