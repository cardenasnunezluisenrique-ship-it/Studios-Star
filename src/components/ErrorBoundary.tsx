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
      message: error?.message || 'Ocurrió un error inesperado en la aplicación.',
    };
  }

  override render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#F6F4EF] text-[#171614] p-6">
          <div className="max-w-md w-full rounded-2xl border border-[#E3DED4] bg-[#FCFBF8] p-6 shadow-sm space-y-4">
            <h1 className="font-editorial text-2xl font-semibold">
              Algo salió mal en el estudio
            </h1>
            <p className="text-sm text-[#635E56] leading-relaxed">
              Puedes recargar la página para continuar con tu carta. Tus borradores locales permanecen guardados.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#8C1D2F] rounded-xl cursor-pointer hover:opacity-90"
            >
              Recargar aplicación
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
