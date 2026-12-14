(() => {
  const desktop = document.getElementById('offline-desktop');
  const list = document.getElementById('offline-apps');
  if (!desktop || !window.firebase || !window.CLCLFOfflineDesk) return;
  firebase.initializeApp(lfFirebaseConfig);
  let activeUser=null;
  function render(user) {
    list.replaceChildren();
    desktop.hidden = true;
    if (!user?.emailVerified) return;

    // Firebase 的本機登入狀態決定可讀取哪個帳號的唯讀清單。
    let items, layout;
    try {
      const snapshot = window.CLCLFOfflineDesk.read(localStorage,user.uid);
      if (!snapshot) return;
      items = snapshot.items;
      const mode = matchMedia('(max-width:699px)').matches ? 'phone' : 'desktop';
      const prefix = 'linfamily_layout_' + mode + '_';
      const shared = localStorage.getItem(window.CLCLFOfflineDesk.key(user.uid) + ':owner') === 'darren';
      layout = JSON.parse((shared && localStorage.getItem(prefix + 'darren')) || localStorage.getItem(prefix + user.uid));
    } catch (_) { return; }
    if (!Array.isArray(items)) return;
    const order = app => {
      const cell = layout?.[app.id];
      return cell ? 100 * cell.y + cell.x : app.pos;
    };
    items.sort((a, b) => order(a) - order(b));
    for (const app of items) {
      let target;
      try { target = new URL(app.href, location.href); } catch (_) { continue; }
      if (app.href === '#' || !/^https?:$/.test(target.protocol)) continue;
      const item = document.createElement('li');
      const link = document.createElement('a');
      link.href = target.href;
      if (app.newTab) { link.target = '_blank'; link.rel = 'noopener noreferrer'; }
      link.textContent = app.name;
      item.append(link);
      list.append(item);
    }
    desktop.hidden = !list.childElementCount;
  }
  firebase.auth().onAuthStateChanged(user => { activeUser=user; render(user); });
  window.addEventListener('storage',event=>{ if(activeUser && (event.key===null || event.key===window.CLCLFOfflineDesk.key(activeUser.uid))) render(activeUser); });
})();
