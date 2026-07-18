/* ============================ API CLIENT ============================ */
async function apiRequest(path, { method = 'GET', body } = {}) {
  const tg = window.Telegram && window.Telegram.WebApp;
  const initData = (tg && tg.initData) || '';

  const res = await fetch(API_BASE_URL + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      'X-Telegram-Init-Data': initData,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  let data = {};
  try { data = await res.json(); } catch (e) { /* empty body */ }

  if (!res.ok) {
    const err = new Error(data.error || `HTTP ${res.status}`);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

const api = {
  me: () => apiRequest('/api/me'),
  updateMe: (patch) => apiRequest('/api/me', { method: 'PATCH', body: patch }),

  listings: (params = {}) => {
    const qs = new URLSearchParams(Object.fromEntries(Object.entries(params).filter(([, v]) => v != null))).toString();
    return apiRequest('/api/listings' + (qs ? '?' + qs : ''));
  },
  listing: (id) => apiRequest('/api/listings/' + id),
  createListing: (data) => apiRequest('/api/listings', { method: 'POST', body: data }),
  updateListing: (id, data) => apiRequest('/api/listings/' + id, { method: 'PATCH', body: data }),
  deleteListing: (id) => apiRequest('/api/listings/' + id, { method: 'DELETE' }),

  seller: (id) => apiRequest('/api/sellers/' + id),

  deals: () => apiRequest('/api/deals'),
  deal: (id) => apiRequest('/api/deals/' + id),
  purchase: (listingId) => apiRequest('/api/deals/purchase', { method: 'POST', body: { listingId } }),
  exchange: (data) => apiRequest('/api/deals/exchange', { method: 'POST', body: data }),
  sellerConfirm: (id) => apiRequest(`/api/deals/${id}/seller-confirm`, { method: 'POST' }),
  sellerDecline: (id) => apiRequest(`/api/deals/${id}/seller-decline`, { method: 'POST' }),
  buyerConfirm: (id) => apiRequest(`/api/deals/${id}/buyer-confirm`, { method: 'POST' }),
  acceptOffer: (id) => apiRequest(`/api/deals/${id}/accept-offer`, { method: 'POST' }),
  declineOffer: (id) => apiRequest(`/api/deals/${id}/decline-offer`, { method: 'POST' }),
  completeExchange: (id) => apiRequest(`/api/deals/${id}/complete-exchange`, { method: 'POST' }),

  chats: () => apiRequest('/api/chats'),
  ensureChat: (sellerId, listingId) => apiRequest('/api/chats/ensure', { method: 'POST', body: { sellerId, listingId } }),
  messages: (chatId) => apiRequest(`/api/chats/${chatId}/messages`),
  sendMessage: (chatId, text) => apiRequest(`/api/chats/${chatId}/messages`, { method: 'POST', body: { text } }),

  review: (data) => apiRequest('/api/reviews', { method: 'POST', body: data }),

  tickets: () => apiRequest('/api/tickets'),
  createTicket: (data) => apiRequest('/api/tickets', { method: 'POST', body: data }),
};
