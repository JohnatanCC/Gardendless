import { Component, type ErrorInfo, type ReactNode } from 'react';

/** Se algo quebrar (um modelo que não baixou, por exemplo), explica em vez de mostrar tela vazia. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('O jardim parou:', error, info.componentStack);
  }

  override render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="crash" role="alert">
        <p>O jardim não conseguiu abrir. Confira a internet e tente de novo.</p>
        <button type="button" onClick={() => location.reload()}>
          Tentar de novo
        </button>
      </div>
    );
  }
}
