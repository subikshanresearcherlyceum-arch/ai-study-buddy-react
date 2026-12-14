import { createContext, useContext, useState, useEffect, useCallback } from "react";
import { useAuth } from "./AuthContext";
import { usePreferences } from "./PreferencesContext";

const ChatContext = createContext(null);
const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

export function ChatProvider({ children }) {
  const { token, isAuthenticated } = useAuth();
  const { preferences } = usePreferences();
  const [conversations, setConversations] = useState([]);
  const [trashedConversations, setTrashedConversations] = useState([]);
  const [activeConversationId, setActiveConversationId] = useState("");
  const [convPage, setConvPage] = useState(1);
  const [convPagination, setConvPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [isLoadingChats, setIsLoadingChats] = useState(false);
  const [isSending, setIsSending] = useState(false);

  const authHeaders = useCallback(
    () => (token ? { Authorization: `Bearer ${token}` } : {}),
    [token]
  );

  const loadConversations = useCallback(
    async (page = convPage) => {
      if (!isAuthenticated || !token) {
        setConversations([]);
        setTrashedConversations([]);
        setActiveConversationId("");
        return;
      }

      setIsLoadingChats(true);
      try {
        const [activeRes, trashRes] = await Promise.all([
          fetch(`${API_BASE_URL}/api/conversations?page=${page}&limit=8`, {
            headers: authHeaders(),
          }),
          fetch(`${API_BASE_URL}/api/conversations?trash=true&limit=20`, {
            headers: authHeaders(),
          }),
        ]);

        if (activeRes.ok) {
          const activeData = await activeRes.json();
          let list = Array.isArray(activeData?.conversations) ? activeData.conversations : [];
          if (activeData?.pagination) {
            setConvPagination(activeData.pagination);
          }

          if (list.length === 0 && page === 1) {
            const createRes = await fetch(`${API_BASE_URL}/api/conversations`, {
              method: "POST",
              headers: { "Content-Type": "application/json", ...authHeaders() },
              body: JSON.stringify({
                title: "Study Session",
                subject: preferences.preferredSubject || "AI & Data Science",
              }),
            });
            if (createRes.ok) {
              const created = await createRes.json();
              if (created?.conversation) {
                list = [created.conversation];
              }
            }
          }

          setConversations(list);
          if (list.length > 0) {
            setActiveConversationId((prev) =>
              list.some((c) => c.id === prev) ? prev : list[0].id
            );
          }
        }

        if (trashRes.ok) {
          const trashData = await trashRes.json();
          setTrashedConversations(
            Array.isArray(trashData?.conversations) ? trashData.conversations : []
          );
        }
      } catch {
        // Handle offline gracefully
      } finally {
        setIsLoadingChats(false);
      }
    },
    [authHeaders, convPage, isAuthenticated, preferences.preferredSubject, token]
  );

  useEffect(() => {
    loadConversations(convPage);
  }, [loadConversations, convPage]);

  const activeConversation =
    conversations.find((c) => c.id === activeConversationId) || conversations[0] || null;

  const createNewConversation = useCallback(
    async (subject) => {
      if (!token) return null;
      const res = await fetch(`${API_BASE_URL}/api/conversations`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({
          title: "New Study Chat",
          subject: subject || preferences.preferredSubject || "AI & Data Science",
        }),
      });
      if (!res.ok) return null;
      const data = await res.json();
      if (data?.conversation) {
        setConvPage(1);
        setConversations((prev) => [data.conversation, ...prev]);
        setActiveConversationId(data.conversation.id);
        return data.conversation;
      }
      return null;
    },
    [authHeaders, preferences.preferredSubject, token]
  );

  const renameConversation = useCallback(
    async (convId, newTitle) => {
      const clean = String(newTitle || "").trim();
      if (!clean || !token) return;
      const res = await fetch(`${API_BASE_URL}/api/conversations/${convId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({ title: clean }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.conversation) {
          setConversations((prev) =>
            prev.map((c) => (c.id === convId ? data.conversation : c))
          );
        }
      }
    },
    [authHeaders, token]
  );

  const moveConversationToTrash = useCallback(
    async (convId) => {
      if (!token) return;
      const res = await fetch(`${API_BASE_URL}/api/conversations/${convId}/trash`, {
        method: "POST",
        headers: authHeaders(),
      });
      if (res.ok) {
        await loadConversations(convPage);
      }
    },
    [authHeaders, convPage, loadConversations, token]
  );

  const restoreConversation = useCallback(
    async (convId) => {
      if (!token) return;
      const res = await fetch(`${API_BASE_URL}/api/conversations/${convId}/restore`, {
        method: "POST",
        headers: authHeaders(),
      });
      if (res.ok) {
        await loadConversations(convPage);
      }
    },
    [authHeaders, convPage, loadConversations, token]
  );

  const sendMessage = useCallback(
    async ({ text, subject, useNotes = true, noteIds = [] }) => {
      const clean = String(text || "").trim();
      if (!clean || !token || isSending) return null;

      let targetConv = activeConversation;
      if (!targetConv) {
        targetConv = await createNewConversation(subject);
      }
      if (!targetConv) return null;

      const userMsg = {
        id: `msg-${Date.now()}-u`,
        sender: "user",
        text: clean,
        timestamp: Date.now(),
      };

      const optimisticTitle =
        targetConv.messages?.length <= 1 ? clean.slice(0, 42) : targetConv.title;
      const updatedMessages = [...(targetConv.messages || []), userMsg];

      setConversations((prev) =>
        prev.map((c) =>
          c.id === targetConv.id
            ? { ...c, title: optimisticTitle, messages: updatedMessages }
            : c
        )
      );

      setIsSending(true);
      try {
        const chatRes = await fetch(`${API_BASE_URL}/api/chat`, {
          method: "POST",
          headers: { "Content-Type": "application/json", ...authHeaders() },
          body: JSON.stringify({
            message: clean,
            history: updatedMessages.slice(-6),
            subject: subject || targetConv.subject || "AI & Data Science",
            useNotes,
            noteIds,
          }),
        });

        const chatData = await chatRes.json().catch(() => ({}));
        if (!chatRes.ok) {
          throw new Error(chatData?.error || "AI service temporarily unavailable.");
        }

        const aiMsg = {
          id: `msg-${Date.now()}-ai`,
          sender: "ai",
          text: chatData.reply || "No response returned.",
          modelLabel: chatData.modelLabel || "Gemini",
          usedNotes: Boolean(chatData.usedNotes),
          referencedNotes: Array.isArray(chatData.referencedNotes)
            ? chatData.referencedNotes
            : [],
          relatedNotes: Array.isArray(chatData.relatedNotes) ? chatData.relatedNotes : [],
          timestamp: Date.now(),
        };

        const finalMessages = [...updatedMessages, aiMsg];
        await fetch(`${API_BASE_URL}/api/conversations/${targetConv.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json", ...authHeaders() },
          body: JSON.stringify({
            title: optimisticTitle,
            messages: finalMessages,
          }),
        });

        setConversations((prev) =>
          prev.map((c) =>
            c.id === targetConv.id
              ? { ...c, title: optimisticTitle, messages: finalMessages }
              : c
          )
        );
        return aiMsg;
      } finally {
        setIsSending(false);
      }
    },
    [activeConversation, authHeaders, createNewConversation, isSending, token]
  );

  const userMessageCount = conversations.reduce(
    (sum, c) => sum + (c.messages || []).filter((m) => m.sender === "user").length,
    0
  );

  return (
    <ChatContext.Provider
      value={{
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
        userMessageCount,
        createNewConversation,
        renameConversation,
        moveConversationToTrash,
        restoreConversation,
        sendMessage,
        refreshConversations: loadConversations,
      }}
    >
      {children}
    </ChatContext.Provider>
  );
}

export function useChat() {
  const ctx = useContext(ChatContext);
  if (!ctx) {
    throw new Error("useChat must be used inside ChatProvider");
  }
  return ctx;
}