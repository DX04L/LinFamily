const $ = id => document.getElementById(id);
const money = new Intl.NumberFormat('zh-TW', { style: 'currency', currency: 'TWD', maximumFractionDigits: 0 });
const dateFormat = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Taipei' });
const form = $('entry-form'), entryDialog = $('entry-dialog');
const entryFields = form.elements;
const SUPERUSERS = /*@identity superusers:lf*/['darren710404@gmail.com', 'darren.lin@twclc.org', 'henrylin710404@gmail.com']/*@end*/;
const LEGACY_OWNER = 'darren710404@gmail.com';
const defaultLabels = ['零用錢', '獎學金'];
const BANKS = Object.freeze({
  hannah: { doc: 'family', title: 'Hannah Bank', icon: 'apple-touch-icon.png', color: '#f4edf9' },
  isaac: { doc: 'isaac', title: 'Isaac Bank', icon: 'isaac-icon.svg', color: '#e9f3fc' }
});
let selectedBank = location.hash === '#isaac' ? 'isaac' : 'hannah';
let signedEmail = '', writing = false;
function applyBank() {
  const bank = BANKS[selectedBank];
  document.documentElement.dataset.bank = selectedBank;
  document.title = bank.title;
  $('bank-title').textContent = bank.title;
  $('bank-icon').src = bank.icon;
  document.querySelector('meta[name="theme-color"]').content = bank.color;
  // The outer favicon represents both children; only the in-app brand changes.
  document.querySelectorAll('[data-bank-choice]').forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.bankChoice === selectedBank));
  });
}
function setWriting(active) {
  writing = active;
  document.querySelectorAll('[data-bank-choice]').forEach(button => { button.disabled = active; });
}
function selectBank(key) {
  if (!BANKS[key] || key === selectedBank || writing) return;
  selectedBank = key;
  history.replaceState(null, '', key === 'isaac' ? '#isaac' : '#hannah');
  applyBank();
  setEditMode(false);
  if (db) watchLedger(signedEmail);
}
document.querySelectorAll('[data-bank-choice]').forEach(button => {
  button.onclick = () => selectBank(button.dataset.bankChoice);
});
applyBank();

function totals(rows) {
  return rows.reduce((sum, row) => {
    sum[row.kind] += row.amount;
    return sum;
  }, { income: 0, expense: 0 });
}

let db, auth, ref, unsubscribe, entries = [], recentLabels = [], editing;
let canEdit = false, editMode = false;
let session = 0;
function gate(message, canSignIn = false) {
  $('ledger').hidden = true;
  $('gate').hidden = false;
  $('gate-message').textContent = message;
  $('sign-in').hidden = !canSignIn;
}
function render() {
  const sum = totals(entries);
  $('balance').textContent = money.format(sum.income - sum.expense);
  for (const field of ['income', 'expense']) $(field).textContent = money.format(sum[field]);
  const list = entries.slice().sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.created - a.created);
  $('entries').replaceChildren(...list.map(row => {
    const li = document.createElement('li');
    li.innerHTML = '<div class="entry"><span><strong></strong><small></small></span><b></b></div>';
    const line = li.firstElementChild;
    line.querySelector('strong').textContent = row.label;
    line.querySelector('small').textContent = row.date || row.legacyDate + ' · 舊帳';
    const amount = line.querySelector('b');
    amount.className = row.kind;
    amount.textContent = (row.kind === 'income' ? '+' : '−') + money.format(row.amount);
    if (canEdit && editMode) {
      const edit = document.createElement('button');
      edit.type = 'button';
      edit.className = 'quiet edit-entry';
      edit.setAttribute('aria-label', '修改 ' + row.label);
      edit.textContent = '修改';
      edit.onclick = () => openEntry(row);
      line.append(edit);
    }
    return li;
  }));
  $('empty').hidden = !!entries.length;
}

async function save(change) {
  const accountRef = ref;
  if (!accountRef) throw new Error('請先登入。');
  await db.runTransaction(async tx => {
    const snap = await tx.get(accountRef);
    const current = snap.data()?.hannahBank;
    if (!current || !Array.isArray(current.entries)) throw new Error('共用帳本尚未完成移轉，請重新開啟。');
    const next = change(current);
    if (!next) return;
    if (new TextEncoder().encode(JSON.stringify(next)).length > 420000) throw new Error('帳本容量已滿。');
    tx.set(accountRef, { hannahBank: next }, { mergeFields: ['hannahBank'] });
  });
}

