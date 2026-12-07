import { http } from './client.js';

export const api = {
  health: () => http.get('/meta/health'),
  search: (q) => http.get('/meta/search', { params: { q } }),

  matches: {
    list: (params) => http.get('/matches', { params }),
    live: () => http.get('/matches/live'),
    get: (id) => http.get(`/matches/${id}`)
  },

  analytics: {
    probability: (matchId) => http.get(`/analytics/${matchId}/probability`)
  },

  news: {
    list: (params) => http.get('/news', { params }),
    categories: () => http.get('/news/categories')
  },

  players: {
    leaderboard: (format = 'T20') => http.get('/players/stats/leaderboard', { params: { format } })
  }
};
