import { AuditLog } from '../../types/school';
import { formatTimestampDateTime } from '../../lib/format';

export function AuditLogsView({ logs }: { logs: AuditLog[] }) {
  return (
    <div className="bg-white border border-[#E2E7EE] rounded-xl overflow-hidden">
      <div className="px-6 py-4 border-b border-[#EDF1F6]">
        <h2 className="font-display text-base font-bold text-[#0F1F35]">
          System Audit Logs
        </h2>
        <p className="text-xs text-[#64706A]">
          Immutable record of administrative actions, financial entries, and role updates.
        </p>
      </div>
      {logs.length === 0 ? (
        <div className="p-12 text-center text-sm text-[#5B6660]">
          No audit entries logged yet.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-[#F8FAFC] border-b border-[#E8ECEA] font-semibold text-[#5B6660]">
                <th className="py-3 px-6">Time</th>
                <th className="py-3 px-3">Module</th>
                <th className="py-3 px-3">Action</th>
                <th className="py-3 px-3">Details</th>
                <th className="py-3 px-6">Actor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F4F2]">
              {logs.map((l) => (
                <tr key={l.id} className="hover:bg-[#FAFBF9]">
                  <td className="py-3 px-6 font-mono text-[#5B6660] whitespace-nowrap">
                    {formatTimestampDateTime(l.createdAt)}
                  </td>
                  <td className="py-3 px-3 font-semibold text-[#0B2A52]">{l.module}</td>
                  <td className="py-3 px-3 font-semibold text-[#0F1F35]">{l.action}</td>
                  <td className="py-3 px-3 text-[#44504A]">{l.details}</td>
                  <td className="py-3 px-6 text-[#5B6660] whitespace-nowrap">
                    {l.actorName} · {l.actorRole}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
