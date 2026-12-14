import axiosInstance from './axiosInstance';

export const bugApi = {
  getAll: async (params = {}) => {
    const { data } = await axiosInstance.get('/bugs', { params });
    return data;
  },
  getById: async (id) => {
    const { data } = await axiosInstance.get(`/bugs/${id}`);
    return data;
  },
  create: async (payload) => {
    const { data } = await axiosInstance.post('/bugs', payload);
    return data;
  },
  update: async (id, payload) => {
    const { data } = await axiosInstance.put(`/bugs/${id}`, payload);
    return data;
  },
  updateStatus: async (id, status) => {
    const { data } = await axiosInstance.patch(`/bugs/${id}/status`, { status });
    return data;
  },
  remove: async (id) => {
    const { data } = await axiosInstance.delete(`/bugs/${id}`);
    return data;
  },
};
