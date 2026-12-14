import { useState, useEffect, useRef } from "react";
import { useChat } from "../context/ChatContext";
import { usePreferences } from "../context/PreferencesContext";
import { useNotes } from "../hooks/useNotes";
import { useToast } from "../context/ToastContext";

export default function ChatPage() {
  const {
    conversations,
    trashedConversations,
    activeConversation,
    activeConversationId,
    setActiveConversationId,
    convPage,
    setConvPage,
    convPagination,
    isLoadingChats,
    isSending,
    createNewConversation,
    renameConversation,
    moveConversationToTrash,
    restoreConversation,
    sendMessage,
  } = useChat();
  const { preferences } = usePreferences();
  const { notes } = useNotes();
  const { showToast } = useToast();

  const [input, setInput] = useState("");
  const [subject, setSubject] = useState(preferences.preferredSubject || "AI & Data Science");
  const [useNotes, setUseNotes] = useState(true);
  const [selectedNoteIds, setSelectedNoteIds] = useState([]);
  const [showNotePicker, setShowNotePicker] = useState(false);
  const [showConvTrash, setShowConvTrash] = useState(false);
  const [editingTitleId, setEditingTitleId] = useState("");
  const [titleDraft, setTitleDraft] = useState("");
  const [isListening, setIsListening] = useState(false);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeConversation?.messages?.length, isSending]);

  const toggleAttachNote = (noteId) => {
    setSelectedNoteIds((prev) => {
      if (prev.includes(noteId)) return prev.filter((id) => id !== noteId);
      if (prev.length >= 3) {
        showToast("You can attach up to 3 notes per question.", "info");
        return prev;
      }
      return [...prev, noteId];
    });
  };

  const handleVoiceInput = () => {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      showToast("Voice input is not supported in this browser.", "info");
      return;
    }
    const recognition = new SpeechRecognition();
    recognition.lang = "en-US";
    recognition.interimResults = false;
    setIsListening(true);

    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || "";
      if (transcript) {
        setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
    };
    recognition.onerror = () => {
      showToast("Could not capture speech. Please check microphone access.", "error");
    };
    recognition.onend = () => {
      setIsListening(false);
    };
    recognition.start();
  };

  const handleSend = async (e) => {
    e.preventDefault();
    if (!input.trim() || isSending) return;
    const textToSend = input.trim();
    setInput("");
    try {
      await sendMessage({
        text: textToSend,
        subject,
        useNotes,
        noteIds: selectedNoteIds,
      });
    } catch (err) {
      showToast(err?.message || "Failed to get AI response.", "error");
    }
  };

  const messages = activeConversation?.messages || [];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white">
            AI Study Chat
          </h1>
          <p className="text-sm text-gray-600 dark:text-gray-300">
            Ask questions with weighted note retrieval, attach 1–3 notes, or speak your question.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Chat subject"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className="px-3 py-2 rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-xs sm:text-sm"
          >
            <option value="AI & Data Science">AI &amp; Data Science</option>
            <option value="DBMS">DBMS</option>
            <option value="Algorithms">Algorithms</option>
            <option value="Web Dev">Web Dev</option>
            <option value="General">General</option>
          </select>

          <button
            type="button"
            onClick={() => createNewConversation(subject)}
            className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs sm:text-sm font-semibold"
          >
            + New Chat
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <aside className="lg:col-span-4 bg-white dark:bg-gray-900 rounded-2xl p-4 border border-gray-200/80 dark:border-gray-800 space-y-3 h-fit">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
              {showConvTrash ? `Trashed Chats (${trashedConversations.length})` : `Conversations (${convPagination.total || conversations.length})`}
            </h2>
            <button
              type="button"
              onClick={() => setShowConvTrash((v) => !v)}
              className="text-xs font-semibold text-teal-600 dark:text-teal-400 hover:underline"
            >
              {showConvTrash ? "Active" : "Trash"}
            </button>
          </div>

          {isLoadingChats ? (
            <div className="space-y-2">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-14 rounded-xl bg-gray-100 dark:bg-gray-800 animate-pulse" />
              ))}
            </div>
          ) : showConvTrash ? (
            trashedConversations.length === 0 ? (
              <p className="text-xs text-gray-500 py-4 text-center">No trashed chats.</p>
            ) : (
              <div className="space-y-2">
                {trashedConversations.map((c) => (
                  <div
                    key={c.id}
                    className="p-3 rounded-xl border border-gray-200 dark:border-gray-800 flex items-center justify-between gap-2"
                  >
                    <span className="text-xs font-semibold truncate">{c.title}</span>
                    <button
                      type="button"
                      onClick={() => restoreConversation(c.id)}
                      className="text-xs font-semibold text-teal-600"
                    >
                      Restore
                    </button>
                  </div>
                ))}
              </div>
            )
          ) : (
            <div className="space-y-2">
              {conversations.map((conv) => {
                const active = conv.id === activeConversationId;
                return (
                  <div
                    key={conv.id}
                    className={`p-3 rounded-xl border transition ${
                      active
                        ? "border-teal-500 bg-teal-50/50 dark:bg-teal-950/30"
                        : "border-gray-200 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800/50"
                    }`}
                  >
                    {editingTitleId === conv.id ? (
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          value={titleDraft}
                          onChange={(e) => setTitleDraft(e.target.value)}
                          className="flex-1 px-2 py-1 rounded border text-xs bg-white dark:bg-gray-900"
                        />
                        <button
                          type="button"
                          onClick={async () => {
                            await renameConversation(conv.id, titleDraft);
                            setEditingTitleId("");
                          }}
                          className="px-2 py-1 rounded bg-teal-600 text-white text-xs font-semibold"
                        >
                          Save
                        </button>
                      </div>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => setActiveConversationId(conv.id)}
                          className="w-full text-left"
                        >
                          <p className="text-xs sm:text-sm font-semibold text-gray-900 dark:text-white truncate">
                            {conv.title}
                          </p>
                          <p className="text-[11px] text-gray-500 dark:text-gray-400">
                            {conv.subject} · {(conv.messages || []).length} messages
                          </p>
                        </button>
                        <div className="flex gap-2 mt-1.5 text-[11px]">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingTitleId(conv.id);
                              setTitleDraft(conv.title);
                            }}
                            className="text-gray-500 hover:text-teal-600"
                          >
                            Rename
                          </button>
                          <button
                            type="button"
                            onClick={() => moveConversationToTrash(conv.id)}
                            className="text-red-500 hover:underline"
                          >
                            Trash
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {!showConvTrash && convPagination.totalPages > 1 && (
            <div className="flex items-center justify-between pt-2 text-xs">
              <button
                type="button"
                disabled={convPage <= 1}
                onClick={() => setConvPage((p) => Math.max(1, p - 1))}
                className="px-2.5 py-1 rounded border border-gray-300 dark:border-gray-700 disabled:opacity-40"
              >
                Prev
              </button>
              <span>
                {convPage} / {convPagination.totalPages}
              </span>
              <button
                type="button"
                disabled={convPage >= convPagination.totalPages}
                onClick={() => setConvPage((p) => Math.min(convPagination.totalPages, p + 1))}
                className="px-2.5 py-1 rounded border border-gray-300 dark:border-gray-700 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          )}
        </aside>

        <section className="lg:col-span-8 bg-white dark:bg-gray-900 rounded-2xl p-4 sm:p-6 border border-gray-200/80 dark:border-gray-800 flex flex-col justify-between min-h-[520px] gap-4">
          <div className="space-y-4 overflow-y-auto max-h-[460px] pr-1">
            {messages.map((msg) => {
              const isUser = msg.sender === "user";
              const refs = Array.isArray(msg.referencedNotes) && msg.referencedNotes.length > 0
                ? msg.referencedNotes
                : Array.isArray(msg.relatedNotes)
                ? msg.relatedNotes
                : [];

              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isUser ? "items-end" : "items-start"} space-y-1.5`}
                >
                  {!isUser && msg.usedNotes && (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-purple-100 dark:bg-purple-950/70 text-purple-700 dark:text-purple-300">
                      Based on your notes
                    </span>
                  )}

                  <div
                    className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm whitespace-pre-line leading-relaxed ${
                      isUser
                        ? "bg-teal-600 text-white"
                        : "bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-gray-100"
                    }`}
                  >
                    {msg.text}
                  </div>

                  {!isUser && refs.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                      <span className="text-[11px] font-semibold text-gray-500 dark:text-gray-400">
                        Referenced notes:
                      </span>
                      {refs.map((n) => (
                        <span
                          key={n.id}
                          className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200/70 dark:border-indigo-800"
                        >
                          {n.title}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}

            {isSending && (
              <div className="flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
                <span className="w-3.5 h-3.5 border-2 border-teal-600/30 border-t-teal-600 rounded-full animate-spin" />
                <span>Thinking with your study context...</span>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          <div className="space-y-3 pt-3 border-t border-gray-200 dark:border-gray-800">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <label className="inline-flex items-center gap-2 font-medium text-gray-700 dark:text-gray-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={useNotes}
                  onChange={(e) => setUseNotes(e.target.checked)}
                  className="rounded accent-teal-600"
                />
                <span>Use my notes for better answers</span>
              </label>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowNotePicker((v) => !v)}
                  className="px-3 py-1 rounded-lg border border-indigo-300 dark:border-indigo-700 text-indigo-700 dark:text-indigo-300 font-semibold"
                >
                  Ask using these notes ({selectedNoteIds.length}/3)
                </button>
                {selectedNoteIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedNoteIds([])}
                    className="text-gray-500 hover:underline"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>

            {showNotePicker && (
              <div className="p-3 rounded-xl bg-gray-50 dark:bg-gray-800/80 border border-gray-200 dark:border-gray-700 max-h-40 overflow-y-auto space-y-1.5">
                <p className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                  Select up to 3 notes to prioritize for this question:
                </p>
                {notes.length === 0 ? (
                  <p className="text-xs text-gray-500">No notes available yet.</p>
                ) : (
                  notes.map((n) => (
                    <label
                      key={n.id}
                      className="flex items-center gap-2 text-xs py-1 cursor-pointer text-gray-800 dark:text-gray-200"
                    >
                      <input
                        type="checkbox"
                        checked={selectedNoteIds.includes(n.id)}
                        onChange={() => toggleAttachNote(n.id)}
                        className="rounded accent-indigo-600"
                      />
                      <span className="truncate font-medium">{n.title}</span>
                      <span className="text-gray-400 shrink-0">({n.category})</span>
                    </label>
                  ))
                )}
              </div>
            )}

            <form onSubmit={handleSend} className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleVoiceInput}
                aria-label="Speak your question"
                className={`px-3 py-2.5 rounded-xl border text-xs sm:text-sm font-semibold transition ${
                  isListening
                    ? "bg-rose-600 text-white border-rose-600 animate-pulse"
                    : "border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800"
                }`}
              >
                {isListening ? "Listening..." : "🎤 Voice"}
              </button>

              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={`Ask ${subject} question...`}
                className="flex-1 px-4 py-2.5 rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              />

              <button
                type="submit"
                disabled={isSending || !input.trim()}
                className="px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white text-sm font-semibold transition"
              >
                Send
              </button>
            </form>
          </div>
        </section>
      </div>
    </div>
  );
}