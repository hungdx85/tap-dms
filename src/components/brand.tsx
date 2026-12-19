import { company } from "@/lib/company";

export function Brand() {
  return <div className="brand" title={company.name} aria-label={company.app}>
    <svg width="36" height="36" viewBox="0 0 36 36" fill="none" aria-hidden>
      <rect width="36" height="36" rx="10" fill="#316bff"/>
      <path d="m6 12 12-6 12 6-12 6z" fill="white"/>
      <path d="m6 16 10 5v10L6 25z" fill="#a9daff"/>
      <path d="m30 16-10 5v10l10-6z" fill="#fff"/>
    </svg><span>TAP <b>DMS</b></span>
  </div>;
}
