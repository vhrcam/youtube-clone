"use client";

import { useRouter } from "next/navigation";
import { type ComponentProps, Suspense } from "react";

// Next keeps the last pages you left. A link should open them anew; back and forward bring them back as they were.
export default function PageSuspense(props: ComponentProps<typeof Suspense>) {
  return <Suspense key={useRouter().bfcacheId} {...props} />;
}
