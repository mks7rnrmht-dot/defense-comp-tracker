import { Component } from 'react'

export class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false }
  }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  componentDidCatch(error, info) {
    console.error('Unhandled error in app:', error, info)
  }

  handleReload = () => {
    window.location.reload()
  }

  render() {
    if (!this.state.hasError) return this.props.children
    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: '100vh',
          gap: '16px',
          padding: '24px',
          textAlign: 'center',
          color: '#eef4ff',
          background: '#070d1a',
          fontFamily: 'system-ui, -apple-system, sans-serif',
        }}
      >
        <div style={{ fontSize: '18px', fontWeight: 700 }}>
          予期しないエラーが発生しました
        </div>
        <div style={{ fontSize: '14px', color: '#a8b9d2', maxWidth: '440px', lineHeight: 1.7 }}>
          保存済みの対戦記録や自分の編成はブラウザ内（localStorage）に残っているため、
          再読み込みすれば復元されます。
        </div>
        <button
          type="button"
          onClick={this.handleReload}
          style={{
            background: 'rgba(56, 189, 248, 0.16)',
            border: '1px solid rgba(56, 189, 248, 0.45)',
            borderRadius: '8px',
            padding: '10px 20px',
            color: '#38bdf8',
            fontWeight: 700,
            cursor: 'pointer',
            fontSize: '14px',
          }}
        >
          ページを再読み込みする
        </button>
      </div>
    )
  }
}

export default ErrorBoundary
