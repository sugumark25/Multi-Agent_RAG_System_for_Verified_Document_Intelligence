import clsx from "clsx";
import { CheckCircle2, AlertTriangle } from "lucide-react";

/**
 * The signature element of the product: every assistant answer is "stamped"
 * like a notarized ledger entry, showing at a glance whether the claims in
 * the answer were verified against the source documents.
 */
export default function VerificationSeal({
  confidence = 0,
  verifiedClaims = 0,
  unsupportedClaims = 0,
  onClick,
}) {
  const isClean = unsupportedClaims === 0 && confidence >= 0.6;
  const pct = Math.round((confidence || 0) * 100);

  return (
    <button
      onClick={onClick}
      className={clsx(
        "group flex items-center gap-2 pl-1 pr-3 py-1 rounded-full border font-mono text-[11px] transition-transform hover:-rotate-1",
        isClean
          ? "border-seal-verified/50 text-seal-verified bg-seal-verified/10"
          : "border-seal-flagged/50 text-seal-flagged bg-seal-flagged/10"
      )}
      title="Open the verification ledger for this answer"
    >
      <span
        className={clsx(
          "w-5 h-5 rounded-full flex items-center justify-center stamp-rotate",
          isClean ? "bg-seal-verified/20" : "bg-seal-flagged/20"
        )}
      >
        {isClean ? <CheckCircle2 size={13} /> : <AlertTriangle size={13} />}
      </span>
      <span className="tracking-wide">{pct}% CONFIDENCE</span>
      <span className="opacity-60">
        {verifiedClaims}✓ {unsupportedClaims > 0 ? `${unsupportedClaims}⚑` : ""}
      </span>
    </button>
  );
}