interface Props {
  confidence: number; // 0-1
  verifiedClaims: number;
  unsupportedClaims: number;
  size?: number;
}

export default function ConfidenceRing({ confidence, verifiedClaims, unsupportedClaims, size = 88 }: Props) {
  const pct = Math.round(confidence * 100);
  const radius = (size - 10) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - confidence);

  const color = confidence >= 0.85 ? "#3ED9C0" : confidence >= 0.6 ? "#F0B429" : "#F0556B";
  const label = confidence >= 0.85 ? "Verified" : confidence >= 0.6 ? "Partial" : "Flagged";

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="seal-ring relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <circle cx={size / 2} cy={size / 2} r={radius} stroke="#28324A" strokeWidth="6" fill="none" />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={color}
            strokeWidth="6"
            fill="none"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            strokeLinecap="round"
            style={{ transition: "stroke-dashoffset 700ms ease" }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-mono text-lg font-medium" style={{ color }}>{pct}%</span>
        </div>
      </div>
      <div className="text-center">
        <p className="text-xs font-medium" style={{ color }}>{label}</p>
        <p className="font-mono text-[10px] text-text-muted">
          {verifiedClaims} verified · {unsupportedClaims} unsupported
        </p>
      </div>
    </div>
  );
}