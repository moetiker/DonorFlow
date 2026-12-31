'use client'

import { Modal, Button, Form, Alert } from 'react-bootstrap'
import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { DeleteConfirmModal } from './DeleteConfirmModal'

type User = {
  id: string
  username: string
  name: string | null
  createdAt: Date
  updatedAt: Date
  hasPassword: boolean
  oidcConnected: boolean
}

type Props = {
  show: boolean
  user: User | null
  /** Label of the OpenID Connect login, null when it is not configured */
  oidcName: string | null
  onHide: () => void
  onSave: () => void
}

export function UserModal({ show, user, oidcName, onHide, onSave }: Props) {
  const t = useTranslations('users')
  const tCommon = useTranslations('common')
  const tErrors = useTranslations('errors')
  const tValidation = useTranslations('validation')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [showRemovePasswordConfirm, setShowRemovePasswordConfirm] = useState(false)

  // Reset the form while rendering instead of in an effect, so the fields for
  // a newly opened (or switched) user are correct on the very first render.
  const [formSource, setFormSource] = useState({ show, user })
  if (formSource.show !== show || formSource.user !== user) {
    setFormSource({ show, user })
    if (show) {
      setUsername(user?.username ?? '')
      setName(user?.name ?? '')
      setPassword('')
      setError(null)
      setShowDeleteConfirm(false)
      setShowRemovePasswordConfirm(false)
      setShowPassword(false)
    }
  }

  const passwordRequired = !user && !oidcName

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (!username.trim()) {
      setError(tValidation('usernameRequired'))
      return
    }

    if (passwordRequired && !password) {
      setError(tValidation('required'))
      return
    }

    if (password && password.length < 6) {
      setError(tValidation('passwordMinLength'))
      return
    }

    setSubmitting(true)

    try {
      const method = user ? 'PUT' : 'POST'
      const url = user ? `/api/users/${user.id}` : '/api/users'

      const body: any = {
        username: username.trim(),
        name: name.trim() || null
      }

      // Only include password if provided
      if (password) {
        body.password = password
      }

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      })

      const data = await response.json()

      if (!response.ok) {
        setError(data.error || tErrors('saveFailed'))
        setSubmitting(false)
        return
      }

      onSave()
      onHide()
    } catch (err) {
      console.error('Error saving user:', err)
      setError(tErrors('saveFailed'))
    } finally {
      setSubmitting(false)
    }
  }

  const handleDelete = async () => {
    if (!user) return

    setSubmitting(true)
    setError(null)

    try {
      const response = await fetch(`/api/users/${user.id}`, {
        method: 'DELETE'
      })

      const data = await response.json()

      if (!response.ok) {
        setError(data.error || tErrors('deleteFailed'))
        setShowDeleteConfirm(false)
        return
      }

      setShowDeleteConfirm(false)
      onSave()
      onHide()
    } catch (err) {
      console.error('Error deleting user:', err)
      setError(tErrors('deleteFailed'))
      setShowDeleteConfirm(false)
    } finally {
      setSubmitting(false)
    }
  }

  const handleRemovePassword = async () => {
    if (!user) return

    setSubmitting(true)
    setError(null)

    try {
      const response = await fetch(`/api/users/${user.id}/password`, { method: 'DELETE' })
      const data = await response.json()

      if (!response.ok) {
        setError(data.error || t('removePasswordFailed'))
        return
      }

      onSave()
      onHide()
    } catch (err) {
      console.error('Error removing password:', err)
      setError(t('removePasswordFailed'))
    } finally {
      setShowRemovePasswordConfirm(false)
      setSubmitting(false)
    }
  }

  return (
    <Modal show={show} onHide={onHide} size="lg">
      <Modal.Header closeButton>
        <Modal.Title>
          {user ? t('editUser') : t('newUser')}
        </Modal.Title>
      </Modal.Header>

      <Form onSubmit={handleSubmit}>
        <Modal.Body>
          {error && (
            <Alert variant="danger" dismissible onClose={() => setError(null)}>
              {error}
            </Alert>
          )}

          <Form.Group className="mb-3">
            <Form.Label>{t('username')} *</Form.Label>
            <Form.Control
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
              autoFocus
            />
            {oidcName && user?.oidcConnected && username.trim() !== user.username && (
              <Form.Text className="text-warning-emphasis">
                {t('renameDisconnects', { name: oidcName })}
              </Form.Text>
            )}
          </Form.Group>

          <Form.Group className="mb-3">
            <Form.Label>
              {t('password')} {passwordRequired ? '*' : ''}
            </Form.Label>
            <div className="input-group">
              <Form.Control
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={tValidation('passwordMinLength')}
                required={passwordRequired}
                minLength={6}
              />
              <Button
                variant="outline-secondary"
                onClick={() => setShowPassword(!showPassword)}
              >
                <i className={`bi bi-eye${showPassword ? '-slash' : ''}`}></i>
              </Button>
            </div>
            {!user && (
              <Form.Text className="text-muted">
                {tValidation('passwordMinLength')}
              </Form.Text>
            )}
            {oidcName && user?.hasPassword && (
              <Button
                variant="outline-danger"
                size="sm"
                className="mt-2"
                onClick={() => setShowRemovePasswordConfirm(true)}
                disabled={submitting}
              >
                {t('removePassword')}
              </Button>
            )}
            {oidcName && !user?.hasPassword && (
              <Form.Text className="text-muted d-block">
                {t('passwordOptional', { name: oidcName })}
              </Form.Text>
            )}
          </Form.Group>

          <Form.Group className="mb-3">
            <Form.Label>{t('name')} (optional)</Form.Label>
            <Form.Control
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </Form.Group>
        </Modal.Body>

        <Modal.Footer>
          <div className="d-flex justify-content-between w-100">
            <div>
              {user && (
                <Button
                  variant="danger"
                  onClick={() => setShowDeleteConfirm(true)}
                  disabled={submitting}
                >
                  <i className="bi bi-trash me-2"></i>
                  {tCommon('delete')}
                </Button>
              )}
            </div>
            <div className="d-flex gap-2">
              <Button variant="secondary" onClick={onHide} disabled={submitting}>
                {tCommon('cancel')}
              </Button>
              <Button variant="primary" type="submit" disabled={submitting}>
                {submitting ? (
                  <>
                    <span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>
                    {tCommon('saving')}
                  </>
                ) : (
                  <>
                    <i className="bi bi-check-lg me-2"></i>
                    {tCommon('save')}
                  </>
                )}
              </Button>
            </div>
          </div>
        </Modal.Footer>
      </Form>

      <DeleteConfirmModal
        show={showDeleteConfirm}
        title={t('deleteUser')}
        message={t('deleteUserConfirm', { name: user?.username || '' })}
        onConfirm={handleDelete}
        onCancel={() => setShowDeleteConfirm(false)}
        deleting={submitting}
      />

      <DeleteConfirmModal
        show={showRemovePasswordConfirm}
        title={t('removePassword')}
        message={t('removePasswordConfirm', { username: user?.username || '', name: oidcName || '' })}
        confirmLabel={t('removePassword')}
        onConfirm={handleRemovePassword}
        onCancel={() => setShowRemovePasswordConfirm(false)}
        deleting={submitting}
      />
    </Modal>
  )
}
