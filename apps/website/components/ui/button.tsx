import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/** Chunky buttons: a thick outline and a hard shadow that the button sinks into when pressed. */
const buttonVariants = cva(
  "inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-md border-thick border-border font-semibold whitespace-nowrap shadow-md transition-[translate,box-shadow,background-color] hover:-translate-y-0.5 hover:shadow-lg active:translate-y-0.5 active:shadow-sm disabled:pointer-events-none disabled:opacity-60 motion-reduce:transition-none motion-reduce:hover:translate-y-0 [&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary: "bg-primary text-primary-foreground active:bg-primary-pressed",
        secondary: "bg-secondary text-secondary-foreground",
        outline: "bg-card text-card-foreground",
      },
      size: {
        md: "h-11 px-5 text-base [&_svg]:size-5",
        lg: "h-14 px-7 text-xl [&_svg]:size-6",
        xl: "h-20 rounded-lg px-10 text-3xl shadow-lg hover:shadow-xl active:shadow-md [&_svg]:size-8",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  },
);

type ButtonProps = ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    /** Render the child (a link) with the button's look instead of a <button>. */
    asChild?: boolean;
  };

function Button({ className, variant, size, asChild = false, ...props }: ButtonProps) {
  const Component = asChild ? Slot.Root : "button";
  return <Component data-slot="button" className={cn(buttonVariants({ variant, size, className }))} {...props} />;
}

export { Button, buttonVariants };
