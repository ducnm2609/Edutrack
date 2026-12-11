import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
  isPermissionError: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = {
      hasError: false,
      message: '',
      isPermissionError: false,
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    const raw = error?.message || 'Đã xảy ra lỗi không mong muốn.';
    let message = raw;
    let isPermissionError = false;

    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && 'operationType' in parsed) {
        isPermissionError = String(parsed.error || '')
          .toLowerCase()
          .includes('permission');
        message = isPermissionError
          ? `Tài khoản hiện tại không đủ quyền thực hiện thao tác "${parsed.operationType}" trên dữ liệu "${parsed.path ?? 'hệ thống'}".`
          : `Lỗi đồng bộ cơ sở dữ liệu (${parsed.operationType}): ${parsed.error}`;
      }
    } catch {
      // Keep raw error message
    }

    return { hasError: true, message, isPermissionError };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('Application ErrorBoundary caught:', error, info.componentStack);
  }

  handleReset = () => {
    this.setState({ hasError: false, message: '', isPermissionError: false });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-3 text-rose-700">
              <div className="w-10 h-10 rounded-xl bg-rose-50 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  {this.state.isPermissionError
                    ? 'Không đủ quyền truy cập dữ liệu'
                    : 'Đã xảy ra sự cố hiển thị'}
                </h2>
                <p className="text-xs text-slate-500">EduTrack VN · Bảo vệ phiên làm việc</p>
              </div>
            </div>
            <p className="text-sm text-slate-600 leading-relaxed">{this.state.message}</p>
            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={this.handleReset}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-blue-800 text-white text-sm font-medium hover:bg-blue-900 transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
                Thử lại
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="inline-flex items-center justify-center px-4 py-2.5 rounded-lg border border-slate-200 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50 transition-colors"
              >
                Tải lại trang
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
