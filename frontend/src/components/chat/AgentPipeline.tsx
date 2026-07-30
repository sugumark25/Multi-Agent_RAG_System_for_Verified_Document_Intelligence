import type { AgentStep } from "../../types";

const DEFAULT_STAGES = ["Retriever", "Research", "Verification", "Correction", "Citation"];

interface Props {
  trace?: AgentStep[];
  running?: boolean;
}

export default function AgentPipeline({ trace, running }: Props) {
  const stageStatus = (name: string) => {
    const step = trace?.find((s) => s.agent === name);
    if (!step) return running ? "pending" : "idle";
    return step.status;
  };

  const colorFor = (status: string) => {
    switch (status) {
      case "pass":
        return "#3ED9C0";
      case "fail":
        return "#F0556B";
      case "running":
        return "#F0B429";
      case "pending":
        return "#28324A";
      default:
        return "#28324A";
    }
  };

  return (
    <div className="rounded-sm border border-ink-border bg-ink-raised/60 px-4 py-3">
      <p className="mb-3 font-mono text-[10px] uppercase tracking-wider text-text-muted">
        Agent pipeline
      </p>
      <div className="flex items-center">
        {DEFAULT_STAGES.map((stage, i) => {
          const status = stageStatus(stage);
          const color = colorFor(status);
          const step = trace?.find((s) => s.agent === stage);
          return (
            <div key={stage} className="flex flex-1 items-center last:flex-none">
              <div className="flex flex-col items-center gap-1.5">
                <div
                  className="trace-node flex h-6 w-6 items-center justify-center rounded-full border-2"
                  data-active={status === "pass" || status === "running"}
                  style={{ borderColor: color, color }}
                >
                  <div className="h-2 w-2 rounded-full" style={{ backgroundColor: color }} />
                </div>
                <span className="whitespace-nowrap font-mono text-[9px] text-text-muted">
                  {stage}
                </span>
                {step && (
                  <span className="font-mono text-[9px]" style={{ color }}>
                    {step.latency_ms}ms
                  </span>
                )}
              </div>
              {i < DEFAULT_STAGES.length - 1 && (
                <div
                  className="mx-1 h-0.5 flex-1"
                  style={{
                    backgroundColor: status === "pass" ? "#3ED9C0" : "#28324A",
                    opacity: status === "pass" ? 0.6 : 1,
                  }}
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}