function renderSuggestions() {
  const input = entryFields.label;
  const query = input.value.trim().toLowerCase();
  const previous = entries.slice().sort((a, b) => b.created - a.created).map(row => row.label);
  const labels = [...new Set([...defaultLabels, ...recentLabels, ...previous])]
    .filter(label => defaultLabels.includes(label) || label.toLowerCase().includes(query)).slice(0, 7);
  $('suggestions').replaceChildren(...labels.map(label => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.onclick = () => { input.value = label; input.focus(); renderSuggestions(); };
    return button;
  }));
}
entryFields.label.addEventListener('input', renderSuggestions);

function openEntry(row) {
  if (!ref || (row && (!canEdit || !editMode))) return;
  editing = row || null;
  form.reset();
  $('entry-heading').textContent = row ? '修改紀錄' : '新增一筆';
  $('save-entry').textContent = row ? '確認送出' : '儲存';
  if (row) entryFields.kind.value = row.kind;
  entryFields.label.value = row?.label || '';
  entryFields.amount.value = row?.amount ?? '';
  entryFields.date.value = row ? row.date || '' : dateFormat.format(new Date());
  entryFields.date.required = !row?.legacyDate;
  $('old-date').hidden = !row?.legacyDate;
  $('old-date').textContent = row?.legacyDate ? '原始日期：' + row.legacyDate : '';
  $('delete').hidden = !row;
  renderSuggestions();
  form.querySelector('.message').textContent = '';
  entryDialog.showModal();
}

async function changeEntry(remove = false) {
  const previous = editing;
  if (writing || !ref || ((previous || remove) && (!canEdit || !editMode))) return;
  const row = {
    id: previous?.id || crypto.randomUUID(),
    kind: entryFields.kind.value,
    label: entryFields.label.value.trim(),
    amount: Number(entryFields.amount.value),
    date: entryFields.date.value,
    created: previous?.created ?? Date.now()
  };
  if (!row.date && previous?.legacyDate) row.legacyDate = previous.legacyDate;
  if (!remove && (!row.label || !Number.isInteger(row.amount) || row.amount < 1)) {
    form.querySelector('.message').textContent = '請填寫項目與有效金額。';
    return;
  }
  const active = session;
  const controls = Array.from(form.querySelectorAll('button'));
  setWriting(true);
  controls.forEach(button => { button.disabled = true; });
  try {
    await save(current => {
      if (previous && !current.entries.some(entry => entry.id === row.id)) throw new Error('這筆紀錄已移除，請重新整理。');
      const next = current.entries.filter(entry => entry.id !== row.id);
      if (!remove) next.push(row);
      const history = current.recentLabels || [];
      const recent = remove ? history : [row.label, ...history.filter(label => label !== row.label)].slice(0, 30);
      return { ...current, entries: next, recentLabels: recent };
    });
    if (active === session) {
      entryDialog.close();
      $('notice').textContent = remove ? '紀錄已刪除。' : '已儲存。';
    }
  } catch (error) {
    if (active === session) form.querySelector('.message').textContent = error.message || '儲存失敗，請再試一次。';
  } finally {
    controls.forEach(button => { button.disabled = false; });
    setWriting(false);
  }
}

function setEditMode(enabled) {
  editMode = canEdit && enabled;
  const button = $('edit-mode');
  button.hidden = !canEdit;
  button.setAttribute('aria-pressed', String(editMode));
  button.textContent = editMode ? '完成編輯' : '編輯';
}
$('edit-mode').onclick = () => {
  if (!canEdit || !ref) return;
  setEditMode(!editMode);
  render();
};
$('add').onclick = () => openEntry();
form.onsubmit = event => { event.preventDefault(); changeEntry(); };
$('delete').onclick = () => {
  if (confirm('確定刪除這筆記帳紀錄？')) changeEntry(true);
};
document.querySelectorAll('[data-close]').forEach(button => {
  button.onclick = () => button.closest('dialog').close();
});

