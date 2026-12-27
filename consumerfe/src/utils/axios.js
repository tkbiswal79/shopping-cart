import axios from "axios";

const BASE_URL = import.meta.env.VITE_BASE_URL || "http://localhost:2060";

const API = axios.create({
  baseURL: BASE_URL,
  withCredentials: true,
});

export default API;
