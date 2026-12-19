"use client";

import Link, { useLinkStatus } from "next/link";
import type { ComponentProps } from "react";

function Pending() {
  const {pending}=useLinkStatus();
  return pending?<span hidden aria-hidden="true" data-navigation-pending/>:null;
}

// Link owns cancellation, redirects and superseded transitions.
export default function NavigationLink({children,...props}:ComponentProps<typeof Link>) {
  return <Link {...props}>{children}<Pending/></Link>;
}
