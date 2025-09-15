import React, { Component, ErrorInfo, ReactNode } from 'react'

interface Props {
  children: ReactNode
  fallback?: ReactNode
}

interface State {
  hasError: boolean
  error?: Error
  errorInfo?: ErrorInfo
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props)
    this.state = { hasError: false }
  }

  static getDerivedStateFromError(error: Error): State {
    // Обновляем состояние, чтобы следующий рендер показал fallback UI
    return { hasError: true, error }
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('ErrorBoundary поймал ошибку:', error, errorInfo)
    this.setState({
      error,
      errorInfo
    })
  }

  handleRetry = () => {
    this.setState({ hasError: false, error: undefined, errorInfo: undefined })
  }

  render() {
    if (this.state.hasError) {
      // Fallback UI
      if (this.props.fallback) {
        return this.props.fallback
      }

      return (
        <div style={{
          padding: '2rem',
          textAlign: 'center',
          background: 'var(--bg-secondary)',
          borderRadius: '8px',
          border: '1px solid var(--border-color)',
          margin: '1rem'
        }}>
          <div style={{ marginBottom: '1rem' }}>
            <i className="fas fa-exclamation-triangle" style={{ 
              fontSize: '3rem', 
              color: '#ef4444',
              marginBottom: '1rem'
            }}></i>
            <h3 style={{ color: 'var(--text-primary)', marginBottom: '0.5rem' }}>
              Произошла ошибка
            </h3>
            <p style={{ color: 'var(--text-muted)', marginBottom: '1.5rem' }}>
              Что-то пошло не так. Попробуйте обновить страницу или повторить попытку.
            </p>
          </div>

          <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center', marginBottom: '1rem' }}>
            <button 
              className="btn btn-primary"
              onClick={this.handleRetry}
              style={{ padding: '0.5rem 1rem' }}
            >
              <i className="fas fa-redo"></i>
              Попробовать снова
            </button>
            <button 
              className="btn btn-secondary"
              onClick={() => window.location.reload()}
              style={{ padding: '0.5rem 1rem' }}
            >
              <i className="fas fa-refresh"></i>
              Обновить страницу
            </button>
          </div>

          {process.env.NODE_ENV === 'development' && this.state.error && (
            <details style={{ 
              textAlign: 'left', 
              background: '#000',
              color: '#fff',
              padding: '1rem',
              borderRadius: '4px',
              fontSize: '0.875rem',
              fontFamily: 'monospace'
            }}>
              <summary style={{ cursor: 'pointer', marginBottom: '0.5rem' }}>
                Детали ошибки (только для разработки)
              </summary>
              <pre style={{ margin: 0, whiteSpace: 'pre-wrap', overflowWrap: 'break-word' }}>
                {this.state.error.toString()}
                {this.state.errorInfo?.componentStack}
              </pre>
            </details>
          )}
        </div>
      )
    }

    return this.props.children
  }
} 