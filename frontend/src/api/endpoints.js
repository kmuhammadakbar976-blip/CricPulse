import { http } from './client.js';

export const api = {
  health: () => http.get('/meta/health'),
  search: (q) => http.get('/meta/search', { params: { q } }),

  matches: {
    list: (params) => http.get('/matches', { params }),
    live: () => http.get('/matches/live'),
    upcoming: () => http.get('/matches/upcoming'),
    get: (id) => http.get(`/matches/${id}`),
    commentary: (id) => http.get(`/matches/${id}/commentary`)
  },

  analytics: {
    probability: (matchId) => http.get(`/analytics/${matchId}/probability`)
  },

  teams: {
    list: () => http.get('/teams'),
    get: (id) => http.get(`/teams/${id}`)
  },

  players: {
    list: (params) => http.get('/players', { params }),
    get: (id) => http.get(`/players/${id}`),
    leaderboard: (format = 'T20') => http.get('/players/stats/leaderboard', { params: { format } })
  },

  news: {
    list: (params) => http.get('/news', { params }),
    get: (id) => http.get(`/news/${id}`),
    categories: () => http.get('/news/categories')
  },

  streams: {
    list: () => http.get('/streams')
  },

  meta: {
    tournaments: () => http.get('/meta/tournaments'),
    venues: () => http.get('/meta/venues')
  }
};
