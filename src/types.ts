/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface Todo {
  id: string;
  title: string;
  description?: string;
  completed: boolean;
  dueDate?: string; // e.g. "2026-05-24" or descriptive Hungarian text such as "ma este"
  priority: "low" | "medium" | "high";
  reminder: boolean;
  reminderTime?: string; // "YYYY-MM-DDTHH:mm" for exact scheduling
  notified?: boolean; // track if the user has been notified
  createdAt: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  suggestedTasks?: Array<{
    title: string;
    dueDate?: string;
    priority?: "low" | "medium" | "high";
  }>;
}

export interface NotificationEvent {
  id: string;
  todoId: string;
  title: string;
  message: string;
  time: string;
  read: boolean;
  type: "info" | "warning" | "success" | "alert";
}
