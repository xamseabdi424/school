import { FormEvent, useEffect, useRef, useState } from 'react';
import { ArrowLeft, CheckCheck, MessageSquarePlus, Send } from 'lucide-react';
import {
  ChatMessage,
  Conversation,
  ParentRecord,
  StaffRole,
  Student,
  TeacherRecord,
} from '../../types/school';
import {
  createOrGetConversation,
  markConversationRead,
  sendChatMessage,
  subscribeMessages,
} from '../../lib/schoolService';
import { formatTimestampTime } from '../../lib/format';
import { Modal } from '../Modal';

interface MessagingViewProps {
  conversations: Conversation[];
  students: Student[];
  parents: ParentRecord[];
  teachers: TeacherRecord[];
  currentUid: string;
  currentName: string;
  role: StaffRole;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

const CATEGORIES: ChatMessage['category'][] = [
  'General',
  'Academic',
  'Homework',
  'Attendance',
  'Behavior',
  'Exam',
];

export function MessagingView({
  conversations,
  students,
  parents,
  teachers,
  currentUid,
  currentName,
  role,
  onNotify,
}: MessagingViewProps) {
  const [selectedId, setSelectedId] = useState<string>('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [category, setCategory] = useState<ChatMessage['category']>('General');
  const [sending, setSending] = useState(false);
  const [newModalOpen, setNewModalOpen] = useState(false);
  const [newStudentId, setNewStudentId] = useState('');
  const [newSubject, setNewSubject] = useState('');
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const activeConv = conversations.find((c) => c.id === selectedId) || null;
  const senderRole: 'Teacher' | 'Parent' | 'Admin' =
    role === 'Parent'
      ? 'Parent'
      : role === 'Teacher'
        ? 'Teacher'
        : 'Admin';

  useEffect(() => {
    if (!selectedId) {
      setMessages([]);
      return;
    }
    const unsub = subscribeMessages(selectedId, (items) => {
      setMessages(items);
    });
    void markConversationRead(selectedId, senderRole);
    return unsub;
  }, [selectedId, senderRole]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleSend = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeConv || !draft.trim()) return;
    setSending(true);
    try {
      await sendChatMessage({
        conversation: activeConv,
        senderName: currentName,
        senderRole,
        category,
        body: draft,
      });
      setDraft('');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to send message.', 'error');
    } finally {
      setSending(false);
    }
  };

  const handleStartConversation = async (e: FormEvent) => {
    e.preventDefault();
    const stu = students.find((s) => s.id === newStudentId) || students[0];
    if (!stu) {
      onNotify('Select a student to start a conversation.', 'error');
      return;
    }
    const linkedParent = parents.find((p) => p.studentIds?.includes(stu.id));
    const linkedTeacher = teachers.find((t) => t.assignedClassIds?.includes(stu.classId));
    try {
      const convId = await createOrGetConversation({
        student: stu,
        teacherId: linkedTeacher?.id || currentUid,
        teacherUid: linkedTeacher?.authUid || currentUid,
        teacherName: linkedTeacher?.fullName || currentName,
        parentId: linkedParent?.id || `par_${stu.id}`,
        parentUid: linkedParent?.authUid || '',
        parentName: linkedParent?.fullName || stu.guardianName,
        subject: newSubject || `Updates: ${stu.fullName}`,
      });
      setSelectedId(convId);
      setNewModalOpen(false);
      setNewSubject('');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not open conversation.', 'error');
    }
  };

  return (
    <div className="bg-white border border-[#E2E7EE] rounded-xl overflow-hidden grid grid-cols-1 md:grid-cols-12 h-[calc(100vh-148px)] min-h-[520px]">
      {/* Left: Conversation List */}
      <aside
        className={`md:col-span-4 border-r border-[#E8ECEA] flex flex-col ${
          activeConv ? 'hidden md:flex' : 'flex'
        }`}
      >
        <div className="p-4 border-b border-[#EDF1F6] flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-sm font-bold text-[#0F1F35]">
              Teacher–Parent Chats
            </h2>
            <p className="text-[11px] text-[#6B7670]">Real-time private threads</p>
          </div>
          <button
            type="button"
            onClick={() => {
              setNewStudentId(students[0]?.id || '');
              setNewModalOpen(true);
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-white bg-[#0B2A52] hover:bg-[#081F3D] rounded-lg cursor-pointer shrink-0"
          >
            <MessageSquarePlus className="w-3.5 h-3.5" />
            New
          </button>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-[#F1F4F2]">
          {conversations.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#6B7670]">
              No conversations yet. Click <strong>New</strong> to start a private thread about a student.
            </div>
          ) : (
            conversations.map((conv) => {
              const unread = role === 'Parent' ? conv.unreadByParent : conv.unreadByTeacher;
              const selected = conv.id === selectedId;
              return (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => setSelectedId(conv.id)}
                  className={`w-full text-left px-4 py-3.5 hover:bg-[#F8FAF9] transition-colors cursor-pointer ${
                    selected ? 'bg-[#EEF3F9]' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[#0F1F35] truncate">
                      {conv.studentName}
                    </span>
                    {unread > 0 && (
                      <span className="font-mono text-[10px] font-bold text-white bg-[#0B2A52] px-1.5 py-0.5 rounded-full tabular-nums shrink-0">
                        {unread}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-[#0B2A52] font-medium mt-0.5 truncate">
                    {conv.className} · {role === 'Parent' ? conv.teacherName : conv.parentName}
                  </div>
                  <div className="text-xs text-[#64706A] truncate mt-1">
                    {conv.lastMessageText || conv.subject}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* Right: Message Thread */}
      <section
        className={`md:col-span-8 flex flex-col bg-[#F7F9F8] ${
          activeConv ? 'flex' : 'hidden md:flex'
        }`}
      >
        {!activeConv ? (
          <div className="flex-1 flex items-center justify-center p-8 text-center">
            <div>
              <h3 className="font-display text-base font-bold text-[#0F1F35]">
                Select a conversation
              </h3>
              <p className="text-xs text-[#6B7670] mt-1">
                Private, real-time messaging between assigned teachers and linked parents.
              </p>
            </div>
          </div>
        ) : (
          <>
            <div className="px-5 py-3.5 bg-white border-b border-[#E8ECEA] flex items-center gap-3">
              <button
                type="button"
                onClick={() => setSelectedId('')}
                className="md:hidden p-1.5 rounded-lg hover:bg-[#F3F5F4]"
                aria-label="Back to conversations"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-bold text-[#0F1F35] truncate">
                  {activeConv.studentName} — {activeConv.className}
                </div>
                <div className="text-xs text-[#64706A] truncate">
                  Teacher: {activeConv.teacherName} · Parent: {activeConv.parentName}
                </div>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-3">
              {messages.map((m) => {
                const mine = m.senderUid === currentUid;
                return (
                  <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                    <div
                      className={`max-w-[78%] rounded-xl px-4 py-2.5 text-sm shadow-xs ${
                        mine
                          ? 'bg-[#0B2A52] text-white'
                          : 'bg-white border border-[#E2E6E4] text-[#0F1F35]'
                      }`}
                    >
                      <div
                        className={`text-[10px] font-semibold mb-1 ${
                          mine ? 'text-[#E1E9F4]' : 'text-[#0B2A52]'
                        }`}
                      >
                        {m.senderName} · {m.category}
                      </div>
                      <p className="whitespace-pre-wrap leading-relaxed">{m.body}</p>
                      <div
                        className={`mt-1 flex items-center justify-end gap-1 text-[10px] ${
                          mine ? 'text-[#E1E9F4]' : 'text-[#7A8680]'
                        }`}
                      >
                        <span>{formatTimestampTime(m.createdAt)}</span>
                        {mine && <CheckCheck className="w-3 h-3" />}
                      </div>
                    </div>
                  </div>
                );
              })}
              <div ref={bottomRef} />
            </div>

            <form
              onSubmit={handleSend}
              className="p-3 bg-white border-t border-[#E8ECEA] flex flex-wrap sm:flex-nowrap items-center gap-2"
            >
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ChatMessage['category'])}
                className="h-10 px-2.5 text-xs bg-[#F7F9F8] border border-[#DCE2DE] rounded-lg shrink-0"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Write a message about academic progress, homework, or attendance…"
                className="flex-1 h-10 px-3 text-sm bg-[#F7F9F8] border border-[#DCE2DE] rounded-lg focus:outline-none focus:border-[#0B2A52] min-w-[160px]"
              />
              <button
                type="submit"
                disabled={sending || !draft.trim()}
                className="h-10 px-4 inline-flex items-center gap-1.5 text-xs font-semibold text-white bg-[#0B2A52] hover:bg-[#081F3D] disabled:opacity-50 rounded-lg cursor-pointer shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
                Send
              </button>
            </form>
          </>
        )}
      </section>

      <Modal
        open={newModalOpen}
        onClose={() => setNewModalOpen(false)}
        size="sm"
        title="Start Private Conversation"
        footer={
          <>
            <button
              type="button"
              onClick={() => setNewModalOpen(false)}
              className="px-4 py-2 text-xs font-semibold text-[#3B4640] bg-white border border-[#D8DFDB] rounded-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="new-conv-form"
              className="px-4 py-2 text-xs font-semibold text-white bg-[#0B2A52] hover:bg-[#081F3D] rounded-lg cursor-pointer"
            >
              Open Chat
            </button>
          </>
        }
      >
        <form id="new-conv-form" onSubmit={handleStartConversation} className="space-y-4">
          <label className="block">
            <span className="text-xs font-semibold text-[#37413C]">Select Student</span>
            <select
              required
              value={newStudentId}
              onChange={(e) => setNewStudentId(e.target.value)}
              className="mt-1.5 w-full h-10 px-3 text-sm bg-white border border-[#D8DFDB] rounded-lg"
            >
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.fullName} ({s.className})
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-xs font-semibold text-[#37413C]">Subject</span>
            <input
              type="text"
              placeholder="e.g. Homework update or attendance follow-up"
              value={newSubject}
              onChange={(e) => setNewSubject(e.target.value)}
              className="mt-1.5 w-full h-10 px-3 text-sm bg-white border border-[#D8DFDB] rounded-lg"
            />
          </label>
        </form>
      </Modal>
    </div>
  );
}
