"use client";

import { TraceInspector } from "./TraceInspector";
import { WorkspaceShell } from "./WorkspaceShell";

export function CadenceApp() {
  return (
    <WorkspaceShell
      renderInspector={({
        workspace,
        provider,
        selectedTraceId,
        onSelectTrace,
        onFeedback,
        onClose,
      }) => (
        <TraceInspector
          workspace={workspace}
          provider={provider}
          selectedTraceId={selectedTraceId}
          onSelectTrace={onSelectTrace}
          onFeedback={onFeedback}
          onClose={onClose}
        />
      )}
    />
  );
}
