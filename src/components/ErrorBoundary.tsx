import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Unexpected application error.',
    };
  }

  componentDidCatch(error: Error): void {
    console.error('Application ErrorBoundary caught:', error);
  }

  render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F8F7F4] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-stone-200 rounded-xl p-8">
            <h1 className="text-xl font-semibold text-[#162642]">
              సాంకేతిక అంతరాయం / Application Error
            </h1>
            <p className="mt-2 text-sm text-stone-600">
              ఈ విభాగాన్ని లోడ్ చేయడంలో సమస్య ఎదురైంది. దయచేసి పేజీని రిఫ్రెష్ చేయండి.
            </p>
            <p className="mt-3 text-xs font-mono text-stone-500 bg-stone-50 p-3 rounded border border-stone-200 break-words">
              {this.state.message.slice(0, 320)}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 px-4 py-2 text-sm font-medium text-white bg-[#162642] rounded-lg hover:bg-[#1E3256] transition-colors"
            >
              పేజీని రిఫ్రెష్ చేయండి / Reload Page
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
