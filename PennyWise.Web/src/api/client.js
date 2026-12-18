/* =====================================================
   FILE: src/PennyWise.Web/src/api/client.js
   PURPOSE: Centralized API client for all backend requests.
   ===================================================== */

const API_URL = import.meta.env.VITE_API_URL || '';

function getToken() {
  return localStorage.getItem('pw_token');
}

async function request(path, options = {}) {
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  const token = getToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.error || `Request failed (${response.status})`);
  }

  return data;
}

export const api = {
  // AUTH
  startRegister: (fullNames, emailAddress) => request('/api/auth/start-register', { method: 'POST', body: JSON.stringify({ fullNames, emailAddress }) }),
  verifyPin: (emailAddress, pin) => request('/api/auth/verify', { method: 'POST', body: JSON.stringify({ emailAddress, pin }) }),
  setPassword: (userId, password) => request('/api/auth/set-password', { method: 'POST', body: JSON.stringify({ userId, password }) }),
  login: (emailAddress, password) => request('/api/auth/login', { method: 'POST', body: JSON.stringify({ emailAddress, password }) }),
  resendPin: (emailAddress, isReset = false) => request('/api/auth/resend-pin', { method: 'POST', body: JSON.stringify({ emailAddress, isReset }) }),
  forgotPassword: (emailAddress) => request('/api/auth/forgot-password', { method: 'POST', body: JSON.stringify({ emailAddress }) }),
  resetPassword: (emailAddress, pin, newPassword) => request('/api/auth/reset-password', { method: 'POST', body: JSON.stringify({ emailAddress, pin, newPassword }) }),
  verifyResetPin: (emailAddress, pin) => request('/api/auth/verify-reset-pin', { method: 'POST', body: JSON.stringify({ emailAddress, pin }) }),

  // DASHBOARD & EXPENSES
  getDashboard: (month) => {
    const spaceId = localStorage.getItem('current_env') || 'personal';
    return request(`/api/dashboard/summary?month=${month}&spaceId=${spaceId}`);
  },
  getCategories: () => request('/api/expenses/categories'),
  createExpense: (data) => request('/api/expenses', { method: 'POST', body: JSON.stringify(data) }),
  deleteExpense: (id) => request(`/api/expenses/${id}`, { method: 'DELETE' }),
  createRecurringExpense: (data) => request('/api/expenses/recurring', { method: 'POST', body: JSON.stringify(data) }),

  // INCOMES
  getIncomeSources: () => request('/api/income-sources'),
  createIncome: (data) => request('/api/income-sources', { method: 'POST', body: JSON.stringify(data) }),
  createOneTimeIncome: (data) => request('/api/income-sources/one-time', { method: 'POST', body: JSON.stringify(data) }),
  recordCash: (id, amount) => request(`/api/income-sources/${id}/receive`, { method: 'POST', body: JSON.stringify({ amount }) }),
  deleteIncomeSource: (id) => request(`/api/income-sources/${id}`, { method: 'DELETE' }),
  toggleIncomeStatus: (id) => request(`/api/income-sources/${id}/toggle`, { method: 'PUT' }),

  // BUDGETS
  getBudgets: () => request('/api/budgets'),
  createBudget: (data) => request('/api/budgets', { method: 'POST', body: JSON.stringify(data) }),
  updateBudget: (id, amount) => request(`/api/budgets/${id}`, { method: 'PUT', body: JSON.stringify({ amount }) }),
  deleteBudget: (id) => request(`/api/budgets/${id}`, { method: 'DELETE' }),

  // SAVINGS
  getSavings: () => {
    const spaceId = localStorage.getItem('current_env') || 'personal';
    return request(`/api/savings?spaceId=${spaceId}`);
  },
  createSavingsGoal: (data) => {
    const spaceId = localStorage.getItem('current_env') || 'personal';
    return request('/api/savings', { method: 'POST', body: JSON.stringify({ ...data, spaceId }) });
  },
  addToSavings: (id, amount) => request(`/api/savings/${id}/contribute`, { method: 'POST', body: JSON.stringify({ amount }) }),
  deleteSavingsGoal: (id) => request(`/api/savings/${id}`, { method: 'DELETE' }),

  // PROFILE & SETTINGS
  getProfile: () => request('/api/users/profile'),
  changePassword: (currentPassword, newPassword) => request('/api/users/password', { method: 'PUT', body: JSON.stringify({ currentPassword, newPassword }) }),
  updateRecoveryInfo: (recoveryEmail, recoveryPhone) => request('/api/users/recovery-info', { method: 'PUT', body: JSON.stringify({ recoveryEmail, recoveryPhone }) }),
  toggleTwoFactor: (password) => request('/api/users/2fa/toggle', { method: 'POST', body: JSON.stringify({ password }) }),
  deactivateAccount: () => request('/api/users/deactivate', { method: 'POST' }),
  requestAccountDeletion: () => request('/api/users/delete-request', { method: 'POST' }),
  getCustomCategories: () => request('/api/users/categories'),
  createCustomCategory: (name) => request('/api/users/categories', { method: 'POST', body: JSON.stringify({ categoryName: name }) }),
  deleteCustomCategory: (id) => request(`/api/users/categories/${id}`, { method: 'DELETE' }),
  completeOnboarding: (data) => request('/api/users/onboarding', { method: 'PUT', body: JSON.stringify(data) }),

  // 2FA & Reactivation
  verifyTwoFactor: (challengeId, pin) =>
    request('/api/auth/verify-2fa', { method: 'POST', body: JSON.stringify({ challengeId, pin }) }),
  reactivateAccount: (emailAddress, password) =>
    request('/api/auth/reactivate', { method: 'POST', body: JSON.stringify({ emailAddress, password }) }),

  // SHARED SPACES
  getSharedSpaces: () => request('/api/shared-spaces'),
  createSharedSpace: (spaceName) => request('/api/shared-spaces', { method: 'POST', body: JSON.stringify({ spaceName }) }),
  sendSharedSpaceInvite: (id, inviteeEmail) => request(`/api/shared-spaces/${id}/invite`, { method: 'POST', body: JSON.stringify({ inviteeEmail }) }),
  joinSharedSpace: (inviteToken) => request('/api/shared-spaces/join', { method: 'POST', body: JSON.stringify({ inviteToken }) }),
  contributeToSpace: (spaceId, amount) => request(`/api/shared-spaces/${spaceId}/contribute`, { method: 'POST', body: JSON.stringify({ amount }) }),
  createSharedExpense: (spaceId, data) => request(`/api/shared-spaces/${spaceId}/expense`, { method: 'POST', body: JSON.stringify(data) }),

  getSharedCategories: () => {
    const spaceId = localStorage.getItem('current_env');
    if (!spaceId || spaceId === 'personal') {
      return Promise.resolve({ categories: [] });
    }
    return request(`/api/shared-spaces/categories?spaceId=${spaceId}`);
  },

  getSharedBudgets: (spaceId, month) => request(`/api/shared-spaces/${spaceId}/budgets?month=${month}`),
  createSharedBudget: (spaceId, data) => request(`/api/shared-spaces/${spaceId}/budgets`, { method: 'POST', body: JSON.stringify(data) }),
  deleteSharedBudget: (spaceId, budgetId) => request(`/api/shared-spaces/${spaceId}/budgets/${budgetId}`, { method: 'DELETE' }),

  // Reports
  getReportSummary: (from, to) => {
    const spaceId = localStorage.getItem('current_env') || 'personal';
    return request(`/api/reports/summary?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&spaceId=${encodeURIComponent(spaceId)}`);
  },
};

export function setToken(token) {
  if (token) {
    localStorage.setItem('pw_token', token);
  } else {
    localStorage.removeItem('pw_token');
  }
}