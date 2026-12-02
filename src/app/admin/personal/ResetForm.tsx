"use client";

import { useRef } from "react";

/**
 * A form that saves through a server action and then clears itself, so the
 * box is empty and ready for the next thing (type, Enter, keep going).
 */
export function ResetForm({
  action,
  children,
  className,
}: {
  action: (fd: FormData) => Promise<void>;
  children: React.ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLFormElement>(null);
  return (
    <form
      ref={ref}
      className={className}
      action={async (fd) => {
        await action(fd);
        ref.current?.reset();
        (ref.current?.querySelector("input[type=text], textarea") as HTMLInputElement | null)?.focus();
      }}
    >
      {children}
    </form>
  );
}
