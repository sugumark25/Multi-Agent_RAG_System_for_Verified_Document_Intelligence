import { FileCheck2 } from "lucide-react";
export default function Brand({ light = false }) {
  return <div className={"brand " + (light ? "light" : "")}><span className="brand-mark"><FileCheck2 size={24} strokeWidth={2.3}/></span><span><b>DocChat<span className="brand-accent"> AI</span></b><small>DOCUMENT INTELLIGENCE</small></span></div>;
}
