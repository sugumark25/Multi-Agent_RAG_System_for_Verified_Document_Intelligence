import axios from "axios";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";

export const client = axios.create({ baseURL: API_URL });

client.interceptors.request.use((config) => {
  const token = localStorage.getItem("docchat_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

client.interceptors.response.use(
  (response) => response,
  (error) => {
    if (
      error.response?.status === 401 &&
      !window.location.pathname.startsWith("/login")
    ) {
      localStorage.removeItem("docchat_token");
      localStorage.removeItem("docchat_user");
      window.location.href = "/login";
    }
    return Promise.reject(error);
  }
);

export async function login(email: string, password: string) {
  const res = await client.post("/api/auth/login", { email, password });
  return res.data; // { access_token, user }
}

export async function register(email: string, password: string, fullName: string) {
  const res = await client.post("/api/auth/register", {
    email,
    password,
    full_name: fullName,
  });
  return res.data; // { access_token, user }
}

export async function getMe() {
  const res = await client.get("/api/auth/me");
  return res.data;
}

export async function createChat(title?: string) {
  const res = await client.post("/api/chat/new", { title: title || "New chat" });
  return res.data;
}

export async function listChats() {
  const res = await client.get("/api/chat");
  return res.data;
}

export async function getMessages(chatId: string) {
  const res = await client.get(`/api/chat/${chatId}/messages`);
  return res.data;
}

export async function sendQuery(chatId: string, question: string, documentIds?: string[]) {
  const res = await client.post("/api/chat/query", {
    chat_id: chatId,
    conversation_id: chatId,
    question,
    document_ids: documentIds,
  });
  return res.data;
}

export async function uploadDocument(file: File, onProgress?: (percent: number) => void) {
  const formData = new FormData();
  formData.append("file", file);

  const res = await client.post("/api/documents/upload", formData, {
    headers: { "Content-Type": "multipart/form-data" },
    onUploadProgress: (progressEvent) => {
      if (onProgress && progressEvent.total) {
        const percentCompleted = Math.round(
          (progressEvent.loaded * 100) / progressEvent.total
        );
        onProgress(percentCompleted);
      }
    },
  });
  return res.data;
}

export async function listDocuments() {
  const res = await client.get("/api/documents");
  return res.data;
}

export async function getAnalyticsSummary() {
  const res = await client.get("/api/analytics/summary");
  return res.data;
}

export async function getAdminOverview() {
  const res = await client.get("/api/admin/overview");
  return res.data;
}

export async function getAdminUsers() {
  const res = await client.get("/api/admin/users");
  return res.data;
}

export async function adminAddUser(payload: any) {
  const res = await client.post("/api/admin/users", payload);
  return res.data;
}

export async function adminDeleteUser(userId: string) {
  const res = await client.delete(`/api/admin/users/${userId}`);
  return res.data;
}

export async function verifyEmail(email: string, code: string) {
  const res = await client.post("/api/auth/verify", { email, code });
  return res.data; // { access_token, user }
}

export async function adminListDocuments() {
  const res = await client.get("/api/admin/documents");
  return res.data;
}

export async function adminVerifyDocument(docId: string, status: string) {
  const res = await client.post(`/api/admin/documents/${docId}/verify`, { status });
  return res.data;
}

export async function listTasks() {
  const res = await client.get("/api/tasks");
  return res.data;
}

export async function createTask(payload: { title: string; description?: string; assigned_to_id: string; due_date?: string; priority?: string }) {
  const res = await client.post("/api/tasks", payload);
  return res.data;
}

export async function updateTaskStatus(taskId: string, status: string) {
  const res = await client.patch(`/api/tasks/${taskId}?status=${status}`);
  return res.data;
}

export async function deleteTask(taskId: string) {
  const res = await client.delete(`/api/tasks/${taskId}`);
  return res.data;
}

export { client as api };