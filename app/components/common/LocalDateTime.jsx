"use client";

import { useId } from "react";
import InlineScript from "./InlineScript";

function formatIso(iso, options, fallback) {
  if (!iso) return fallback;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return fallback;
  return new Intl.DateTimeFormat(undefined, options).format(date);
}

export default function LocalDateTime({
  iso,
  options,
  fallback = "TBD",
  className,
}) {
  const id = useId();
  const formatted = formatIso(iso, options, fallback);

  if (!iso || Number.isNaN(Date.parse(iso))) {
    return <span className={className}>{fallback}</span>;
  }

  const scriptHtml = `{var n=document.getElementById(${JSON.stringify(id)});if(n){var d=new Date(${JSON.stringify(iso)});if(!isNaN(d.getTime()))n.textContent=new Intl.DateTimeFormat(undefined,${JSON.stringify(options)}).format(d);}}`;

  return (
    <>
      <time
        id={id}
        dateTime={iso}
        className={className}
        suppressHydrationWarning
      >
        {formatted}
      </time>
      <InlineScript html={scriptHtml} />
    </>
  );
}
