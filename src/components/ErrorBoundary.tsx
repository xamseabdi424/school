import { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
  isPermissionError: boolean;
  isQuotaError: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = {
    hasError: false,
    message: '',
    isPermissionError: false,
    isQuotaError: false,
  };

  static getDerivedStateFromError(error: Error): State {
    const raw = error?.message || 'An unexpected error occurred.';
    let friendly = raw;
    let isPermissionError = false;
    let isQuotaError = false;

    try {
      const parsed = JSON.parse(raw) as { error?: string; path?: string; operationType?: string };
      if (parsed.error) {
        if (parsed.error.toLowerCase().includes('permission')) {
          isPermissionError = true;
          friendly = `Access denied for ${parsed.operationType ?? 'operation'} on ${parsed.path ?? 'resource'}. Please confirm your account has active staff or administrator access.`;
        } else if (parsed.error.toLowerCase().includes('quota')) {
          isQuotaError = true;
          friendly = 'Daily database quota has been reached. Quota resets automatically at midnight Pacific Time.';
        } else {
          friendly = parsed.error;
        }
      }
    } catch {
      if (raw.toLowerCase().includes('permission')) {
        isPermissionError = true;
      }
      if (raw.toLowerCase().includes('quota')) {
        isQuotaError = true;
      }
    }

    return {
      hasError: true,
      message: friendly,
      isPermissionError,
      isQuotaError,
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Application ErrorBoundary caught:', error, info);
  }

  handleReload = () => {
    this.setState({
      hasError: false,
      message: '',
      isPermissionError: false,
      isQuotaError: false,
    });
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F6F7F5] flex items-center justify-center p-6">
          <div className="w-full max-w-md bg-white border border-[#E1E6E2] rounded-xl p-8">
            <div className="w-10 h-10 rounded-lg bg-[#FEF2F2] text-[#B91C1C] flex items-center justify-center mb-5">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <h1 className="font-display text-xl font-bold text-[#111C18] mb-2">
              {this.state.isPermissionError
                ? 'Access Restricted'
                : this.state.isQuotaError
                  ? 'Database Quota Reached'
                  : 'Something went wrong'}
            </h1>
            <p className="text-sm text-[#4B5A53] leading-relaxed mb-6">{this.state.message}</p>
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#0F5C45] hover:bg-[#0B4735] rounded-lg transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              Reload Application
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
