import { Component } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { Button } from './Button';

export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error?.message || 'An unexpected error occurred.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F7F0E5] flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-3xl bg-white p-8 text-center border border-[#171717]/10 shadow-lg">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#D71920]/10 text-[#D71920]">
              <AlertTriangle className="h-7 w-7" />
            </div>
            <h1 className="font-display text-2xl font-extrabold text-[#171717]">
              Something went wrong
            </h1>
            <p className="mt-2 text-sm text-[#5C554E]">{this.state.errorMessage}</p>
            <div className="mt-6 flex justify-center">
              <Button onClick={() => window.location.assign('/home')}>
                <RotateCcw className="h-4 w-4" />
                Return to Home
              </Button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
