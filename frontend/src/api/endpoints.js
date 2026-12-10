import { http } from './client.js';

export const api = {
  health: () => http.get('/meta/health'),
  search: (q) => http.get('/meta/search', { params: { q } }),

  matches: {
    list: (params) => http.get('/matches', { params }),
    live: () => http.get('/matches/live'),
    upcoming: () => http.get('/matches/upcoming'),
    get: (id) => http.get(`/matches/${id}`),
    commentary: (id) => http.get(`/matches/${id}/commentary`),
    // admin
    create: (body) => http.post('/matches', body),
    update: (id, body) => http.put(`/matches/${id}`, body),
    remove: (id) => http.delete(`/matches/${id}`),
    cancel: (id, reason) => http.post(`/matches/${id}/cancel`, { reason }),
    startInnings: (id, body = {}) => http.post(`/matches/${id}/innings`, body),
    recordBall: (id, body) => http.post(`/matches/${id}/balls`, body),
    addCommentary: (id, body) => http.post(`/matches/${id}/commentary`, body)
  },

  analytics: {
    probability: (matchId) => http.get(`/analytics/${matchId}/probability`),
    momentum: (matchId) => http.get(`/analytics/${matchId}/momentum`),
    insights: (matchId) => http.get(`/analytics/${matchId}/insights`)
  },

  teams: {
    list: () => http.get('/teams'),
    get: (id) => http.get(`/teams/${id}`),
    create: (body) => http.post('/teams', body),
    update: (id, body) => http.put(`/teams/${id}`, body),
    remove: (id) => http.delete(`/teams/${id}`)
  },

  players: {
    list: (params) => http.get('/players', { params }),
    get: (id) => http.get(`/players/${id}`),
    leaderboard: (format = 'T20') => http.get('/players/stats/leaderboard', { params: { format } }),
    compare: (p1, p2, format = 'T20') => http.get('/players/compare', { params: { p1, p2, format } }),
    create: (body) => http.post('/players', body),
    update: (id, body) => http.put(`/players/${id}`, body),
    updateStats: (id, body) => http.put(`/players/${id}/stats`, body),
    remove: (id) => http.delete(`/players/${id}`)
  },

  news: {
    list: (params) => http.get('/news', { params }),
    get: (id) => http.get(`/news/${id}`),
    categories: () => http.get('/news/categories'),
    create: (body) => http.post('/news', body),
    update: (id, body) => http.put(`/news/${id}`, body),
    remove: (id) => http.delete(`/news/${id}`)
  },

  streams: {
    list: () => http.get('/streams'),
    create: (body) => http.post('/streams', body),
    update: (id, body) => http.put(`/streams/${id}`, body),
    remove: (id) => http.delete(`/streams/${id}`)
  },

  meta: {
    tournaments: () => http.get('/meta/tournaments'),
    venues: () => http.get('/meta/venues')
  }
};
