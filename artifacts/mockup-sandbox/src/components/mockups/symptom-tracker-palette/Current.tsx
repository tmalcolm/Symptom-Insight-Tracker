import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Activity, Check, CircleHelp, Download, Heart, LockKeyhole, MoreHorizontal, Pencil, Plus, ShieldCheck, Sparkles, Trash2, Upload } from 'lucide-react';
import './_group.css';

type Collection = { id: string; name: string; createdAt: string; itemIds: string[] };
type TrackedItem = { id: string; name: string; collectionId: string; createdAt: string };
type Rating = { id: string; itemId: string; value: number; timestamp: string };
type Data = { version: 1; collections: Collection[]; items: TrackedItem[]; ratings: Rating[] };
type Range = 'Today' | 'Week' | 'Month' | 'Quarter' | 'Year';
const STORAGE_KEY = 'simple-symptom-tracker:v1';
const ranges: Range[] = ['Today', 'Week', 'Month', 'Quarter', 'Year'];
const sampleData = (): Data => {
  const timestamp = (daysAgo: number, hour: number) => {
    const date = new Date();
    date.setDate(date.getDate() - daysAgo);
    date.setHours(hour, 20, 0, 0);
    return date.toISOString();
  };
  const collection: Collection = { id: 'demo-collection', name: 'Moods & energy', createdAt: timestamp(6, 9), itemIds: ['demo-energy', 'demo-mood', 'demo-sleep'] };
  const items: TrackedItem[] = [
    { id: 'demo-energy', name: 'Energy', collectionId: collection.id, createdAt: timestamp(6, 9) },
    { id: 'demo-mood', name: 'Mood', collectionId: collection.id, createdAt: timestamp(5, 9) },
    { id: 'demo-sleep', name: 'Restfulness', collectionId: collection.id, createdAt: timestamp(4, 9) },
  ];
  const ratings: Rating[] = [
    { id: 'demo-rating-1', itemId: 'demo-energy', value: 58, timestamp: timestamp(6, 9) },
    { id: 'demo-rating-2', itemId: 'demo-energy', value: 68, timestamp: timestamp(5, 10) },
    { id: 'demo-rating-3', itemId: 'demo-energy', value: 72, timestamp: timestamp(4, 10) },
    { id: 'demo-rating-4', itemId: 'demo-energy', value: 54, timestamp: timestamp(3, 8) },
    { id: 'demo-rating-5', itemId: 'demo-energy', value: 63, timestamp: timestamp(2, 11) },
    { id: 'demo-rating-6', itemId: 'demo-energy', value: 70, timestamp: timestamp(2, 17) },
    { id: 'demo-rating-7', itemId: 'demo-energy', value: 62, timestamp: timestamp(1, 10) },
    { id: 'demo-rating-8', itemId: 'demo-energy', value: 48, timestamp: timestamp(0, 9) },
    { id: 'demo-rating-9', itemId: 'demo-energy', value: 66, timestamp: timestamp(0, 16) },
    { id: 'demo-rating-10', itemId: 'demo-mood', value: 74, timestamp: timestamp(1, 12) },
    { id: 'demo-rating-11', itemId: 'demo-sleep', value: 61, timestamp: timestamp(0, 8) },
  ];
  return { version: 1, collections: [collection], items, ratings };
};
const uid = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
const validData = (value: unknown): value is Data => {
  if (!value || typeof value !== 'object') return false;
  const d = value as Partial<Data>;
  if (d.version !== 1 || !Array.isArray(d.collections) || !Array.isArray(d.items) || !Array.isArray(d.ratings)) return false;
  const strings = (o: any, keys: string[]) => o && keys.every((k) => typeof o[k] === 'string');
  const collections = d.collections;
  const items = d.items;
  const ratings = d.ratings;
  const unique = (xs: string[]) => new Set(xs).size === xs.length;
  if (!collections.every((c) => strings(c, ['id', 'name', 'createdAt']) && c.name.trim().length > 0 && !Number.isNaN(Date.parse(c.createdAt)) && Array.isArray(c.itemIds) && c.itemIds.every((id) => typeof id === 'string') && unique(c.itemIds))) return false;
  if (!items.every((i) => strings(i, ['id', 'name', 'collectionId', 'createdAt']) && i.name.trim().length > 0 && !Number.isNaN(Date.parse(i.createdAt)) && collections.some((c) => c.id === i.collectionId) && collections.find((c) => c.id === i.collectionId)?.itemIds.includes(i.id))) return false;
  return ratings.every((r) => strings(r, ['id', 'itemId', 'timestamp']) && items.some((i) => i.id === r.itemId) && Number.isInteger(r.value) && r.value >= 0 && r.value <= 100 && !Number.isNaN(Date.parse(r.timestamp))) &&
    unique([...collections.map((c) => c.id), ...items.map((i) => i.id), ...ratings.map((r) => r.id)]);
};
function loadData(): Data {
  try { const saved = localStorage.getItem(STORAGE_KEY); if (!saved) return sampleData(); const parsed = JSON.parse(saved); return validData(parsed) && parsed.collections.length ? parsed : sampleData(); } catch { return sampleData(); }
}
const formatDate = (date: Date, options: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' }) =>
  new Intl.DateTimeFormat(undefined, options).format(date);
const dateTimeLocal = (value: string) => {
  const d = new Date(value); const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
function App() {
  const [data, setData] = useState<Data>(loadData);
  const [selectedCollectionId, setSelectedCollectionId] = useState('');
  const [selectedItemId, setSelectedItemId] = useState('');
  const [range, setRange] = useState<Range>('Week');
  const [itemName, setItemName] = useState('');
  const [newItemName, setNewItemName] = useState('');
  const [newItemRating, setNewItemRating] = useState('50');
  const [addItemOpen, setAddItemOpen] = useState(false);
  const [ratingValue, setRatingValue] = useState('50');
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [dialog, setDialog] = useState<null | { kind: 'collection'; mode: 'new' | 'rename'; id?: string } | { kind: 'item'; id: string } | { kind: 'rating'; id: string } | { kind: 'confirm-import'; payload: Data }>(null);
  const [draft, setDraft] = useState('');
  const [editValue, setEditValue] = useState('');
  const [editTime, setEditTime] = useState('');
  const [toast, setToast] = useState('');
  const importInput = useRef<HTMLInputElement>(null);
  const currentCollection = data.collections.find((c) => c.id === selectedCollectionId) || data.collections[0];
  const collectionItems = data.items.filter((i) => i.collectionId === currentCollection?.id);
  const selectedItem = collectionItems.find((i) => i.id === selectedItemId) || collectionItems[0];

  useEffect(() => { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); }, [data]);
  useEffect(() => {
    if (!selectedCollectionId && data.collections.length) setSelectedCollectionId(data.collections[0].id);
    if (selectedCollectionId && !data.collections.some((c) => c.id === selectedCollectionId)) setSelectedCollectionId(data.collections[0]?.id || '');
  }, [data.collections, selectedCollectionId]);
  useEffect(() => {
    if (selectedItemId && !collectionItems.some((i) => i.id === selectedItemId)) setSelectedItemId(collectionItems[0]?.id || '');
    if (!selectedItemId && collectionItems.length) setSelectedItemId(collectionItems[0].id);
  }, [collectionItems, selectedItemId]);
  useEffect(() => { if (!toast) return; const id = window.setTimeout(() => setToast(''), 2800); return () => clearTimeout(id); }, [toast]);

  const allNames = useMemo(() => [...new Set(data.items.map((i) => i.name))].sort((a, b) => a.localeCompare(b)), [data.items]);
  const suggestions = allNames.filter((name) => name.toLowerCase().includes(itemName.trim().toLowerCase()) && name.toLowerCase() !== itemName.trim().toLowerCase()).slice(0, 5);
  const itemRatings = data.ratings.filter((r) => r.itemId === selectedItem?.id).sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp));

  const addCollection = (e: FormEvent) => {
    e.preventDefault(); const name = draft.trim(); if (!name) return;
    if (dialog?.kind === 'collection' && dialog.mode === 'rename' && dialog.id) {
      setData((d) => ({ ...d, collections: d.collections.map((c) => c.id === dialog.id ? { ...c, name } : c) }));
      setToast('Collection renamed');
    } else {
      const c: Collection = { id: uid(), name, createdAt: new Date().toISOString(), itemIds: [] };
      setData((d) => ({ ...d, collections: [...d.collections, c] })); setSelectedCollectionId(c.id); setSelectedItemId(''); setToast('Collection created');
    }
    setDialog(null); setDraft('');
  };
  const deleteCollection = (c: Collection) => {
    if (!window.confirm(`Delete “${c.name}” and all of its items and entries? This cannot be undone.`)) return;
    const itemIds = new Set(data.items.filter((i) => i.collectionId === c.id).map((i) => i.id));
    setData((d) => ({ ...d, collections: d.collections.filter((x) => x.id !== c.id), items: d.items.filter((i) => i.collectionId !== c.id), ratings: d.ratings.filter((r) => !itemIds.has(r.itemId)) }));
    setToast('Collection deleted');
  };
  const addItem = (e: FormEvent) => {
    e.preventDefault(); if (!currentCollection || !itemName.trim()) return;
    const existing = collectionItems.find((i) => i.name.toLocaleLowerCase() === itemName.trim().toLocaleLowerCase());
    if (existing) { setSelectedItemId(existing.id); setItemName(''); setToast('That item is already in this collection'); return; }
    const item: TrackedItem = { id: uid(), name: itemName.trim(), collectionId: currentCollection.id, createdAt: new Date().toISOString() };
    const rating: Rating = { id: uid(), itemId: item.id, value: Math.max(0, Math.min(100, Number(ratingValue) || 0)), timestamp: new Date().toISOString() };
    setData((d) => ({ ...d, items: [...d.items, item], collections: d.collections.map((c) => c.id === currentCollection.id ? { ...c, itemIds: [...c.itemIds, item.id] } : c), ratings: [...d.ratings, rating] }));
    setSelectedItemId(item.id); setItemName(''); setRatingValue('50'); setSuggestionsOpen(false); setToast('First check-in saved');
  };
  const createAnotherItem = (e: FormEvent) => {
    e.preventDefault();
    const name = newItemName.trim();
    if (!currentCollection || !name) return;
    const existing = collectionItems.find((i) => i.name.toLocaleLowerCase() === name.toLocaleLowerCase());
    if (existing) {
      setSelectedItemId(existing.id);
      setNewItemName('');
      setAddItemOpen(false);
      setToast('That item is already in this collection');
      return;
    }
    const item: TrackedItem = { id: uid(), name, collectionId: currentCollection.id, createdAt: new Date().toISOString() };
    const value = Math.max(0, Math.min(100, Math.round(Number(newItemRating) || 0)));
    const rating: Rating = { id: uid(), itemId: item.id, value, timestamp: new Date().toISOString() };
    setData((d) => ({
      ...d,
      items: [...d.items, item],
      collections: d.collections.map((c) => c.id === currentCollection.id ? { ...c, itemIds: [...c.itemIds, item.id] } : c),
      ratings: [...d.ratings, rating],
    }));
    setSelectedItemId(item.id);
    setNewItemName('');
    setNewItemRating('50');
    setAddItemOpen(false);
    setToast('Item added and check-in saved');
  };
  const logRating = (e: FormEvent) => {
    e.preventDefault(); if (!selectedItem) return;
    const val = Math.max(0, Math.min(100, Math.round(Number(ratingValue) || 0)));
    const rating: Rating = { id: uid(), itemId: selectedItem.id, value: val, timestamp: new Date().toISOString() };
    setData((d) => ({ ...d, ratings: [...d.ratings, rating] })); setRatingValue('50'); setToast('Check-in saved');
  };
  const saveItemName = (e: FormEvent) => {
    e.preventDefault(); if (!dialog || dialog.kind !== 'item' || !draft.trim()) return;
    setData((d) => ({ ...d, items: d.items.map((i) => i.id === dialog.id ? { ...i, name: draft.trim() } : i) }));
    setDialog(null); setDraft(''); setToast('Item renamed');
  };
  const removeItem = (item: TrackedItem) => {
    if (!window.confirm(`Delete “${item.name}” and all its recorded entries?`)) return;
    setData((d) => ({ ...d, items: d.items.filter((i) => i.id !== item.id), collections: d.collections.map((c) => ({ ...c, itemIds: c.itemIds.filter((id) => id !== item.id) })), ratings: d.ratings.filter((r) => r.itemId !== item.id) }));
    setSelectedItemId(''); setToast('Item deleted');
  };
  const editRating = (e: FormEvent) => {
    e.preventDefault(); if (!dialog || dialog.kind !== 'rating') return;
    const value = Number(editValue); const when = new Date(editTime);
    if (!Number.isFinite(value) || value < 0 || value > 100 || Number.isNaN(when.getTime())) return;
    setData((d) => ({ ...d, ratings: d.ratings.map((r) => r.id === dialog.id ? { ...r, value: Math.round(value), timestamp: when.toISOString() } : r) }));
    setDialog(null); setToast('Entry updated');
  };
  const removeRating = (r: Rating) => {
    if (!window.confirm('Delete this recorded entry?')) return;
    setData((d) => ({ ...d, ratings: d.ratings.filter((x) => x.id !== r.id) })); setToast('Entry deleted');
  };
  const exportData = () => {
    const blob = new Blob([JSON.stringify({ format: 'simple-symptom-tracker', version: 1, exportedAt: new Date().toISOString(), data }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = `symptom-notes-${new Date().toISOString().slice(0, 10)}.json`; a.click(); URL.revokeObjectURL(url); setToast('Your private copy is ready');
  };
  const importData = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]; if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      const payload = parsed?.format === 'simple-symptom-tracker' && parsed?.version === 1 ? parsed.data : parsed;
      if (!validData(payload)) throw new Error('The file structure is not valid.');
      setDialog({ kind: 'confirm-import', payload });
    } catch { setToast('Could not import that file. Choose a valid version 1 JSON backup.'); }
    event.target.value = '';
  };
  const confirmImport = (payload: Data) => { setData(payload); setSelectedCollectionId(payload.collections[0]?.id || ''); setSelectedItemId(''); setDialog(null); setToast('Backup restored to this browser'); };

  const chartData = useMemo(() => {
    if (!selectedItem) return [];
    const now = new Date(); const start = new Date(now);
    if (range === 'Today') start.setHours(0, 0, 0, 0);
    if (range === 'Week') start.setDate(now.getDate() - 6);
    if (range === 'Month') start.setDate(now.getDate() - 29);
    if (range === 'Quarter') start.setDate(now.getDate() - 89);
    if (range === 'Year') start.setDate(now.getDate() - 364);
    start.setHours(0, 0, 0, 0);
    const filtered = data.ratings.filter((r) => r.itemId === selectedItem.id && new Date(r.timestamp) >= start && new Date(r.timestamp) <= now);
    const grouped = new Map<string, Rating[]>();
    filtered.forEach((r) => { const d = new Date(r.timestamp); const key = range === 'Today' ? d.toDateString() : d.toDateString(); grouped.set(key, [...(grouped.get(key) || []), r]); });
    return [...grouped.entries()].map(([key, records]) => ({ date: new Date(key), values: records.map((r) => r.value), count: records.length, records })).sort((a, b) => a.date.getTime() - b.date.getTime());
  }, [data.ratings, range, selectedItem]);

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand"><div className="brand-mark"><Activity size={19} strokeWidth={2.2} /></div><span className="brand-name">little by little</span></div>
        <div className="privacy-note"><LockKeyhole size={15} /><span>Private by nature · saved on this device</span></div>
      </header>
      <div className="layout">
        <aside className="sidebar" aria-label="Collections and data tools">
          <div className="side-label">Your space</div>
          <div className="collection-head"><span className="eyebrow">Collections</span><button className="icon-button" aria-label="Create collection" title="Create collection" onClick={() => { setDraft(''); setDialog({ kind: 'collection', mode: 'new' }); }}><Plus size={17} /></button></div>
          <div className="collection-list">
            {data.collections.map((c) => <button key={c.id} className={`collection-row ${c.id === currentCollection?.id ? 'active' : ''}`} onClick={() => { setSelectedCollectionId(c.id); setSelectedItemId(''); }} aria-current={c.id === currentCollection?.id ? 'page' : undefined}><span className="collection-dot" /><span>{c.name}</span><span className="collection-count">{data.items.filter((i) => i.collectionId === c.id).length}</span></button>)}
            {!data.collections.length && <button className="collection-row" onClick={() => { setDraft(''); setDialog({ kind: 'collection', mode: 'new' }); }}><span className="collection-dot" /><span>Start a collection</span><Plus size={14} /></button>}
          </div>
          {currentCollection && <div className="collection-head" style={{ marginTop: 8 }}>
            <span className="sr-only">Collection actions</span>
            <button className="side-action" onClick={() => { setDraft(currentCollection.name); setDialog({ kind: 'collection', mode: 'rename', id: currentCollection.id }); }}><Pencil size={14} /> Rename collection</button>
            <button className="icon-button" aria-label="Delete collection" title="Delete collection" onClick={() => deleteCollection(currentCollection)}><Trash2 size={15} /></button>
          </div>}
          <div className="side-divider" />
          <div className="side-actions">
            <button className="side-action" onClick={exportData}><Download size={15} /> Export a backup</button>
            <button className="side-action" onClick={() => importInput.current?.click()}><Upload size={15} /> Import a backup</button>
            <input ref={importInput} type="file" accept=".json,application/json" hidden onChange={importData} aria-label="Choose JSON backup" />
          </div>
          <div className="local-card"><strong><ShieldCheck size={16} /> Just for you</strong><p>Your notes live in this browser only. Nothing is sent to an account or a server.</p></div>
        </aside>

        <main className="main-content">
          <div className="welcome">
            <div><div className="eyebrow">A little space to notice</div><h1>How are you, really?</h1><p>Small check-ins can help you see the shape of your days.</p></div>
            <div className="date-chip">{formatDate(new Date(), { weekday: 'long', month: 'long', day: 'numeric' })}</div>
          </div>
          {!currentCollection ? <section className="panel empty-state" style={{ padding: 42 }}><div className="empty-mark"><Sparkles size={18} /></div><h3>Begin with a collection</h3><p>Make a space for the things you’d like to keep an eye on. A collection might be symptoms, energy, or anything personal.</p><button className="primary-btn" style={{ marginTop: 17 }} onClick={() => { setDraft(''); setDialog({ kind: 'collection', mode: 'new' }); }}><Plus size={15} /> Create your first collection</button></section> :
          <>
            <section className="panel log-panel">
              <div className="panel-title-row"><div><div className="eyebrow">A quick check-in</div><h2>{collectionItems.length ? 'Log how it feels' : 'Add something to notice'}</h2><p className="panel-subtitle">{collectionItems.length ? 'A number is enough. You can add context later, if you like.' : `Start your “${currentCollection.name}” collection with a personal item.`}</p></div><Heart size={21} color="#82a08c" strokeWidth={1.7} /></div>
              <form className="quick-form" onSubmit={collectionItems.length ? logRating : addItem}>
                <div className="field">
                  <label htmlFor="trackItem">{collectionItems.length ? 'Tracked item' : 'What would you like to track?'}</label>
                  {collectionItems.length ? <div className="input-wrap"><select className="control" value={selectedItem?.id || ''} onChange={(e) => setSelectedItemId(e.target.value)} aria-label="Choose tracked item">{collectionItems.map((i) => <option value={i.id} key={i.id}>{i.name}</option>)}</select></div> :
                  <div className="input-wrap"><input id="trackItem" className="control" value={itemName} onChange={(e) => { setItemName(e.target.value); setSuggestionsOpen(true); }} onFocus={() => setSuggestionsOpen(true)} onBlur={() => window.setTimeout(() => setSuggestionsOpen(false), 140)} placeholder="For example, headache or mood" autoComplete="off" aria-autocomplete="list" aria-expanded={suggestionsOpen && suggestions.length > 0} />
                    {suggestionsOpen && suggestions.length > 0 && <div role="listbox" style={{ position: 'absolute', top: 'calc(100% + 4px)', left: 0, right: 0, zIndex: 5, padding: 5, background: '#fffefa', border: '1px solid #deded3', borderRadius: 11, boxShadow: '0 8px 18px rgba(36,50,40,.1)' }}>{suggestions.map((n) => <button type="button" role="option" key={n} onMouseDown={(e) => e.preventDefault()} onClick={() => { setItemName(n); setSuggestionsOpen(false); }} style={{ border: 0, background: 'transparent', width: '100%', textAlign: 'left', padding: '9px 10px', borderRadius: 8, color: '#355c4e', fontSize: 12 }}>{n}<span style={{ float: 'right', color: '#909a90' }}>previously used</span></button>)}</div>}</div>}
                </div>
                <div className="field"><label htmlFor="rating">{collectionItems.length ? 'How strong is it?' : 'How does it feel right now?'}</label><div className="rating-entry"><input id="rating" className="control" type="number" min="0" max="100" value={ratingValue} onChange={(e) => setRatingValue(e.target.value)} aria-label="Rating from zero to one hundred" /><span className="rating-hint">0–100</span></div></div>
                <button className="primary-btn" type="submit"><Plus size={15} /> {collectionItems.length ? 'Save check-in' : 'Add & save'}</button>
              </form>
            </section>

            <section className="items-section">
              <div className="section-heading">
                <div><h2>{currentCollection.name}</h2><span>{collectionItems.length} {collectionItems.length === 1 ? 'item' : 'items'}</span></div>
                <div className="collection-tools">
                  <button className="text-tool" onClick={() => { setNewItemName(''); setAddItemOpen((open) => !open); }}><Plus size={13} /> Add item</button>
                  <button className="text-tool" onClick={() => { setDraft(''); setDialog({ kind: 'collection', mode: 'new' }); }}><Plus size={13} /> New collection</button>
                  <button className="text-tool" onClick={() => { setDraft(currentCollection.name); setDialog({ kind: 'collection', mode: 'rename', id: currentCollection.id }); }}><Pencil size={13} /> Rename</button>
                  <button className="text-tool delete-tool" onClick={() => deleteCollection(currentCollection)}><Trash2 size={13} /> Delete</button>
                </div>
              </div>
              {addItemOpen && <form className="quick-form add-item-form" onSubmit={createAnotherItem}>
                <div className="field"><label htmlFor="newTrackedItem">New tracked item</label><input id="newTrackedItem" className="control" list="previous-item-names" maxLength={60} value={newItemName} onChange={(e) => setNewItemName(e.target.value)} placeholder="For example, energy or knee mobility" autoComplete="off" /><datalist id="previous-item-names">{allNames.map((name) => <option value={name} key={name} />)}</datalist></div>
                <div className="field"><label htmlFor="newItemRating">First rating</label><div className="rating-entry"><input id="newItemRating" className="control" type="number" min="0" max="100" step="1" value={newItemRating} onChange={(e) => setNewItemRating(e.target.value)} /><span className="rating-hint">0–100</span></div></div>
                <button className="primary-btn" type="submit"><Plus size={15} /> Add & save</button>
              </form>}
              {collectionItems.length ? <div className="item-list">{collectionItems.map((item) => {
                const latest = data.ratings.filter((r) => r.itemId === item.id).sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp))[0];
                return <div key={item.id} style={{ position: 'relative' }}><button className={`item-row ${item.id === selectedItem?.id ? 'selected' : ''}`} onClick={() => setSelectedItemId(item.id)} aria-pressed={item.id === selectedItem?.id}>
                  <span className="item-symbol"><Activity size={16} /></span><span className="item-info"><strong>{item.name}</strong><small>{latest ? `Last noted ${formatDate(new Date(latest.timestamp), { month: 'short', day: 'numeric' })}` : 'No check-ins yet'} · {data.ratings.filter((r) => r.itemId === item.id).length} entries</small></span>
                  <span className="latest-value"><strong>{latest?.value ?? '—'}</strong><small>{latest ? 'out of 100' : 'not rated'}</small></span>
                  <span className="row-more" onClick={(e) => { e.stopPropagation(); setDraft(item.name); setDialog({ kind: 'item', id: item.id }); }} role="button" tabIndex={0} aria-label={`Rename ${item.name}`} onKeyDown={(e) => { if (e.key === 'Enter') { setDraft(item.name); setDialog({ kind: 'item', id: item.id }); } }}><MoreHorizontal size={19} /></span>
                </button><button className="sr-only" onClick={() => removeItem(item)}>Delete {item.name}</button></div>;
              })}</div> : <div className="empty-state"><div className="empty-mark"><Sparkles size={17} /></div><h3>A blank page, in a good way</h3><p>Add one thing you’re curious about. There’s no right amount to track and no perfect way to do it.</p></div>}
            </section>

            <section className="panel history-panel">
              <div className="history-header"><div><div className="eyebrow">Patterns, not judgments</div><h2>{selectedItem ? `${selectedItem.name} over time` : 'Your history'}</h2><p className="panel-subtitle">Each mark is one check-in; a vertical range means more than one that day.</p></div>
                <div className="range-tabs" role="group" aria-label="Chart date range">{ranges.map((r) => <button key={r} aria-pressed={range === r} onClick={() => setRange(r)}>{r}</button>)}</div>
              </div>
              {selectedItem && chartData.length ? <HistoryChart points={chartData} range={range} /> :
                <div className="empty-state" style={{ marginTop: 18 }}><div className="empty-mark"><Activity size={17} /></div><h3>{selectedItem ? 'Your first check-in will show up here' : 'Choose an item to see its story'}</h3><p>{selectedItem ? `There are no ${range.toLowerCase()} entries for ${selectedItem.name}. Your past notes remain saved; try another range.` : 'Add an item and record a check-in to begin noticing your patterns.'}</p></div>}
              <div className="history-foot"><span className="legend"><span className="legend-mark" /> Single check-in <span style={{ display: 'inline-block', height: 14, borderLeft: '3px solid #6f9b85', borderRadius: 4, marginLeft: 8 }} /> Multiple check-ins · daily range</span><span>{chartData.reduce((n, p) => n + p.count, 0)} entries in this range</span></div>
              {itemRatings.length > 0 && <div className="entry-list" aria-label="Recorded entries">
                {itemRatings.map((r) => <div className="entry-line" key={r.id}><div><strong>{r.value}<span style={{ fontSize: 10, fontWeight: 500, color: '#879188' }}> / 100</span></strong><small>{formatDate(new Date(r.timestamp), { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</small></div><div className="entry-controls"><button className="icon-button" title="Edit entry" aria-label="Edit entry" onClick={() => { setEditValue(String(r.value)); setEditTime(dateTimeLocal(r.timestamp)); setDialog({ kind: 'rating', id: r.id }); }}><Pencil size={14} /></button><button className="icon-button" title="Delete entry" aria-label="Delete entry" onClick={() => removeRating(r)}><Trash2 size={14} /></button></div></div>)}
              </div>}
            </section>
            <p className="footer-note"><CircleHelp size={12} style={{ verticalAlign: '-2px', marginRight: 5 }} />This is a personal reflection tool, not medical advice.</p>
          </>}
        </main>
      </div>
      {dialog && <div className="overlay" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) setDialog(null); }}>
        {dialog.kind === 'collection' && <form className="dialog" onSubmit={addCollection} role="dialog" aria-modal="true" aria-labelledby="dialogTitle"><h2 id="dialogTitle">{dialog.mode === 'new' ? 'A new space' : 'Rename collection'}</h2><p>Give this collection a name that feels right to you.</p><div className="field"><label htmlFor="collectionName">Collection name</label><input id="collectionName" className="control" autoFocus maxLength={48} value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="e.g. How my body feels" /></div><div className="dialog-actions"><button type="button" className="quiet-btn" onClick={() => setDialog(null)}>Cancel</button><button className="primary-btn">{dialog.mode === 'new' ? 'Create collection' : 'Save name'}</button></div></form>}
        {dialog.kind === 'item' && <form className="dialog" onSubmit={saveItemName} role="dialog" aria-modal="true" aria-labelledby="itemTitle"><h2 id="itemTitle">Item details</h2><p>Update the name, or remove this item and its saved entries.</p><div className="field"><label htmlFor="itemEdit">Item name</label><input id="itemEdit" className="control" autoFocus maxLength={60} value={draft} onChange={(e) => setDraft(e.target.value)} /></div><div className="dialog-actions" style={{ justifyContent: 'space-between' }}><button type="button" className="danger-btn" onClick={() => { const item = data.items.find((i) => i.id === dialog.id); if (item) { setDialog(null); removeItem(item); } }}><Trash2 size={14} /> Delete item</button><span style={{ display: 'flex', gap: 8 }}><button type="button" className="quiet-btn" onClick={() => setDialog(null)}>Cancel</button><button className="primary-btn">Save</button></span></div></form>}
        {dialog.kind === 'rating' && <form className="dialog" onSubmit={editRating} role="dialog" aria-modal="true" aria-labelledby="ratingTitle"><h2 id="ratingTitle">Edit check-in</h2><p>Adjust the value or the time it was recorded.</p><div className="field"><label htmlFor="editValue">Rating · 0 to 100</label><input id="editValue" className="control" type="number" min="0" max="100" value={editValue} onChange={(e) => setEditValue(e.target.value)} /></div><div className="field"><label htmlFor="editTime">Date and time</label><input id="editTime" className="control" type="datetime-local" value={editTime} onChange={(e) => setEditTime(e.target.value)} /></div><div className="dialog-actions"><button type="button" className="quiet-btn" onClick={() => setDialog(null)}>Cancel</button><button className="primary-btn"><Check size={14} /> Save changes</button></div></form>}
        {dialog.kind === 'confirm-import' && <div className="dialog" role="alertdialog" aria-modal="true" aria-labelledby="importTitle"><h2 id="importTitle">Replace this browser’s data?</h2><p>This backup contains {dialog.payload.collections.length} {dialog.payload.collections.length === 1 ? 'collection' : 'collections'}, {dialog.payload.items.length} items, and {dialog.payload.ratings.length} check-ins. Importing replaces everything currently saved here. This cannot be undone.</p><div className="dialog-actions"><button className="quiet-btn" onClick={() => setDialog(null)}>Keep current data</button><button className="primary-btn" onClick={() => confirmImport(dialog.payload)}><Upload size={14} /> Replace with backup</button></div></div>}
      </div>}
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}

