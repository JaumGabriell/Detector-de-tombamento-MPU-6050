const API_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000'

async function request(path, options = {}) {
  let response
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
    })
  } catch {
    throw new Error('Não foi possível conectar ao backend. Verifique se ele está rodando na porta 8000.')
  }

  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    const detail = Array.isArray(body.detail)
      ? body.detail.map((item) => item.msg).join(' ')
      : body.detail
    const error = new Error(detail || 'Não foi possível concluir a operação.')
    error.status = response.status
    throw error
  }

  return response.json()
}

export function getAccessToken() {
  return JSON.parse(localStorage.getItem('sentinela-auth') || 'null')?.access_token
}

export async function login(email, password) {
  const tokens = await request('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: email.trim().toLowerCase(), password }),
  })

  if (!tokens.access_token) {
    throw new Error('O backend não retornou um token de acesso.')
  }

  localStorage.setItem('sentinela-auth', JSON.stringify(tokens))
  return tokens
}

export function register(name, email, password) {
  return request('/auth/', {
    method: 'POST',
    body: JSON.stringify({ name, email, password }),
  })
}

export function authenticatedRequest(path, options = {}) {
  const token = getAccessToken()
  return request(path, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      ...options.headers,
    },
  })
}

export function getCurrentUser() {
  return authenticatedRequest('/auth/me')
}

export function createTelegramConnection() {
  return authenticatedRequest('/telegram/', { method: 'POST' })
}

export function getTelegramAccounts(page = 1) {
  return authenticatedRequest(`/telegram/?page=${page}`)
}

export function linkTelegramAccountToSensor(sensorId, accountId) {
  return authenticatedRequest(`/sensor/link/${sensorId}/${accountId}`, { method: 'POST' })
}

export function unlinkTelegramAccountFromSensor(sensorId, accountId) {
  return authenticatedRequest(`/sensor/link/${sensorId}/${accountId}`, { method: 'DELETE' })
}

export function deleteTelegramAccount(accountId) {
  return authenticatedRequest(`/telegram/${accountId}`, { method: 'DELETE' })
}

function queryString(params = {}) {
  const query = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value !== '' && value !== null && value !== undefined) query.set(key, value)
  })
  return query.toString()
}

export function getSensors(params = {}) {
  const query = queryString({ page: 1, ...params })
  return authenticatedRequest(`/sensor/?${query}`)
}

export function getAdminSensors(params = {}) {
  return getSensors(params)
}

export function getAdminAlerts(params = {}) {
  const query = queryString({ page: 1, ...params })
  return authenticatedRequest(`/admin/alerts?${query}`)
}

export function getAdminSensorAccounts(sensorId) {
  return authenticatedRequest(`/admin/sensors/${sensorId}/telegram-accounts`)
}

export function createAdminSensor(sensor) {
  return authenticatedRequest('/sensor/', {
    method: 'POST',
    body: JSON.stringify(sensor),
  })
}

export function updateAdminSensor(sensorId, sensor) {
  return authenticatedRequest(`/sensor/${sensorId}`, {
    method: 'PUT',
    body: JSON.stringify(sensor),
  })
}

export function deleteAdminSensor(sensorId) {
  return authenticatedRequest(`/sensor/${sensorId}`, { method: 'DELETE' })
}

export function deleteAdminAlert(sensorId, alertId) {
  return authenticatedRequest(`/sensor/${sensorId}/alert/${alertId}`, { method: 'DELETE' })
}

export async function downloadAdminReport(path, filename) {
  let response
  try {
    response = await fetch(`${API_URL}${path}`, {
      headers: { Authorization: `Bearer ${getAccessToken()}` },
    })
  } catch {
    throw new Error('Não foi possível conectar ao backend. Verifique se ele está rodando na porta 8000.')
  }

  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    throw new Error(body.detail || 'Não foi possível exportar o relatório.')
  }

  const blob = await response.blob()
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

export function createAdminUser(user) {
  return request('/auth/admin-register', {
    method: 'POST',
    body: JSON.stringify(user),
  })
}