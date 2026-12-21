import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { History, RefreshCw, Search } from 'lucide-react';
import type { AuditLogEntry } from '../types/dairy';
import { resolveApiUrl } from '../utils/wpConfig';

interface CpanelAuditLogPanelProps {
  buildHeaders: (extra?: Record<string, string>) => Record<string, string>;
  onError: (msg: string) => void;
}

export function CpanelAuditLogPanel({
  buildHeaders,
  onError,
}: CpanelAuditLogPanelProps) {
  const [entries, setEntries] = useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState('');

  const fetchLog = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(resolveApiUrl('/api/admin/audit-log'), {
        headers: buildHeaders(),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        entries?: AuditLogEntry[];
        error?: string;
      };
      if (!res.ok) {
        onError(json.error || 'Unable to load admin audit log.');
        return;
      }
      setEntries(Array.isArray(json.entries) ? json.entries : []);
    } catch {
      onError('Network error while loading audit log.');
    } finally {
      setLoading(false);
    }
  }, [buildHeaders, onError]);

  useEffect(() => {
    void fetchLog();
  }, [fetchLog]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return entries;
    return entries.filter((e) =>
      `${e.actor} ${e.action} ${e.target} ${e.summary}`.toLowerCase().includes(q)
    );
  }, [entries, query]);

  return (
    <div className="bg-white border border-[#c3e8fb] rounded-2xl shadow-sm p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#eef8fe] border border-[#c3e8fb] text-[#0a74b5] flex items-center justify-center">
            <History className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-[#0d2433]">Admin Activity &amp; Audit Log</h2>
            <p className="text-xs text-[#0d2433]/65">
              Tracks price edits, content updates, credential changes (redacted), status updates, and deleted records.
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={() => void fetchLog()}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#eef8fe] hover:bg-[#dff1fb] border border-[#c3e8fb] px-3.5 py-2 text-xs font-bold text-[#0d2433] cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-[#0a74b5] ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-[#0a74b5] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Filter by action, user, order #, or summary..."
          className="w-full rounded-xl border border-[#c3e8fb] bg-[#f7fbff] pl-9 pr-3 py-2 text-xs text-[#0d2433]"
        />
      </div>

      {filtered.length === 0 ? (
        <p className="py-8 text-center text-xs text-[#0d2433]/65">
          {loading ? 'Loading activity log...' : 'No audit log entries recorded yet.'}
        </p>
      ) : (
        <div className="overflow-x-auto border border-[#eef8fe] rounded-xl">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#eef8fe] text-[#0d2433] font-bold border-b border-[#c3e8fb]">
              <tr>
                <th className="p-3 whitespace-nowrap">Time</th>
                <th className="p-3 whitespace-nowrap">Admin</th>
                <th className="p-3 whitespace-nowrap">Action</th>
                <th className="p-3 whitespace-nowrap">Target</th>
                <th className="p-3">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eef8fe]">
              {filtered.map((entry) => (
                <tr key={entry.id} className="hover:bg-[#f7fbff]">
                  <td className="p-3 text-[#0d2433]/70 whitespace-nowrap tabular-nums">
                    {new Date(entry.at).toLocaleString('en-KE', {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    })}
                  </td>
                  <td className="p-3 font-semibold text-[#0d2433] whitespace-nowrap">
                    {entry.actor}
                  </td>
                  <td className="p-3 whitespace-nowrap">
                    <span className="rounded bg-[#eef8fe] px-2 py-0.5 text-[10px] font-bold uppercase text-[#0a74b5]">
                      {entry.action.replace(/_/g, ' ')}
                    </span>
                  </td>
                  <td className="p-3 font-mono text-[11px] text-[#0d2433]/80 whitespace-nowrap">
                    {entry.target}
                  </td>
                  <td className="p-3 text-[#0d2433]/85">{entry.summary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