type ChartPoint = { date: Date; values: number[]; count: number; records: Rating[] };
function HistoryChart({ points, range }: { points: ChartPoint[]; range: Range }) {
  const width = 720, height = 210, left = 42, right = 14, top = 12, bottom = 29;
  const chartW = width - left - right, chartH = height - top - bottom;
  const now = new Date(); const from = new Date(now);
  if (range === 'Today') from.setHours(0, 0, 0, 0);
  if (range === 'Week') from.setDate(now.getDate() - 6);
  if (range === 'Month') from.setDate(now.getDate() - 29);
  if (range === 'Quarter') from.setDate(now.getDate() - 89);
  if (range === 'Year') from.setDate(now.getDate() - 364);
  from.setHours(0, 0, 0, 0);
  const ticks = [0, 25, 50, 75, 100];
  const position = (d: Date) => range === 'Today' ? left + chartW / 2 : left + ((d.getTime() - from.getTime()) / Math.max(1, now.getTime() - from.getTime())) * chartW;
  const y = (v: number) => top + chartH * (1 - v / 100);
  const dateLabel = range === 'Today' ? 'Today' : range === 'Year' ? 'Month' : range === 'Quarter' || range === 'Month' ? 'Week' : 'Day';
  return <div className="chart-wrap"><svg className="chart-svg" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`${range} rating history. ${points.map((p) => `${formatDate(p.date)}: ${p.values.join(', ')}`).join('; ')}`}>
    {ticks.map((v) => <g key={v}><line className="chart-grid" x1={left} x2={width - right} y1={y(v)} y2={y(v)} /><text className="chart-label" x={left - 10} y={y(v) + 3} textAnchor="end">{v}</text></g>)}
    {points.map((p) => {
      const x = position(p.date), low = Math.min(...p.values), high = Math.max(...p.values), mid = y((low + high) / 2);
      const title = `${formatDate(p.date, { month: 'long', day: 'numeric' })}: ${p.count > 1 ? `${low} to ${high} (${p.count} entries)` : `${low} at ${formatDate(new Date(p.records[0].timestamp), { hour: 'numeric', minute: '2-digit' })}`}`;
      return <g key={p.date.toISOString()}><title>{title}</title>{p.count > 1 ? <line className="chart-bar" x1={x} x2={x} y1={y(high)} y2={y(low)} /> : <circle className="chart-dot" cx={x} cy={mid} r="6" />}</g>;
    })}
    {points.length > 0 && <g><text className="chart-label" x={left} y={height - 6}>{range === 'Today' ? '12 am' : formatDate(from, { month: 'short', day: 'numeric' })}</text><text className="chart-label" x={width - right} y={height - 6} textAnchor="end">{range === 'Today' ? '11 pm' : 'Today'}</text><text className="chart-label" x={left + chartW / 2} y={height - 6} textAnchor="middle">{dateLabel}</text></g>}
  </svg>
  <div className="chart-caption"><span>Less intense</span><span>More intense</span></div></div>;
}

export function Current() {
  return <App />;
}
