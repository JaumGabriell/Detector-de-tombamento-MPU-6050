import { useCallback, useEffect, useState } from 'react'
import {
  createTelegramConnection,
  deleteTelegramAccount,
  getTelegramAccounts,
} from '../config/api'

export function TelegramSettings() {
  const [accounts, setAccounts] = useState([])
  const [connectionLink, setConnectionLink] = useState('')
  const [message, setMessage] = useState('')
  const [messageType, setMessageType] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [isCreating, setIsCreating] = useState(false)
  const [removingAccountId, setRemovingAccountId] = useState(null)
  const configured = accounts.length > 0

  const refreshAccounts = useCallback(async (showResult = false) => {
    setIsLoading(true)
    setMessage('')
    try {
      const result = await getTelegramAccounts()
      setAccounts(result.items)
      if (showResult) {
        setMessage(result.items.length
          ? 'Contas do Telegram atualizadas.'
          : 'Nenhuma conta vinculada ainda. Abra o link no Telegram e depois verifique novamente.')
        setMessageType('success')
      }
    } catch (error) {
      setMessage(error.message)
      setMessageType('error')
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    refreshAccounts()
  }, [refreshAccounts])

  async function generateConnectionLink() {
    setIsCreating(true)
    setConnectionLink('')
    setMessage('')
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
      setAccounts((currentAccounts) => currentAccounts.filter(({ id }) => id !== account.id))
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
          {isLoading ? 'Carregando' : configured ? `${accounts.length} ${accounts.length === 1 ? 'conta vinculada' : 'contas vinculadas'}` : 'Não vinculado'}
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
              </div>
              <button
                className="telegram-remove"
                type="button"
                onClick={() => removeAccount(account)}
                disabled={removingAccountId !== null}
              >
                {removingAccountId === account.id ? 'Desvinculando...' : 'Desvincular'}
              </button>
            </div>
          ))
        ) : (
          <p className="empty-state">Nenhuma conta do Telegram vinculada.</p>
        )}
      </div>
    </section>
  )
}
