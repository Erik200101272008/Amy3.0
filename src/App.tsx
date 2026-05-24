/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from "react";
import { 
  Plus, 
  Trash, 
  Check, 
  Sun, 
  Moon, 
  Sparkles, 
  Calendar, 
  Clock, 
  Send, 
  Bell, 
  BellRing, 
  AlertTriangle, 
  CheckCircle2, 
  X, 
  Volume2, 
  VolumeX, 
  Bot, 
  CheckSquare, 
  ChevronRight
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { Todo, ChatMessage, NotificationEvent } from "./types";

export default function App() {
  // Navigation: Welcome / Entrance Screen vs. Main Workspace
  const [showWorkspace, setShowWorkspace] = useState<boolean>(() => {
    return localStorage.getItem("amy_visited") === "true";
  });

  // Theme support
  const [theme, setTheme] = useState<"light" | "dark">(() => {
    return (localStorage.getItem("amy_theme") as "light" | "dark") || "dark";
  });

  // States
  const [todos, setTodos] = useState<Todo[]>(() => {
    const saved = localStorage.getItem("amy_todos");
    if (saved) {
      try { return JSON.parse(saved); } catch (e) { console.error(e); }
    }
    return [
      {
        id: "1",
        title: "Ismerkedés AMY-val, az okos asszisztenssel",
        description: "Próbálj meg chatelni AMY-val! Írd meg neki a teendőidet, pl. 'Szia AMY, holnap délután fogorvoshoz kell mennem'.",
        completed: false,
        priority: "high",
        dueDate: "Ma",
        reminder: true,
        reminderTime: new Date(Date.now() + 5 * 60000).toISOString().slice(0, 16), // 5 min from now
        createdAt: new Date().toISOString()
      },
      {
        id: "2",
        title: "Teendők hozzáadása és módosítása",
        description: "Hozz létre saját feladatokat a bal oldali űrlapon, állíts be prioritást és emlékeztetőt.",
        completed: false,
        priority: "medium",
        reminder: false,
        createdAt: new Date().toISOString()
      }
    ];
  });

  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(() => {
    const saved = localStorage.getItem("amy_chats");
    if (saved) {
      try { return JSON.parse(saved); } catch (e) { console.error(e); }
    }
    return [
      {
        id: "welcome-msg",
        role: "assistant",
        content: "Szia! Én AMY vagyok, a személyes AI asszisztensed. 👋 Segítek rendszerezni a teendőidet és emlékeztetni téged a fontos határidőkre. Írd le bátran mik a terveid mára, és én azonnal kigyűjtöm belőle a To-Do elemeket számodra!",
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      }
    ];
  });

  const [notifications, setNotifications] = useState<NotificationEvent[]>(() => {
    const saved = localStorage.getItem("amy_notifications");
    if (saved) {
      try { return JSON.parse(saved); } catch (e) { console.error(e); }
    }
    return [];
  });

  // Sound settings
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);

  // Todo input form states
  const [newTitle, setNewTitle] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newPriority, setNewPriority] = useState<"low" | "medium" | "high">("medium");
  const [newDueDate, setNewDueDate] = useState("");
  const [newReminderEnabled, setNewReminderEnabled] = useState(false);
  const [newReminderTime, setNewReminderTime] = useState("");

  // Chat input
  const [chatInput, setChatInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);

  // Filters
  const [activeFilter, setActiveFilter] = useState<"all" | "active" | "urgent" | "completed">("all");

  // Local helper / error tracking
  const [systemAlert, setSystemAlert] = useState<{ type: "success" | "error"; message: string } | null>(null);

  // Refs
  const chatBottomRef = useRef<HTMLDivElement>(null);

  // Synchronize dynamic theme classes on root container
  useEffect(() => {
    localStorage.setItem("amy_theme", theme);
  }, [theme]);

  // Save todos
  useEffect(() => {
    localStorage.setItem("amy_todos", JSON.stringify(todos));
  }, [todos]);

  // Save chats
  useEffect(() => {
    localStorage.setItem("amy_chats", JSON.stringify(chatMessages));
  }, [chatMessages]);

  // Save notifications
  useEffect(() => {
    localStorage.setItem("amy_notifications", JSON.stringify(notifications));
  }, [notifications]);

  // Scroll chat to bottom on new message
  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatMessages, isTyping]);

  // Web Audio Synth for custom sound alarm (so it doesn't rely on unsecure external file links)
  const playAlertSound = () => {
    if (!soundEnabled) return;
    try {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioContextClass) return;
      const ctx = new AudioContextClass();
      
      // Sweet double chime
      const t0 = ctx.currentTime;
      
      const osc1 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      osc1.connect(gain1);
      gain1.connect(ctx.destination);
      osc1.type = "sine";
      osc1.frequency.setValueAtTime(523.25, t0); // C5
      gain1.gain.setValueAtTime(0, t0);
      gain1.gain.linearRampToValueAtTime(0.15, t0 + 0.05);
      gain1.gain.exponentialRampToValueAtTime(0.001, t0 + 0.3);
      osc1.start(t0);
      osc1.stop(t0 + 0.35);

      const t1 = t0 + 0.15;
      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.connect(gain2);
      gain2.connect(ctx.destination);
      osc2.type = "sine";
      osc2.frequency.setValueAtTime(659.25, t1); // E5
      gain2.gain.setValueAtTime(0, t1);
      gain2.gain.linearRampToValueAtTime(0.15, t1 + 0.05);
      gain2.gain.exponentialRampToValueAtTime(0.001, t1 + 0.45);
      osc2.start(t1);
      osc2.stop(t1 + 0.5);
    } catch (err) {
      console.warn("Audio error:", err);
    }
  };

  // Reminder background check (evaluates every 5 seconds)
  useEffect(() => {
    const interval = setInterval(() => {
      const now = new Date();
      let updatedSome = false;

      const updatedTodos = todos.map(todo => {
        if (todo.reminder && todo.reminderTime && !todo.completed && !todo.notified) {
          const reminderDate = new Date(todo.reminderTime);
          // Check if reminder date matches or has passed
          if (now >= reminderDate) {
            updatedSome = true;
            // Trigger visual & audio alert
            playAlertSound();
            
            // Add notification to hub
            const newNotif: NotificationEvent = {
              id: Math.random().toString(36).substring(7),
              todoId: todo.id,
              title: "Feladat emlékeztető! ⏰",
              message: `Határidő vagy emlékeztető elérkezett: "${todo.title}"`,
              time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
              read: false,
              type: "alert"
            };
            setNotifications(prev => [newNotif, ...prev]);
            
            // Show dynamic banner
            setSystemAlert({
              type: "success",
              message: `AMY figyelmeztetés: Közeledik a feladatod: "${todo.title}"!`
            });

            return { ...todo, notified: true };
          }
        }
        return todo;
      });

      if (updatedSome) {
        setTodos(updatedTodos);
      }
    }, 5000);

    return () => clearInterval(interval);
  }, [todos, soundEnabled]);

  // Form submission: manual add task
  const handleAddTodo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) {
      showToast("error", "Kérlek adj meg egy feladat címet!");
      return;
    }

    const newTodo: Todo = {
      id: Math.random().toString(36).substring(7),
      title: newTitle.trim(),
      description: newDesc.trim() || undefined,
      completed: false,
      priority: newPriority,
      dueDate: newDueDate.trim() || undefined,
      reminder: newReminderEnabled,
      reminderTime: newReminderEnabled && newReminderTime ? newReminderTime : undefined,
      createdAt: new Date().toISOString()
    };

    setTodos(prev => [newTodo, ...prev]);
    showToast("success", "Új To-Do feladat sikeresen hozzáadva!");

    // Reset Form
    setNewTitle("");
    setNewDesc("");
    setNewPriority("medium");
    setNewDueDate("");
    setNewReminderEnabled(false);
    setNewReminderTime("");
  };

  // Toggle To-Do Completion status
  const toggleTodoProgress = (id: string) => {
    setTodos(prev => prev.map(t => {
      if (t.id === id) {
        const nextState = !t.completed;
        if (nextState) {
          playAlertSound();
        }
        return { ...t, completed: nextState };
      }
      return t;
    }));
  };

  // Delete To-Do item
  const handleDeleteTodo = (id: string) => {
    setTodos(prev => prev.filter(t => t.id !== id));
    showToast("success", "Feladat törölve a listáról.");
  };

  // Show inline system notifications (toast)
  const showToast = (type: "success" | "error", msg: string) => {
    setSystemAlert({ type, message: msg });
    setTimeout(() => {
      setSystemAlert(null);
    }, 4500);
  };

  // Request help on a specific task directly via AMY
  const askAmyAboutTodo = async (todo: Todo) => {
    const promptMessage = `Szia AMY! Segítenél részletesen megtervezni, rendszerezni vagy kidolgozni ezt a teendőmet? Cím: "${todo.title}". ${todo.description ? `Leírás: ${todo.description}.` : ""} ${todo.dueDate ? `Határidő: ${todo.dueDate}.` : ""} Adj hozzá tippeket vagy bontsd részfeladatokra!`;
    
    // Switch to active state and submit prompt
    setChatInput(promptMessage);
    submitChatWithCustomPrompt(promptMessage);
  };

  // Action: Add task automatically from AMY's response bubble suggestion
  const acceptSuggestedTask = (task: { title: string; dueDate?: string; priority?: "low" | "medium" | "high" }) => {
    const newTodo: Todo = {
      id: Math.random().toString(36).substring(7),
      title: task.title,
      completed: false,
      priority: task.priority || "medium",
      dueDate: task.dueDate || undefined,
      reminder: false,
      createdAt: new Date().toISOString()
    };

    setTodos(prev => [newTodo, ...prev]);
    showToast("success", `Javaslat végrehajtva: "${task.title}" felvéve a listára!`);
  };

  // Submit direct chat communication with the backend AMY endpoint
  const handleChatSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    await submitChatWithCustomPrompt(chatInput.trim());
  };

  const submitChatWithCustomPrompt = async (promptToSend: string) => {
    const userMessage: ChatMessage = {
      id: Math.random().toString(36).substring(7),
      role: "user",
      content: promptToSend,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setChatMessages(prev => [...prev, userMessage]);
    setChatInput("");
    setIsTyping(true);

    try {
      // Create context of current todos to feed server-side prompt
      const minimalTodosContext = todos.map(t => ({
        title: t.title,
        completed: t.completed,
        priority: t.priority,
        dueDate: t.dueDate,
        reminderTime: t.reminderTime
      }));

      // Send to server proxy API
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: [...chatMessages, userMessage].map(m => ({
            role: m.role,
            content: m.content
          })),
          currentTodos: minimalTodosContext
        })
      });

      if (!response.ok) {
        throw new Error("Sikertelen kommunikáció a szerverrel.");
      }

      const data = await response.json();

      const assistantMessage: ChatMessage = {
        id: Math.random().toString(36).substring(7),
        role: "assistant",
        content: data.reply || "Szia! Gondom akadt az üzeneted feldolgozásával.",
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        suggestedTasks: data.suggestedTasks || []
      };

      setChatMessages(prev => [...prev, assistantMessage]);
      
      // If there are suggested tasks, let the alert play a quick feedback
      if (data.suggestedTasks && data.suggestedTasks.length > 0) {
        // Trigger alert notify sound
        playAlertSound();
      }

    } catch (err: any) {
      console.error(err);
      const errorMessage: ChatMessage = {
        id: Math.random().toString(36).substring(7),
        role: "assistant",
        content: "Sajnálom, de egy kis műszaki hiba történt a rendszeremben. Biztos beállítottad a GEMINI_API_KEY-t a Beállítások Secrets menüpontjában? Kérlek győződj meg róla, majd próbáljuk újra! 🥺",
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };
      setChatMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsTyping(false);
    }
  };

  // Filter tasks based on selected state tab
  const filteredTodos = todos.filter(t => {
    if (activeFilter === "completed") return t.completed;
    if (activeFilter === "active") return !t.completed;
    if (activeFilter === "urgent") return !t.completed && (t.priority === "high");
    return true; // all
  });

  // Welcome page entry handler
  const handleEnterApp = () => {
    localStorage.setItem("amy_visited", "true");
    setShowWorkspace(true);
    playAlertSound();
  };

  // Reset demo states if needed
  const resetDemo = () => {
    localStorage.removeItem("amy_todos");
    localStorage.removeItem("amy_chats");
    localStorage.removeItem("amy_notifications");
    localStorage.removeItem("amy_visited");
    window.location.reload();
  };

  // Clear single notification
  const clearNotification = (id: string) => {
    setNotifications(prev => prev.filter(n => n.id !== id));
  };

  return (
    <div className={`min-h-screen font-sans transition-all duration-500 ${
      theme === "dark" 
        ? "immersive-gradient-dark text-slate-100" 
        : "immersive-gradient-light text-slate-900"
    }`}>
      
      {/* Visual System Alert Toast */}
      <AnimatePresence>
        {systemAlert && (
          <motion.div 
            initial={{ opacity: 0, y: -50, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.95 }}
            transition={{ type: "spring", damping: 25, stiffness: 350 }}
            className="fixed top-6 left-1/2 -translate-x-1/2 z-50 w-full max-w-md px-4"
          >
            <div className={`shadow-2xl rounded-2xl border p-4 flex items-center justify-between backdrop-blur-xl ${
              systemAlert.type === "success" 
                ? "bg-indigo-650/95 border-indigo-400/50 text-white shadow-indigo-500/10" 
                : "bg-rose-650/95 border-rose-400/50 text-white shadow-rose-500/10"
            }`}>
              <div className="flex items-center gap-3">
                {systemAlert.type === "success" ? <CheckCircle2 className="w-5 h-5 shrink-0 text-indigo-200" /> : <AlertTriangle className="w-5 h-5 shrink-0 text-rose-200" />}
                <p className="text-sm font-medium tracking-tight">{systemAlert.message}</p>
              </div>
              <button 
                onClick={() => setSystemAlert(null)}
                className="hover:scale-110 active:scale-95 transition-transform p-1 text-white/80 hover:text-white rounded-lg hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* State A: OUTSIDE COVER SCREEN AND LOGO - showcasing 'amy1.jpg' */}
      <AnimatePresence mode="wait">
        {!showWorkspace ? (
          <motion.div 
            key="outside-welcome"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, scale: 0.98 }}
            className="flex flex-col items-center justify-center min-h-screen px-4 py-12 relative overflow-hidden"
          >
            {/* Background floating glow aura */}
            <div className="absolute top-1/4 left-1/4 w-96 h-96 rounded-full bg-indigo-500/10 blur-[120px] pointer-events-none" />
            <div className="absolute bottom-1/4 right-1/4 w-96 h-96 rounded-full bg-purple-500/10 blur-[120px] pointer-events-none" />

            <div className="absolute top-6 right-6 flex gap-3 z-20">
              <button 
                onClick={() => setTheme(t => t === "dark" ? "light" : "dark")}
                className={`p-3 rounded-2xl hover:scale-105 active:scale-95 transition-all shadow-lg border backdrop-blur-md ${
                  theme === "dark" 
                    ? "bg-slate-900/60 border-[rgba(255,255,255,0.08)] text-yellow-400 hover:bg-slate-800/60" 
                    : "bg-white/80 border-slate-200 text-slate-800 hover:bg-slate-50"
                }`}
                aria-label="Téma váltása"
              >
                {theme === "dark" ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
              </button>
            </div>

            <div className="w-full max-w-xl text-center space-y-8 z-10">
              {/* Cover Card containing Outside Logo 'amy1.jpg' */}
              <motion.div 
                initial={{ y: 30, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ type: "spring", damping: 25, stiffness: 180, delay: 0.1 }}
                className={`rounded-3xl p-8 shadow-2xl transition-all ${
                  theme === "dark" 
                    ? "immersive-glass-dark" 
                    : "immersive-glass-light"
                }`}
              >
                <div className="relative mx-auto w-56 h-80 rounded-2xl overflow-hidden border border-indigo-500/30 group avatar-glow bg-slate-950">
                  <img 
                    src="/amy1.jpg" 
                    alt="AMY AI Logo" 
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).src = "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=500&auto=format&fit=crop&q=60";
                    }}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/20 to-transparent flex items-end justify-center pb-5">
                    <span className="font-mono text-[10px] tracking-widest text-indigo-300 uppercase bg-indigo-950/80 px-3 py-1 rounded-full border border-indigo-500/30 backdrop-blur-sm">
                      AMY COVERS
                    </span>
                  </div>
                </div>

                <div className="mt-8 space-y-3">
                  <h1 className="text-4xl font-display font-extrabold tracking-tight">
                    <span className="bg-gradient-to-r from-cyan-400 via-indigo-400 to-purple-500 bg-clip-text text-transparent">AMY</span> AI Asszisztens
                  </h1>
                  <p className={`text-sm leading-relaxed px-4 ${theme === "dark" ? "text-slate-400" : "text-slate-600"}`}>
                    Intelligens teendőlista és személyes segítőtárs magyar nyelven. Rendszerezd teendőidet, kapj valós idejű figyelmeztetéseket, és csevegj az AI asszisztenseddel.
                  </p>
                </div>
              </motion.div>

              {/* Enter Button */}
              <motion.button 
                whileHover={{ scale: 1.02, y: -2 }}
                whileTap={{ scale: 0.98 }}
                onClick={handleEnterApp}
                className="w-full sm:w-auto px-10 py-4 rounded-2xl font-display font-semibold text-lg bg-indigo-600 hover:bg-indigo-500 text-white shadow-xl shadow-indigo-505/20 transition-all flex items-center justify-center gap-3 cursor-pointer"
              >
                <span>Belépés a Munkatérbe</span>
                <ChevronRight className="w-5 h-5 animate-pulse" />
              </motion.button>

              <div className="text-[10px] text-slate-500 font-mono tracking-wider uppercase">
                AMY OS v2.56 • Készült AI Studio környezetben
              </div>
            </div>
          </motion.div>
        ) : (
          
          /* State B: INITIALIZED APPLICATION WORKSPACE - showcasing 'amy2.jpg' */
          <motion.div 
            key="inside-workspace"
            initial={{ opacity: 0, scale: 0.992 }}
            animate={{ opacity: 1, scale: 1 }}
            className="flex flex-col min-h-screen"
          >
            {/* Upper Header */}
            <header className={`sticky top-0 z-30 transition-all ${
              theme === "dark" 
                ? "bg-[#05070a]/80 border-b border-[rgba(255,255,255,0.08)] backdrop-blur-md" 
                : "bg-white/80 border-b border-black/5 backdrop-blur-md"
            }`}>
              <div className="max-w-7xl mx-auto px-4 py-4 flex items-center justify-between">
                
                {/* Brand Logo & Platform details */}
                <div className="flex items-center gap-3">
                  <div 
                    className="relative w-11 h-11 rounded-full overflow-hidden border border-indigo-500/40 cursor-pointer avatar-glow shrink-0 bg-slate-950" 
                    onClick={() => setShowWorkspace(false)}
                  >
                    <img 
                      src="/amy1.jpg" 
                      alt="Amy Original Logo" 
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        (e.currentTarget as HTMLImageElement).src = "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=100";
                      }}
                    />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-display font-bold text-xl tracking-tight bg-gradient-to-r from-cyan-400 via-indigo-400 to-purple-500 bg-clip-text text-transparent font-extrabold">AMY AI</span>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-md bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 font-bold">AKTÍV</span>
                    </div>
                    <p className="text-[9px] text-slate-500 font-mono tracking-wider uppercase">INTEGRÁLT TO-DO ASSZISZTENS</p>
                  </div>
                </div>

                {/* Right Header Navigation Panel tools */}
                <div className="flex items-center gap-2">
                  
                  {/* Audio toggle button */}
                  <button 
                    onClick={() => setSoundEnabled(!soundEnabled)}
                    className={`p-2.5 rounded-xl hover:scale-105 transition-all text-xs flex items-center justify-center border shadow-sm ${
                      soundEnabled 
                        ? (theme === "dark" ? "bg-slate-900/60 border-[rgba(255,255,255,0.08)] text-emerald-400 hover:bg-slate-800/60" : "bg-white border-slate-200 text-emerald-600 hover:bg-slate-50")
                        : (theme === "dark" ? "bg-slate-900/60 border-[rgba(255,255,255,0.08)] text-slate-500 hover:bg-slate-800/60" : "bg-white border-slate-200 text-slate-400 hover:bg-slate-50")
                    }`}
                    title={soundEnabled ? "Hangjelzések bekapcsolva" : "Hangjelzések kikapcsolva"}
                  >
                    {soundEnabled ? <Volume2 className="w-4.5 h-4.5" /> : <VolumeX className="w-4.5 h-4.5" />}
                  </button>

                  {/* Dark Mode switcher */}
                  <button 
                    onClick={() => setTheme(t => t === "dark" ? "light" : "dark")}
                    className={`p-2.5 rounded-xl hover:scale-105 transition-all border shadow-sm ${
                      theme === "dark" 
                        ? "bg-slate-900/60 border-[rgba(255,255,255,0.08)] text-yellow-400 hover:bg-slate-800/60" 
                        : "bg-white border-slate-200 text-slate-800 hover:bg-slate-50"
                    }`}
                    title="Téma váltása"
                  >
                    {theme === "dark" ? <Sun className="w-4.5 h-4.5" /> : <Moon className="w-4.5 h-4.5" />}
                  </button>

                  {/* Back to Home Launcher */}
                  <button 
                    onClick={() => setShowWorkspace(false)}
                    className={`px-3.5 py-2 text-xs font-semibold rounded-xl border hover:scale-105 transition-all shadow-sm ${
                      theme === "dark" 
                        ? "bg-slate-900/60 border-[rgba(255,255,255,0.08)] text-slate-300 hover:text-white hover:bg-slate-800/60" 
                        : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    Kezdőlap
                  </button>

                  <button 
                    onClick={resetDemo}
                    className="p-2.5 rounded-xl text-slate-500 hover:text-rose-550 hover:bg-rose-500/10 transition-all font-semibold"
                    title="Munkaterület alaphelyzetbe állítása"
                  >
                    <Trash className="w-4.5 h-4.5" />
                  </button>

                </div>

              </div>
            </header>

            {/* Notification Bar Dropdown */}
            {notifications.length > 0 && (
              <div className={`border-b ${
                theme === "dark" 
                  ? "bg-indigo-950/20 border-b border-[rgba(255,255,255,0.06)]" 
                  : "bg-indigo-50/60 border-b border-indigo-100/80"
              }`}>
                <div className="max-w-7xl mx-auto px-4 py-2.5 flex gap-3 overflow-x-auto items-center">
                  <span className="text-[11px] shrink-0 font-bold font-mono text-indigo-400 uppercase tracking-widest flex items-center gap-1.5 animate-pulse">
                    <BellRing className="w-4 h-4 text-indigo-500" /> ÉRTESÍTÉSEK ({notifications.length}):
                  </span>
                  <div className="flex gap-2 py-1 items-center overflow-x-auto">
                    {notifications.map(n => (
                      <div 
                        key={n.id}
                        className={`text-xs px-3.5 py-1 rounded-xl flex items-center gap-2 border shadow-sm shrink-0 ${
                          theme === "dark" 
                            ? "bg-slate-900 border-indigo-500/30 text-indigo-200" 
                            : "bg-white border-indigo-100 text-indigo-950"
                        }`}
                      >
                        <span className="font-bold text-emerald-400 font-mono text-[9px]">{n.time}</span>
                        <span className="truncate max-w-[200px] font-medium">{n.message}</span>
                        <button 
                          onClick={() => clearNotification(n.id)}
                          className="hover:text-rose-450 p-0.5 rounded-full hover:bg-rose-500/10 transition-colors"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                  <button 
                    onClick={() => setNotifications([])}
                    className="text-[10px] hover:underline hover:text-indigo-450 text-slate-400 font-bold shrink-0 ml-auto uppercase tracking-wider font-mono"
                  >
                    Mind törlése
                  </button>
                </div>
              </div>
            )}

            {/* Main Application Content Grid layout */}
            <main className="flex-1 max-w-7xl w-full mx-auto px-4 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 pb-12">
              
              {/* LEFT CONTAINER: To-Do List Workspace (Grid Columns 7) */}
              <section className="lg:col-span-12 xl:col-span-7 flex flex-col gap-6">
                
                {/* Section header: Quick stats and layout */}
                <div className={`rounded-3xl p-6 transition-all ${
                  theme === "dark" 
                    ? "immersive-glass-dark" 
                    : "immersive-glass-light"
                }`}>
                  <h2 className="text-2xl font-display font-extrabold flex items-center gap-2.5">
                    <CheckSquare className="w-6 h-6 text-indigo-400" />
                    <span>Teendőim Rendszere</span>
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Adhatsz hozzá feladatokat manuálisan, vagy bízd rá AMY-ra a tervezést!
                  </p>

                  {/* Filter tabs and indicators */}
                  <div className="flex flex-wrap gap-2 mt-5">
                    {[
                      { id: "all", label: "Összes teendő", count: todos.length },
                      { id: "active", label: "Aktív", count: todos.filter(t => !t.completed).length },
                      { id: "urgent", label: "Sürgős 🔴", count: todos.filter(t => !t.completed && t.priority === "high").length },
                      { id: "completed", label: "Befejezett", count: todos.filter(t => t.completed).length }
                    ].map(tab => (
                      <button
                        key={tab.id}
                        onClick={() => setActiveFilter(tab.id as any)}
                        className={`px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer transition-all ${
                          activeFilter === tab.id
                            ? "bg-indigo-600 text-white shadow-lg shadow-indigo-500/25"
                            : (theme === "dark" 
                                ? "bg-slate-950/40 text-slate-400 hover:text-white border border-[rgba(255,255,255,0.04)] hover:bg-slate-900" 
                                : "bg-white text-slate-600 hover:bg-slate-100 border border-slate-200/60")
                        }`}
                      >
                        {tab.label} ({tab.count})
                      </button>
                    ))}
                  </div>
                </div>

                {/* Form: Add To-Do item manually */}
                <form 
                  onSubmit={handleAddTodo}
                  className={`rounded-3xl p-6 space-y-4 transition-all ${
                    theme === "dark" 
                      ? "immersive-glass-dark" 
                      : "immersive-glass-light"
                  }`}
                >
                  <h3 className="text-xs font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2 font-mono">
                    <Plus className="w-4.5 h-4.5 text-indigo-400" /> ÚJ FELADAT FELVÉTELE
                  </h3>

                  <div className="space-y-3">
                    {/* Upper Line: title */}
                    <div>
                      <input 
                        type="text"
                        placeholder="Mit szeretnél elintézni?"
                        value={newTitle}
                        onChange={(e) => setNewTitle(e.target.value)}
                        className={`w-full px-4 py-3.5 rounded-xl border text-sm transition-all outline-none ${
                          theme === "dark" 
                            ? "bg-slate-950/60 border-[rgba(255,255,255,0.08)] text-slate-100 placeholder:text-slate-500 focus:border-indigo-500 focus:bg-slate-950" 
                            : "bg-white border-slate-200 text-slate-800 placeholder:text-slate-400 focus:border-indigo-500"
                        }`}
                      />
                    </div>

                    {/* Description - Optional */}
                    <div>
                      <textarea
                        placeholder="Részletesen leírás vagy feljegyzés (opcionális)..."
                        value={newDesc}
                        onChange={(e) => setNewDesc(e.target.value)}
                        rows={2}
                        className={`w-full px-4 py-3 rounded-xl border text-sm transition-all outline-none resize-none ${
                          theme === "dark" 
                            ? "bg-slate-950/60 border-[rgba(255,255,255,0.08)] text-slate-100 placeholder:text-slate-500 focus:border-indigo-500 focus:bg-slate-950" 
                            : "bg-white border-slate-200 text-slate-800 placeholder:text-slate-400 focus:border-indigo-500"
                        }`}
                      />
                    </div>

                    {/* Metadata Selector settings */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      
                      {/* PrioritySelector */}
                      <div>
                        <label className="block text-[10px] uppercase font-bold text-slate-500 mb-1 ml-1 font-mono tracking-wider">Prioritás</label>
                        <select
                          value={newPriority}
                          onChange={(e) => setNewPriority(e.target.value as any)}
                          className={`w-full px-3.5 py-3 rounded-xl border text-xs outline-none transition-all ${
                            theme === "dark" 
                              ? "bg-slate-950/60 border-[rgba(255,255,255,0.08)] text-slate-200 hover:border-slate-700" 
                              : "bg-white border-slate-200 text-slate-700 hover:border-slate-300"
                          }`}
                        >
                          <option value="low">Alacsony prioritás</option>
                          <option value="medium">Közepes prioritás</option>
                          <option value="high">Magas prioritás 🔴</option>
                        </select>
                      </div>

                      {/* Due date input */}
                      <div>
                        <label className="block text-[10px] uppercase font-bold text-slate-500 mb-1 ml-1 font-mono tracking-wider">Határidő</label>
                        <input 
                          type="text"
                          placeholder="pl: ma délután, 18:05"
                          value={newDueDate}
                          onChange={(e) => setNewDueDate(e.target.value)}
                          className={`w-full px-3.5 py-3 rounded-xl border text-xs outline-none transition-all ${
                            theme === "dark" 
                              ? "bg-slate-955 border-[rgba(255,255,255,0.08)] text-slate-200 placeholder:text-slate-600 focus:border-indigo-500" 
                              : "bg-white border-slate-200 text-slate-700 placeholder:text-slate-400 focus:border-indigo-500"
                          }`}
                        />
                      </div>

                      {/* Reminder setup */}
                      <div className="flex flex-col justify-end">
                        <button
                          type="button"
                          onClick={() => setNewReminderEnabled(!newReminderEnabled)}
                          className={`w-full px-3.5 py-3.5 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                            newReminderEnabled 
                              ? "bg-indigo-600 text-white border-indigo-550 shadow-md shadow-indigo-500/10" 
                              : (theme === "dark" 
                                  ? "bg-slate-950/60 border-[rgba(255,255,255,0.08)] text-slate-400 hover:text-slate-200" 
                                  : "bg-white border-slate-200 text-slate-605 hover:bg-slate-50")
                          }`}
                        >
                          <Bell className={`w-3.5 h-3.5 ${newReminderEnabled ? "animate-bounce" : ""}`} />
                          <span>{newReminderEnabled ? "Emlékeztető Aktív" : "Kérsz emlékeztetőt?"}</span>
                        </button>
                      </div>

                    </div>

                    {/* Conditional: Reminder alert clock */}
                    <AnimatePresence>
                      {newReminderEnabled && (
                        <motion.div 
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          className="overflow-hidden space-y-1"
                        >
                          <label className="block text-[10px] uppercase font-bold text-indigo-400 font-mono tracking-wider">
                            Emlékeztető pontos napja és ideje
                          </label>
                          <input 
                            type="datetime-local"
                            value={newReminderTime}
                            onChange={(e) => setNewReminderTime(e.target.value)}
                            className={`w-full px-4 py-3 rounded-xl border text-xs outline-none transition-all ${
                              theme === "dark" 
                                ? "bg-slate-950 border-[rgba(255,255,255,0.08)] text-slate-100 focus:border-indigo-500" 
                                : "bg-white border-slate-200 text-slate-800 focus:border-indigo-500"
                            }`}
                          />
                          <p className="text-[10px] text-slate-500 font-mono">
                            A rendszer folyamatosan ellenőrzi a megadott időt, és ha eléri, figyelmeztetést kapsz.
                          </p>
                        </motion.div>
                      )}
                    </AnimatePresence>

                    {/* Form submit button */}
                    <button
                      type="submit"
                      className="w-full py-3.5 rounded-xl font-display font-bold text-sm bg-indigo-600 hover:bg-indigo-500 text-white transition-all shadow-lg hover:shadow-indigo-505/20 cursor-pointer flex items-center justify-center gap-2 lg:subpixel-antialiased"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Hozzáadás a teendőkhöz</span>
                    </button>

                  </div>
                </form>

                {/* List: Filtered To-Do Items Grid/List */}
                <div className="space-y-3">
                  <AnimatePresence mode="popLayout">
                    {filteredTodos.length === 0 ? (
                      <motion.div 
                        initial={{ opacity: 0, scale: 0.98 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.98 }}
                        className={`rounded-3xl p-12 text-center border transition-all ${
                          theme === "dark" 
                            ? "bg-slate-900/10 border-[rgba(255,255,255,0.04)]" 
                            : "bg-slate-100/60 border-slate-250"
                        }`}
                      >
                        <Bot className="w-12 h-12 text-indigo-500/40 mx-auto mb-4" />
                        <p className="font-semibold text-slate-400">Nincs megjeleníthető feladat ebben a nézetben.</p>
                        <p className="text-xs text-slate-500 mt-1">Érintsd meg a tippeket, vagy írj AMY-nak újak felvételéhez!</p>
                      </motion.div>
                    ) : (
                      filteredTodos.map((todo, idx) => (
                        <motion.div
                          key={todo.id}
                          layout
                          initial={{ opacity: 0, y: 15 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, scale: 0.98 }}
                          transition={{ duration: 0.2, delay: idx * 0.03 }}
                          className={`rounded-2xl p-4.5 border transition-all flex flex-col md:flex-row gap-4 items-start md:items-center justify-between shadow-sm relative overflow-hidden group ${
                            todo.completed 
                              ? (theme === "dark" ? "bg-slate-950/20 border-slate-950/50 opacity-50" : "bg-slate-100/80 border-slate-200/50 opacity-60")
                              : (theme === "dark" 
                                  ? "bg-brand-card-dark/30 hover:bg-brand-card-hover-dark/40 border-[rgba(255,255,255,0.08)] shadow-[0_2px_12px_rgba(0,0,0,0.15)]" 
                                  : "bg-white hover:bg-slate-50/80 border-slate-200/80 hover:border-indigo-200 shadow-[0_4px_16px_rgba(99,102,241,0.02)]")
                          }`}
                        >
                          {/* Checked indicator line glow effect */}
                          {todo.completed && (
                            <div className="absolute top-0 bottom-0 left-0 w-1.5 bg-indigo-500" />
                          )}

                          {/* Left contents column */}
                          <div className="flex gap-3 px-1 flex-1">
                            {/* Checkbox */}
                            <button
                              type="button"
                              onClick={() => toggleTodoProgress(todo.id)}
                              className={`w-6 h-6 rounded-lg border-2 flex items-center justify-center shrink-0 mt-0.5 transition-all cursor-pointer ${
                                todo.completed 
                                  ? "bg-indigo-600 border-indigo-500 text-white" 
                                  : (theme === "dark" ? "border-slate-700 hover:border-indigo-400" : "border-slate-300 hover:border-indigo-500")
                              }`}
                            >
                              {todo.completed && <Check className="w-4 h-4 stroke-[3px]" />}
                            </button>

                            {/* Task Info details text */}
                            <div className="space-y-1">
                              <h4 className={`text-sm font-semibold tracking-tight transition-all ${
                                todo.completed ? "line-through text-slate-500" : "text-slate-100"
                              } ${theme !== "dark" && !todo.completed ? "text-slate-800" : ""}`}>
                                {todo.title}
                              </h4>
                              {todo.description && (
                                <p className={`text-xs leading-relaxed ${theme === "dark" ? "text-slate-400" : "text-slate-600"}`}>
                                  {todo.description}
                                </p>
                              )}

                              {/* Badges row & dates */}
                              <div className="flex flex-wrap gap-2 items-center pt-2">
                                
                                {/* Priority indicator */}
                                <span className={`text-[9px] font-bold font-mono tracking-wider uppercase px-2.5 py-0.5 rounded-full ${
                                  todo.priority === "high" 
                                    ? "bg-rose-500/10 text-rose-400 border border-rose-500/20" 
                                    : todo.priority === "medium"
                                      ? "bg-amber-500/10 text-amber-400 border border-amber-500/20"
                                      : "bg-cyan-500/10 text-cyan-400 border border-cyan-500/20"
                                }`}>
                                  {todo.priority === "high" ? "Sürgős" : todo.priority === "medium" ? "Közepes" : "Ráér"}
                                </span>

                                {/* Due Date badge if exists */}
                                {todo.dueDate && (
                                  <span className={`text-[9px] font-semibold px-2.5 py-0.5 rounded-full flex items-center gap-1.5 border ${
                                    theme === "dark" ? "bg-slate-950 border-[rgba(255,255,255,0.05)] text-slate-300" : "bg-slate-50 border-slate-200 text-slate-700"
                                  }`}>
                                    <Calendar className="w-3.5 h-3.5 text-indigo-405 shrink-0" />
                                    <span>{todo.dueDate}</span>
                                  </span>
                                )}

                                {/* Specific Scheduler alert timer if active */}
                                {todo.reminder && todo.reminderTime && (
                                  <span className={`text-[9px] font-mono px-2.5 py-0.5 rounded-full flex items-center gap-1.5 border ${
                                    todo.notified 
                                      ? "bg-rose-500/10 border-rose-500/20 text-rose-400" 
                                      : "bg-emerald-500/10 border-emerald-500/20 text-emerald-405 animate-pulse"
                                  }`}>
                                    <Clock className="w-3.5 h-3.5 text-indigo-405 shrink-0" />
                                    <span>{new Date(todo.reminderTime).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>
                                    {todo.notified && <span className="text-[8px] italic font-bold">(Riasztott)</span>}
                                  </span>
                                )}

                              </div>
                            </div>
                          </div>

                          {/* Right functional buttons section (Delete, Ask AMY help) */}
                          <div className="flex items-center gap-1.5 self-end md:self-center">
                            
                            {/* Ask AMY AI assistant about this task */}
                            {!todo.completed && (
                              <button
                                type="button"
                                onClick={() => askAmyAboutTodo(todo)}
                                className={`px-3 py-1.5 rounded-xl text-[11px] font-bold flex items-center gap-1.5 transition-all border shrink-0 cursor-pointer ${
                                  theme === "dark" 
                                    ? "bg-slate-950 border-[rgba(255,255,255,0.08)] text-indigo-350 hover:text-indigo-200 hover:bg-indigo-950/20" 
                                    : "bg-indigo-50 border-indigo-100/80 text-indigo-700 hover:bg-indigo-100"
                                }`}
                                title="AMY elemzi ezt a feladatot"
                              >
                                <Sparkles className="w-3.5 h-3.5 text-indigo-400 animate-pulse" />
                                <span>AMY Tervező</span>
                              </button>
                            )}

                            {/* Delete Todo button */}
                            <button
                              type="button"
                              onClick={() => handleDeleteTodo(todo.id)}
                              className={`p-2 rounded-xl transition-all border cursor-pointer ${
                                theme === "dark" 
                                  ? "bg-slate-950 border-[rgba(255,255,255,0.08)] text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 hover:border-rose-500/20" 
                                  : "bg-slate-50 border-slate-205 text-slate-500 hover:text-rose-600 hover:bg-rose-50"
                              }`}
                              aria-label="Törlés"
                            >
                              <Trash className="w-3.5 h-3.5" />
                            </button>

                          </div>

                        </motion.div>
                      ))
                    )}
                  </AnimatePresence>
                </div>

              </section>

              {/* RIGHT CONTAINER: AMY AI ASSISTANT CHAT HUB (Grid Columns 5) */}
              <section className="lg:col-span-12 xl:col-span-5 flex flex-col h-[720px] xl:h-auto min-h-[550px]">
                
                {/* Chat Panel layout with headers and static assets representation */}
                <div className={`rounded-3xl flex flex-col h-full overflow-hidden transition-all ${
                  theme === "dark" 
                    ? "immersive-glass-dark" 
                    : "immersive-glass-light"
                }`}>
                  
                  {/* Chat Assistant Header (Profile details showcasing 'amy2.jpg') */}
                  <div className={`p-4.5 border-b flex items-center gap-3 justify-between ${
                    theme === "dark" 
                      ? "bg-slate-950/40 border-[rgba(255,255,255,0.08)]" 
                      : "bg-slate-50/50 border-slate-205"
                  }`}>
                    
                    <div className="flex items-center gap-3">
                      {/* Inside Avatar 'amy2.jpg' */}
                      <div className="relative">
                        <div className="w-12 h-12 rounded-full overflow-hidden border-2 border-indigo-500 avatar-glow bg-slate-950">
                          <img 
                            src="/amy2.jpg" 
                            alt="AMY Profile" 
                            className="w-full h-full object-cover"
                            referrerPolicy="no-referrer"
                            onError={(e) => {
                              (e.currentTarget as HTMLImageElement).src = "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=100";
                            }}
                          />
                        </div>
                        <div className="absolute right-0 bottom-0 w-3 h-3 rounded-full bg-emerald-500 border-2 border-slate-950 animate-ping" />
                        <div className="absolute right-0 bottom-0 w-3 h-3 rounded-full bg-emerald-500 border-2 border-slate-950" />
                      </div>

                      <div>
                        <h3 className="font-display font-extrabold text-base leading-tight tracking-tight">AMY</h3>
                        <p className="text-[10px] uppercase font-bold text-slate-400 font-mono tracking-wider">Személyes AI Asszisztens</p>
                      </div>
                    </div>

                    <div className="text-right">
                      {isTyping ? (
                        <span className="text-xs text-indigo-400 animate-pulse font-mono font-bold tracking-wider uppercase">Gondolkodik...</span>
                      ) : (
                        <span className="text-[9px] font-bold text-slate-500 bg-slate-500/10 border border-slate-500/20 px-2.5 py-0.5 rounded-full font-mono">ONLINE</span>
                      )}
                    </div>

                  </div>

                  {/* Suggestion Starter actions chips */}
                  <div className={`px-4 py-3 border-b flex gap-2 items-center overflow-x-auto ${
                    theme === "dark" 
                      ? "bg-slate-955/20 border-b border-[rgba(255,255,255,0.04)]" 
                      : "bg-slate-50/30 border-b border-slate-150/50"
                  }`}>
                    <span className="text-[10px] shrink-0 font-bold text-indigo-400 font-mono uppercase tracking-wider">Gyors tippek:</span>
                    <button
                      type="button"
                      onClick={() => setChatInput("Hogyan tudnék rendszert vinni a mai teendőim közé? Adj napi tervet!")}
                      className="text-[10px] font-medium px-3 py-1.2 rounded-full bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-300 shrink-0 border border-indigo-500/20 transition-all cursor-pointer"
                    >
                      💡 Napi tervező
                    </button>
                    <button
                      type="button"
                      onClick={() => setChatInput("Adj 3 kiemelten fontos dolgot, amit egy kezdő To-Do feladatként felvehet!")}
                      className="text-[10px] font-medium px-3 py-1.2 rounded-full bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-300 shrink-0 border border-indigo-500/20 transition-all cursor-pointer"
                    >
                      🚀 Fejlesztés To-Do
                    </button>
                    <button
                      type="button"
                      onClick={() => setChatInput("Még ma be kell fejeznem a munkámat 20:00-ig, kérlek emlékeztess!")}
                      className="text-[10px] font-medium px-3 py-1.2 rounded-full bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-300 shrink-0 border border-indigo-500/20 transition-all cursor-pointer"
                    >
                      ⏰ Munka határidő
                    </button>
                  </div>

                  {/* Chat Message Box Area Container */}
                  <div className={`flex-1 overflow-y-auto p-4 space-y-4 ${
                    theme === "dark" ? "bg-slate-950/20" : "bg-slate-50/10"
                  }`}>
                    <AnimatePresence>
                      {chatMessages.map((msg) => (
                        <motion.div
                          key={msg.id}
                          initial={{ opacity: 0, y: 12 }}
                          animate={{ opacity: 1, y: 0 }}
                          className={`flex gap-3 leading-relaxed text-sm ${
                            msg.role === "user" ? "justify-end" : "justify-start"
                          }`}
                        >
                          {/* Profile thumbnail inside if message is from AMY */}
                          {msg.role === "assistant" && (
                            <div className="w-8.5 h-8.5 rounded-full overflow-hidden shrink-0 mt-0.5 border border-indigo-500/30">
                              <img 
                                src="/amy2.jpg" 
                                alt="Amy mini icon" 
                                className="w-full h-full object-cover animate-pulse"
                                referrerPolicy="no-referrer"
                                onError={(e) => {
                                  (e.currentTarget as HTMLImageElement).src = "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=50";
                                }}
                              />
                            </div>
                          )}

                          <div className={`max-w-[85%] rounded-2xl p-4 shadow-sm ${
                            msg.role === "user"
                              ? "bg-indigo-600 text-white rounded-tr-none shadow-indigo-650/10"
                              : (theme === "dark" 
                                  ? "bg-slate-900 border border-[rgba(255,255,255,0.08)] text-slate-200 rounded-tl-none font-medium" 
                                  : "bg-white border border-slate-200 text-slate-805 rounded-tl-none shadow-sm")
                          }`}>
                            {/* Message text content block */}
                            <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>

                            {/* CONDITIONAL: If AMY has returned SUGGESTED TASKS kinyert To-Dos */}
                            {msg.suggestedTasks && msg.suggestedTasks.length > 0 && (
                              <div className="mt-4 pt-3.5 border-t border-indigo-500/10 space-y-2">
                                <span className="text-[10px] uppercase font-bold text-indigo-400 font-mono tracking-widest flex items-center gap-1.5 animate-pulse">
                                  <Sparkles className="w-3.5 h-3.5" /> AMY KINYERT TO-DO JAVASLATAI:
                                </span>
                                <div className="space-y-2">
                                  {msg.suggestedTasks.map((t, index) => (
                                    <div 
                                      key={index}
                                      className={`p-3 rounded-xl border flex items-center justify-between gap-2.5 transition-all ${
                                        theme === "dark" 
                                          ? "bg-slate-950 border-indigo-500/25 hover:border-indigo-500/45" 
                                          : "bg-slate-50 border-indigo-105 hover:border-indigo-300"
                                      }`}
                                    >
                                      <div>
                                        <p className="text-xs font-bold leading-snug">{t.title}</p>
                                        <div className="flex gap-2 pt-1 font-mono text-[9px]">
                                          {t.dueDate && (
                                            <span className="text-slate-400">📅 {t.dueDate}</span>
                                          )}
                                          {t.priority && (
                                            <span className="font-bold uppercase text-indigo-400">{t.priority}</span>
                                          )}
                                        </div>
                                      </div>

                                      {/* Quick button to adopt and append to tasks */}
                                      <button
                                        type="button"
                                        onClick={() => acceptSuggestedTask(t)}
                                        className="p-1.5 px-3 text-[10px] rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-bold flex items-center gap-1 transition-all shrink-0 cursor-pointer shadow-sm active:scale-95 text-xs font-mono"
                                        title="Hozzáadás a listámhoz"
                                      >
                                        <Plus className="w-3.5 h-3.5 stroke-[3px]" />
                                        <span>Felveszem</span>
                                      </button>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}

                            {/* Message timestamp */}
                            <span className="block text-[9px] text-slate-500 mt-2 text-right font-mono">
                              {msg.timestamp}
                            </span>
                          </div>

                        </motion.div>
                      ))}
                    </AnimatePresence>

                    {/* Loader typing state indicator */}
                    {isTyping && (
                      <div className="flex gap-3 leading-relaxed text-sm justify-start">
                        <div className="w-8.5 h-8.5 rounded-full overflow-hidden shrink-0 mt-0.5 border border-indigo-500/30 bg-slate-950">
                          <img 
                            src="/amy2.jpg" 
                            alt="Amy typing icon" 
                            className="w-full h-full object-cover animate-pulse"
                            referrerPolicy="no-referrer"
                          />
                        </div>
                        <div className={`rounded-2xl p-4 shadow-sm rounded-tl-none flex items-center gap-1.5 max-w-[85%] ${
                          theme === "dark" ? "bg-slate-900 border border-[rgba(255,255,255,0.08)]" : "bg-white border border-slate-200"
                        }`}>
                          <div className="w-2 h-2 rounded-full bg-indigo-500 animate-bounce" style={{ animationDelay: '0ms' }} />
                          <div className="w-2 h-2 rounded-full bg-indigo-500 animate-bounce" style={{ animationDelay: '150ms' }} />
                          <div className="w-2 h-2 rounded-full bg-indigo-500 animate-bounce" style={{ animationDelay: '300ms' }} />
                        </div>
                      </div>
                    )}

                    <div ref={chatBottomRef} />
                  </div>

                  {/* Input Chat Control Box */}
                  <form 
                    onSubmit={handleChatSubmit}
                    className={`p-4 border-t transition-all ${
                      theme === "dark" 
                        ? "bg-slate-950/40 border-[rgba(255,255,255,0.08)]" 
                        : "bg-slate-50 border-slate-200"
                    }`}
                  >
                    <div className="flex gap-2">
                      <input 
                        type="text"
                        placeholder="Írd ide a feladatot, pl: 'Holnap reggel megbeszélés'"
                        value={chatInput}
                        onChange={(e) => setChatInput(e.target.value)}
                        disabled={isTyping}
                        className={`flex-1 px-4 py-3 rounded-xl border text-sm transition-all outline-none ${
                          theme === "dark" 
                            ? "bg-slate-955 border-[rgba(255,255,255,0.08)] text-slate-100 placeholder:text-slate-500 focus:border-indigo-500 font-medium" 
                            : "bg-white border-slate-205 text-slate-800 placeholder:text-slate-400 focus:border-indigo-500"
                        }`}
                      />
                      <button
                        type="submit"
                        disabled={isTyping || !chatInput.trim()}
                        className="p-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-medium shadow-md hover:shadow-indigo-505/20 transition-all shrink-0 cursor-pointer flex items-center justify-center pointer-events-auto"
                      >
                        <Send className="w-4 h-4" />
                      </button>
                    </div>
                  </form>

                </div>

              </section>

            </main>

            {/* Footer */}
            <footer className={`py-6 mt-auto border-t text-center text-[10px] font-mono tracking-widest text-slate-500 uppercase ${
              theme === "dark" ? "border-slate-900" : "border-slate-200"
            }`}>
              AMY OKOS ASSZISZTENS • MAGYAR NYELVŰ AI ASSZISZTENS TO-DO INTEGRÁCIÓVAL • AI STUDIO 2026
            </footer>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
