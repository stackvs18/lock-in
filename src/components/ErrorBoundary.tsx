import { Component, type ReactNode } from 'react';
import { showTab, useUI } from '@/store/ui';

/**
 * If a screen crashes, show what happened and a way back instead of a blank black screen.
 * Your data is untouched: it lives in storage, not in the screen that broke.
 */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  reset = () => {
    useUI.setState({ task: null, reminder: null, habit: null, pattern: null, routine: null, player: null });
    showTab('today');
    this.setState({ error: null });
  };

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="pt-safe mx-auto flex min-h-dvh max-w-[560px] flex-col justify-center gap-6 px-5">
        <span className="label">Lock In</span>
        <h1 className="display text-[40px]">Something broke on this screen</h1>
        <p className="text-muted">Your tasks and reminders are safe, and alarms keep ringing. Go back to Today and carry on.</p>
        <pre className="glass overflow-x-auto rounded-2xl p-3 font-mono text-[11px] whitespace-pre-wrap text-muted">{this.state.error.message}</pre>
        <button type="button" onClick={this.reset} className="press h-12 rounded-full bg-fg text-[15px] font-semibold text-bg">
          Back to Today
        </button>
      </div>
    );
  }
}