async function start() {
  const config = await fetch('../../clc-site.json').then(response => {
    if (!response.ok) throw new Error('LinFamily 設定載入失敗。');
    return response.json();
  });
  firebase.initializeApp(config.firebase);
  auth = firebase.auth();
  db = firebase.firestore();
  $('sign-in').onclick = async () => {
    const provider = new firebase.auth.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    try { await auth.signInWithPopup(provider); }
    catch (_) { gate('登入未完成，請重試或先從 LinFamily 首頁登入。', true); }
  };
  auth.onAuthStateChanged(user => {
    const email = user?.emailVerified && user.email ? user.email.toLowerCase() : '';
    signedEmail = email;
    canEdit = SUPERUSERS.includes(email);
    setEditMode(false);
    watchLedger(email);
  });
}
function isOldTestPrize(row) {
  return row.label === 'Prize for Test' && (row.legacyDate || /^[a-f0-9]{64}-[0-9]+$/.test(row.id));
}
function renameOldTestPrizes(bank) {
  if (!bank.entries.some(isOldTestPrize)) return;
  return {
    ...bank,
    entries: bank.entries.map(row => isOldTestPrize(row) ? { ...row, label: '獎學金' } : row)
  };
}
// The shared document is the sole writable ledger. Copy the entire legacy
// bank once, transactionally; never copy a different account or overwrite it.
async function initializeFamilyLedger(db, sharedRef) {
  return db.runTransaction(async tx => {
    const shared = await tx.get(sharedRef);
    if (shared.exists) return;
    const legacy = await tx.get(db.collection('linfamily_desktops').doc(LEGACY_OWNER));
    const bank = legacy.data()?.hannahBank;
    if (!bank || !Array.isArray(bank.entries)) throw new Error('找不到原始帳本，未建立空白帳本。');
    tx.set(sharedRef, { hannahBank: bank });
  });
}
async function initializeIsaacLedger(db, sharedRef) {
  return db.runTransaction(async tx => {
    const shared = await tx.get(sharedRef);
    if (!shared.exists) tx.set(sharedRef, { hannahBank: { entries: [], recentLabels: [] } });
  });
}
function watchLedger(email) {
  const active = ++session;
  const bankKey = selectedBank;
  unsubscribe?.();
  ref = null;
  entries = [];
  recentLabels = [];
  editing = null;
  entryDialog.close();
  $('entries').replaceChildren();
  $('notice').textContent = '';
  if (!email) {
    gate('使用 LinFamily 的 Google 帳號登入，就能開啟帳本。', true);
    return;
  }
  gate('正在讀取帳本…');
  const accountRef = db.collection('hannah_bank').doc(BANKS[bankKey].doc);
  let renamingOldPrizes = false, initializing = false;
  // Wait for server authorization before showing a cached family ledger.
  unsubscribe = accountRef.onSnapshot({ includeMetadataChanges: true }, snap => {
    if (active !== session || snap.metadata.fromCache) return;
    if (!snap.exists) {
      ref = null;
      if (bankKey === 'hannah' && !canEdit) { gate('家庭共用帳本尚未初始化，請家長先開啟一次 Hannah Bank。'); return; }
      if (initializing) return;
      initializing = true;
      gate(bankKey === 'hannah' ? '正在移轉原始帳本…' : '正在建立 Isaac 的新帳本…');
      (bankKey === 'hannah' ? initializeFamilyLedger(db, accountRef) : initializeIsaacLedger(db, accountRef)).catch(error => {
        if (active === session) gate(error.message || '帳本移轉未完成，請重新整理。');
      }).finally(() => { initializing = false; });
      return;
    }
    const bank = snap.data()?.hannahBank;
    if (!bank || !Array.isArray(bank.entries)) {
      ref = null;
      gate('共用帳本資料異常，已停止寫入，請聯絡家長。');
      return;
    }
    ref = accountRef;
    $('add').disabled = false;
    entries = bank.entries;
    recentLabels = bank.recentLabels || [];
    if (bankKey === 'hannah' && canEdit && !renamingOldPrizes && entries.some(isOldTestPrize)) {
      renamingOldPrizes = true;
      save(renameOldTestPrizes).catch(() => {
        if (active === session) $('notice').textContent = '舊帳名稱同步未完成，重新開啟帳本時會重試。';
      }).finally(() => { renamingOldPrizes = false; });
    }
    render();
    $('gate').hidden = true;
    $('ledger').hidden = false;
  }, async error => {
    if (active !== session) return;
    ref = null;
    entryDialog.close();
    // Staged rollout: if new rules are not deployed yet, an authorized superuser
    // can still see the original ledger, but cannot fork it with old-path writes.
    if (bankKey === 'hannah' && canEdit && error?.code === 'permission-denied') {
      try {
        const old = await db.collection('linfamily_desktops').doc(LEGACY_OWNER).get({ source: 'server' });
        const bank = old.data()?.hannahBank;
        if (active !== session) return;
        if (bank && Array.isArray(bank.entries)) {
          entries = bank.entries; recentLabels = bank.recentLabels || [];
          setEditMode(false); $('edit-mode').hidden = true; $('add').disabled = true;
          render(); $('gate').hidden = true; $('ledger').hidden = false;
          $('notice').textContent = '原始帳本（唯讀）：共用資料庫權限尚未啟用，請勿使用舊版記帳。';
          return;
        }
      } catch (_) {}
    }
    if (active === session) gate(bankKey === 'isaac' ? '無法開啟 Isaac Bank。請確認 LinFamily 登入權限及 Isaac 帳本規則已啟用。' : '無法開啟共用帳本。請確認 LinFamily 權限及家庭帳本規則已啟用。', true);
  });
}
if (document.readyState === 'loading') await new Promise(resolve => document.addEventListener('DOMContentLoaded', resolve, { once: true }));
start().catch(() => gate('LinFamily 連線未完成，請重新整理。'));
