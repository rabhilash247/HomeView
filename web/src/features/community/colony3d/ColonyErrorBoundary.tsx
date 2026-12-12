import React from 'react';
import { RotateCcw } from 'lucide-react';
import { ColonyFallback2D } from './ColonyFallback2D';
import type { ColonyFlow, NodeId, NodeTelemetry } from './types';

interface ColonyErrorBoundaryProps {
  flows: ColonyFlow[];
  telemetryById: Record<NodeId, NodeTelemetry>;
  selectedNodeId: NodeId | null;
  onSelectNode: (id: NodeId | null) => void;
  showFlows?: boolean;
  showAmbientFlows?: boolean;
  reducedMotion?: boolean;
  /** Called when the user presses Retry (e.g. to remount the scene / re-import the chunk). */
  onRetry?: () => void;
  children: React.ReactNode;
}

interface ColonyErrorBoundaryState {
  hasError: boolean;
}

export class ColonyErrorBoundary extends React.Component<
  ColonyErrorBoundaryProps,
  ColonyErrorBoundaryState
> {
  state: ColonyErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ColonyErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error): void {
    console.warn('[Colony3D] Caught rendering error, falling back to 2D schematic:', error);
  }

  handleRetry = () => {
    this.props.onRetry?.();
    this.setState({ hasError: false });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="relative h-full w-full">
          <ColonyFallback2D
            flows={this.props.flows}
            telemetryById={this.props.telemetryById}
            selectedNodeId={this.props.selectedNodeId}
            onSelectNode={this.props.onSelectNode}
            showFlows={this.props.showFlows}
            showAmbientFlows={this.props.showAmbientFlows}
            reducedMotion={this.props.reducedMotion}
            message="3D view is not available on this device."
          />
          <button
            type="button"
            onClick={this.handleRetry}
            className="absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#12151d]/85 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/15 transition-colors cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Retry
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
