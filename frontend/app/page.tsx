
"use client";

import { type FormEvent, useEffect, useRef, useState } from "react";
import { io, Socket } from "socket.io-client";

type Category = {
  id: string;
  title: string;
  description: string;
  emoji: string;
};

type ChatMessage = {
  text: string;
  sender: "user" | "bot";
  messageId?: string;
  rating?: number | null;
  feedback?: string;
};

type HistoryItem = {
  _id: string;
  message: string;
  reply: string;
  rating?: number | null;
  feedback?: string;
};

type ThemeMode = "light" | "dark";

const categories: Category[] = [
  { id: "fitness", title: "Fitness", description: "Workout, exercise and wellness", emoji: "💪" },
  { id: "career", title: "Career", description: "Jobs, interviews and career growth", emoji: "💼" },
  { id: "financial", title: "Financial", description: "Budgeting, saving and finance", emoji: "💰" },
  { id: "casual", title: "Casual Chat", description: "Friendly everyday conversation", emoji: "💬" },
  { id: "professional", title: "Professional", description: "Work and professional communication", emoji: "👔" },
  { id: "creative", title: "Creative", description: "Ideas, writing and creativity", emoji: "🎨" },
  { id: "education", title: "Education", description: "Study, learning and exams", emoji: "📚" },
  { id: "technology", title: "Technology", description: "Coding, computers and technology", emoji: "💻" },
  { id: "travel", title: "Travel", description: "Trips, destinations and travel tips", emoji: "✈️" },
  { id: "food", title: "Food & Cooking", description: "Recipes, cooking and meal ideas", emoji: "🍳" },
  { id: "entertainment", title: "Entertainment", description: "Movies, music and games", emoji: "🎬" },
];

type NameModalProps = {
  open: boolean;
  currentName: string;
  dark: boolean;
  onSave: (name: string) => void;
  onClose: () => void;
};

