import { Component, type ErrorInfo, type ReactNode } from 'react'
import { isChunkLoadError } from '../../utils/chunkLoadError.ts'
import Button from './Button.tsx'
import PageShell from './PageShell.tsx'

interface AppErrorBoundaryProps {
  children: ReactNode
  title?: string
  onReset?: () => void
  resetLabel?: string
}

interface AppErrorBoundaryState {
  hasError: boolean
  loadFailed: boolean
}

/** Recovers from unexpected render errors without clearing saved data. */
export default class AppErrorBoundary extends Component<
  AppErrorBoundaryProps,
  AppErrorBoundaryState
> {
  state: AppErrorBoundaryState = { hasError: false, loadFailed: false }

  static getDerivedStateFromError(): Partial<AppErrorBoundaryState> {
    return { hasError: true }
  }

  componentDidCatch(error: Error, _info: ErrorInfo): void {
    this.setState({ loadFailed: isChunkLoadError(error) })
  }

  private reset = () => {
    if (this.state.loadFailed) {
      window.location.reload()
      return
    }
    this.setState({ hasError: false, loadFailed: false })
    this.props.onReset?.()
  }

  render() {
    if (!this.state.hasError) return this.props.children

    const loadFailed = this.state.loadFailed
    return (
      <PageShell>
        <div className="flex min-h-[calc(100dvh-5rem)] flex-col justify-center">
          <h1 className="text-2xl font-bold tracking-tight text-fg">
            {this.props.title ?? 'Something went wrong'}
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            {loadFailed
              ? 'This page could not be loaded. Reload MacroAI to try again. Your saved plan, diary, and weight history were not cleared.'
              : 'MacroAI hit an unexpected error. Your saved plan, diary, and weight history were not cleared.'}
          </p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <Button className="w-fit" onClick={this.reset}>
              {loadFailed ? 'Reload' : (this.props.resetLabel ?? 'Try again')}
            </Button>
            {!loadFailed &&
              this.props.onReset &&
              (this.props.resetLabel ?? 'Try again') !== 'Try again' &&
              (this.props.resetLabel ?? 'Try again') !== 'Reload' && (
              <Button
                variant="secondary"
                className="w-fit"
                onClick={() => window.location.reload()}
              >
                Reload
              </Button>
            )}
          </div>
        </div>
      </PageShell>
    )
  }
}
