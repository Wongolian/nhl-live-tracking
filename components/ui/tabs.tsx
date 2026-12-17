"use client";

import * as React from "react";
import { Tabs as TabsPrimitive } from "radix-ui";
import { useSearchParams } from "next/navigation";
import { cn } from "@/lib/utils";

type Props = React.ComponentProps<typeof TabsPrimitive.Root> & {
  syncKey?: string;
};
function Tabs({ syncKey, ...props }: Props) {
  return syncKey ? (
    <React.Suspense fallback={<BaseTabs {...props} />}>
      <LinkedTabs {...props} syncKey={syncKey} />
    </React.Suspense>
  ) : (
    <BaseTabs {...props} />
  );
}
function LinkedTabs({ syncKey, ...props }: Props & { syncKey: string }) {
  const params = useSearchParams();
  const value = params.get(syncKey);
  const choices = React.Children.toArray(props.children).filter(
    (child): child is React.ReactElement<{ value: string }> =>
      React.isValidElement(child) && child.type === TabsContent,
  );
  return (
    <BaseTabs
      {...props}
      defaultValue={undefined}
      value={
        choices.some((c) => c.props.value === value)
          ? value!
          : props.defaultValue
      }
      onValueChange={(v) => {
        const url = new URL(window.location.href);
        url.searchParams.set(syncKey, v);
        window.history.replaceState(null, "", url);
        props.onValueChange?.(v);
      }}
    />
  );
}
function BaseTabs({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Root>) {
  return (
    <TabsPrimitive.Root
      data-slot="tabs"
      className={cn("flex flex-col gap-2", className)}
      {...props}
    />
  );
}

function TabsList({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.List>) {
  return (
    <TabsPrimitive.List
      data-slot="tabs-list"
      className={cn(
        "inline-flex h-9 w-fit items-center justify-center rounded-lg bg-muted p-1 text-muted-foreground",
        className,
      )}
      {...props}
    />
  );
}

function TabsTrigger({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger
      data-slot="tabs-trigger"
      className={cn(
        "inline-flex h-full flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-2xs",
        className,
      )}
      {...props}
    />
  );
}

function TabsContent({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Content>) {
  return (
    <TabsPrimitive.Content
      data-slot="tabs-content"
      className={cn("flex-1 outline-none", className)}
      {...props}
    />
  );
}

export { Tabs, TabsList, TabsTrigger, TabsContent };
