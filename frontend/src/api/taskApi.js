import axiosInstance from './axiosInstance';

export const taskApi = {
  getAll: async (params = {}) => {
    const { data } = await axiosInstance.get('/tasks', { params });
    return data;
  },
  getById: async (id) => {
    const { data } = await axiosInstance.get(`/tasks/${id}`);
    return data;
  },
  create: async (payload) => {
    const { data } = await axiosInstance.post('/tasks', payload);
    return data;
  },
  update: async (id, payload) => {
    const { data } = await axiosInstance.put(`/tasks/${id}`, payload);
    return data;
  },
  updateStatus: async (id, status) => {
    const { data } = await axiosInstance.patch(`/tasks/${id}/status`, { status });
    return data;
  },
  remove: async (id) => {
    const { data } = await axiosInstance.delete(`/tasks/${id}`);
    return data;
  },
  getComments: async (taskId) => {
    const { data } = await axiosInstance.get(`/tasks/${taskId}/comments`);
    return data;
  },
  addComment: async (taskId, content) => {
    const { data } = await axiosInstance.post(`/tasks/${taskId}/comments`, { content });
    return data;
  },
};
