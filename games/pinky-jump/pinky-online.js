/* Pinky Jump: Firebase global Top 10 and complete single-page phone controller. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const urlRoom = (new URLSearchParams(location.search).get('room') || '').trim().toUpperCase();
  const sdk = 'https://www.gstatic.com/firebasejs/11.10.0/';
  const firebaseConfig = {
    apiKey: 'AIzaSyBPcURIjgwtEVi_nTaZT569e_nwJb4IsUs',
    authDomain: 'linfamily-31cb6.firebaseapp.com',
    projectId: 'linfamily-31cb6',
    appId: '1:299667187224:web:8df32264698caad761c56d'
  };
  const roomPattern = /^[A-HJ-NP-Z2-9]{6}$/;
  let cloudPromise = null;
  let roomUnsub = null;
  let scoreUnsub = null;
  let roomRef = null;
  let messageSeq = 0;
  let remoteBoard = [];      // all players, best score per name
  let motionBoard = [];      // motion-only Top 10
  let remoteOnline = false;
  let rankTab = 'motion';
  let pendingMotion = false;
  let superDb = null;        // set when an LF super user is signed in on this browser
  const SUPERS = /*@identity superusers:lf*/['darren710404@gmail.com', 'darren.lin@twclc.org', 'henrylin710404@gmail.com']/*@end*/;
  // Plain line icons for the super user's edit/delete buttons.
  const ICON_PEN = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>';
  const ICON_TRASH = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>';
  function adminError(err) {
    // Show the raw Firebase code so problems can be reported exactly.
    return String((err && (err.code || err.name)) || 'error') + ': ' + String((err && err.message) || err);
  }
  const BOARD = 'pinky_jump_board', MOTION_BOARD = 'pinky_jump_motion_board';
  let globalError = '正在連接全球排行榜…';
  let phoneRoomUnsub = null;
  let pairedRoom = null;
  let pairedPhase = 'ready';
  let hostQueue = Promise.resolve();
  let pendingScore = 0;
  let scoreSubmitting = false;
  let lastPhonePress = null;
  let lastRemoteAt = 0;

  async function cloud() {
    if (!cloudPromise) {
      cloudPromise = (async () => {
        const [appMod, fs, authMod] = await Promise.all([
          import(sdk + 'firebase-app.js'),
          import(sdk + 'firebase-firestore.js'),
          import(sdk + 'firebase-auth.js')
        ]);
        const name = 'pinky-jump-arcade';
        const app = appMod.getApps().find(a => a.name === name) ||
          appMod.initializeApp(firebaseConfig, name);
        const auth = authMod.getAuth(app);
        if (!auth.currentUser) await authMod.signInAnonymously(auth);
        return {fs, auth, db: fs.getFirestore(app), appMod, authMod};
      })();
    }
    return cloudPromise.catch(err => { cloudPromise = null; throw err; });
  }
  function setText(id, value) { if ($(id)) PinkyLocale.set($(id), value); }
  function errorText(err) {
    const value = String((err && (err.code || err.message)) || err || '連線失敗');
    if (/permission|unauthorized|operation-not-allowed|auth\/admin-restricted-operation/.test(value))
      return 'Firebase 尚未啟用遊戲權限／匿名登入。可先試本機操作；跨裝置要先完成 Firebase 設定。';
    if (PinkyLocale.has(value)) return value;
    return PinkyLocale.message('無法連線 Firebase（{0}）。可先試本機模式。', value.slice(0,75));
  }
  function normalizeScores(rows, limit) {
    return (Array.isArray(rows) ? rows : [])
      .filter(x => x && x.key && Number.isFinite(Number(x.score)) && Number(x.score) >= 0)
      .map(x => ({name: String(x.name).slice(0,12), key: String(x.key),
        score: Math.floor(Number(x.score)), motion: x.motion === true}))
      .sort((a,b)=> b.score - a.score)
      .slice(0,limit);
  }
  function qualifies(score) {
    // Every finished run with points may be registered in the all-players board.
    return remoteOnline && Math.floor(Number(score)) > 0;
  }
  function selectRankTab(tab) {
    rankTab = tab === 'all' ? 'all' : 'motion';
    refreshScores();
  }
  function refreshScores() {
    const motionTab = rankTab === 'motion';
    const board = remoteOnline ? (motionTab ? motionBoard : remoteBoard) : [];
    const tabs=$('pinky-rank-tabs');
    if (tabs) {
      tabs.dataset.pane=rankTab;
      $('pinky-rank-motion-tab').setAttribute('aria-pressed',String(motionTab));
      $('pinky-rank-all-tab').setAttribute('aria-pressed',String(!motionTab));
    }
    const rows=$('pinky-rank-rows');
    rows.replaceChildren();
    if (remoteOnline && !board.length) {
      const li=document.createElement('li');
      li.className='pinky-empty';
      li.textContent=PinkyLocale.translate(motionTab ?
        '還沒有人上榜，成為第一位體感高手！' : '排行榜還沒有任何紀錄，歡迎成為第一位！');
      rows.appendChild(li);
    }
    board.forEach((entry,index)=>{
      const li=document.createElement('li');li.className='pinky-score-row';
      const rank=document.createElement('span');rank.textContent=String(index+1).padStart(2,'0');
      const name=document.createElement('span');name.textContent=entry.name;
      if (!motionTab && entry.motion) {
        const badge=document.createElement('em');
        badge.className='pinky-motion-badge';
        badge.textContent='🤸';
        badge.title=PinkyLocale.translate('體感紀錄');
        name.append(' ',badge);
      }
      const points=document.createElement('strong');points.textContent=String(entry.score).padStart(6,'0');
      li.append(rank,name,points);
      if (superDb) {
        const del=document.createElement('button');
        del.type='button';del.className='pinky-rank-delete';del.innerHTML=ICON_TRASH;
        del.title=PinkyLocale.translate('刪除這筆紀錄');
        del.addEventListener('click',()=>deleteEntry(motionTab?MOTION_BOARD:BOARD,entry));
        const edit=document.createElement('button');
        edit.type='button';edit.className='pinky-rank-delete';edit.innerHTML=ICON_PEN;
        edit.title=PinkyLocale.translate('更改名字');
        edit.addEventListener('click',()=>renameEntry(entry));
        li.append(edit,del);
      }
      rows.appendChild(li);
    });
    setText('pinky-rank-origin',remoteOnline ?
      (motionTab ? '🤸 只限全程體感跳躍的 Top 10（即時同步）' : '🌐 所有登記的玩家，每個名字一筆最高分（🤸＝體感紀錄）') :
      '正在連接排行榜…');
    setText('pinky-top-mr',remoteOnline ? String(motionBoard[0]?.score||0).padStart(5,'0') : '-----');
    setText('hi-score',remoteOnline ? String(remoteBoard[0]?.score||0).padStart(5,'0') : '-----');
  }
  function openGameDialog(dialog) {
    if (!dialog || dialog.open) return;
    setGamePaused(true);
    dialog.showModal();
  }
  function showBoard(tab) {
    // Manual opens default to Motion; after registering, the caller picks the tab.
    rankTab = tab==='all' ? 'all' : 'motion';
    refreshScores();
    const dialog=$('pinky-rank-dialog');
    openGameDialog(dialog);
  }
  function syncOverlayViewport() {
    const viewport=window.visualViewport;
    const settings=$('pinky-pair-dialog');
    if (settings.open && viewport) {
      settings.style.setProperty('--pinky-settings-top',viewport.offsetTop+'px');
      settings.style.setProperty('--pinky-settings-bottom',Math.max(0,window.innerHeight-viewport.offsetTop-viewport.height)+'px');
      settings.style.setProperty('--pinky-settings-height',viewport.height+'px');
    }
    const overlay=$('ui-overlay');
    if (!overlay.classList.contains('pinky-record-open')) return;
    const bounds=overlay.parentElement.getBoundingClientRect();
    const top=Math.max(0,(viewport?.offsetTop ?? 0)-bounds.top);
    const bottom=(viewport?.offsetTop ?? 0)+(viewport?.height ?? window.innerHeight);
    const height=Math.max(0,Math.min(bounds.bottom,bottom)-bounds.top-top);
    overlay.style.setProperty('--pinky-visible-top',top+'px');
    overlay.style.setProperty('--pinky-visible-height',height+'px');
    overlay.classList.toggle('pinky-record-compact',height<=480);
  }
  function hideRecord() {
    $('ui-overlay')?.classList.remove('pinky-record-open','pinky-record-compact');
  }
  function newRecord(score) {
    const panel=$('record-panel'),gameover=$('gameover-panel');
    if (!panel || !qualifies(score)) return false;
    pendingScore=Math.floor(score);
    setText('pinky-new-score',String(pendingScore).padStart(6,'0'));
    pinkyUI.screen('record');
    panel.scrollTop=0;
    setText('pinky-record-message','');
    $('ui-overlay').classList.add('pinky-record-open');
    syncOverlayViewport();
    const input=$('pinky-player-name');
    input.value='';
    if (!window.matchMedia('(pointer: coarse)').matches) input.focus({preventScroll:true});
    return true;
  }
  function hostSetPhase(phase,runScore=0) {
    if(!roomRef)return;
    const ref=roomRef;
    hostQueue=hostQueue.catch(()=>{}).then(async()=>{
      const {fs}=await cloud();
      if(roomRef!==ref)return;
      await fs.updateDoc(ref,{
        phase,runScore:Math.max(0,Math.floor(Number(runScore)||0)),
        updatedAt:fs.serverTimestamp()
      });
    }).catch(err=>renderRoomStatus(errorText(err)));
  }
  function skipRecord() {
    const final=pendingScore;
    pendingScore=0;
    hideRecord();
    pinkyUI.screen('gameover');
    hostSetPhase('submitted',final);
  }
  async function saveGlobalScore(nameInput) {
    const problem=PinkyNameFilter.check(nameInput);
    // Empty or default names are not registered.
    if (problem==='empty' || problem==='default') { if(pendingScore && !scoreSubmitting) skipRecord(); return false; }
    if (problem) {
      setText('pinky-record-message','這個名字不能使用，請換一個。');
      if (pendingScore) hostSetPhase('record_error',pendingScore);
      return false;
    }
    const {name,key}=PinkyNameFilter.clean(nameInput);
    const score=pendingScore, motion=pendingMotion;
    if(!score || !remoteOnline){
      renderRoomStatus('全球排行榜未連線，目前無法提交分數');
      setText('pinky-record-message','全球排行榜未連線，請稍後重試。');
      if (score) hostSetPhase('record_error',score);
      return false;
    }
    if(scoreSubmitting)return false;
    scoreSubmitting=true;
    setText('pinky-record-message','正在登記…');
    try {
      const {fs,db,auth}=await cloud();
      await writeBest(fs,db,auth.currentUser.uid,{name,key,score,motion});
      pendingScore=0;
      hideRecord();
      pinkyUI.screen('gameover');
      hostSetPhase('submitted',score);
      return true;
    } catch(err) {
      const message=errorText(err);
      setText('pinky-record-message',message);
      renderRoomStatus(message);
      hostSetPhase('record_error',score);
      return false;
    } finally {
      scoreSubmitting=false;
    }
  }
  // One entry per name (doc id = lowercased name). Keep the best score; the
  // name's spelling follows the latest entry.
  async function writeBest(fs,db,uid,{name,key,score,motion}) {
    const refs=[fs.doc(db,BOARD,key)];
    if (motion) refs.push(fs.doc(db,MOTION_BOARD,key));
    await fs.runTransaction(db,async tx=>{
      const snaps=[];
      for (const ref of refs) snaps.push(await tx.get(ref));
      snaps.forEach((snap,i)=>{
        const old=snap.exists()?snap.data():null;
        const better=!old || score>old.score;
        tx.set(refs[i],{
          name,key,owner:uid,updatedAt:fs.serverTimestamp(),
          score:better?score:old.score,
          motion:i===1 ? true : (better?motion:old.motion===true)
        });
      });
    });
  }
  async function deleteEntry(collection,entry) {
    if (!superDb || !confirm(PinkyLocale.message('確定要刪除「{0}」這筆紀錄嗎？',entry.name))) return;
    try {
      const {fs}=await cloud();
      await fs.deleteDoc(fs.doc(superDb,collection,entry.key));
    } catch(err) { alert(adminError(err)); }
  }
  // Super user only: rename an entry in both boards (keeps the best score if the new name exists).
  async function renameEntry(entry) {
    if (!superDb) return;
    const input=prompt(PinkyLocale.translate('輸入新的名字'),entry.name);
    if (input===null) return;
    if (PinkyNameFilter.check(input)) { alert(PinkyLocale.translate('這個名字不能使用，請換一個。')); return; }
    const {name,key}=PinkyNameFilter.clean(input);
    try {
      const {fs}=await cloud();
      const uid=superAuth.currentUser.uid;
      await fs.runTransaction(superDb,async tx=>{
        const plan=[];
        for (const col of [BOARD,MOTION_BOARD]) {
          const oldRef=fs.doc(superDb,col,entry.key), newRef=fs.doc(superDb,col,key);
          const oldSnap=await tx.get(oldRef);
          const newSnap=key===entry.key?oldSnap:await tx.get(newRef);
          plan.push({oldRef,newRef,old:oldSnap.exists()?oldSnap.data():null,target:newSnap.exists()?newSnap.data():null});
        }
        for (const {oldRef,newRef,old,target} of plan) {
          if (!old) continue;
          const keepTarget=target && key!==entry.key && target.score>=old.score;
          tx.set(newRef,{name,key,owner:uid,updatedAt:fs.serverTimestamp(),
            score:keepTarget?target.score:old.score,
            motion:keepTarget?target.motion===true:old.motion===true});
          if (key!==entry.key) tx.delete(oldRef);
        }
      });
    } catch(err) { alert(adminError(err)); }
  }
  let superAuth=null;
  async function detectSuper() {
    try {
      const {appMod,authMod,fs}=await cloud();
      const main=appMod.getApps().find(a=>a.name==='[DEFAULT]') || appMod.initializeApp(firebaseConfig);
      const mainAuth=authMod.getAuth(main);
      await mainAuth.authStateReady();
      const email=String(mainAuth.currentUser?.email||'').toLowerCase();
      if (!SUPERS.includes(email)) return;
      superAuth=mainAuth;
      superDb=fs.getFirestore(main);
      refreshScores();
    } catch(err) {}
  }
  async function submitScore(event) {
    event.preventDefault();
    const name=$('pinky-player-name')?.value;
    const score=pendingScore, motion=pendingMotion;
    if(await saveGlobalScore(name)) {
      // Motion run that made the Motion Top 10 -> Motion tab; anything else -> All Players.
      const {key}=PinkyNameFilter.clean(name);
      const above=motionBoard.filter(e=>e.key!==key && e.score>score).length;
      showBoard(motion && above<10 ? 'motion' : 'all');
    }
  }
  async function saveFromPhone(name) {
    await saveGlobalScore(name);
  }
  function initSharedScores() {
    refreshScores();
    cloud().then(({db,fs})=>{
      if(scoreUnsub)scoreUnsub();
      const motionUnsub=fs.onSnapshot(
        fs.query(fs.collection(db,MOTION_BOARD),fs.orderBy('score','desc'),fs.limit(10)),
        snap=>{
          if(snap.metadata?.fromCache)return;
          motionBoard=normalizeScores(snap.docs.map(d=>d.data()),10);
          refreshScores();
        },
        ()=>{}
      );
      const allUnsub=fs.onSnapshot(
        fs.query(fs.collection(db,BOARD),fs.orderBy('score','desc'),fs.limit(100)),
        snap=>{
          // A cached snapshot may not reflect scores from other devices.
          if(snap.metadata?.fromCache){
            remoteOnline=false;
            globalError='正在等待 Firebase 伺服器確認全球名次';
          }else{
            remoteBoard=normalizeScores(snap.docs.map(d=>d.data()),100);
            remoteOnline=true;
            globalError='';
          }
          refreshScores();
        },
        err=>{
          remoteOnline=false;
          globalError=errorText(err);
          refreshScores();
        }
      );
      scoreUnsub=()=>{motionUnsub();allUnsub();};
    }).catch(err=>{
      remoteOnline=false;
      globalError=errorText(err);
      refreshScores();
    });
  }
  function renderRoomStatus(text) { setText('pinky-pair-status',text); }
  function makeCode() {
    const bytes=new Uint8Array(6);
    crypto.getRandomValues(bytes);
    const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    return Array.from(bytes,b=>alphabet[b%alphabet.length]).join('');
  }
  let hostFullscreenBusy=false, hostFullscreenTimer;
  // Fullscreen needs activation on the game device, not on its remote controller.
  function hideHostFullscreenPrompt() {
    clearTimeout(hostFullscreenTimer);
    $('pinky-host-fullscreen-confirm').hidden=true;
    $('pinky-host-fullscreen-unavailable').hidden=true;
  }
  async function toggleHostFullscreen() {
    if (hostFullscreenBusy) return;
    const wasFullscreen=!!(document.fullscreenElement||document.webkitFullscreenElement);
    hideHostFullscreenPrompt();
    if (!wasFullscreen && $('fullscreen-btn').hidden) {
      $('pinky-host-fullscreen-unavailable').hidden=false;
      hostFullscreenTimer=setTimeout(hideHostFullscreenPrompt,8000);
      return;
    }
    hostFullscreenBusy=true;
    try {
      await enterLandscapeFullscreen();
      if (!wasFullscreen && !document.fullscreenElement && !document.webkitFullscreenElement) {
        $('pinky-host-fullscreen-confirm').hidden=false;
        hostFullscreenTimer=setTimeout(hideHostFullscreenPrompt,20000);
      }
    } finally { hostFullscreenBusy=false; }
  }
  function receiveCommand(payload) {
    if (!payload || !['jump','start','ready','submit','skip','leave'].includes(payload.action))return;
    if (payload.action === 'leave') {
      hideHostFullscreenPrompt();
      PinkyRTC.hostPeer(false);
      renderRoomStatus('手機已離開，可用其他裝置輸入同一組配對碼。');
      return;
    }
    // Character choice from the phone also rides on 'ready' (playerName "ch:<id>").
    if (payload.action === 'ready' && /^ch:[a-z]{1,9}$/.test(payload.playerName || '')) {
      const pc=window.pinkyCharacter;
      if (pc?.canChange()) pc.set(payload.playerName.slice(3));
      return;
    }
    // Fullscreen also rides on 'ready', for both RTC and the existing Firebase room rules.
    if (payload.action === 'ready' && payload.playerName==='fullscreen') {
      void toggleHostFullscreen();
      return;
    }
    // Sound toggle from the phone rides on 'ready' (no Firestore rules change needed).
    if (payload.action === 'ready' && (payload.playerName==='mute' || payload.playerName==='sound')) {
      window.pinkySetMuted?.(payload.playerName==='mute');
      return;
    }
    if (payload.action === 'ready') {
      PinkyRTC.hostPeer(true);
      renderRoomStatus('手機已配對，可從手機開始遊戲。');
      const settings=$('pinky-pair-dialog');
      if (settings.open) settings.close();
      if (gameState==='PLAYING') hostSetPhase('playing');
      if (gameState==='PAUSED') hostSetPhase('ready',Math.floor(score)+1);
      if (gameState==='GAMEOVER') hostSetPhase(pendingScore?'record':'gameover',Math.floor(score));
      return;
    }
    if (payload.action === 'start') {
      window.pinkyRemoteStart?.(payload.power===1);
      return;
    }
    if (payload.action === 'submit') {
      saveFromPhone(payload.playerName || 'PINKY');
      return;
    }
    if (payload.action === 'skip') {
      if(!pendingScore || scoreSubmitting)return;
      const final=pendingScore;
      pendingScore=0;
      hideRecord();
      pinkyUI.screen('gameover');
      hostSetPhase('submitted',final);
      return;
    }
    const edge=/^([du])([a-z0-9]{1,11})$/.exec(payload.playerName || '');
    if (edge) {
      const input='phone:'+edge[2];
      if (edge[1]==='d') {
        lastPhonePress=input;
        window.pinkyRemoteJump?.(1,input);
      } else {
        const duration=Math.max(0,Math.min(1,Number(payload.power)||0))*500;
        window.pinkyRemoteRelease?.(input,duration,lastPhonePress!==input);
        lastPhonePress=input;
      }
      return;
    }
    const now=Date.now();
    if(now-lastRemoteAt<340)return;
    lastRemoteAt=now;
    window.pinkyRemoteJump?.(Math.max(0,Math.min(1,Number(payload.power)||0)));
  }

  // QR code for the controller link, generated locally (qrcode.js, MIT).
  function drawRoomQR(text) {
    const canvas=$('pinky-room-qr');
    if(!canvas||typeof qrcode!=='function')return;
    const qr=qrcode(0,'M');
    qr.addData(text);
    qr.make();
    const count=qr.getModuleCount(), quiet=3, cell=Math.floor(canvas.width/(count+quiet*2));
    const ctx=canvas.getContext('2d'), offset=Math.floor((canvas.width-cell*count)/2);
    ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.fillStyle='#4b1528';
    for(let r=0;r<count;r++)for(let c=0;c<count;c++)
      if(qr.isDark(r,c))ctx.fillRect(offset+c*cell,offset+r*cell,cell,cell);
  }
  async function createRoom() {
    // Unlock host audio in the local gesture before a phone starts the game.
    sfx.init();
    const btn=$('pinky-create-room');
    if(btn)btn.disabled=true;
    const code=makeCode();
    messageSeq=0;
    lastPhonePress=null;
    if(roomUnsub){roomUnsub();roomUnsub=null;}
    roomRef=null;
    setText('pinky-room-code',code);
    $('pinky-room-code').hidden=false;
    $('pinky-share-room').hidden=false;
    const link=new URL('controller.html',location.href);
    link.searchParams.set('room',code);
    const field=$('pinky-room-link');
    if(field)field.value=link.href;
    drawRoomQR(link.href);
    renderRoomStatus('正在建立配對…');
    const dialog=$('pinky-pair-dialog');
    openGameDialog(dialog);
    try {
      const {db,fs,auth}=await cloud();
      const ref=fs.doc(db,'pinky_jump_rooms',code);
      await fs.setDoc(ref,{
        host:auth.currentUser.uid,controller:'',action:'waiting',seq:0,power:0,playerName:'',
        phase:'ready',runScore:0,
        createdAt:fs.serverTimestamp(),updatedAt:fs.serverTimestamp()
      });
      roomRef=ref;
      PinkyRTC.host({fs,db,code,roomRef:ref,onCommand:receiveCommand});
      roomUnsub=fs.onSnapshot(ref,snap=>{
        if(roomRef!==ref || !snap.exists())return;
        const data=snap.data();
        if(snap.metadata?.fromCache || data.seq<=messageSeq)return;
        messageSeq=data.seq;
        receiveCommand(data);
      },err=>renderRoomStatus(errorText(err)));
      renderRoomStatus('在手機輸入上方配對碼，或直接開啟連結。');
    } catch(err) {
      $('pinky-room-code').hidden=true;
      $('pinky-share-room').hidden=true;
      renderRoomStatus(errorText(err));
    } finally {if(btn)btn.disabled=false;}
  }
  function showSettingsPane(pane) {
    $('pinky-settings-tabs').dataset.pane=pane;
    for (const key of ['general','motion','pair']) {
      const active=key===pane;
      $('pinky-'+key+'-pane').hidden=!active;
      $('pinky-'+key+'-tab').setAttribute('aria-pressed',String(active));
    }
  }
  function selectSettingsPane(pane) {
    showSettingsPane(pane);
    if(localRunActive)return; // settings can be viewed and sensitivity adjusted, not switch the run mode
    if (pane==='motion') chooseLocalMode('motion');
    else if(pane==='general')chooseLocalMode('touch');
    else {startAutoProbe=false;motionRequest++;setMotionEnabled(false);}
  }
  let phoneViewMode='motion', phoneCommandBusy=false, phoneBusySince=0, pairedRunScore=0;
  // The phone may change character before a run and after game over (not while playing, paused or entering a name).
  function phoneCanPick() {
    return ['ready','gameover','submitted'].includes(pairedPhase);
  }
  function phonePickStep(dir) {
    const pc=window.pinkyCharacter;
    if(!pc || !pairedRoom || !phoneCanPick())return;
    pc.step(dir);
    sendPhoneCommand('ready',0,'ch:'+pc.get());
  }
  function renderPhoneView() {
    const labels={ready:'開始遊戲',playing:'暫停遊戲',paused:'繼續遊戲',gameover:'再玩一次',submitted:'再玩一次'};
    const record=pairedPhase==='record'||pairedPhase==='record_error';
    const primary=$('controller-primary');
    primary.hidden=record;
    PinkyLocale.set(primary,labels[pairedPhase]||labels.ready);
    $('controller-record').hidden=!record;
    $('controller-tabs').hidden=record;
    $('controller-manual').hidden=record||phoneViewMode!=='manual';
    $('controller-motion').hidden=record||phoneViewMode!=='motion';
    $('controller-jump').disabled=pairedPhase!=='playing';
    // Character card: same layout before and during a run; only the arrows / tilt hint fade out.
    const card=$('controller-char');
    card.hidden=record;
    card.dataset.mode=phoneViewMode;
    card.classList.toggle('is-locked',!phoneCanPick());
    $('controller-manual-tab').disabled=phoneViewMode==='motion' && pairedPhase==='playing';
    setText('controller-status',pairedPhase==='record_error'?'登記失敗，請重新送出或略過。':'');
    // Show this run's score on the phone after the run (name entry and game over).
    const scoreEl=$('controller-run-score');
    const showScore=(record||pairedPhase==='gameover'||pairedPhase==='submitted') && pairedRunScore>0;
    scoreEl.hidden=!showScore;
    if (showScore) setText('controller-run-score',PinkyLocale.message(record?'🏆 上榜了！本局 {0} 分':'本局 {0} 分',String(pairedRunScore)));
  }
  function updatePairedPhase(data) {
    // A ready room starts at score 0. Reserve nonzero ready scores for pause
    // so existing Firestore room rules also work with paused games.
    const phase=data.phase==='ready' && data.runScore>0 ? 'paused' : data.phase;
    const previous=pairedPhase;
    const runScore=Math.max(0,Math.floor(Number(data.runScore)||0));
    if (phase===previous && runScore===pairedRunScore) return;
    pairedRunScore=runScore;
    pairedPhase=phase;
    renderPhoneView();
    if (phase==='playing') document.dispatchEvent(new Event('pinky-play-start'));
    if (phase==='record' && previous!=='record_error') {
      const name=$('controller-name');
      name.value='';
      name.focus();
    }
  }
  function selectPhoneMode(mode, permission) {
    // A run started in motion mode stays in motion mode until it ends.
    if (mode==='manual' && phoneViewMode==='motion' && pairedPhase==='playing') return;
    phoneViewMode=mode;
    $('controller-tabs').dataset.pane=mode;
    for (const key of ['manual','motion'])
      $('controller-'+key+'-tab').setAttribute('aria-pressed',String(key===mode));
    renderPhoneView();
    if (mode==='motion') {
      if (!motionEnabled) enableSensor(permission);
    } else {
      motionRequest++;
      setMotionEnabled(false);
    }
  }
  // Release the room so another phone can join right away. Best effort only.
  function releaseRoom() {
    const ref=pairedRoom;
    if(!ref)return;
    cloud().then(({fs})=>fs.updateDoc(ref,{
      controller:'',action:'leave',power:0,playerName:'',
      seq:fs.increment(1),updatedAt:fs.serverTimestamp()
    })).catch(()=>{});
  }
  function disconnectPhone(message, release=false) {
    if(release)releaseRoom();
    motionRequest++;
    PinkyRTC.stop();
    pairedRoom=null;
    pairedPhase='ready';
    if(phoneRoomUnsub){phoneRoomUnsub();phoneRoomUnsub=null;}
    setMotionEnabled(false);
    $('pinky-controller').hidden=true;
    $('game-wrapper').hidden=false;
    renderRoomStatus(message);
    showSettingsPane('pair');
    const settings=$('pinky-pair-dialog');
    openGameDialog(settings);
    syncOverlayViewport();
  }
  // Pulsing ring + hint on Connect once a valid code is filled in (QR link or typed).
  function setConnectCue(on) {
    $('controller-connect')?.classList.toggle('pinky-cta',on);
    const hint=$('pinky-connect-hint');
    if(hint)hint.hidden=!on;
  }
  async function connectPhone(event) {
    event.preventDefault();
    const input=$('controller-room-input');
    const code=input.value.trim().toUpperCase();
    if(!roomPattern.test(code)){renderRoomStatus('請輸入有效的 6 碼配對碼。');return;}
    const button=$('controller-connect');
    if(button.disabled)return;
    setConnectCue(false);
    button.disabled=true;
    renderRoomStatus('正在連線…');
    // Start the permission request within the submit gesture on iOS.
    const sensorPermission=requestMotionPermission();
    try {
      const {fs,db,auth}=await cloud();
      const ref=fs.doc(db,'pinky_jump_rooms',code);
      const snap=await fs.getDoc(ref);
      if(!snap.exists())throw Error('配對碼不存在，請在電腦重新建立');
      const data=snap.data();
      if(data.host===auth.currentUser.uid)throw Error('請在另一台手機或平板輸入配對碼');
      if(data.createdAt?.toMillis && Date.now()-data.createdAt.toMillis()>3600000)
        throw Error('配對碼已過期');
      const idle=data.updatedAt?.toMillis && Date.now()-data.updatedAt.toMillis()>65000;
      if(data.controller && data.controller!==auth.currentUser.uid && !idle)
        throw Error('這組配對碼已由另一台裝置使用');
      await fs.updateDoc(ref,{
        controller:auth.currentUser.uid,action:'ready',power:0,
        playerName:'',seq:fs.increment(1),updatedAt:fs.serverTimestamp()
      });
      if(phoneRoomUnsub)phoneRoomUnsub();
      pairedRoom=ref;
      $('pinky-pair-dialog').close();
      $('game-wrapper').hidden=true;
      $('pinky-controller').hidden=false;
      selectPhoneMode('motion',sensorPermission);
      updatePairedPhase(data);
      phoneRoomUnsub=fs.onSnapshot(ref,roomSnap=>{
        if(!roomSnap.exists() || roomSnap.data().controller!==auth.currentUser.uid){
          disconnectPhone('配對已中斷，請重新連線。');
          return;
        }
        updatePairedPhase(roomSnap.data());
      },err=>disconnectPhone(errorText(err)));
      PinkyRTC.phone({fs,db,code,uid:auth.currentUser.uid});
      renderRoomStatus('已連線');
      // The phone's character choice applies to the game screen.
      if(window.pinkyCharacter)sendPhoneCommand('ready',0,'ch:'+window.pinkyCharacter.get());

    } catch(err) {
      renderRoomStatus(errorText(err));
    } finally {button.disabled=false;}
  }
  async function sendPhoneCommand(action, power=0, playerName='') {
    const ref=pairedRoom;
    const jumpEdge=action==='jump' && playerName!=='';
    const bypassBusy=jumpEdge || (action==='ready' && playerName==='fullscreen');
    // A Firestore write that never settles (flaky network) must not block motion jumps forever:
    // the busy flag only holds for 1 s. Button jumps (edges) never wait.
    if (!ref || (phoneCommandBusy && !bypassBusy && performance.now()-phoneBusySince<1000)) return;
    // Direct WebRTC link first; Firebase only when it isn't open.
    if (action==='jump' && pairedPhase!=='playing') return;
    if (PinkyRTC.send({action,power,playerName})) return;
    if (!bypassBusy) { phoneCommandBusy=true; phoneBusySince=performance.now(); }
    try {
      const {fs,auth}=await cloud();
      if (pairedRoom!==ref) return;
      if (action==='jump' && pairedPhase!=='playing') return;
      await fs.updateDoc(ref,{
        controller:auth.currentUser.uid,action,power,playerName,
        seq:fs.increment(1),updatedAt:fs.serverTimestamp()
      });
    } catch(err) {
      if(pairedRoom===ref) setText('controller-status',errorText(err));
    } finally {
      if (!bypassBusy) phoneCommandBusy=false;
    }
  }
  function sendPairedJump(power) {
    if(pairedRoom && pairedPhase==='playing') sendPhoneCommand('jump',power);
  }
  function usePhonePrimary() {
    if (pairedPhase==='record'||pairedPhase==='record_error') return;
    // Explicit intent makes repeated start or pause requests idempotent.
    sendPhoneCommand('start',pairedPhase==='playing'?1:0);
  }
  const sensitivities={
    low:{threshold:10,cooldown:950},
    normal:{threshold:7,cooldown:750},
    high:{threshold:4.5,cooldown:600}
  };
  let motionEnabled=false,motionChecking=false,motionRequest=0;
  let motionProbeTimer,lastMotionAt=0,startAutoProbe=false;
  const MODE_KEY='pinky-control-mode';
  const mobileControls=navigator.maxTouchPoints>0 && matchMedia('(pointer: coarse)').matches;
  let localMode=mobileControls?'motion':'touch';
  try { const saved=localStorage.getItem(MODE_KEY); if(saved==='motion'||saved==='touch')localMode=saved; } catch(_){}
  let localRunActive=false;
  function saveLocalMode(mode) {
    localMode=mode;
    try { localStorage.setItem(MODE_KEY,mode); } catch(_){}
  }
  let baseline=null,samples=0,previousImpulse=0;
  let motionPeak=0,motionTimer;
  // Lift measurement (11/24): jump height follows the speed gained by the lift (Δv = Σ upward accel × dt),
  // so a tiny quick shake stays a hop and only a big, strong lift reaches full height.
  let lastSampleAt=0,riseDv=0,lift=null;
  let lastJumpAt=-Infinity,armed=true;
  // Flashing warning when the browser gives no motion data (sensor permission blocked).
  function setMotionWarning(text) {
    const id=pairedRoom?'controller-motion-status':'pinky-motion-status';
    setText(id,text);
    $(id)?.classList.add('pinky-motion-warn');
    showMotionRetry(true);
    updateStartMotion('unavailable');
  }
  function updateStartMotion(state) {
    if(pairedRoom)return;
    const actual=motionEnabled?'motion':'touch';
    const selected=state==='checking' && localMode==='motion'?'motion':actual;
    const labels={off:'點畫面或空白鍵跳躍',checking:'正在檢查體感…',ready:'✓ 體感已就緒・抬起手機跳躍',unavailable:'體感未就緒・可使用一般控制'};
    for(const prefix of ['start','over']){
      const row=$('pinky-'+prefix+'-motion');
      if(!row)continue;
      row.dataset.state=state;
      setText('pinky-'+prefix+'-motion-status',labels[state]||labels.off);
      $('pinky-'+prefix+'-motion-settings').hidden=state!=='unavailable';
      $('pinky-'+prefix+'-mode').querySelectorAll('[data-local-mode]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.localMode===selected)));
    }
  }
  function chooseLocalMode(mode, requestAccess=false) {
    if(pairedRoom || localRunActive)return;
    startAutoProbe=false;
    saveLocalMode(mode);
    if(mode==='touch'){
      motionRequest++;setMotionEnabled(false);
      showSettingsPane('general');
      return;
    }
    showSettingsPane('motion');
    if(motionEnabled){updateStartMotion('ready');return;}
    if(requestAccess)retryMotion();
    else if(!motionChecking)enableSensor();
  }
  function clearMotionWarning() {
    for (const id of ['controller-motion-status','pinky-motion-status']) $(id)?.classList.remove('pinky-motion-warn');
  }
  function showMotionRetry(visible, disabled=false) {
    const active=pairedRoom?'controller-motion-retry':'pinky-motion-retry';
    for (const id of ['controller-motion-retry','pinky-motion-retry']) {
      const button=$(id);
      if(button){button.hidden=!visible||id!==active;button.disabled=disabled;}
    }
  }
  function setMotionEnabled(enabled) {
    clearMotionWarning();
    clearTimeout(motionProbeTimer);motionProbeTimer=undefined;
    motionChecking=false;lastMotionAt=0;
    showMotionRetry(false);
    motionEnabled=enabled;
    if(!enabled)updateStartMotion('off');
    clearTimeout(motionTimer);
    motionTimer=undefined;
    if (!enabled) $('pinky-touch-lock').hidden=true;
    baseline=null;
    samples=0;
    previousImpulse=0;
    lastJumpAt=-Infinity;
    armed=true;
    lastSampleAt=0;riseDv=0;lift=null;
  }
  async function requestMotionPermission() {
    try {
      if(!window.isSecureContext || typeof DeviceMotionEvent==='undefined')return '此裝置或瀏覽器不支援體感。';
      if(typeof DeviceMotionEvent.requestPermission==='function' &&
         await DeviceMotionEvent.requestPermission()!=='granted')
        return '需要動作感應權限。';
      // Tilt-to-choose uses device orientation (same iOS permission; best effort).
      if(typeof DeviceOrientationEvent!=='undefined' && typeof DeviceOrientationEvent.requestPermission==='function')
        DeviceOrientationEvent.requestPermission().catch(()=>{});
      return '';
    } catch(_) {
      return '無法取得動作感應權限，請點選重新檢查。';
    }
  }
  // First observe browser-delivered data; a permission API being present is not proof that
  // the sensor is available (new Chromium, Safari, privacy settings, or missing hardware).
  // Only an explicit permission result of granted, or normal browser-delivered data during
  // a passive check, can lead to Ready. Never override a denied permission.
  async function enableSensor(permission) {
    const request=++motionRequest;
    setMotionEnabled(false);
    const id=pairedRoom?'controller-motion-status':'pinky-motion-status';
    if(!window.isSecureContext || typeof DeviceMotionEvent==='undefined'){
      setMotionWarning('此裝置或瀏覽器不支援體感。');
      return;
    }
    setText(id,'正在檢查體感感應器…');
    updateStartMotion('checking');
    showMotionRetry(true,Boolean(permission));
    if(permission){
      const message=await permission;
      if(request!==motionRequest)return;
      if(message){
        setMotionWarning(PinkyLocale.message('{0} {1}',message,'請確認本網站的動作感應器權限已允許，再點重新檢查。'));
        return;
      }
    }
    if(request!==motionRequest)return;
    motionChecking=true;
    showMotionRetry(true);
    motionProbeTimer=setTimeout(()=>{
      if(request!==motionRequest || !motionChecking)return;
      const partial=samples>0;
      setMotionEnabled(false);
      setMotionWarning(partial?'感應資料不足，請握穩裝置並重新檢查。':'未收到體感資料。請點重新檢查授權；若仍無法使用，確認本網站的動作感應器權限及手機系統感應器設定。');
    },4000);
  }
  function retryMotion() {
    // The call must start synchronously in a trusted click, before any await.
    if(!pairedRoom && localRunActive)return;
    if(!pairedRoom)saveLocalMode('motion');
    enableSensor(requestMotionPermission());
  }
  function monitorMotion() {
    if(motionEnabled && !document.hidden && lastMotionAt && performance.now()-lastMotionAt>3500){
      setMotionEnabled(false);
      setMotionWarning('體感資料已中斷，請重新檢查。');
    }
  }
  function finishLift(cfg) {
    const {peak,dv}=lift;
    lift=null;
    clearTimeout(motionTimer);motionTimer=undefined;
    if (!motionEnabled || document.hidden || document.querySelector('dialog[open]')) return;
    // Δv range scales with the sensitivity threshold (Medium: 0.5 m/s hop → 3 m/s full jump).
    // Curve stays flat at first and climbs late, so ordinary arm movement stays a modest jump.
    // Too easy to jump high → raise `full`; too hard → lower it. (Old peak rule: see handoff.)
    const k=cfg.threshold/7, low=.5*k, full=3*k;
    const t=Math.max(0,Math.min(1,(dv-low)/(full-low)));
    const power=Math.pow(t,2.2);
    if(pairedRoom)sendPairedJump(power);
    else window.pinkyRemoteJump(power);
  }
  // ===== Tilt the phone left/right to change character (paired phone, Motion Jump, before a run) =====
  let tiltArmed=true,lastOrientationAt=0;
  const isIOS=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  function tiltStep(tilt) {
    // tilt in degrees, right side down = positive. Re-arm only after returning near level.
    if (!pairedRoom || !motionEnabled || phoneViewMode!=='motion' || !phoneCanPick()) { tiltArmed=true; return; }
    if (Math.abs(tilt)<12) { tiltArmed=true; return; }
    if (!tiltArmed || Math.abs(tilt)<28) return;
    tiltArmed=false;
    phonePickStep(tilt>0?1:-1);
  }
  function orientationFrame(event) {
    if (typeof event.gamma!=='number') return;
    lastOrientationAt=performance.now();
    tiltStep(event.gamma);
  }
  function tiltFromMotion(a,now) {
    // Fallback when the browser gives no orientation events: roll from gravity on the x axis.
    if (now-lastOrientationAt<1000) return;
    const g=Math.max(-1,Math.min(1,a.x/9.81));
    tiltStep((isIOS?1:-1)*Math.asin(g)*180/Math.PI);
  }
  function motionFrame(event) {
    if(!motionEnabled && !motionChecking)return;
    const a=event.accelerationIncludingGravity;
    if(!a||![a.x,a.y,a.z].every(Number.isFinite))return;
    lastMotionAt=performance.now();
    if (!baseline) baseline={x:a.x,y:a.y,z:a.z};
    const dx=a.x-baseline.x,dy=a.y-baseline.y,dz=a.z-baseline.z;
    const length=Math.max(1,Math.hypot(baseline.x,baseline.y,baseline.z));
    const impulse=(dx*baseline.x+dy*baseline.y+dz*baseline.z)/length;
    if (samples<24 || Math.abs(impulse)<2) {
      const weight=samples<24?.12:.025;
      baseline.x+=dx*weight;baseline.y+=dy*weight;baseline.z+=dz*weight;
    }
    if (samples<24) {
      if (samples===0) {
        clearMotionWarning();
        setText(pairedRoom?'controller-motion-status':'pinky-motion-status','已收到體感資料，請握穩裝置校準。');
      }
      if (++samples===24){
        motionChecking=false;motionEnabled=true;
        clearTimeout(motionProbeTimer);motionProbeTimer=undefined;
        showMotionRetry(false);
        setText(pairedRoom?'controller-motion-status':'pinky-motion-status','體感跳躍已就緒。');
        updateStartMotion('ready');
        startAutoProbe=false;
      }
      return;
    }
    const cfg=sensitivities[$(pairedRoom?'controller-remote-sensitivity':'controller-sensitivity').value]||sensitivities.normal;
    const now=performance.now();
    const dt=lastSampleAt?Math.max(.004,Math.min(.05,(now-lastSampleAt)/1000)):.016;
    lastSampleAt=now;
    tiltFromMotion(a,now);
    // Speed gained during the current upward push (includes the ramp before the trigger).
    riseDv=impulse>0?riseDv+impulse*dt:0;
    if(!armed && Math.abs(impulse)<cfg.threshold*.35 && now-lastJumpAt>=cfg.cooldown)armed=true;
    if(lift){
      lift.peak=Math.max(lift.peak,impulse);
      if(impulse>0)lift.dv+=impulse*dt;
      const age=now-lift.start;
      // The push is over once the hand starts slowing down (or after 170 ms, to keep latency low).
      if((age>=60 && impulse<=0) || age>=170) finishLift(cfg);
    }
    else if(armed && impulse>cfg.threshold && previousImpulse>cfg.threshold*.7 &&
       !document.hidden && !document.querySelector('dialog[open]')){
      armed=false;
      lastJumpAt=now;
      lift={start:now,peak:Math.max(impulse,previousImpulse),dv:riseDv};
      clearTimeout(motionTimer);
      // Safety net if sensor events stop mid-lift.
      motionTimer=setTimeout(()=>{motionTimer=undefined;if(lift)finishLift(cfg);},240);
    }
    previousImpulse=impulse;
  }

  function bindSlidingTabs(settingsTabs, select) {
    const panes=Array.from(settingsTabs.querySelectorAll('button'),tab=>tab.dataset.pane);
    let tabSwipe=null, suppressTabClick=false;
    settingsTabs.addEventListener('pointerdown',event=>{
      suppressTabClick=false;
      if(event.isPrimary && event.button===0)
        tabSwipe={id:event.pointerId,x:event.clientX,y:event.clientY};
    });
    settingsTabs.addEventListener('pointercancel',()=>{tabSwipe=null;});
    settingsTabs.addEventListener('pointerup',event=>{
      if(tabSwipe?.id!==event.pointerId)return;
      const dx=event.clientX-tabSwipe.x, dy=event.clientY-tabSwipe.y;
      tabSwipe=null;
      if(Math.abs(dx)<30 || Math.abs(dx)<Math.abs(dy)*1.5)return;
      suppressTabClick=true;
      const current=panes.indexOf(settingsTabs.dataset.pane);
      const next=Math.max(0,Math.min(panes.length-1,current+(dx<0?1:-1)));
      if (next!==current) select(panes[next]);
    });
    settingsTabs.addEventListener('click',event=>{
      if(suppressTabClick && event.detail>0)return;
      const tab=event.target.closest('button');
      if(tab)select(tab.dataset.pane);
    });
  }
  function initGame() {
    window.pinkyArcade={
      onStart(){
        // Do not switch an already-started manual run to motion when a passive check finishes late.
        if(!motionEnabled){motionRequest++;setMotionEnabled(false);}
        startAutoProbe=false;
        localRunActive=true;
        hideRecord();pendingScore=0;scoreSubmitting=false;
        hostSetPhase('playing',0);
      },
      onGameOver(score,motion,cheat){
        localRunActive=false;
        if(!pairedRoom)updateStartMotion(motionEnabled?'ready':localMode==='motion'?'unavailable':'off');
        pendingMotion=motion===true;
        const qualified=cheat!==true&&newRecord(score);
        hostSetPhase(qualified?'record':'gameover',score);
      },
      onPause(paused,points){hostSetPhase(paused?'ready':'playing',paused?points+1:0);},
      isController:()=>Boolean(pairedRoom),
      isMotionEnabled:()=>motionEnabled,
      isPairedPlaying:()=>Boolean(pairedRoom && pairedPhase==='playing'),
      globalBest(){return remoteOnline?(remoteBoard[0]?.score||0):null;},
      globalConnected(){return remoteOnline;}
    };
    $('pinky-rank-btn')?.addEventListener('click',showBoard);
    bindSlidingTabs($('pinky-rank-tabs'),selectRankTab);
    detectSuper();
    $('pinky-hi-open')?.addEventListener('click',showBoard);
    $('pinky-hi-open')?.addEventListener('keydown',event=>{
      if(event.key==='Enter'||event.key===' '){event.preventDefault();showBoard();}
    });
    $('pinky-rank-close')?.addEventListener('click',()=>$('pinky-rank-dialog').close());
    $('pinky-rank-dialog')?.addEventListener('click',event=>{
      if(event.target===$('pinky-rank-dialog'))event.target.close();
    });
    const recordForm=$('pinky-record-form');
    const recordInput=$('pinky-player-name');
    const confirmRecord=$('pinky-confirm-record');
    const skipRecord=$('pinky-skip-record');
    let composingName=false;
    recordInput.addEventListener('compositionstart',()=>{composingName=true;});
    recordInput.addEventListener('compositionend',()=>{composingName=false;});
    // Escape closes any popup: open dialogs (help view goes back first), the record panel (= skip), the splash.
    document.addEventListener('keydown',event=>{
      if (event.key!=='Escape' || event.isComposing || composingName) return;
      const open=document.querySelector('dialog[open]');
      if (open) {
        event.preventDefault();
        if (open.id==='pinky-pair-dialog' && !$('pinky-help-view').hidden) $('pinky-help-back').click();
        else open.close();
        return;
      }
      if ($('record-panel') && !$('record-panel').classList.contains('hidden')) {
        event.preventDefault();
        skipRecord.click();
        return;
      }
      $('pinky-splash')?.classList.add('sp-done');
    });
    recordForm.addEventListener('submit',event=>{
      if (composingName) {
        event.preventDefault();
        return;
      }
      submitScore(event);
    });
    recordForm.addEventListener('keydown',event=>{
      if (event.isComposing || composingName || event.keyCode===229 ||
          event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const {key,target}=event;
      let next;
      if (key==='ArrowDown' && (target===recordInput || target===confirmRecord)) next=skipRecord;
      if (key==='ArrowUp' && target===skipRecord) next=confirmRecord;
      if (key==='ArrowLeft' && target===confirmRecord) next=recordInput;
      if (key==='ArrowRight' && target===skipRecord) next=confirmRecord;
      if (key==='ArrowLeft' && target===skipRecord) next=recordInput;
      if (!next) return;
      event.preventDefault();
      next.focus();
    });
    window.addEventListener('resize',syncOverlayViewport);
    window.visualViewport?.addEventListener('resize',syncOverlayViewport);
    window.visualViewport?.addEventListener('scroll',syncOverlayViewport);
    skipRecord.addEventListener('click',()=>{
      if (scoreSubmitting) return;
      const final=pendingScore;
      pendingScore=0;
      hideRecord();
      pinkyUI.screen('gameover');
      hostSetPhase('submitted',final);
    });
    const settings=$('pinky-pair-dialog');
    document.querySelectorAll('[data-local-mode]').forEach(button=>button.addEventListener('click',()=>chooseLocalMode(button.dataset.localMode,true)));
    document.querySelectorAll('[data-motion-settings]').forEach(button=>button.addEventListener('click',()=>{
      if(localRunActive)return;
      startAutoProbe=false;
      openGameDialog(settings);
      showSettingsPane('motion');
      syncOverlayViewport();
      retryMotion();
    }));
    $('pinky-pair-btn').addEventListener('click',()=>{
      openGameDialog(settings);
      syncOverlayViewport();
    });
    bindSlidingTabs($('pinky-settings-tabs'),selectSettingsPane);
    bindSlidingTabs($('controller-tabs'),selectPhoneMode);
    $('controller-primary').addEventListener('click',usePhonePrimary);
    const phoneJump=$('controller-jump');
    let jumpPress=null, jumpSequence=0;
    const pressPrefix=Date.now().toString(36);
    phoneJump.addEventListener('pointerdown',event=>{
      if (!event.isPrimary || event.button!==0 || phoneJump.disabled || jumpPress) return;
      const token=pressPrefix+(++jumpSequence).toString(36);
      jumpPress={id:event.pointerId,token,started:performance.now()};
      phoneJump.setPointerCapture(event.pointerId);
      sendPhoneCommand('jump',1,'d'+token);
    });
    function endPhoneJump(event) {
      if(jumpPress?.id!==event.pointerId)return;
      const {token,started}=jumpPress;
      jumpPress=null;
      const duration=Math.min(500,performance.now()-started);
      sendPhoneCommand('jump',duration/500,'u'+token);
    }
    for (const type of ['pointerup','pointercancel','lostpointercapture'])
      phoneJump.addEventListener(type,endPhoneJump);
    phoneJump.addEventListener('click',event=>{
      // Keyboard activation: send as a button press so it never counts as motion.
      if(event.detail===0 && pairedPhase==='playing')
        sendPhoneCommand('jump',0,'u'+pressPrefix+'k'+(++jumpSequence).toString(36));
    });
    $('controller-record').addEventListener('submit',event=>{
      event.preventDefault();
      sendPhoneCommand('submit',0,$('controller-name').value.trim().slice(0,12));
    });
    $('controller-skip').addEventListener('click',()=>sendPhoneCommand('skip'));
    settings.addEventListener('click',event=>{
      if (event.target===settings) settings.close();
    });
    $('pinky-connect-form').addEventListener('submit',connectPhone);
    $('controller-room-input').addEventListener('input',e=>
      setConnectCue(roomPattern.test(e.target.value.trim().toUpperCase())));
    $('controller-disconnect').addEventListener('click',()=>disconnectPhone('已中斷配對。',true));
    // Character card on the phone controller: arrows (Phone Control) or tilt (Motion Jump).
    {
      const card=$('controller-char'),pc=window.pinkyCharacter;
      const c=card.querySelector('canvas').getContext('2d'),state=pc.makeState();
      const paint=(id,hop)=>{
        const item=pc.info(id),name=card.querySelector('.pinky-char-name');
        name.textContent=item.name;name.style.color=item.color;
        card.querySelector('.pinky-char-dots').innerHTML=pc.list.map(x=>'<i'+(x.id===id?' class="on"':'')+'></i>').join('');
        state.idle=PinkyIdle.create();
        if(hop)state.hop=24;
      };
      pc.onChange(paint);
      paint(pc.get(),false);
      for(const arrow of card.querySelectorAll('.pinky-char-arrow'))
        arrow.addEventListener('click',()=>phonePickStep(Number(arrow.dataset.dir)));
      const animate=()=>{
        if(!$('pinky-controller').hidden && !card.hidden && !document.hidden)pc.drawPreview(c,pc.get(),state,c.canvas.width/150);
        requestAnimationFrame(animate);
      };
      requestAnimationFrame(animate);
    }
    window.addEventListener('deviceorientation',orientationFrame);
    // The controller toggles the game display, never its own fullscreen.
    $('controller-fullscreen').addEventListener('click',()=>sendPhoneCommand('ready',0,'fullscreen'));
    $('pinky-host-fullscreen-confirm').addEventListener('click',toggleHostFullscreen);
    window.addEventListener('keydown',event=>{
      if (event.target===$('pinky-host-fullscreen-confirm') && event.code==='Space') {
        event.stopPropagation(); event.preventDefault();
        if (!event.repeat) void toggleHostFullscreen();
      }
    },true);
    document.addEventListener('fullscreenchange',hideHostFullscreenPrompt);
    document.addEventListener('webkitfullscreenchange',hideHostFullscreenPrompt);
    // Game sound on/off from the phone; sends the wanted state so repeats are harmless.
    {
      const soundBtn=$('controller-sound');
      let soundOn=localStorage.getItem('pinkyControllerSound')!=='off';
      const paint=()=>{soundBtn.textContent=soundOn?'🔊':'🔇';soundBtn.setAttribute('aria-pressed',String(soundOn));};
      paint();
      soundBtn.addEventListener('click',()=>{
        soundOn=!soundOn;paint();
        try{localStorage.setItem('pinkyControllerSound',soundOn?'on':'off');}catch{}
        sendPhoneCommand('ready',0,soundOn?'sound':'mute');
      });
    }
    window.addEventListener('pagehide',releaseRoom);
    const showHelp=visible=>{
      $('pinky-settings-view').hidden=visible;
      $('pinky-help-view').hidden=!visible;
      settings.setAttribute('aria-labelledby',visible?'pinky-help-title':'pinky-pair-title');
      settings.scrollTop=0;
    };
    $('pinky-help-open').addEventListener('click',()=>{
      showHelp(true);
      $('pinky-help-back').focus({preventScroll:true});
    });
    $('pinky-help-back').addEventListener('click',()=>{
      showHelp(false);
      $('pinky-help-open').focus();
    });
    settings.addEventListener('close',()=>showHelp(false));
    $('pinky-motion-retry')?.addEventListener('click',retryMotion);
    $('controller-motion-retry')?.addEventListener('click',retryMotion);
    window.addEventListener('devicemotion',motionFrame);
    document.addEventListener('visibilitychange',()=>{
      if(!document.hidden && motionEnabled)lastMotionAt=performance.now();
    });
    setInterval(monitorMotion,1500);
    window.addEventListener('offline',()=>{
      if(pairedRoom)disconnectPhone('網路已中斷，請重新配對。');
    });
    if(roomPattern.test(urlRoom)){
      $('controller-room-input').value=urlRoom;
      setConnectCue(true);
      showSettingsPane('pair');
      openGameDialog(settings);
      syncOverlayViewport();
    }
    $('pinky-create-room')?.addEventListener('click',createRoom);
    $('pinky-pair-close')?.addEventListener('click',()=>$('pinky-pair-dialog').close());
    $('pinky-copy-link')?.addEventListener('click',async()=>{
      const link=$('pinky-room-link')?.value;
      if(!link)return;
      try{
        await navigator.clipboard.writeText(link);
        renderRoomStatus('✅ 已複製網址，傳到手機即可。');
      }catch(_){
        $('pinky-room-link')?.select();
        renderRoomStatus('已選取網址，請手動複製。');
      }
    });
    document.addEventListener('pinky-language-change',refreshScores);
    // No permission prompt on load. Only mobile/touch devices are passively checked;
    // desktops retain keyboard controls, and room links keep their pairing flow.
    if(!roomPattern.test(urlRoom) && localMode==='motion'){
      startAutoProbe=true;
      showSettingsPane('motion');
      enableSensor();
    } else updateStartMotion('off');
    initSharedScores();
  }
  initGame();
})();
