import React, { useState } from 'react';
import { Send, Trash2 } from 'lucide-react';
import type { AlertEvent, AlertSeverity } from '../../types/hydro';

interface AlertLogPanelProps {
  alerts: AlertEvent[];
  onClear: () => void;
}

const SEVERITY_STYLE: Record<AlertSeverity, { label: string; color: string; symbol: string }> = {
  critical: { label: 'Critical', color: 'text-[#B91C1C]', symbol: '▲' },
  warning: { label: 'Warning', color: 'text-[#B45309]', symbol: '●' },
  info: { label: 'Event', color: 'text-[#0369A1]', symbol: '○' },
  resolved: { label: 'Resolved', color: 'text-[#0F766E]', symbol: '✓' },
};

export const AlertLogPanel: React.FC<AlertLogPanelProps> = ({ alerts, onClear }) => {
  const [filter, setFilter] = useState<'all' | AlertSeverity>('all');

  const visible = filter === 'all' ? alerts : alerts.filter((a) => a.severity === filter);
  const telegramPreview = alerts.find((a) => a.telegramSent) ?? alerts[0];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
      {/* Structured Event Log */}
      <div className="lg:col-span-2 bg-white border border-[#DCE2DF] rounded-xl p-5 flex flex-col">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E6ECE9]">
          <div>
            <h3 className="text-base font-semibold text-[#15201B]">Alert &amp; Safety Event Log</h3>
            <p className="text-xs text-[#5B6B63] mt-0.5">
              {alerts.length} recorded events · Dry-run, moisture threshold, and sensor faults
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <div className="inline-flex items-center gap-0.5 p-0.5 bg-[#EDF1EE] rounded-lg">
              {(['all', 'critical', 'warning', 'resolved'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFilter(f)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md capitalize transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    filter === f
                      ? 'bg-white text-[#15201B] shadow-xs'
                      : 'text-[#5B6B63] hover:text-[#15201B]'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={onClear}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#5B6B63] hover:text-[#B91C1C] border border-[#DCE2DF] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear</span>
            </button>
          </div>
        </div>

        <div className="divide-y divide-[#EEF2F0] max-h-[300px] overflow-y-auto mt-1">
          {visible.length === 0 ? (
            <p className="py-10 text-center text-sm text-[#63746B]">
              No matching events in this filter.
            </p>
          ) : (
            visible.map((alert) => {
              const style = SEVERITY_STYLE[alert.severity];
              return (
                <div key={alert.id} className="py-3 flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs">
                      <span className={`font-semibold ${style.color}`}>
                        {style.symbol} {style.label}
                      </span>
                      <span className="text-[#8FA098]" aria-hidden="true">·</span>
                      <span className="font-semibold text-[#15201B]">{alert.title}</span>
                      {alert.telegramSent && (
                        <>
                          <span className="text-[#8FA098]" aria-hidden="true">·</span>
                          <span className="text-[#0284C7]">Telegram queued</span>
                        </>
                      )}
                    </div>
                    <p className="text-xs text-[#4B5A53] mt-1 leading-relaxed">{alert.message}</p>
                  </div>
                  <span className="text-[11px] font-mono tabular-nums text-[#63746B] whitespace-nowrap shrink-0">
                    {alert.timeStr}
                  </span>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Telegram Notification Preview Card */}
      <div className="bg-white border border-[#DCE2DF] rounded-xl p-5 flex flex-col">
        <div className="flex items-center gap-2 pb-3 border-b border-[#E6ECE9]">
          <Send className="w-4 h-4 text-[#0284C7]" strokeWidth={1.75} />
          <h3 className="text-sm font-semibold text-[#15201B]">Telegram Bot Preview</h3>
        </div>
        <p className="text-xs text-[#5B6B63] mt-2">
          Formatted outbound webhook payload for remote mobile alerts.
        </p>

        <div className="mt-4 rounded-xl bg-[#EDF4F8] p-4 border border-[#D4E4ED] flex-1 flex flex-col justify-between">
          {telegramPreview ? (
            <div>
              <div className="flex items-center justify-between text-[11px] text-[#456275] font-mono">
                <span>@HydroSproutBot</span>
                <span className="tabular-nums">{telegramPreview.timeStr}</span>
              </div>
              <p className="text-xs font-semibold text-[#102A3A] mt-2">
                {telegramPreview.title}
              </p>
              <p className="text-xs text-[#2B4657] leading-relaxed mt-1">
                {telegramPreview.message}
              </p>
            </div>
          ) : (
            <p className="text-xs text-[#456275]">No notifications dispatched yet.</p>
          )}
          <div className="pt-3 mt-4 border-t border-[#D4E4ED] text-[11px] text-[#456275] font-mono">
            POST /bot&lt;TOKEN&gt;/sendMessage
          </div>
        </div>
      </div>
    </div>
  );
};
