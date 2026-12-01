import { cn } from "@/lib"

type PageShellProps = {
  title: string
  description?: string
  action?: React.ReactNode
  children: React.ReactNode
  className?: string
}

export const PageShell = ({ title, description, action, children, className }: PageShellProps) => (
  <div className={cn("mx-auto max-w-7xl space-y-8 px-4 py-10", className)}>
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="framer-display text-3xl font-medium tracking-tight md:text-4xl">{title}</h1>
        {description ? (
          <p className="mt-2 max-w-2xl text-[15px] tracking-tight text-muted-foreground">
            {description}
          </p>
        ) : null}
      </div>
      {action}
    </div>
    {children}
  </div>
)
