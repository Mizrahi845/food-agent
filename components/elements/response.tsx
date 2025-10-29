"use client";

import { type ComponentProps, memo } from "react";
import { Streamdown } from "streamdown";
import { cn } from "@/lib/utils";

type ResponseProps = ComponentProps<typeof Streamdown>;

export const Response = memo(
  ({ className, ...props }: ResponseProps) => (
    <Streamdown
      className={cn(
        "size-full [&>*:first-child]:mt-0 [&>*:last-child]:mb-0 [&_code]:whitespace-pre-wrap [&_code]:break-words [&_pre]:max-w-full [&_pre]:overflow-x-auto",
        // Normalize markdown list layout inside bubbles (LTR and RTL)
        "[&_ul]:list-disc [&_ol]:list-decimal [&_ul]:list-inside [&_ol]:list-inside [&_ul]:m-0 [&_ol]:m-0 [&_li]:m-0",
        // Default logical inset for LTR, override for RTL so bullets don't overflow bubble
        "[&_ul]:pl-5 [&_ol]:pl-5 rtl:[&_ul]:pl-0 rtl:[&_ul]:pr-5 rtl:[&_ol]:pl-0 rtl:[&_ol]:pr-5",
        className
      )}
      {...props}
    />
  ),
  (prevProps, nextProps) => prevProps.children === nextProps.children
);

Response.displayName = "Response";
