import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cva } from "class-variance-authority";
import { cn } from "cn";

const buttonVariants = cva(
  "group/button inline-flex shrink-0 cursor-pointer items-center justify-center rounded-lg border border-transparent bg-clip-padding text-sm font-medium whitespace-nowrap transition-all duration-150 outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/25 active:not-aria-[haspopup]:translate-y-px disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-2 aria-invalid:ring-destructive/20 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground shadow-xs shadow-primary/25 hover:bg-primary/90 hover:shadow-sm hover:shadow-primary/30",
        outline:
          "border-border bg-card text-foreground shadow-xs hover:border-primary/40 hover:bg-accent/70 hover:text-accent-foreground aria-expanded:bg-accent",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-secondary/80 aria-expanded:bg-secondary",
        ghost:
          "text-muted-foreground hover:bg-accent hover:text-foreground aria-expanded:bg-accent aria-expanded:text-foreground",
        destructive:
          "bg-destructive/10 text-destructive hover:bg-destructive/20 focus-visible:border-destructive/40 focus-visible:ring-destructive/20 dark:bg-destructive/20 dark:hover:bg-destructive/30",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-9.5 gap-2 px-4",
        xs: "h-7 gap-1 rounded-md px-2.5 text-xs [&_svg:not([class*='size-'])]:size-3.5",
        sm: "h-8.5 gap-1.5 rounded-lg px-3.5 text-xs font-semibold",
        lg: "h-11 gap-2 rounded-lg px-6 text-sm font-semibold",
        icon: "size-9.5",
        "icon-xs": "size-7 rounded-md",
        "icon-sm": "size-8.5 rounded-lg",
        "icon-lg": "size-11",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

function Button({
  className,
  variant = "default",
  size = "default",
  nativeButton,
  loading = false,
  children,
  ...props
}) {
  const isNonNativeRender =
    props.render !== undefined &&
    typeof props.render === "object" &&
    props.render?.type !== "button";

  return (
    <ButtonPrimitive
      data-slot="button"
      nativeButton={nativeButton ?? (isNonNativeRender ? false : true)}
      disabled={props.disabled || loading}
      className={cn(
        buttonVariants({ variant, size, className }),
        loading && "relative overflow-hidden"
      )}
      {...props}
    >
      {loading && (
        <span
          aria-hidden="true"
          className="animate-btn-progress pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-white/25"
        />
      )}
      {children}
    </ButtonPrimitive>
  );
}

export { Button, buttonVariants };
