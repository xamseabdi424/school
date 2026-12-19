import { FormEvent, useState } from 'react';
import { ExternalLink, FolderOpen, Plus, Trash2 } from 'lucide-react';
import { LearningMaterial, SchoolClass } from '../../types/school';
import { deleteLearningMaterial, saveLearningMaterial } from '../../lib/schoolService';
import { Modal } from '../Modal';

interface LibraryViewProps {
  materials: LearningMaterial[];
  classes: SchoolClass[];
  uploadedBy: string;
  canManage: boolean;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

export function LibraryView({
  materials,
  classes,
  uploadedBy,
  canManage,
  onRefresh,
  onNotify,
}: LibraryViewProps) {
  const [classFilter, setClassFilter] = useState('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    title: '',
    description: '',
    classId: classes[0]?.id || '',
    subjectName: 'Mathematics',
    resourceType: 'PDF Link' as LearningMaterial['resourceType'],
    resourceUrl: '',
  });

  const filtered =
    classFilter === 'All' ? materials : materials.filter((m) => m.classId === classFilter);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    const cls = classes.find((c) => c.id === form.classId);
    setSaving(true);
    try {
      await saveLearningMaterial({
        ...form,
        classId: cls?.id || 'all',
        className: cls?.name || 'All Classes',
        uploadedBy,
      });
      await onRefresh();
      setModalOpen(false);
      setForm({
        title: '',
        description: '',
        classId: classes[0]?.id || '',
        subjectName: 'Mathematics',
        resourceType: 'PDF Link',
        resourceUrl: '',
      });
      onNotify('Study material added.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to save material.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-[#E2E7EE] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <select
          value={classFilter}
          onChange={(e) => setClassFilter(e.target.value)}
          className="h-9 px-3 text-xs bg-white border border-[#D8DFDB] rounded-lg"
        >
          <option value="All">All Classes</option>
          {classes.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>

        {canManage && (
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0B2A52] hover:bg-[#081F3D] rounded-lg cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Study Material
          </button>
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-[#E2E7EE] rounded-xl p-12 text-center">
          <FolderOpen className="w-6 h-6 text-[#0B2A52] mx-auto mb-2" />
          <p className="text-sm text-[#5B6660]">No study materials uploaded yet.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((m) => (
            <div
              key={m.id}
              className="bg-white border border-[#E2E7EE] rounded-xl p-5 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="text-[11px] font-semibold text-[#0B2A52]">
                    {m.className} · {m.subjectName} · {m.resourceType}
                  </div>
                  {canManage && (
                    <button
                      type="button"
                      onClick={() => void deleteLearningMaterial(m.id).then(onRefresh)}
                      className="text-[#7A8680] hover:text-[#B91C1C] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <h3 className="font-display text-base font-bold text-[#0F1F35] mt-1">
                  {m.title}
                </h3>
                <p className="text-xs text-[#5B6660] mt-1">{m.description || '—'}</p>
              </div>
              <div className="mt-4 pt-3 border-t border-[#F1F4F2] flex items-center justify-between text-xs">
                <span className="text-[#6B7670]">By {m.uploadedBy}</span>
                {m.resourceUrl && (
                  <a
                    href={m.resourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-[#0B2A52] hover:underline"
                  >
                    Open
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        size="sm"
        title="Add Study Material"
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
              form="lib-form"
              disabled={saving}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#0B2A52] hover:bg-[#081F3D] rounded-lg cursor-pointer"
            >
              Save
            </button>
          </>
        }
      >
        <form id="lib-form" onSubmit={handleSave} className="space-y-3.5">
          <label className="block">
            <span className="text-xs font-semibold text-[#37413C]">Title</span>
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="mt-1 w-full h-10 px-3 text-sm bg-white border border-[#D8DFDB] rounded-lg"
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs font-semibold text-[#37413C]">Class</span>
              <select
                value={form.classId}
                onChange={(e) => setForm({ ...form, classId: e.target.value })}
                className="mt-1 w-full h-10 px-3 text-sm bg-white border border-[#D8DFDB] rounded-lg"
              >
                <option value="all">All Classes</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-[#37413C]">Type</span>
              <select
                value={form.resourceType}
                onChange={(e) =>
                  setForm({ ...form, resourceType: e.target.value as LearningMaterial['resourceType'] })
                }
                className="mt-1 w-full h-10 px-3 text-sm bg-white border border-[#D8DFDB] rounded-lg"
              >
                <option value="PDF Link">PDF Link</option>
                <option value="Worksheet">Worksheet</option>
                <option value="Video">Video</option>
                <option value="Slides">Slides</option>
                <option value="Notes">Notes</option>
              </select>
            </label>
          </div>
          <label className="block">
            <span className="text-xs font-semibold text-[#37413C]">Subject</span>
            <input
              type="text"
              required
              value={form.subjectName}
              onChange={(e) => setForm({ ...form, subjectName: e.target.value })}
              className="mt-1 w-full h-10 px-3 text-sm bg-white border border-[#D8DFDB] rounded-lg"
            />
          </label>
          <label className="block">
            <span className="text-xs font-semibold text-[#37413C]">Resource URL</span>
            <input
              type="url"
              placeholder="https://…"
              value={form.resourceUrl}
              onChange={(e) => setForm({ ...form, resourceUrl: e.target.value })}
              className="mt-1 w-full h-10 px-3 text-sm bg-white border border-[#D8DFDB] rounded-lg"
            />
          </label>
          <label className="block">
            <span className="text-xs font-semibold text-[#37413C]">Description</span>
            <input
              type="text"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="mt-1 w-full h-10 px-3 text-sm bg-white border border-[#D8DFDB] rounded-lg"
            />
          </label>
        </form>
      </Modal>
    </div>
  );
}
