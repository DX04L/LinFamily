/* CLC Cell Editor v1 — UI only. Native textarea, bounded height, local text history.
 * The caller owns cell identity, permissions, preview, persistence and table undo.
 */
(function (root) {
  'use strict';
  function mount(host, opts = {}) {
    const maxRows = Math.max(1, Math.min(10, Number(opts.maxRows) || 3));
    const bar = document.createElement('div');
    bar.className = 'clc-cell-editor'; bar.hidden = true;
    bar.innerHTML = '<span class="cce-label"></span><textarea rows="1" aria-label="編輯格子" spellcheck="false"></textarea><div class="cce-actions"><button type="button" data-action="undo" aria-label="復原" title="復原">↶</button><button type="button" data-action="redo" aria-label="重做" title="重做">↷</button><button type="button" data-action="done" class="cce-done">完成</button></div>';
    bar.style.setProperty('--cce-max-rows', String(maxRows));
    host.append(bar);
    const field = bar.querySelector('textarea'), label = bar.querySelector('.cce-label');
    let session = null, history = [], index = 0, composing = false, closing = false;
    const nativeGrow = typeof CSS !== 'undefined' && CSS.supports('field-sizing','content');
    const read = () => ({value:field.value, start:field.selectionStart, end:field.selectionEnd});
    function size() {
      if (!session || session.inline) return;
      if (nativeGrow) { opts.onResize?.(); return; }
      const scroll = field.scrollTop;
      const atEnd = field.selectionEnd === field.value.length;
      const cs = getComputedStyle(field), line = parseFloat(cs.lineHeight) || 22;
      const extra = ['paddingTop','paddingBottom','borderTopWidth','borderBottomWidth'].reduce((n,k)=>n+(parseFloat(cs[k])||0),0);
      field.style.height = '0px';
      field.style.height = Math.ceil(Math.max(line+extra, Math.min(field.scrollHeight + (parseFloat(cs.borderTopWidth)||0) + (parseFloat(cs.borderBottomWidth)||0), line*maxRows+extra)))+'px';
      field.scrollTop = atEnd ? field.scrollHeight : scroll;
      opts.onResize?.();
    }
    function preview() { if (session && !session.inline) session.onPreview?.(field.value); size(); }
    function remember(type) {
      if (composing || !session || session.inline) return;
      const state = read();
      if (type === 'historyUndo' || type === 'historyRedo') {
        const next = index + (type === 'historyUndo' ? -1 : 1);
        if (history[next]?.value === state.value) { index=next; return; }
      }
      if (history[index]?.value === state.value) return;
      history.splice(index+1); history.push(state);
      if (history.length > 100) history.shift();
      index = history.length-1;
    }
    function focus() {
      if (!session || session.inline) return;
      try { field.focus({preventScroll:true}); } catch (_) { field.focus(); }
    }
    function close(commit = true) {
      if (!session || closing) return;
      closing = true;
      const s = session;
      // Finish the native IME before taking the final text snapshot.
      if (!s.inline && document.activeElement === field) field.blur();
      const value = field.value;
      session = null; composing = false; history=[]; index=0;
      bar.hidden = true;
      try {
        if (s.inline) s.onClose?.(commit);
        else if (commit) s.onCommit?.(value);
        else s.onCancel?.();
      } finally { closing = false; opts.onResize?.(); }
    }
    function open(config) {
      if (session) close();
      session = config; composing=false; bar.hidden=false;
      label.textContent = config.label || '編輯'; label.title=label.textContent;
      field.setAttribute('aria-label', label.textContent+'：編輯內容');
      field.hidden = !!config.inline;
      if (!config.inline) {
        field.value = String(config.value ?? '');
        field.setSelectionRange(field.value.length, field.value.length);
        history=[read()]; index=0; size(); focus();
      } else opts.onResize?.();
    }
    function action(name) {
      if (!session) return;
      if (name === 'done') { close(); return; }
      if (composing) return;
      if (session.inline) { session.onAction?.(name); return; }
      const next = index + (name === 'undo' ? -1 : 1);
      if (next < 0 || next >= history.length) {
        const boundary=session.onBoundary;
        if (boundary && (name === 'undo' || history.length === 1)) { close(); boundary(name); }
        return;
      }
      index=next;
      const state=history[index]; field.value=state.value;
      field.setSelectionRange(state.start,state.end); preview(); focus();
    }
    field.addEventListener('input', e => { preview(); if (!e.isComposing) remember(e.inputType); });
    field.addEventListener('compositionstart', () => { composing=true; });
    field.addEventListener('compositionend', () => { composing=false; preview(); remember(); });
    field.addEventListener('keydown', e => {
      if (e.isComposing || composing) return;
      if (e.key === 'Escape') { e.preventDefault(); close(); }
      else if ((e.ctrlKey || e.metaKey) && !e.altKey && /^[zy]$/i.test(e.key)) {
        e.preventDefault(); action(e.key.toLowerCase()==='y'||e.shiftKey?'redo':'undo');
      }
    });
    // Prevent only toolbar buttons from taking the textarea's native selection.
    bar.addEventListener('pointerdown', e => { if(e.target.closest('button')) e.preventDefault(); });
    bar.addEventListener('mousedown', e => { if(e.target.closest('button')) e.preventDefault(); });
    bar.addEventListener('click', e => { const b=e.target.closest('button[data-action]'); if(b) action(b.dataset.action); });
    if (typeof ResizeObserver !== 'undefined') {
      let width=0;
      new ResizeObserver(entries => { const w=entries[0].contentRect.width; if(w!==width){width=w;size();} }).observe(host);
    }
    return Object.freeze({open,close,focus,contains:el=>bar.contains(el),active:()=>!!session,field});
  }
  root.CLCCellEditor=Object.freeze({version:1,mount});
})(window);
