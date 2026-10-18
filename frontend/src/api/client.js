import axios from "axios";

const api = axios.create({ baseURL: "/api" });

export const uploadFiles   = (formData) => api.post("/upload", formData);
export const connectMongo  = (payload)  => api.post("/connect-mongo", payload);
export const deleteFile    = (filename) => api.delete(`/upload/${filename}`);
export const askQuestion   = (payload)  => api.post("/ask", payload);
export const getSchema     = ()         => api.get("/schema");
export const getHistory    = ()         => api.get("/history");
export const getHealth     = ()         => api.get("/health");