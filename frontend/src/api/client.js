export const API_URL = (import.meta.env?.VITE_API_URL || "http://localhost:8000").replace(/\/$/, "");
export const TOKEN_KEY = "docchat_access_token";

export class ApiError extends Error {
  constructor(message, status = 0) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export function formatError(detail, fallback) {
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) return detail.map((item) => item.msg || "Invalid value").join("; ");
  return fallback;
}

export function createClient({
  baseUrl = API_URL,
  getToken = () => sessionStorage.getItem(TOKEN_KEY),
  onUnauthorized = () => window.dispatchEvent(new Event("docchat:unauthorized")),
  fetcher = (...args) => fetch(...args),
} = {}) {
  async function request(path, { method = "GET", body, auth = true, signal, blob = false } = {}) {
    const headers = {};
    const token = auth ? getToken() : null;
    if (auth && !token) throw new ApiError("Sign in with Google to continue.", 401);
    if (token) headers.Authorization = "Bearer " + token;
    let requestBody;
    if (body instanceof FormData) requestBody = body;
    else if (body !== undefined) {
      headers["Content-Type"] = "application/json";
      requestBody = JSON.stringify(body);
    }
    let response;
    try {
      response = await fetcher(baseUrl + path, { method, headers, body: requestBody, signal, credentials: "omit" });
    } catch (error) {
      if (error.name === "AbortError") throw error;
      throw new ApiError("Cannot reach the backend. Check that FastAPI is running and CORS includes this frontend.");
    }
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      if (response.status === 401 && auth && token) onUnauthorized();
      throw new ApiError(formatError(data.detail, "Request failed (" + response.status + ")"), response.status);
    }
    if (blob) return response.blob();
    return response.status === 204 ? null : response.json();
  }
  const id = encodeURIComponent;
  return {
    auth: {
      challenge: () => request("/api/auth/google/challenge", { method: "POST", body: {}, auth: false }),
      google: (credential) => request("/api/auth/google", { method: "POST", body: { credential }, auth: false }),
      me: (signal) => request("/api/auth/me", { signal })
    },
    health: {
      public: (signal) => request("/api/health", { auth: false, signal }),
      services: (signal) => request("/api/health/services", { signal })
    },
    documents: {
      list: (signal) => request("/api/documents", { signal }),
      get: (documentId) => request("/api/documents/" + id(documentId)),
      upload: (file) => { const form = new FormData(); form.append("file", file); return request("/api/documents/upload", { method: "POST", body: form }); },
      retry: (documentId) => request("/api/documents/" + id(documentId) + "/retry", { method: "POST" }),
      verify: (documentId) => request("/api/documents/" + id(documentId) + "/verify-integrity", { method: "POST" }),
      download: (documentId) => request("/api/documents/" + id(documentId) + "/download", { blob: true }),
      remove: (documentId) => request("/api/documents/" + id(documentId), { method: "DELETE" })
    },
    chat: {
      list: (signal) => request("/api/chat", { signal }),
      create: (title = "New chat") => request("/api/chat/new", { method: "POST", body: { title } }),
      messages: (chatId, signal) => request("/api/chat/" + id(chatId) + "/messages", { signal }),
      query: (body) => request("/api/chat/query", { method: "POST", body }),
      remove: (chatId) => request("/api/chat/" + id(chatId), { method: "DELETE" })
    },
    analytics: { summary: (signal) => request("/api/analytics/summary", { signal }) },
    host: { overview: (signal) => request("/api/host/overview", { signal }) },
    tasks: {
      list: (signal) => request("/api/tasks", { signal }),
      create: (body) => request("/api/tasks", { method: "POST", body }),
      update: (taskId, status) => request("/api/tasks/" + id(taskId), { method: "PATCH", body: { status } }),
      retryEmail: (taskId) => request("/api/tasks/" + id(taskId) + "/retry-email", { method: "POST" }),
      remove: (taskId) => request("/api/tasks/" + id(taskId), { method: "DELETE" })
    }
  };
}

export const api = createClient();
