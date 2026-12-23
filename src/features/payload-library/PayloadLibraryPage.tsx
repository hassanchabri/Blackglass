import { useEffect, useMemo, useState } from 'react';
import { BookOpen, Search, ShieldCheck } from 'lucide-react';
import { getPayloadEntry, listPayloadEntries } from './payload-library.service';

type Entry = { id: string; category: string; name: string; tier: string; risk: string; vulnerability: string };
type Detail = Entry & { technical_explanation?: string; detection_methods?: string; prevention?: string; how_it_works?: string | null; authorized_testing_instructions?: string | null; expected_results?: string | null; educational_example?: string | null; locked: boolean };

function readFavorites(): string[] {
  try { const value: unknown = JSON.parse(localStorage.getItem('blackglass-payload-favorites') || '[]'); return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []; }
  catch { return []; }
}

export default function PayloadLibraryPage() {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [selected, setSelected] = useState<Detail | null>(null);
  const [favorites, setFavorites] = useState<string[]>(readFavorites);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    listPayloadEntries().then(data => { if (active) setEntries((data ?? []) as Entry[]); })
      .catch(reason => { if (active) setError(reason instanceof Error ? reason.message : 'Unable to load the library.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => { try { localStorage.setItem('blackglass-payload-favorites', JSON.stringify(favorites)); } catch { /* Favorites remain available for this session. */ } }, [favorites]);
  const categories = useMemo(() => ['all', ...(favorites.length ? ['favorites'] : []), ...new Set(entries.map(item => item.category))], [entries, favorites]);
  const filtered = entries.filter(item => (category === 'all' || (category === 'favorites' ? favorites.includes(item.id) : item.category === category)) && (item.name + ' ' + item.vulnerability).toLowerCase().includes(query.toLowerCase()));
  function toggleFavorite(id: string) { setFavorites(current => current.includes(id) ? current.filter(value => value !== id) : [...current, id]); }

  async function openEntry(id: string) {
    setError('');
    try { setSelected(await getPayloadEntry(id) as Detail | null); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Unable to load entry.'); }
  }

  return (
    <section className="page-section">
      <div className="section-heading"><div><span className="eyebrow">REFERENCE</span><h2>Security knowledge library</h2></div><span className="muted-label">{entries.length} entries</span></div>
      <div className="surface migration-warning"><BookOpen size={18} /><div><strong>Educational reference only</strong><p>Entries explain vulnerability classes, detection and prevention. Examples are displayed as text and are never executed by BLACKGLASS.</p></div></div>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="library-layout">
        <div className="surface library-browser">
          <div className="library-search"><Search size={15} /><input aria-label="Search library" placeholder="Search vulnerabilities…" value={query} onChange={e => setQuery(e.target.value)} /></div>
          <div className="library-categories">{categories.map(item => <button type="button" key={item} className={category === item ? 'category-chip selected' : 'category-chip'} onClick={() => setCategory(item)}>{item}</button>)}</div>
          {loading && <p className="activity-empty">Loading library…</p>}
          {!loading && filtered.map(item => <button type="button" className="library-entry" key={item.id} onClick={() => void openEntry(item.id)}><span><strong>{item.name}</strong><small>{item.category} · {item.risk}</small></span><span className="library-tier">{item.tier}</span></button>)}
          {!loading && !filtered.length && <p className="activity-empty">No entries match your search.</p>}
        </div>
        <article className="surface library-detail">
          {!selected && <div className="empty-state"><ShieldCheck size={25} /><h3>Select a reference entry</h3><p>Choose a vulnerability to read its explanation, detection methods and prevention guidance.</p></div>}
          {selected && <><span className="eyebrow">{selected.category} / {selected.risk}</span><h3>{selected.name}</h3><button className="secondary-button favorite-button" type="button" onClick={() => toggleFavorite(selected.id)}>{favorites.includes(selected.id) ? "Remove from favourites" : "Add to favourites"}</button><p>{selected.vulnerability}</p>
            <DetailBlock title="Technical explanation" value={selected.technical_explanation} />
            <DetailBlock title="How it works" value={selected.locked ? 'This section is included with the premium reference tier.' : selected.how_it_works} />
            <DetailBlock title="Authorized testing guidance" value={selected.locked ? 'This section is included with the premium reference tier.' : selected.authorized_testing_instructions} />
            <DetailBlock title="Expected results" value={selected.locked ? 'This section is included with the premium reference tier.' : selected.expected_results} />
            <DetailBlock title="Detection methods" value={selected.detection_methods} />
            <DetailBlock title="Prevention" value={selected.prevention} />
            {!selected.locked && selected.educational_example && <section className="detail-block"><h4>Educational example</h4><pre>{selected.educational_example}</pre></section>}
          </>}
        </article>
      </div>
    </section>
  );
}

function DetailBlock({ title, value }: { title: string; value?: string | null }) {
  if (!value) return null;
  return <section className="detail-block"><h4>{title}</h4><p>{value}</p></section>;
}
