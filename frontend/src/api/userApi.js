import axiosInstance from './axiosInstance';

export const userApi = {
  getAll: async (params = {}) => {
    const { data } = await axiosInstance.get('/users', { params });
    return data;
  },
  getById: async (id) => {
    const { data } = await axiosInstance.get(`/users/${id}`);
    return data;
  },
  update: async (id, payload) => {
    const { data } = await axiosInstance.patch(`/users/${id}`, payload);
    return data;
  },
  updateStatus: async (id, isActive) => {
    const { data } = await axiosInstance.patch(`/users/${id}/status`, { isActive });
    return data;
  },
};