function NameModal({
  open,
  currentName,
  dark,
  onSave,
  onClose,
}: NameModalProps) {
  const [inputName, setInputName] = useState(currentName);

  useEffect(() => {
    if (open) setInputName(currentName);
  }, [open, currentName]);

  if (!open) return null;

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    const trimmedName = inputName.trim();

    if (trimmedName) {
      onSave(trimmedName);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4">
      <div
        className={`w-full max-w-md rounded-2xl p-6 shadow-xl ${
          dark ? "bg-gray-800 text-white" : "bg-white text-gray-800"
        }`}
      >
        <h2 className="mb-2 text-2xl font-bold">
          Change Chatbot Name
        </h2>

        <p className={`mb-5 text-sm ${dark ? "text-gray-300" : "text-gray-500"}`}>
          Enter a new name for your chatbot.
        </p>

        <form onSubmit={handleSubmit}>
          <input
            type="text"
            value={inputName}
            onChange={(e) => setInputName(e.target.value)}
            placeholder="Enter chatbot name"
            maxLength={40}
            required
            autoFocus
            className={`mb-5 w-full rounded-lg border p-3 outline-none focus:border-blue-500 ${
              dark
                ? "border-gray-600 bg-gray-900 text-white"
                : "border-gray-300 bg-white text-gray-800"
            }`}
          />

          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className={`rounded-lg border px-4 py-2 font-semibold ${
                dark
                  ? "border-gray-600 text-gray-200 hover:bg-gray-700"
                  : "border-gray-300 text-gray-700 hover:bg-gray-100"
              }`}
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={!inputName.trim()}
              className="rounded-lg bg-blue-600 px-4 py-2 font-semibold text-white hover:bg-blue-700 disabled:bg-gray-400"
            >
              Save
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function Home() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSignup, setIsSignup] = useState(false);

  const [token, setToken] = useState("");
  const [selectedCategory, setSelectedCategory] =
    useState<Category | null>(null);

  const [chatbotName, setChatbotName] = useState("AI Chatbot");
  const [showNameModal, setShowNameModal] = useState(false);
  const [themeMode, setThemeMode] = useState<ThemeMode>("light");

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState("");

  const [feedbackInputs, setFeedbackInputs] =
    useState<Record<string, string>>({});
  const [feedbackLoading, setFeedbackLoading] =
    useState<string | null>(null);
  const [feedbackSuccess, setFeedbackSuccess] =
    useState<string | null>(null);

  const socketRef = useRef<Socket | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const dark = themeMode === "dark";

  useEffect(() => {
    const savedToken = localStorage.getItem("chatbotToken");
    if (savedToken) setToken(savedToken);

    const savedName = localStorage.getItem("chatbotName");
    if (savedName) setChatbotName(savedName);

    const savedTheme = localStorage.getItem("chatbotTheme");
    if (savedTheme === "light" || savedTheme === "dark") {
      setThemeMode(savedTheme);
    }
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: "smooth",
    });
  }, [messages, loading]);

  useEffect(() => {
    if (!token || !selectedCategory) return;

    const socket = io("https://ai-chatbot-backend-uswest.onrender.com",  {
  auth: { token },
});

    socketRef.current = socket;

    socket.on("connect", () => {
      setConnected(true);
      setError("");
    });

    socket.on("disconnect", () => {
      setConnected(false);
    });

    socket.on("connect_error", () => {
      setConnected(false);
      setError("Unable to connect to chat server.");
      setLoading(false);
    });

    socket.on(
      "chat_reply",
      (data: {
        reply: string;
        messageId: string;
        rating?: number | null;
        feedback?: string;
      }) => {
        setMessages((previous) => [
          ...previous,
          {
            text: data.reply,
            sender: "bot",
            messageId: data.messageId,
            rating: data.rating ?? null,
            feedback: data.feedback ?? "",
          },
        ]);

        setLoading(false);
        setError("");
      }
    );

    socket.on("chat_error", (data: { error: string }) => {
      setError(data.error || "Something went wrong.");
      setLoading(false);
    });

    fetch(
      `https://ai-chatbot-backend-uswest.onrender.com/history?category=${selectedCategory.id}`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    )
      .then((response) => {
        if (!response.ok) {
          throw new Error("Could not load history.");
        }

        return response.json();
      })
      .then((data: HistoryItem[]) => {
        if (Array.isArray(data)) {
          const oldMessages: ChatMessage[] = [];

          data.forEach((item) => {
            oldMessages.push({
              text: item.message,
              sender: "user",
            });

            if (item.reply) {
              oldMessages.push({
                text: item.reply,
                sender: "bot",
                messageId: item._id,
                rating: item.rating ?? null,
                feedback: item.feedback ?? "",
              });
            }
          });

          setMessages(oldMessages);
        }
      })
      .catch(() => {
        setError("Could not load previous chat history.");
      });

    return () => {
      socket.disconnect();
      socketRef.current = null;
      setConnected(false);
    };
  }, [token, selectedCategory]);

  async function handleAuth(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (authLoading) return;

    setError("");

    const cleanName = name.trim();
    const cleanEmail = email.trim();

    if (isSignup && !cleanName) {
      setError("Please enter your full name.");
      return;
    }

    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError("Please enter a valid email address.");
      return;
    }

    if (!password.trim()) {
      setError("Please enter your password.");
      return;
    }

    setAuthLoading(true);

    try {
      const endpoint = isSignup ? "/signup" : "/login";

      const response = await fetch(
        `https://ai-chatbot-backend-uswest.onrender.com${endpoint}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(
            isSignup
              ? { name: cleanName, email: cleanEmail, password }
              : { email: cleanEmail, password }
          ),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        setError(data.message || data.error || "Authentication failed.");
        return;
      }

      if (!data.token) {
        setError("Token was not received.");
        return;
      }

      localStorage.setItem("chatbotToken", data.token);

      setToken(data.token);
      setSelectedCategory(null);
      setMessages([]);
      setPassword("");
    } catch {
      setError("Unable to connect to backend. Please try again.");
    } finally {
      setAuthLoading(false);
    }
  }

  function changeChatbotName() {
    setShowNameModal(true);
  }

  function saveChatbotName(newName: string) {
    setChatbotName(newName);
    localStorage.setItem("chatbotName", newName);
    setShowNameModal(false);
  }

  function toggleThemeMode() {
    const newTheme: ThemeMode = dark ? "light" : "dark";

    setThemeMode(newTheme);
    localStorage.setItem("chatbotTheme", newTheme);
  }

  function chooseCategory(category: Category) {
    setMessages([]);
    setFeedbackInputs({});
    setFeedbackSuccess(null);
    setError("");
    setSelectedCategory(category);
  }

  function sendMessage(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    const trimmedMessage = message.trim();

    if (!trimmedMessage || loading || !selectedCategory) return;

    if (trimmedMessage.length > 2000) {
      setError("Message cannot exceed 2000 characters.");
      return;
    }

    if (!socketRef.current || !connected) {
      setError("Chat server is not connected. Please wait.");
      return;
    }

    setError("");

    setMessages((previous) => [
      ...previous,
      {
        text: trimmedMessage,
        sender: "user",
      },
    ]);

    setMessage("");
    setLoading(true);

    socketRef.current.emit("chat_message", {
      message: trimmedMessage,
      category: selectedCategory.id,
    });
  }

  async function submitFeedback(item: ChatMessage) {
    if (!item.messageId || !item.rating) {
      setError("Please select a star rating first.");
      return;
    }

    setFeedbackLoading(item.messageId);
    setFeedbackSuccess(null);
    setError("");

    try {
      const response = await fetch(
        `https://ai-chatbot-backend-uswest.onrender.com/feedback/${item.messageId}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            rating: item.rating,
            feedback:
              feedbackInputs[item.messageId] ?? item.feedback ?? "",
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        setError(data.error || "Unable to save feedback.");
        return;
      }

      setMessages((previous) =>
        previous.map((messageItem) =>
          messageItem.messageId === item.messageId
            ? {
                ...messageItem,
                rating: item.rating,
                feedback:
                  feedbackInputs[item.messageId!] ??
                  item.feedback ??
                  "",
              }
            : messageItem
        )
      );

      setFeedbackSuccess(item.messageId);
    } catch (error) {
      console.error("Feedback save error:", error);
      setError("Unable to connect to server to save feedback.");
    } finally {
      setFeedbackLoading(null);
    }
  }

  function backToCategories() {
    socketRef.current?.disconnect();
    socketRef.current = null;

    setSelectedCategory(null);
    setMessages([]);
    setMessage("");
    setError("");
    setConnected(false);
    setLoading(false);
    setFeedbackInputs({});
    setFeedbackSuccess(null);
  }

  function logout() {
    localStorage.removeItem("chatbotToken");

    socketRef.current?.disconnect();
    socketRef.current = null;

    setToken("");
    setSelectedCategory(null);
    setMessages([]);
    setEmail("");
    setPassword("");
    setName("");
    setError("");
    setConnected(false);
    setFeedbackInputs({});
    setFeedbackSuccess(null);
  }

  const themeButton = (
    <button
      onClick={toggleThemeMode}
      className="rounded-lg bg-white/15 px-4 py-2 font-semibold text-white hover:bg-white/25"
    >
      {dark ? "☀️ Light Mode" : "🌙 Dark Mode"}
    </button>
  );

  if (!token) {
    return (
      <main
        className={`flex min-h-screen items-center justify-center px-4 ${
          dark ? "bg-gray-950" : "bg-gray-100"
        }`}
      >
        <NameModal
          open={showNameModal}
          currentName={chatbotName}
          dark={dark}
          onSave={saveChatbotName}
          onClose={() => setShowNameModal(false)}
        />

        <div
          className={`w-full max-w-md rounded-2xl p-8 shadow-lg ${
            dark ? "bg-gray-800 text-white" : "bg-white text-gray-800"
          }`}
        >
          <div className="mb-5 flex justify-end">
            <button
              onClick={toggleThemeMode}
              className={`rounded-lg px-3 py-2 text-sm font-semibold ${
                dark
                  ? "bg-gray-700 text-yellow-300 hover:bg-gray-600"
                  : "bg-gray-100 text-gray-700 hover:bg-gray-200"
              }`}
            >
              {dark ? "☀️ Light Mode" : "🌙 Dark Mode"}
            </button>
          </div>

          <h1 className="mb-2 text-center text-3xl font-bold">
            {chatbotName}
          </h1>

          <p className={`mb-6 text-center ${dark ? "text-gray-300" : "text-gray-500"}`}>
            Your smart conversation assistant
          </p>

          <form onSubmit={handleAuth} className="space-y-4">
            {isSignup && (
              <input
                type="text"
                placeholder="Full Name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={60}
                required
                className={`w-full rounded-lg border p-3 outline-none focus:border-blue-500 ${
                  dark
                    ? "border-gray-600 bg-gray-900 text-white"
                    : "border-gray-300 bg-white text-gray-800"
                }`}
              />
            )}

            <input
              type="email"
              placeholder="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              maxLength={254}
              required
              className={`w-full rounded-lg border p-3 outline-none focus:border-blue-500 ${
                dark
                  ? "border-gray-600 bg-gray-900 text-white"
                  : "border-gray-300 bg-white text-gray-800"
              }`}
            />

            <input
              type="password"
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={6}
              maxLength={100}
              required
              className={`w-full rounded-lg border p-3 outline-none focus:border-blue-500 ${
                dark
                  ? "border-gray-600 bg-gray-900 text-white"
                  : "border-gray-300 bg-white text-gray-800"
              }`}
            />

            {error && (
              <p className="text-sm text-red-500">{error}</p>
            )}

            <button
              type="submit"
              disabled={authLoading}
              className="w-full rounded-lg bg-blue-600 p-3 font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-gray-400"
            >
              {authLoading
                ? "Please wait..."
                : isSignup
                ? "Sign Up"
                : "Login"}
            </button>
          </form>

          <p className={`mt-5 text-center text-sm ${dark ? "text-gray-300" : "text-gray-600"}`}>
            {isSignup
              ? "Already have an account?"
              : "Don't have an account?"}{" "}
            <button
              type="button"
              disabled={authLoading}
              onClick={() => {
                setIsSignup(!isSignup);
                setError("");
              }}
              className="font-semibold text-blue-500 disabled:opacity-50"
            >
              {isSignup ? "Login" : "Sign Up"}
            </button>
          </p>
        </div>
      </main>
    );
  }

  if (!selectedCategory) {
    return (
      <main className={`min-h-screen ${dark ? "bg-gray-950" : "bg-gray-100"}`}>
        <NameModal
          open={showNameModal}
          currentName={chatbotName}
          dark={dark}
          onSave={saveChatbotName}
          onClose={() => setShowNameModal(false)}
        />

        <header className="flex flex-wrap items-center justify-between gap-3 bg-blue-600 px-6 py-4 text-white shadow">
          <div>
            <h1 className="text-2xl font-bold">{chatbotName}</h1>
            <p className="text-sm text-blue-100">
              Choose your conversation topic
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {themeButton}

            <button
              onClick={changeChatbotName}
              className="rounded-lg bg-white px-4 py-2 font-semibold text-blue-600 hover:bg-blue-50"
            >
              Change Name
            </button>

            <button
              onClick={logout}
              className="rounded-lg bg-white px-4 py-2 font-semibold text-blue-600 hover:bg-blue-50"
            >
              Logout
            </button>
          </div>
        </header>

        <section className="mx-auto max-w-5xl px-4 py-10">
          <h2 className={`mb-2 text-center text-3xl font-bold ${dark ? "text-white" : "text-gray-800"}`}>
            What would you like to chat about?
          </h2>

          <p className={`mb-8 text-center ${dark ? "text-gray-300" : "text-gray-500"}`}>
            Select a category to start your conversation.
          </p>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {categories.map((category) => (
              <button
                key={category.id}
                onClick={() => chooseCategory(category)}
                className={`rounded-2xl border p-6 text-left shadow-sm transition hover:-translate-y-1 hover:border-blue-400 hover:shadow-lg ${
                  dark
                    ? "border-gray-700 bg-gray-800 text-white"
                    : "border-gray-200 bg-white text-gray-800"
                }`}
              >
                <div className="mb-4 text-4xl">
                  {category.emoji}
                </div>

                <h3 className="mb-2 text-xl font-bold">
                  {category.title}
                </h3>

                <p className={`text-sm ${dark ? "text-gray-300" : "text-gray-500"}`}>
                  {category.description}
                </p>
              </button>
            ))}
          </div>

          {error && (
            <p className="mt-5 text-center text-red-500">
              {error}
            </p>
          )}
        </section>
      </main>
    );
  }

  return (
    <main className={`flex min-h-screen flex-col ${dark ? "bg-gray-950" : "bg-gray-100"}`}>
      <NameModal
        open={showNameModal}
        currentName={chatbotName}
        dark={dark}
        onSave={saveChatbotName}
        onClose={() => setShowNameModal(false)}
      />

      <header className="flex flex-wrap items-center justify-between gap-3 bg-blue-600 px-6 py-4 text-white shadow">
        <div>
          <h1 className="text-2xl font-bold">
            {selectedCategory.emoji} {selectedCategory.title} Chat
          </h1>

          <p className="text-sm text-blue-100">
            {chatbotName}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {themeButton}

          <button
            onClick={changeChatbotName}
            className="rounded-lg bg-blue-500 px-3 py-2 text-sm font-semibold text-white hover:bg-blue-400"
          >
            Change Name
          </button>

          <button
            onClick={backToCategories}
            className="rounded-lg bg-blue-500 px-3 py-2 text-sm font-semibold text-white hover:bg-blue-400"
          >
            Categories
          </button>

          <button
            onClick={logout}
            className="rounded-lg bg-white px-4 py-2 font-semibold text-blue-600 hover:bg-blue-50"
          >
            Logout
          </button>
        </div>
      </header>

      <section className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-4 py-6">
        <div className="mb-4 text-center text-sm">
          <span className={connected ? "text-green-500" : "text-red-500"}>
            {connected ? "Connected" : "Connecting..."}
          </span>
        </div>

        <div
          className={`flex-1 space-y-4 overflow-y-auto rounded-2xl p-5 shadow ${
            dark ? "bg-gray-800" : "bg-white"
          }`}
        >
          {messages.length === 0 && (
            <div className="flex h-full min-h-64 flex-col items-center justify-center text-center">
              <div className="mb-4 text-5xl">
                {selectedCategory.emoji}
              </div>

              <h2 className={`mb-2 text-xl font-bold ${dark ? "text-white" : "text-gray-800"}`}>
                Welcome to {selectedCategory.title}!
              </h2>

              <p className={dark ? "text-gray-300" : "text-gray-500"}>
                Start your {selectedCategory.title.toLowerCase()} conversation.
              </p>
            </div>
          )}

          {messages.map((item, index) => (
            <div
              key={index}
              className={`flex ${
                item.sender === "user" ? "justify-end" : "justify-start"
              }`}
            >
              <div className="max-w-[85%]">
                <div
                  className={`whitespace-pre-wrap rounded-2xl px-4 py-3 ${
                    item.sender === "user"
                      ? "bg-blue-600 text-white"
                      : dark
                      ? "bg-gray-700 text-gray-100"
                      : "bg-gray-200 text-gray-800"
                  }`}
                >
                  {item.text}
                </div>

                {item.sender === "bot" && item.messageId && (
                  <div
                    className={`mt-2 rounded-xl border p-3 ${
                      dark
                        ? "border-gray-700 bg-gray-900"
                        : "border-gray-200 bg-gray-50"
                    }`}
                  >
                    <p className={`mb-2 text-sm font-semibold ${dark ? "text-gray-200" : "text-gray-700"}`}>
                      Rate this response
                    </p>

                    <div className="mb-2 flex gap-1">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => {
                            setMessages((previous) =>
                              previous.map((messageItem) =>
                                messageItem.messageId === item.messageId
                                  ? { ...messageItem, rating: star }
                                  : messageItem
                              )
                            );

                            setFeedbackSuccess(null);
                          }}
                          aria-label={`Rate ${star} stars`}
                          className={`text-2xl ${
                            (item.rating ?? 0) >= star
                              ? "text-yellow-400"
                              : dark
                              ? "text-gray-600"
                              : "text-gray-300"
                          }`}
                        >
                          ★
                        </button>
                      ))}
                    </div>

                    <textarea
                      value={
                        feedbackInputs[item.messageId] ??
                        item.feedback ??
                        ""
                      }
                      onChange={(e) => {
                        setFeedbackInputs((previous) => ({
                          ...previous,
                          [item.messageId!]: e.target.value,
                        }));

                        setFeedbackSuccess(null);
                      }}
                      placeholder="Share your feedback (optional)"
                      maxLength={1000}
                      rows={2}
                      className={`mb-2 w-full resize-y rounded-lg border p-2 text-sm outline-none focus:border-blue-500 ${
                        dark
                          ? "border-gray-700 bg-gray-800 text-white placeholder:text-gray-400"
                          : "border-gray-300 bg-white text-gray-800"
                      }`}
                    />

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className={`text-xs ${dark ? "text-gray-400" : "text-gray-500"}`}>
                        {(
                          feedbackInputs[item.messageId] ??
                          item.feedback ??
                          ""
                        ).length}/1000
                      </span>

                      <button
                        type="button"
                        onClick={() => submitFeedback(item)}
                        disabled={
                          !item.rating ||
                          feedbackLoading === item.messageId
                        }
                        className="rounded-lg bg-blue-600 px-3 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-gray-400"
                      >
                        {feedbackLoading === item.messageId
                          ? "Saving..."
                          : item.rating
                          ? "Submit Rating"
                          : "Select Stars"}
                      </button>
                    </div>

                    {feedbackSuccess === item.messageId && (
                      <p className="mt-2 text-sm text-green-500">
                        Feedback saved successfully!
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))}

          {loading && (
            <div className={`text-sm ${dark ? "text-gray-300" : "text-gray-500"}`}>
              AI is thinking...
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {error && (
          <p className="mt-3 text-sm text-red-500">{error}</p>
        )}

        <form onSubmit={sendMessage} className="mt-4 flex gap-3">
          <input
            type="text"
            value={message}
            onChange={(e) => {
              setMessage(e.target.value);
              if (error) setError("");
            }}
            placeholder={`Ask about ${selectedCategory.title.toLowerCase()}...`}
            maxLength={2000}
            className={`flex-1 rounded-xl border p-4 outline-none focus:border-blue-500 ${
              dark
                ? "border-gray-700 bg-gray-800 text-white placeholder:text-gray-400"
                : "border-gray-300 bg-white text-gray-800"
            }`}
          />

          <button
            type="submit"
            disabled={loading || !connected || !message.trim()}
            className="rounded-xl bg-blue-600 px-6 font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-gray-400"
          >
            {loading ? "Sending..." : "Send"}
          </button>
        </form>
      </section>
    </main>
  );
}
