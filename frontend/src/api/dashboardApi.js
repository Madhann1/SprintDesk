import axiosInstance from './axiosInstance';

export const dashboardApi = {
  getStats: async () => {
    const { data } = await axiosInstance.get('/dashboard/stats');
    return data;
  },
  getActivity: async (limit = 15) => {
    const { data } = await axiosInstance.get('/dashboard/activity', { params: { limit } });
    return data;
  },
};
