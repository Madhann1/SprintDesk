import axiosInstance from './axiosInstance';

export const authApi = {
  register: async (payload) => {
    const { data } = await axiosInstance.post('/auth/register', payload);
    return data;
  },
  login: async (payload) => {
    const { data } = await axiosInstance.post('/auth/login', payload);
    return data;
  },
  getMe: async () => {
    const { data } = await axiosInstance.get('/auth/me');
    return data;
  },
  updateProfile: async (payload) => {
    const { data } = await axiosInstance.patch('/auth/me', payload);
    return data;
  },
};
