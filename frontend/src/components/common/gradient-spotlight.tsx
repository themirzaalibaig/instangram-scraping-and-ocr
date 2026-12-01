import { cn } from "@/lib"

type GradientSpotlightProps = {
  variant?: "violet" | "magenta" | "orange"
  className?: string
  children: React.ReactNode
}

const variantClass = {
  violet: "framer-gradient-violet",
  magenta: "framer-gradient-magenta",
  orange: "framer-gradient-orange",
} as const

export const GradientSpotlight = ({
  variant = "violet",
  className,
  children,
}: GradientSpotlightProps) => (
  <div
    className={cn(
      "rounded-[30px] p-8 text-white",
      variantClass[variant],
      className
    )}
  >
    {children}
  </div>
)
