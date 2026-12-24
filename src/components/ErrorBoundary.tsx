import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
  fallbackTitle?: string;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Unexpected rendering error occurred.',
    };
  }

  handleRetry = () => {
    this.setState({ hasError: false, message: '' });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex flex-col items-center justify-center h-full min-h-[360px] p-8 text-center bg-[#F4F6F5] border border-[#DCE2DF] rounded-xl">
          <AlertTriangle className="w-8 h-8 text-amber-600 mb-3" strokeWidth={1.75} />
          <h3 className="text-base font-semibold text-[#15201B]">
            {this.props.fallbackTitle ?? '3D Viewport Unavailable'}
          </h3>
          <p className="text-sm text-[#4B5A53] mt-1.5 max-w-md">{this.state.message}</p>
          <button
            type="button"
            onClick={this.handleRetry}
            className="mt-4 inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#0F766E] rounded-lg hover:bg-[#0D625C] transition-colors whitespace-nowrap"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Retry View
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}

export function WebGLFallbackSchematic() {
  return (
    <div className="flex flex-col items-center justify-center h-full min-h-[420px] p-8 bg-[#ECF0EE] border border-[#DCE2DF] rounded-xl">
      <svg
        viewBox="0 0 680 280"
        className="w-full max-w-2xl"
        aria-label="HydroSprout Hardware Block Diagram Fallback"
      >
        {/* Baseboard */}
        <rect x="30" y="210" width="620" height="22" rx="6" fill="#CBD5D0" />
        {/* Plant Pot */}
        <path d="M90 120 H220 L205 210 H105 Z" fill="#B86B4B" />
        <rect x="98" y="130" width="114" height="32" fill="#3E2A1E" />
        <path d="M155 130 Q140 80 112 72 Q145 78 155 112 Q165 65 202 68 Q170 86 155 130 Z" fill="#2D6A4F" />
        {/* Soil Moisture Probe */}
        <rect x="172" y="96" width="14" height="72" rx="2" fill="#172126" stroke="#C9A45C" strokeWidth="1.5" />
        {/* Reservoir Tank */}
        <rect x="440" y="74" width="150" height="136" rx="6" fill="#E0F2FE" stroke="#0284C7" strokeWidth="2" />
        <rect x="444" y="122" width="142" height="84" rx="4" fill="#38BDF8" opacity="0.65" />
        {/* Pump */}
        <rect x="458" y="168" width="46" height="34" rx="6" fill="#F8FAFC" stroke="#475569" strokeWidth="1.5" />
        {/* Tube */}
        <path d="M481 168 V46 H164 V116" fill="none" stroke="#0EA5E9" strokeWidth="5" strokeLinecap="round" />
        {/* ESP32 */}
        <rect x="256" y="182" width="78" height="28" rx="3" fill="#1B2226" />
        {/* Relay */}
        <rect x="356" y="182" width="54" height="28" rx="3" fill="#1565C0" />
        {/* Labels */}
        <text x="155" y="256" textAnchor="middle" fill="#15201B" fontSize="12" fontWeight="600">
          Pot + Probe (GPIO 34)
        </text>
        <text x="330" y="256" textAnchor="middle" fill="#15201B" fontSize="12" fontWeight="600">
          ESP32 &amp; Relay (GPIO 26)
        </text>
        <text x="515" y="256" textAnchor="middle" fill="#15201B" fontSize="12" fontWeight="600">
          Reservoir + Pump (GPIO 35)
        </text>
      </svg>
      <p className="text-sm font-medium text-[#15201B] mt-3">
        2D Schematic View Active
      </p>
      <p className="text-xs text-[#4B5A53] mt-1 max-w-md text-center">
        WebGL is unavailable in this browser context. All live telemetry, safety interlocks, and controls remain fully interactive below.
      </p>
    </div>
  );
}
