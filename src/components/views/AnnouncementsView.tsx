import { FormEvent, useState } from 'react';
import { Megaphone, Plus, Trash2 } from 'lucide-react';
import { Announcement, SchoolClass } from '../../types/school';
import { deleteAnnouncement, publishAnnouncement } from '../../lib/schoolService';
import { formatTimestampDateTime } from '../../lib/format';
import { Modal } from '../Modal';

interface AnnouncementsViewProps {
  announcements: Announcement[];
  classes: SchoolClass[];
  authorName: string;
  canPublish: boolean;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

export function AnnouncementsView({
  announcements,
  classes,
  authorName,
  canPublish,
  onRefresh,
  onNotify,
}: AnnouncementsViewProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    title: '',
    body: '',
    audience: 'Everyone' as Announcement['audience'],
    targetClassId: '',
  });

  const handlePublish = async (e: FormEvent) => {
    e.preventDefault();
    const cls = classes.find((c) => c.id === form.targetClassId);
    setSaving(true);
    try {
      await publishAnnouncement({
        title: form.title,
        body: form.body,
        audience: form.audience,
        targetClassId: form.audience === 'Selected Class' ? cls?.id || '' : '',
        targetClassName: form.audience === 'Selected Class' ? cls?.name || '' : '',
        authorName,
      });
      await onRefresh();
      setModalOpen(false);
      setForm({ title: '', body: '', audience: 'Everyone', targetClassId: '' });
      onNotify('Announcement published.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to publish announcement.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteAnnouncement(id);
      await onRefresh();
      onNotify('Announcement removed.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to remove.', 'error');
    }
  };

  return (
    <div className="space-y-5 max-w-4xl">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-display text-base font-bold text-[#0F1F35]">
            School Announcements
          </h2>
          <p className="text-xs text-[#64706A]">
            Official updates sent to parents, teachers, or selected classes.
          </p>
        </div>
        {canPublish && (
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0B2A52] hover:bg-[#081F3D] rounded-lg cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            New Announcement
          </button>
        )}
      </div>

      {announcements.length === 0 ? (
        <div className="bg-white border border-[#E2E7EE] rounded-xl p-12 text-center">
          <Megaphone className="w-6 h-6 text-[#0B2A52] mx-auto mb-2" />
          <p className="text-sm text-[#5B6660]">No announcements published yet.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {announcements.map((a) => (
            <article
              key={a.id}
              className="bg-white border border-[#E2E7EE] rounded-xl p-5"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="text-[11px] font-semibold text-[#0B2A52]">
                    {a.audience}
                    {a.targetClassName ? ` · ${a.targetClassName}` : ''} · {formatTimestampDateTime(a.createdAt)}
                  </div>
                  <h3 className="font-display text-base font-bold text-[#0F1F35] mt-1">
                    {a.title}
                  </h3>
                </div>
                {canPublish && (
                  <button
                    type="button"
                    onClick={() => void handleDelete(a.id)}
                    aria-label="Delete announcement"
                    className="p-1.5 text-[#6B7670] hover:text-[#B91C1C] cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
              <p className="mt-2 text-sm text-[#37413C] leading-relaxed whitespace-pre-wrap">
                {a.body}
              </p>
              <div className="mt-3 text-xs text-[#6B7670]">Posted by {a.authorName}</div>
            </article>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        size="md"
        title="Publish Announcement"
        footer={
          <>
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 text-xs font-semibold text-[#3B4640] bg-white border border-[#D8DFDB] rounded-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="ann-form"
              disabled={saving}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#0B2A52] hover:bg-[#081F3D] rounded-lg cursor-pointer"
            >
              {saving ? 'Publishing…' : 'Publish'}
            </button>
          </>
        }
      >
        <form id="ann-form" onSubmit={handlePublish} className="space-y-4">
          <label className="block">
            <span className="text-xs font-semibold text-[#37413C]">Title</span>
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="mt-1.5 w-full h-10 px-3 text-sm bg-white border border-[#D8DFDB] rounded-lg"
            />
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs font-semibold text-[#37413C]">Audience</span>
              <select
                value={form.audience}
                onChange={(e) =>
                  setForm({ ...form, audience: e.target.value as Announcement['audience'] })
                }
                className="mt-1.5 w-full h-10 px-3 text-sm bg-white border border-[#D8DFDB] rounded-lg"
              >
                <option value="Everyone">Everyone</option>
                <option value="All Parents">All Parents</option>
                <option value="All Teachers">All Teachers</option>
                <option value="Selected Class">Selected Class</option>
              </select>
            </label>
            {form.audience === 'Selected Class' && (
              <label className="block">
                <span className="text-xs font-semibold text-[#37413C]">Class</span>
                <select
                  required
                  value={form.targetClassId}
                  onChange={(e) => setForm({ ...form, targetClassId: e.target.value })}
                  className="mt-1.5 w-full h-10 px-3 text-sm bg-white border border-[#D8DFDB] rounded-lg"
                >
                  <option value="">Choose class</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
          <label className="block">
            <span className="text-xs font-semibold text-[#37413C]">Message</span>
            <textarea
              required
              rows={4}
              value={form.body}
              onChange={(e) => setForm({ ...form, body: e.target.value })}
              className="mt-1.5 w-full p-3 text-sm bg-white border border-[#D8DFDB] rounded-lg"
            />
          </label>
        </form>
      </Modal>
    </div>
  );
}
