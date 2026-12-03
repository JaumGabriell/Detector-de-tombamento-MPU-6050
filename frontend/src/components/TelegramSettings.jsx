import { useCallback, useEffect, useRef, useState } from 'react'
import {
  createTelegramConnection,
  deleteTelegramAccount,
  getSensors,
  getTelegramAccounts,
  linkTelegramAccountToSensor,
  unlinkTelegramAccountFromSensor,
} from '../config/api'

export function TelegramSettings() {
  const [accounts, setAccounts] = useState([])
  const [sensors, setSensors] = useState([])
  const [connectionLink, setConnectionLink] = useState('')
  const [message, setMessage] = useState('')
  const [messageType, setMessageType] = useState('')
  const [selectedSensors, setSelectedSensors] = useState({})
  const [isLoading, setIsLoading] = useState(true)
  const [isCreating, setIsCreating] = useState(false)
  const [linkingAccountId, setLinkingAccountId] = useState(null)
  const [removingAccountId, setRemovingAccountId] = useState(null)
  const connectionBaselineIds = useRef(new Set())
  const linkedAccountIds = new Set(sensors.flatMap((sensor) => (
    sensor.telegram_accounts?.map((account) => account.id) || []
  )))
  const configured = accounts.some((account) => linkedAccountIds.has(account.id))

  const refreshAccounts = useCallback(async (showResult = false, silent = false) => {
    if (!silent) setIsLoading(true)
    try {
      const [result, sensorResult] = await Promise.all([
        getTelegramAccounts(),
        getSensors(),
      ])
      setAccounts(result.items)
      setSensors(sensorResult.items)
      if (showResult) {
        setMessage(result.items.length
          ? 'Contas do Telegram atualizadas.'
          : 'Nenhuma conta vinculada ainda. Abra o link no Telegram e depois verifique novamente.')
        setMessageType('success')
      }
      return true
    } catch (error) {
      setMessage(error.message)
      setMessageType('error')
      return false
    } finally {
      if (!silent) setIsLoading(false)
    }
  }, [])

  async function linkAccountToSensor(account, sensorId) {
    const sensor = sensors.find(({ id }) => id === Number(sensorId))
    if (!sensor) return

    setLinkingAccountId(account.id)
    setMessage('')
    try {
      await linkTelegramAccountToSensor(sensor.id, account.id)
      if (!await refreshAccounts()) return
      setSelectedSensors((current) => ({ ...current, [account.id]: '' }))
      setMessage(`Conta vinculada ao sensor ${sensor.name}.`)
      setMessageType('success')
    } catch (error) {
      setMessage(error.message)
      setMessageType('error')
    } finally {
      setLinkingAccountId(null)
    }
  }

  async function unlinkAccountFromSensor(account, sensor) {
    setLinkingAccountId(account.id)
    setMessage('')
    try {
      await unlinkTelegramAccountFromSensor(sensor.id, account.id)
      if (!await refreshAccounts()) return
      setMessage(`Conta desvinculada do sensor ${sensor.name}.`)
      setMessageType('success')
    } catch (error) {
      setMessage(error.message)
      setMessageType('error')
    } finally {
      setLinkingAccountId(null)
    }
  }

  useEffect(() => {
    refreshAccounts()
  }, [refreshAccounts])

  useEffect(() => {
    if (!connectionLink) return undefined

    let cancelled = false
    let timeoutId

    async function checkForTelegramLink() {
      await refreshAccounts(false, true)
      if (!cancelled) {
        timeoutId = window.setTimeout(checkForTelegramLink, 2500)
      }
    }

    timeoutId = window.setTimeout(checkForTelegramLink, 2500)
    return () => {
      cancelled = true
      window.clearTimeout(timeoutId)
    }
  }, [connectionLink, refreshAccounts])

  useEffect(() => {
    const newAccountConnected = accounts.some(
      (account) => !connectionBaselineIds.current.has(account.id),
    )
    if (!connectionLink || !newAccountConnected) return

    setConnectionLink('')
    setMessage('Conta do Telegram conectada. Agora vincule-a ao sensor para receber alertas.')
    setMessageType('success')
  }, [accounts, connectionLink])

  async function generateConnectionLink() {
    setIsCreating(true)
    setConnectionLink('')
    setMessage('')
    connectionBaselineIds.current = new Set(accounts.map(({ id }) => id))
    try {
      const result = await createTelegramConnection()
      setConnectionLink(result.connection_link)
      setMessage('Link criado. Abra-o no Telegram e pressione Iniciar para concluir o vínculo.')
      setMessageType('success')
    } catch (error) {
      setMessage(error.message)
      setMessageType('error')
    } finally {
      setIsCreating(false)
    }
  }

  async function removeAccount(account) {
    if (!window.confirm(`Desvincular a conta ${account.username || account.chat_id}?`)) {
      return
    }

    setRemovingAccountId(account.id)
    setMessage('')
    try {
      await deleteTelegramAccount(account.id)
      if (!await refreshAccounts()) return
      setMessage('Conta do Telegram desvinculada.')
      setMessageType('success')
    } catch (error) {
      setMessage(error.message)
      setMessageType('error')
    } finally {
      setRemovingAccountId(null)
    }
  }

  return (
    <section className="surface-card telegram-card" id="telegram">
      <div className="section-heading">
        <div>
          <p className="eyebrow">NOTIFICAÇÕES</p>
          <h2>Configuração do Telegram</h2>
          <p>Vincule uma conversa com o bot para receber alertas de tombamento.</p>
        </div>
        <span className={`tag ${configured ? 'success' : ''}`}>
          {isLoading
            ? 'Carregando'
            : configured
              ? 'Alertas ativos'
              : accounts.length
                ? 'Vincule um sensor'
                : 'Não vinculado'}
        </span>
      </div>
      <div className="telegram-actions">
        <button className="primary-button compact" type="button" onClick={generateConnectionLink} disabled={isCreating}>
          {isCreating ? 'Gerando link...' : 'Gerar link de vínculo'} <span>→</span>
        </button>
        <button className="telegram-refresh" type="button" onClick={() => refreshAccounts(true)} disabled={isLoading}>
          {isLoading ? 'Atualizando...' : 'Verificar vínculo'}
        </button>
      </div>
      {connectionLink && (
        <div className="telegram-connection">
          <a className="primary-button compact" href={connectionLink} target="_blank" rel="noreferrer">
            Abrir conversa no Telegram <span>↗</span>
          </a>
          <p>Depois de pressionar Iniciar no bot, volte aqui e clique em “Verificar vínculo”.</p>
        </div>
      )}
      {message && <p className={`form-message ${messageType}`}>{message}</p>}
      <div className="telegram-accounts" aria-live="polite">
        {isLoading ? (
          <p className="empty-state">Carregando contas vinculadas...</p>
        ) : accounts.length ? (
          accounts.map((account) => (
            <div className="telegram-account" key={account.id}>
              <div>
                <strong>{account.username || 'Conta do Telegram'}</strong>
                <span>Chat ID: {account.chat_id}</span>
                <span>
                  Sensores: {sensors
                    .filter((sensor) => sensor.telegram_accounts?.some(({ id }) => id === account.id))
                    .map((sensor) => sensor.name)
                    .join(', ') || 'nenhum vinculado'}
                </span>
              </div>
              <div className="telegram-account-actions">
                <div className="telegram-account-link-controls">
                  <select
                    aria-label={`Selecionar sensor para ${account.username || account.chat_id}`}
                    value={selectedSensors[account.id] || ''}
                    onChange={(event) => setSelectedSensors((current) => ({
                      ...current,
                      [account.id]: event.target.value,
                    }))}
                    disabled={linkingAccountId === account.id}
                  >
                    <option value="">Selecionar sensor</option>
                    {sensors.map((sensor) => (
                      <option
                        key={sensor.id}
                        value={sensor.id}
                        disabled={sensor.telegram_accounts?.some(({ id }) => id === account.id)}
                      >
                        {sensor.name}
                      </option>
                    ))}
                  </select>
                  <button
                    className="telegram-link"
                    type="button"
                    onClick={() => linkAccountToSensor(account, selectedSensors[account.id])}
                    disabled={!selectedSensors[account.id] || linkingAccountId === account.id}
                  >
                    Vincular
                  </button>
                </div>
                <button
                  className="telegram-remove"
                  type="button"
                  onClick={() => removeAccount(account)}
                  disabled={removingAccountId !== null || linkingAccountId !== null}
                >
                  {removingAccountId === account.id ? 'Removendo...' : 'Remover conta'}
                </button>
                {sensors
                  .filter((sensor) => sensor.telegram_accounts?.some(({ id }) => id === account.id))
                  .map((sensor) => (
                    <button
                      className="telegram-remove"
                      key={sensor.id}
                      type="button"
                      onClick={() => unlinkAccountFromSensor(account, sensor)}
                      disabled={linkingAccountId === account.id}
                    >
                      Desvincular {sensor.name}
                    </button>
                  ))}
              </div>
            </div>
          ))
        ) : (
          <p className="empty-state">Nenhuma conta do Telegram vinculada.</p>
        )}
      </div>
    </section>
  )
}
