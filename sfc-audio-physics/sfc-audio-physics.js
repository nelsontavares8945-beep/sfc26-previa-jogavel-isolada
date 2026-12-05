/* Isolated SFC 26 match audio. Local original WAV assets; no save/result writes. */
(function(){
'use strict';
if(window.SFCMatchAudio||!window.SFCLive)return;
var HowlCtor=window.Howl,HowlerObj=window.Howler;
var base='./sfc-audio-physics/assets/';
var localAssets={whistle:['whistle-01.b64','whistle-02.b64','whistle-03.b64'],goal:['goal-01.b64','goal-02.b64','goal-03.b64','goal-04.b64','goal-05.b64','goal-06.b64'],enabled:['enabled-01.b64']};
var enabled=false,board=null,observer=null,timer=null,matchIds=typeof WeakMap==='function'?new WeakMap():null,nextMatchId=1,activeId=null;
var seen=Object.create(null),startPlayed=Object.create(null),lastPlayed='nenhum',counts={whistle:0,goal:0,enabled:0},errors=[];
var howl={};
function recordError(k,e){errors.push(k+': '+String(e&&e.message||e||'erro'));if(errors.length>8)errors.shift()}
function audioContext(){return HowlerObj&&(HowlerObj.ctx||null)||null}
function fallback(kind){try{
 var C=window.AudioContext||window.webkitAudioContext;if(!C)return false;
 var ctx=audioContext()||new C();if(ctx.state==='suspended')ctx.resume();var now=ctx.currentTime;
 if(kind==='whistle'){
  [2100,2970].forEach(function(f){var o=ctx.createOscillator(),g=ctx.createGain();o.type='sine';o.frequency.setValueAtTime(f,now);o.frequency.linearRampToValueAtTime(f*1.025,now+.42);g.gain.setValueAtTime(.0001,now);g.gain.linearRampToValueAtTime(.09,now+.025);g.gain.exponentialRampToValueAtTime(.0001,now+.62);o.connect(g);g.connect(ctx.destination);o.start(now);o.stop(now+.63)});
 }else if(kind==='goal'){
  [440,554.37,659.25].forEach(function(f,i){var o=ctx.createOscillator(),g=ctx.createGain();o.type='triangle';o.frequency.value=f;g.gain.setValueAtTime(.0001,now);g.gain.linearRampToValueAtTime(.075,now+.06+i*.035);g.gain.exponentialRampToValueAtTime(.0001,now+.8);o.connect(g);g.connect(ctx.destination);o.start(now+i*.025);o.stop(now+.81)});
 }else{var o=ctx.createOscillator(),g=ctx.createGain();o.type='sine';o.frequency.value=740;g.gain.setValueAtTime(.0001,now);g.gain.linearRampToValueAtTime(.09,now+.01);g.gain.exponentialRampToValueAtTime(.0001,now+.16);o.connect(g);g.connect(ctx.destination);o.start(now);o.stop(now+.17)}
 return true;
 }catch(e){recordError('fallback',e);return false}}
function play(kind){
 if(!enabled)return false;
 var group=howl[kind],sound=Array.isArray(group)&&group.length?group[Math.floor(Math.random()*group.length)]:group,played=false;
 try{if(sound&&sound.state()==='loaded'){if(HowlerObj&&HowlerObj.ctx&&HowlerObj.ctx.state==='suspended')HowlerObj.ctx.resume();sound.play();played=true}}
 catch(e){recordError(kind,e)}
 if(!played)played=fallback(kind);
 if(played){lastPlayed=kind;counts[kind]=(counts[kind]||0)+1}
 return played;
}
function getState(){try{return window.SFCLive&&window.SFCLive.getState?window.SFCLive.getState():null}catch(e){recordError('state',e);return null}}
function matchId(m){if(!matchIds)return String(m.home)+'|'+String(m.away);var id=matchIds.get(m);if(!id){id='match-'+nextMatchId++;matchIds.set(m,id)}return id}
function process(){
 if(!board||!board.isConnected)return;
 var s=getState(),m=s&&s.match,r=m&&m.replay;if(!m||!r||r.version!==2||!Array.isArray(r.halves))return;
 var id=matchId(m);if(activeId!==id){activeId=id;seen[id]=Object.create(null);startPlayed[id]=false}
 var minute=Number(r.minute)||0;
 // A sound is tied to the real initial live state, not to a fabricated score/event.
 if(!startPlayed[id]){
  if(r.stage==='first'&&minute<=2.5){if(enabled&&play('whistle'))startPlayed[id]=true}
  else if(r.stage!=='first'||minute>2.5)startPlayed[id]=true;
 }
 r.halves.forEach(function(half,hi){var list=half&&Array.isArray(half.events)?half.events:[];list.forEach(function(ev,i){
  var key=hi+':'+i;if(seen[id][key])return;seen[id][key]=true;
  if(enabled&&ev&&ev.kind==='shot'&&ev.goal===true)play('goal');
 })});
}
function button(){
 if(!board||!board.isConnected)return;
 var b=board.querySelector('[data-sfc-match-audio]');if(b)return;
 b=document.createElement('button');b.type='button';b.setAttribute('data-sfc-match-audio','');b.setAttribute('aria-pressed',String(enabled));
 b.style.cssText='display:block;width:100%;min-height:48px;margin:0 0 10px;padding:12px 16px;border:2px solid #facc15;border-radius:12px;background:#713f12;color:#fff;font:700 16px/1.2 system-ui,sans-serif;box-shadow:0 3px 12px #0008;touch-action:manipulation;cursor:pointer';
 function label(){b.textContent=enabled?'🔊 Som ativado · toque para desligar':'🔇 Ativar som';b.setAttribute('aria-pressed',String(enabled));b.title=enabled?'Desativar efeitos de áudio':'Ativar e testar o áudio da partida'}
 label();b.addEventListener('click',function(){
  enabled=!enabled;label();
  if(enabled){try{if(HowlerObj&&HowlerObj.ctx&&HowlerObj.ctx.state==='suspended')HowlerObj.ctx.resume()}catch(e){recordError('resume',e)}
   var s=getState(),m=s&&s.match,r=m&&m.replay,minute=Number(r&&r.minute)||0;
   // The tap itself confirms audio. At kickoff, prefer the real initial whistle instead.
   if(r&&r.stage==='first'&&minute<=2.5&&!startPlayed[matchId(m)]){if(play('whistle'))startPlayed[matchId(m)]=true}else play('enabled');
   process();
  }
 });
 // Insert outside the controls renderer so paint() cannot erase the toggle.
 var header=board.querySelector('.sl-header');if(header&&header.nextSibling)board.insertBefore(b,header.nextSibling);else board.insertBefore(b,board.firstChild);
}
function bind(){var found=document.querySelector('.sl-board');if(found!==board){if(board&&board!==found){if(observer)observer.disconnect();board=null}board=found;if(board){button();observer=new MutationObserver(function(){button();process()});observer.observe(board,{childList:true,subtree:true});if(timer)clearInterval(timer);timer=setInterval(process,150);process()}else{if(timer)clearInterval(timer);timer=null;activeId=null}}
 else if(board){button();process()}}
function loadAsset(name){return fetch(base+name,{cache:'force-cache'}).then(function(res){if(!res.ok)throw Error('HTTP '+res.status+' '+name);return res.text()}).then(function(text){var data=text.trim();if(!/^[A-Za-z0-9+/]+={0,2}$/.test(data))throw Error('Base64 inválido: '+name);return 'data:audio/wav;base64,'+data})}
function makeSound(k,src){try{var sound=new HowlCtor({src:[src],preload:true,volume:k==='enabled'?.8:.85,html5:false,onloaderror:function(_,e){recordError(k+' load',e)},onplayerror:function(_,e){recordError(k+' play',e);if(enabled)fallback(k)}});sound.on('loaderror',function(_,e){recordError(k+' load',e)});return sound}catch(e){recordError(k+' init',e);return null}}
['whistle','goal','enabled'].forEach(function(k){if(HowlCtor){Promise.all(localAssets[k].map(loadAsset)).then(function(sources){howl[k]=sources.map(function(src){return makeSound(k,src)}).filter(Boolean)}).catch(function(e){recordError(k+' asset',e)})}});
var app=document.getElementById('app')||document.body;new MutationObserver(bind).observe(app,{childList:true,subtree:true});window.addEventListener('pagehide',function(){if(timer)clearInterval(timer);if(observer)observer.disconnect();Object.keys(howl).forEach(function(k){(Array.isArray(howl[k])?howl[k]:[howl[k]]).forEach(function(sound){try{if(sound)sound.unload()}catch(_){}});});});
window.SFCMatchAudio={version:'2.2.0',status:function(){var s=getState(),m=s&&s.match,r=m&&m.replay,ctx=audioContext(),loaded={};Object.keys(howl).forEach(function(k){loaded[k]=Array.isArray(howl[k])?howl[k].map(function(sound){return sound.state()}):howl[k]?howl[k].state():'loading'});return{audioEnabled:enabled,buttonPresent:!!(board&&board.querySelector('[data-sfc-match-audio]')),stage:r&&r.stage,minute:r&&Number(r.minute).toFixed(2),audioContext:ctx?ctx.state:'not-created',assetsLoaded:loaded,lastPlayed:lastPlayed,playedCounts:Object.assign({},counts),errorCount:errors.length,lastErrors:errors.slice(-4),eventFeedId:'SFCLive.match.replay.halves[].events'}}};
bind();
})();
