import { useEffect, useState } from 'react';
import { FALLBACK_CITIES } from '../data/geo';

const cache: Record<string, string[]> = {};

function readCache(uf: string): string[] | null {
  if (cache[uf]) return cache[uf];
  try {
    const stored = sessionStorage.getItem(`harmony-link:cities:${uf}`);
    if (stored) {
      const parsed = JSON.parse(stored) as string[];
      if (Array.isArray(parsed) && parsed.length) {
        cache[uf] = parsed;
        return parsed;
      }
    }
  } catch {
    // session storage may be unavailable
  }
  return null;
}

/**
 * Loads the complete official city list from IBGE, with a resilient local
 * fallback. Results are cached for the browser session to limit requests.
 */
export function useCities(uf: string) {
  const cached = uf ? readCache(uf) : null;
  const [cities, setCities] = useState<string[]>(
    uf ? cached ?? FALLBACK_CITIES[uf] ?? [] : [],
  );
  const [loading, setLoading] = useState(false);
  const [source, setSource] = useState<'ibge' | 'fallback'>(cached ? 'ibge' : 'fallback');

  useEffect(() => {
    if (!uf) {
      setCities([]);
      return;
    }
    const saved = readCache(uf);
    if (saved) {
      setCities(saved);
      setSource('ibge');
      return;
    }
    setCities(FALLBACK_CITIES[uf] ?? []);
    setSource('fallback');
    let cancelled = false;
    setLoading(true);
    fetch(`https://servicodados.ibge.gov.br/api/v1/localidades/estados/${uf}/municipios`)
      .then((response) => {
        if (!response.ok) throw new Error('IBGE unavailable');
        return response.json() as Promise<Array<{ nome: string }>>;
      })
      .then((data) => {
        if (cancelled) return;
        const names = data.map((item) => item.nome).sort((a, b) => a.localeCompare(b, 'pt-BR'));
        if (!names.length) return;
        cache[uf] = names;
        try {
          sessionStorage.setItem(`harmony-link:cities:${uf}`, JSON.stringify(names));
        } catch {
          // cache is a bonus, not a requirement
        }
        setCities(names);
        setSource('ibge');
      })
      .catch(() => {
        if (!cancelled) setSource('fallback');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [uf]);

  return { cities, loading, source };
}
