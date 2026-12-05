import { useEffect, useState } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { Brand } from '../components/Brand'
import {
  createAdminSensor,
  deleteAdminAlert,
  deleteAdminSensor,
  downloadAdminReport,
  getAdminAlerts,
  getAdminSensorAccounts,
  getAdminSensors,
  getCurrentUser,
  updateAdminSensor,
} from '../config/api'

const emptySensor = {
  name: '',
  device_id: '',
  mqtt_username: '',
  mqtt_enabled: true,
}

function toIsoDate(value) {
  return value ? new Date(value).toISOString() : ''
}

function queryString(params) {
  const query = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value !== '' && value !== null && value !== undefined) query.set(key, value)
  })
  return query.toString()
}

export function AdminPage() {
  const navigate = useNavigate()
  const [userName, setUserName] = useState('Administrador')
  const [devices, setDevices] = useState([])
  const [sensorPage, setSensorPage] = useState(1)
  const [sensorTotal, setSensorTotal] = useState(0)
  const [sensorPages, setSensorPages] = useState(0)
  const [sensorFilters, setSensorFilters] = useState({ name: '', last_state: '', mqtt_enabled: '' })
  const [sensorFilterDraft, setSensorFilterDraft] = useState({ name: '', last_state: '', mqtt_enabled: '' })
  const [alerts, setAlerts] = useState({ items: [], page: 1, total: 0, pages: 0 })
  const [alertFilters, setAlertFilters] = useState({ sensor_id: '', alert_type: '', start: '', end: '' })
  const [alertFilterDraft, setAlertFilterDraft] = useState({ sensor_id: '', alert_type: '', start: '', end: '' })
  const [sensorDraft, setSensorDraft] = useState(emptySensor)
  const [editingSensorId, setEditingSensorId] = useState(null)
  const [accountsForSensor, setAccountsForSensor] = useState(null)
  const [notice, setNotice] = useState('')

  async function loadSensors(page = sensorPage, filters = sensorFilters) {
    const response = await getAdminSensors({ page, ...filters })
    if (response.pages > 0 && page > response.pages) {
      return loadSensors(response.pages, filters)
    }
    setDevices(response.items)
    setSensorPage(response.page)
    setSensorTotal(response.total)
    setSensorPages(response.pages)
  }

  async function loadAlerts(page = alerts.page, filters = alertFilters) {
    const response = await getAdminAlerts({
      page,
      sensor_id: filters.sensor_id,
      alert_type: filters.alert_type,
      start: toIsoDate(filters.start),
      end: toIsoDate(filters.end),
    })
    if (response.pages > 0 && page > response.pages) {
      return loadAlerts(response.pages, filters)
    }
    setAlerts(response)
  }

  async function loadData() {
    await Promise.all([loadSensors(1), loadAlerts(1)])
  }

  useEffect(() => {
    getCurrentUser().then((user) => {
      if (!user.admin) {
        navigate('/home', { replace: true })
        return
      }
      setUserName(user.name || 'Administrador')
      return loadData().catch((error) => setNotice(error.message))
    }).catch(() => navigate('/login', { replace: true }))
  }, [navigate])

  const onlineDevices = devices.filter((device) => device.last_state === 'online').length

  function logout() {
    localStorage.removeItem('sentinela-auth')
    navigate('/login')
  }

  async function refreshData() {
    try {
      await Promise.all([loadSensors(sensorPage), loadAlerts(alerts.page)])
      setNotice('Dados atualizados.')
    } catch (error) {
      setNotice(error.message)
    }
  }

  async function exportReport(type) {
    const filters = type === 'sensors'
      ? sensorFilters
      : {
          sensor_id: alertFilters.sensor_id,
          alert_type: alertFilters.alert_type,
          start: toIsoDate(alertFilters.start),
          end: toIsoDate(alertFilters.end),
        }
    const path = `/admin/reports/${type}?${queryString(filters)}`
    try {
      await downloadAdminReport(path, type === 'sensors' ? 'sensores.csv' : 'alertas.csv')
      setNotice('Relatório exportado.')
    } catch (error) {
      setNotice(error.message)
    }
  }

  function updateSensorDraft(event) {
    const { name, value } = event.target
    setSensorDraft((draft) => ({
      ...draft,
      [name]: name === 'mqtt_enabled' ? value === 'true' : value,
    }))
  }

  async function submitSensor(event) {
    event.preventDefault()
    try {
      if (editingSensorId) {
        await updateAdminSensor(editingSensorId, sensorDraft)
        setNotice('Sensor atualizado.')
      } else {
        await createAdminSensor(sensorDraft)
        setNotice('Sensor cadastrado.')
      }
      setSensorDraft(emptySensor)
      setEditingSensorId(null)
      await loadSensors(1)
    } catch (error) {
      setNotice(error.message)
    }
  }

  function editSensor(sensor) {
    setEditingSensorId(sensor.id)
    setSensorDraft({
      name: sensor.name,
      device_id: sensor.device_id,
      mqtt_username: sensor.mqtt_username,
      mqtt_enabled: sensor.mqtt_enabled,
    })
    setNotice('')
  }

  async function removeSensor(sensor) {
    if (!window.confirm(`Excluir o sensor "${sensor.name}"?`)) return
    try {
      await deleteAdminSensor(sensor.id)
      setNotice('Sensor excluído.')
      if (editingSensorId === sensor.id) {
        setSensorDraft(emptySensor)
        setEditingSensorId(null)
      }
      await loadSensors(sensorPage)
    } catch (error) {
      setNotice(error.message)
    }
  }

  async function showSensorAccounts(sensorId) {
    if (accountsForSensor?.sensorId === sensorId) {
      setAccountsForSensor(null)
      return
    }
    try {
      const accounts = await getAdminSensorAccounts(sensorId)
      setAccountsForSensor({ sensorId, accounts })
    } catch (error) {
      setNotice(error.message)
    }
  }

  async function removeAlert(alert) {
    if (!window.confirm(`Excluir o alerta #${alert.id}?`)) return
    try {
      await deleteAdminAlert(alert.sensor_id, alert.id)
      setNotice('Alerta excluído.')
      await loadAlerts(alerts.page)
    } catch (error) {
      setNotice(error.message)
    }
  }

  function applySensorFilters(event) {
    event.preventDefault()
    setSensorFilters(sensorFilterDraft)
    loadSensors(1, sensorFilterDraft).catch((error) => setNotice(error.message))
  }

  function applyAlertFilters(event) {
    event.preventDefault()
    setAlertFilters(alertFilterDraft)
    loadAlerts(1, alertFilterDraft).catch((error) => setNotice(error.message))
  }

  function clearSensorFilters() {
    const cleared = { name: '', last_state: '', mqtt_enabled: '' }
    setSensorFilterDraft(cleared)
    setSensorFilters(cleared)
    loadSensors(1, cleared).catch((error) => setNotice(error.message))
  }

  function clearAlertFilters() {
    const cleared = { sensor_id: '', alert_type: '', start: '', end: '' }
    setAlertFilterDraft(cleared)
    setAlertFilters(cleared)
    loadAlerts(1, cleared).catch((error) => setNotice(error.message))
  }

  function generateDeviceId() {
    setSensorDraft((draft) => ({ ...draft, device_id: crypto.randomUUID() }))
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Brand compact />
        <nav className="sidebar-nav" aria-label="Navegação principal">
          <NavLink to="/admin" className={({ isActive }) => isActive ? 'sidebar-link active' : 'sidebar-link'}>Administração</NavLink>
        </nav>
        <div className="sidebar-footer">
          <span className="online-dot" /> Sistema operacional
          <button className="logout-button" onClick={logout}>Sair da conta</button>
        </div>
      </aside>

      <main className="home-content admin-content">
        <header className="topbar">
          <div>
            <p className="eyebrow">CONTROLE OPERACIONAL</p>
            <h1>Administração</h1>
          </div>
          <div className="user-chip"><span className="avatar">AD</span><span>{userName}</span></div>
        </header>

        <section className="admin-intro">
          <div>
            <p className="eyebrow light">CENTRAL SENTINELA</p>
            <h2>Visão operacional</h2>
            <p>Acompanhe sensores, alertas, contas vinculadas e permissões administrativas.</p>
          </div>
          <div className="admin-actions">
            <button className="secondary-button" onClick={refreshData}>Atualizar dados</button>
            <button className="primary-button compact" onClick={() => exportReport('sensors')}>Exportar sensores <span>↓</span></button>
            <button className="primary-button compact" onClick={() => exportReport('alerts')}>Exportar alertas <span>↓</span></button>
          </div>
        </section>

        {notice && <div className="admin-notice" role="status">{notice}<button onClick={() => setNotice('')} aria-label="Fechar aviso">×</button></div>}

        <section className="admin-metric-grid" aria-label="Resumo operacional">
          <article className="admin-metric"><span className="admin-metric-icon green">✓</span><div><span>DISPOSITIVOS ONLINE</span><strong>{onlineDevices}<small> / {sensorTotal}</small></strong><p>Da página atual</p></div></article>
          <article className="admin-metric"><span className="admin-metric-icon coral">!</span><div><span>ALERTAS REGISTRADOS</span><strong>{alerts.total}</strong><p>De acordo com os filtros atuais</p></div></article>
        </section>

        <section className="surface-card admin-management-card">
          <div className="section-heading">
            <div><p className="eyebrow">INVENTÁRIO</p><h2>{editingSensorId ? `Editar sensor #${editingSensorId}` : 'Cadastrar sensor'}</h2></div>
          </div>
          <form className="admin-form-grid" onSubmit={submitSensor}>
            <label>Nome do sensor<input name="name" value={sensorDraft.name} onChange={updateSensorDraft} maxLength="100" required /></label>
            <label>UUID do dispositivo
              <span className="admin-input-action"><input name="device_id" value={sensorDraft.device_id} onChange={updateSensorDraft} required />
                <button type="button" className="table-action" onClick={generateDeviceId}>Gerar UUID</button>
              </span>
            </label>
            <label>Usuário MQTT<input name="mqtt_username" value={sensorDraft.mqtt_username} onChange={updateSensorDraft} maxLength="100" required /></label>
            <label>MQTT
              <select name="mqtt_enabled" value={String(sensorDraft.mqtt_enabled)} onChange={updateSensorDraft}>
                <option value="true">Habilitado</option><option value="false">Desabilitado</option>
              </select>
            </label>
            <div className="admin-form-actions">
              <button className="primary-button compact" type="submit">{editingSensorId ? 'Salvar alterações' : 'Cadastrar sensor'} <span>→</span></button>
              {editingSensorId && <button className="secondary-light-button" type="button" onClick={() => { setEditingSensorId(null); setSensorDraft(emptySensor) }}>Cancelar edição</button>}
            </div>
          </form>
        </section>

        <section className="surface-card admin-management-card">
          <div className="section-heading">
            <div><p className="eyebrow">INVENTÁRIO</p><h2>Dispositivos monitorados</h2></div>
            <span className="tag success">{onlineDevices} online</span>
          </div>
          <form className="admin-filter-form" onSubmit={applySensorFilters}>
            <label>Nome<input value={sensorFilterDraft.name} onChange={(event) => setSensorFilterDraft({ ...sensorFilterDraft, name: event.target.value })} /></label>
            <label>Status
              <select value={sensorFilterDraft.last_state} onChange={(event) => setSensorFilterDraft({ ...sensorFilterDraft, last_state: event.target.value })}>
                <option value="">Todos</option><option value="online">Online</option><option value="offline">Offline</option><option value="unknown">Desconhecido</option>
              </select>
            </label>
            <label>MQTT
              <select value={sensorFilterDraft.mqtt_enabled} onChange={(event) => setSensorFilterDraft({ ...sensorFilterDraft, mqtt_enabled: event.target.value })}>
                <option value="">Todos</option><option value="true">Habilitado</option><option value="false">Desabilitado</option>
              </select>
            </label>
            <button className="primary-button compact" type="submit">Filtrar <span>⌕</span></button>
            <button className="secondary-light-button" type="button" onClick={clearSensorFilters}>Limpar</button>
          </form>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead><tr><th>Dispositivo</th><th>Status</th><th>MQTT</th><th>Última leitura</th><th>Ações</th></tr></thead>
              <tbody>{devices.map((device) => <tr key={device.id}>
                <td><strong>{device.name}</strong><small>#{device.id} · {device.device_id}</small><small>Usuário MQTT: {device.mqtt_username}</small></td>
                <td><span className={`status-label ${device.last_state || 'unknown'}`}><i />{device.last_state || 'Desconhecido'}</span></td>
                <td>{device.mqtt_enabled ? 'Habilitado' : 'Desabilitado'}</td>
                <td className="muted-cell">{device.last_seen_at ? new Date(device.last_seen_at).toLocaleString() : 'Nunca'}</td>
                <td className="admin-row-actions">
                  <button className="table-action" onClick={() => editSensor(device)}>Editar</button>
                  <button className="table-action" onClick={() => showSensorAccounts(device.id)}>Contas</button>
                  <button className="table-action danger-action" onClick={() => removeSensor(device)}>Excluir</button>
                </td>
              </tr>)}</tbody>
            </table>
            {!devices.length && <p className="empty-state admin-centered-empty">Nenhum sensor encontrado.</p>}
          </div>
          {accountsForSensor && <div className="admin-linked-accounts">
            <strong>Contas vinculadas ao sensor #{accountsForSensor.sensorId}</strong>
            {accountsForSensor.accounts.length
              ? accountsForSensor.accounts.map((account) => <span key={account.id}>{account.username || `Conta #${account.id}`} · chat {account.chat_id}</span>)
              : <span>Nenhuma conta vinculada.</span>}
          </div>}
          <div className="admin-pagination">
            <span>{sensorTotal} sensores · página {sensorPage} de {sensorPages || 1}</span>
            <div>
              <button className="secondary-light-button" disabled={sensorPage <= 1} onClick={() => loadSensors(sensorPage - 1).catch((error) => setNotice(error.message))}>Anterior</button>
              <button className="secondary-light-button" disabled={!sensorPages || sensorPage >= sensorPages} onClick={() => loadSensors(sensorPage + 1).catch((error) => setNotice(error.message))}>Próxima</button>
            </div>
          </div>
        </section>

        <section className="surface-card admin-management-card">
          <div className="section-heading">
            <div><p className="eyebrow">CENTRO DE ALERTAS</p><h2>Ocorrências</h2></div>
            <span className="alert-count">{alerts.total}</span>
          </div>
          <form className="admin-filter-form admin-alert-filter-form" onSubmit={applyAlertFilters}>
            <label>Sensor ID<input type="number" min="1" value={alertFilterDraft.sensor_id} onChange={(event) => setAlertFilterDraft({ ...alertFilterDraft, sensor_id: event.target.value })} /></label>
            <label>Tipo de alerta<input value={alertFilterDraft.alert_type} onChange={(event) => setAlertFilterDraft({ ...alertFilterDraft, alert_type: event.target.value })} /></label>
            <label>De<input type="datetime-local" value={alertFilterDraft.start} onChange={(event) => setAlertFilterDraft({ ...alertFilterDraft, start: event.target.value })} /></label>
            <label>Até<input type="datetime-local" value={alertFilterDraft.end} onChange={(event) => setAlertFilterDraft({ ...alertFilterDraft, end: event.target.value })} /></label>
            <button className="primary-button compact" type="submit">Filtrar <span>⌕</span></button>
            <button className="secondary-light-button" type="button" onClick={clearAlertFilters}>Limpar</button>
          </form>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead><tr><th>Alerta</th><th>Sensor</th><th>Ocorrido em</th><th>Inclinação</th><th>Eixos (X, Y, Z)</th><th>Ações</th></tr></thead>
              <tbody>{alerts.items.map((alert) => <tr key={alert.id}>
                <td><strong>{alert.alert_type}</strong><small>Evento #{alert.id}</small></td>
                <td>#{alert.sensor_id}</td>
                <td className="muted-cell">{new Date(alert.occurred_at).toLocaleString()}</td>
                <td>{alert.inclination.toFixed(1)}°</td>
                <td>{alert.x.toFixed(2)}, {alert.y.toFixed(2)}, {alert.z.toFixed(2)}</td>
                <td><button className="table-action danger-action" onClick={() => removeAlert(alert)}>Excluir</button></td>
              </tr>)}</tbody>
            </table>
            {!alerts.items.length && <p className="empty-state admin-centered-empty">Nenhuma ocorrência encontrada.</p>}
          </div>
          <div className="admin-pagination">
            <span>{alerts.total} alertas · página {alerts.page} de {alerts.pages || 1}</span>
            <div>
              <button className="secondary-light-button" disabled={alerts.page <= 1} onClick={() => loadAlerts(alerts.page - 1).catch((error) => setNotice(error.message))}>Anterior</button>
              <button className="secondary-light-button" disabled={!alerts.pages || alerts.page >= alerts.pages} onClick={() => loadAlerts(alerts.page + 1).catch((error) => setNotice(error.message))}>Próxima</button>
            </div>
          </div>
        </section>
      </main>
    </div>
  )
}
